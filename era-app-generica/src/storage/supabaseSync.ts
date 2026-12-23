import { getSupabaseClient } from './adminAuth';
import type {
  AppState,
  ChecklistSession,
  ChecklistTask,
  EquipmentItem,
  HistoryEntry,
  SyncOutboxItem,
} from '../types';
import { normalizeChecklistTask } from '../utils/checklistMigrations';

function toDbEquipment(item: EquipmentItem) {
  return {
    id: item.id,
    type: item.type,
    model: item.model,
    serial_number: item.serialNumber,
    internal_number: item.internalNumber,
    nfc_uids: item.nfcUids ?? [],
    last_inspection: item.lastInspection,
    hydrostatic_test: item.hydrostaticTest ?? '',
    status: item.status,
    observations: item.observations,
    location: item.location,
    components: item.components ?? null,
    updated_at: item.updatedAt ?? new Date().toISOString(),
    updated_by: item.updatedBy ?? '',
  };
}

function fromDbEquipment(row: Record<string, unknown>): EquipmentItem {
  return {
    id: String(row.id),
    type: (row.type as EquipmentItem['type']) ?? 'Cilindro',
    model: String(row.model ?? ''),
    serialNumber: String(row.serial_number ?? ''),
    internalNumber: String(row.internal_number ?? ''),
    nfcUids: Array.isArray(row.nfc_uids)
      ? row.nfc_uids.map(String)
      : [],
    lastInspection: String(row.last_inspection ?? ''),
    hydrostaticTest: String(row.hydrostatic_test ?? ''),
    status: (row.status as EquipmentItem['status']) ?? 'Por Revisar',
    observations: String(row.observations ?? ''),
    location: String(row.location ?? 'Cuartel'),
    components: (row.components as EquipmentItem['components']) ?? undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
    updatedBy: row.updated_by ? String(row.updated_by) : undefined,
  };
}

function toDbChecklist(task: ChecklistTask) {
  return {
    id: task.id,
    area: task.area,
    task: task.task,
    completed: task.completed,
    observations: task.observations,
    last_completed_at: task.lastCompletedAt,
    completed_by: task.completedBy,
  };
}

function fromDbChecklist(row: Record<string, unknown>): ChecklistTask {
  return normalizeChecklistTask({
    id: String(row.id),
    area: String(row.area ?? ''),
    task: String(row.task ?? ''),
    completed: Boolean(row.completed),
    observations: String(row.observations ?? ''),
    lastCompletedAt: row.last_completed_at ? String(row.last_completed_at) : null,
    completedBy: row.completed_by ? String(row.completed_by) : null,
  });
}

function toDbHistory(entry: HistoryEntry) {
  return {
    id: entry.id,
    timestamp: entry.timestamp,
    action: entry.action,
    equipment_id: entry.equipmentId,
    equipment_type: entry.equipmentType,
    serial_number: entry.serialNumber,
    internal_number: entry.internalNumber,
    previous_status: entry.previousStatus ?? null,
    new_status: entry.newStatus,
    previous_location: entry.previousLocation ?? null,
    new_location: entry.newLocation,
    observations: entry.observations,
    performed_by: entry.performedBy,
  };
}

function fromDbHistory(row: Record<string, unknown>): HistoryEntry {
  return {
    id: String(row.id),
    timestamp: String(row.timestamp),
    action: (row.action as HistoryEntry['action']) ?? 'Escaner',
    equipmentId: row.equipment_id ? String(row.equipment_id) : null,
    equipmentType: String(row.equipment_type ?? ''),
    serialNumber: String(row.serial_number ?? ''),
    internalNumber: String(row.internal_number ?? ''),
    previousStatus: row.previous_status ? String(row.previous_status) : undefined,
    newStatus: String(row.new_status ?? ''),
    previousLocation: row.previous_location ? String(row.previous_location) : undefined,
    newLocation: String(row.new_location ?? ''),
    observations: String(row.observations ?? ''),
    performedBy: String(row.performed_by ?? ''),
    synced: true,
  };
}

function toDbSession(session: ChecklistSession) {
  return {
    id: session.id,
    timestamp: session.timestamp,
    performed_by: session.performedBy,
    completed_count: session.completedCount,
    total_count: session.totalCount,
    notes: session.notes,
    tasks: session.tasks,
  };
}

function fromDbSession(row: Record<string, unknown>): ChecklistSession {
  return {
    id: String(row.id),
    timestamp: String(row.timestamp),
    performedBy: String(row.performed_by ?? ''),
    completedCount: Number(row.completed_count ?? 0),
    totalCount: Number(row.total_count ?? 0),
    notes: String(row.notes ?? ''),
    tasks: (row.tasks as ChecklistTask[]) ?? [],
  };
}

/**
 * Sube los cambios pendientes en cola (outbox) y luego descarga el estado mÃ¡s reciente.
 * Si la tabla remota estÃ¡ vacÃ­a la primera vez, sube automÃ¡ticamente la semilla local.
 */
export async function syncWithSupabase(state: AppState): Promise<{
  nextState: AppState;
  pushed: number;
  pulledEquipment: number;
}> {
  const { cloudConfig } = state;
  if (!cloudConfig.enabled || !cloudConfig.supabaseUrl || !cloudConfig.supabaseAnonKey) {
    throw new Error('Configura la URL y Anon Key de Supabase primero.');
  }

  const supabase = getSupabaseClient(cloudConfig);
  let pushed = 0;

  // 1. Procesar outbox en orden FIFO
  const remainingOutbox: SyncOutboxItem[] = [];
  for (let i = 0; i < state.outbox.length; i++) {
    const item = state.outbox[i];
    try {
      if (item.entity === 'equipment') {
        const eq = item.payload as EquipmentItem;
        if (item.operation === 'delete') {
          const { error } = await supabase.from('era_equipment').delete().eq('id', eq.id);
          if (error) throw error;
        } else {
          const { error } = await supabase
            .from('era_equipment')
            .upsert(toDbEquipment(eq), { onConflict: 'id' });
          if (error) throw error;
        }
      } else if (item.entity === 'checklist') {
        const task = item.payload as ChecklistTask;
        const { error } = await supabase
          .from('era_checklist_tasks')
          .upsert(toDbChecklist(task), { onConflict: 'id' });
        if (error) throw error;
      } else if (item.entity === 'history') {
        const entry = item.payload as HistoryEntry;
        const { error } = await supabase
          .from('era_history')
          .upsert(toDbHistory(entry), { onConflict: 'id' });
        if (error) throw error;
      } else if (item.entity === 'checklist_session') {
        const session = item.payload as ChecklistSession;
        const { error } = await supabase
          .from('era_checklist_sessions')
          .upsert(toDbSession(session), { onConflict: 'id' });
        if (error) throw error;
      }
      pushed += 1;
    } catch {
      remainingOutbox.push(...state.outbox.slice(i));
      break;
    }
  }

  if (remainingOutbox.length > 0) {
    throw new Error('No se pudieron subir todos los cambios pendientes a Supabase.');
  }

  // 2. Consultar estado remoto
  const { data: remoteEq, error: eqErr } = await supabase
    .from('era_equipment')
    .select('*');
  if (eqErr) throw eqErr;

  // Si la nube estÃ¡ vacÃ­a, inicializarla con el inventario local
  if (!remoteEq || remoteEq.length === 0) {
    const { error: seedEqErr } = await supabase
      .from('era_equipment')
      .upsert(state.equipment.map(toDbEquipment), { onConflict: 'id' });
    if (seedEqErr) throw seedEqErr;

    const { error: seedChkErr } = await supabase
      .from('era_checklist_tasks')
      .upsert(state.checklist.map(toDbChecklist), { onConflict: 'id' });
    if (seedChkErr) throw seedChkErr;

    if (state.history.length > 0) {
      const { error: seedHistErr } = await supabase
        .from('era_history')
        .upsert(state.history.map(toDbHistory), { onConflict: 'id' });
      if (seedHistErr) throw seedHistErr;
    }

    return {
      nextState: {
        ...state,
        outbox: [],
        history: state.history.map((h) => ({ ...h, synced: true })),
        cloudConfig: { ...cloudConfig, lastSyncAt: new Date().toISOString() },
      },
      pushed: state.equipment.length + state.checklist.length,
      pulledEquipment: state.equipment.length,
    };
  }

  const [chkRes, histRes, sessRes] = await Promise.all([
    supabase.from('era_checklist_tasks').select('*'),
    supabase
      .from('era_history')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(300),
    supabase
      .from('era_checklist_sessions')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(50),
  ]);

  if (chkRes.error) throw chkRes.error;
  if (histRes.error) throw histRes.error;
  if (sessRes.error) throw sessRes.error;

  const remoteChecklist = (chkRes.data ?? []).map(fromDbChecklist);
  const migratedChecklist = remoteChecklist.filter((task, index) => {
    const original = chkRes.data?.[index];
    return original && (task.area !== String(original.area ?? '') || task.task !== String(original.task ?? ''));
  });
  if (migratedChecklist.length > 0) {
    const { error: migrationError } = await supabase
      .from('era_checklist_tasks')
      .upsert(migratedChecklist.map(toDbChecklist), { onConflict: 'id' });
    if (migrationError) throw migrationError;
  }

  return {
    nextState: {
      ...state,
      equipment: remoteEq.map(fromDbEquipment),
      checklist:
        chkRes.data && chkRes.data.length > 0
          ? remoteChecklist
          : state.checklist,
      history: (histRes.data ?? []).map(fromDbHistory),
      checklistSessions: (sessRes.data ?? []).map(fromDbSession),
      outbox: [],
      cloudConfig: { ...cloudConfig, lastSyncAt: new Date().toISOString() },
    },
    pushed,
    pulledEquipment: remoteEq.length,
  };
}
