import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_HARNESS_COMPONENTS } from '../constants';
import {
  buildDefaultState,
  loadAppState,
  resetToInitialSeed,
  saveAppState,
} from '../storage/localDb';
import { syncWithSupabase } from '../storage/supabaseSync';
import {
  readAdminSession,
  requestAdminSignIn,
  signOutAdmin,
  watchAdminSession,
} from '../storage/adminAuth';
import type {
  AppState,
  ChecklistSession,
  ChecklistTask,
  CloudConfig,
  EquipmentItem,
  HistoryEntry,
  SyncOutboxItem,
  UserProfile,
} from '../types';
import { generateId, todayIso } from '../utils/eraHelpers';

interface EraContextValue {
  state: AppState;
  loaded: boolean;
  isOnline: boolean;
  syncing: boolean;
  syncError: string | null;
  isAdmin: boolean;
  requestAdminSignIn: () => Promise<{ error?: string }>;
  signOutAdmin: () => Promise<void>;
  updateEquipment: (
    item: EquipmentItem,
    action?: HistoryEntry['action'],
  ) => void;
  createEquipment: (
    item: Omit<EquipmentItem, 'id' | 'updatedAt' | 'updatedBy'>,
  ) => EquipmentItem;
  deleteEquipment: (id: string) => void;
  toggleChecklistTask: (
    taskId: string,
    completed?: boolean,
    observations?: string,
  ) => void;
  saveChecklistSession: (notes: string, resetAfterSave: boolean) => void;
  updateUserProfile: (profile: UserProfile) => void;
  updateCloudConfig: (config: Partial<CloudConfig>) => void;
  triggerSync: (overrideConfig?: CloudConfig) => Promise<{
    ok: boolean;
    pushed?: number;
    pulled?: number;
    error?: string;
  }>;
  importJsonBackup: (raw: string) => void;
  resetSeed: () => Promise<void>;
}

const EraContext = createContext<EraContextValue | null>(null);

function enqueue(
  outbox: SyncOutboxItem[],
  entity: SyncOutboxItem['entity'],
  operation: SyncOutboxItem['operation'],
  payload: unknown,
): SyncOutboxItem[] {
  return [
    ...outbox,
    {
      id: generateId('sync'),
      entity,
      operation,
      payload,
      createdAt: new Date().toISOString(),
    },
  ];
}

export const EraProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [state, setState] = useState<AppState>(() => buildDefaultState());
  const [loaded, setLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!loaded || !state.cloudConfig.enabled || !state.cloudConfig.supabaseUrl || !state.cloudConfig.supabaseAnonKey) {
      setIsAdmin(false);
      return;
    }
    let active = true;
    const config = state.cloudConfig;
    void readAdminSession(config).then((value) => { if (active) setIsAdmin(value); });
    const stop = watchAdminSession(config, (value) => { if (active) setIsAdmin(value); });
    return () => { active = false; stop(); };
  }, [loaded, state.cloudConfig.enabled, state.cloudConfig.supabaseUrl, state.cloudConfig.supabaseAnonKey]);

  const requestAdminSignInAction = useCallback(async () => {
    if (!state.cloudConfig.enabled) return { error: 'Activa y configura Supabase primero.' };
    const { error } = await requestAdminSignIn(state.cloudConfig);
    return error ? { error: error.message } : {};
  }, [state.cloudConfig]);

  const signOutAdminAction = useCallback(async () => {
    if (state.cloudConfig.enabled) await signOutAdmin(state.cloudConfig);
    setIsAdmin(false);
  }, [state.cloudConfig]);

  useEffect(() => {
    let active = true;
    loadAppState().then((loadedState) => {
      if (active) {
        setState(loadedState);
        setLoaded(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    saveAppState(state);
  }, [state, loaded]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const triggerSync = useCallback(
    async (overrideConfig?: CloudConfig) => {
      const effectiveConfig = overrideConfig ?? state.cloudConfig;
      if (!effectiveConfig.enabled || syncing) {
        return { ok: false, error: 'La sincronizaciÃ³n no estÃ¡ activada.' };
      }
      if (!navigator.onLine) {
        const msg = 'Sin conexiÃ³n a internet. Cambios guardados localmente.';
        setSyncError(msg);
        return { ok: false, error: msg };
      }
      if (!effectiveConfig.supabaseUrl.includes('.supabase.co')) {
        const msg =
          'La Project URL debe tener el formato https://tu-id.supabase.co (no uses la URL del dashboard).';
        setSyncError(msg);
        return { ok: false, error: msg };
      }
      setSyncing(true);
      setSyncError(null);
      try {
        const stateToSync: AppState = overrideConfig
          ? { ...state, cloudConfig: effectiveConfig }
          : state;
        const result = await syncWithSupabase(stateToSync);
        setState(result.nextState);
        return {
          ok: true,
          pushed: result.pushed,
          pulled: result.pulledEquipment,
        };
      } catch (err) {
        let msg = 'Error al sincronizar con Supabase.';
        if (err instanceof Error) {
          msg = err.message;
        } else if (err && typeof err === 'object') {
          const e = err as Record<string, unknown>;
          const parts = [e.message, e.details, e.hint, e.code]
            .filter((v) => typeof v === 'string' && v.trim() !== '')
            .map(String);
          if (parts.length > 0) {
            msg = parts.join(' â€” ');
          }
        }
        setSyncError(msg);
        return { ok: false, error: msg };
      } finally {
        setSyncing(false);
      }
    },
    [state, syncing],
  );

  // Auto-sync al recuperar conexiÃ³n si hay cambios en cola
  useEffect(() => {
    if (
      loaded &&
      isOnline &&
      state.cloudConfig.enabled &&
      state.outbox.length > 0 &&
      !syncing
    ) {
      void triggerSync();
    }
  }, [loaded, isOnline, state.cloudConfig.enabled, state.outbox.length, syncing, triggerSync]);

  const operatorName = () => state.userProfile.name.trim() || 'Voluntario ERA';

  const updateEquipment = useCallback(
    (updated: EquipmentItem, action: HistoryEntry['action'] = 'Edicion') => {
      const actor = operatorName();
      const nowIso = new Date().toISOString();
      const nextItem: EquipmentItem = {
        ...updated,
        lastInspection: updated.lastInspection || todayIso(),
        updatedAt: nowIso,
        updatedBy: actor,
      };

      setState((prev) => {
        const oldItem = prev.equipment.find((e) => e.id === nextItem.id);
        const entry: HistoryEntry = {
          id: generateId('hist'),
          timestamp: nowIso,
          action,
          equipmentId: nextItem.id,
          equipmentType: nextItem.type,
          serialNumber: nextItem.serialNumber || '(Sin serie)',
          internalNumber: nextItem.internalNumber || '(Sin interno)',
          previousStatus: oldItem?.status,
          newStatus: nextItem.status,
          previousLocation: oldItem?.location,
          newLocation: nextItem.location,
          observations:
            action === 'NFC'
              ? `UID NFC vinculados: ${(nextItem.nfcUids ?? []).join(', ') || 'ninguno'}`
              : nextItem.observations,
          performedBy: actor,
          synced: !prev.cloudConfig.enabled,
        };

        let nextOutbox = prev.outbox;
        if (prev.cloudConfig.enabled) {
          nextOutbox = enqueue(nextOutbox, 'equipment', 'upsert', nextItem);
          nextOutbox = enqueue(nextOutbox, 'history', 'upsert', entry);
        }

        return {
          ...prev,
          equipment: prev.equipment.map((e) =>
            e.id === nextItem.id ? nextItem : e,
          ),
          history: [entry, ...prev.history],
          outbox: nextOutbox,
        };
      });
    },
    [state.userProfile.name],
  );

  const createEquipment = useCallback(
    (draft: Omit<EquipmentItem, 'id' | 'updatedAt' | 'updatedBy'>) => {
      const actor = operatorName();
      const nowIso = new Date().toISOString();
      const newItem: EquipmentItem = {
        ...draft,
        id: generateId(draft.type === 'Cilindro' ? 'cil' : 'arn'),
        lastInspection: draft.lastInspection || todayIso(),
        components:
          draft.type === 'ArnÃ©s'
            ? draft.components ?? { ...DEFAULT_HARNESS_COMPONENTS }
            : undefined,
        updatedAt: nowIso,
        updatedBy: actor,
      };

      setState((prev) => {
        const entry: HistoryEntry = {
          id: generateId('hist'),
          timestamp: nowIso,
          action: 'Alta',
          equipmentId: newItem.id,
          equipmentType: newItem.type,
          serialNumber: newItem.serialNumber || '(Sin serie)',
          internalNumber: newItem.internalNumber || '(Sin interno)',
          newStatus: newItem.status,
          newLocation: newItem.location,
          observations: newItem.observations || 'Equipo registrado desde app',
          performedBy: actor,
          synced: !prev.cloudConfig.enabled,
        };

        let nextOutbox = prev.outbox;
        if (prev.cloudConfig.enabled) {
          nextOutbox = enqueue(nextOutbox, 'equipment', 'upsert', newItem);
          nextOutbox = enqueue(nextOutbox, 'history', 'upsert', entry);
        }

        return {
          ...prev,
          equipment: [newItem, ...prev.equipment],
          history: [entry, ...prev.history],
          outbox: nextOutbox,
        };
      });

      return newItem;
    },
    [state.userProfile.name],
  );

  const deleteEquipment = useCallback((id: string) => {
    if (!isAdmin) return;
    setState((prev) => {
      const target = prev.equipment.find((e) => e.id === id);
      const nextOutbox =
        prev.cloudConfig.enabled && target
          ? enqueue(prev.outbox, 'equipment', 'delete', target)
          : prev.outbox;
      return {
        ...prev,
        equipment: prev.equipment.filter((e) => e.id !== id),
        outbox: nextOutbox,
      };
    });
  }, [isAdmin]);

  const toggleChecklistTask = useCallback(
    (taskId: string, completed?: boolean, observations?: string) => {
      const actor = operatorName();
      const today = todayIso();
      setState((prev) => {
        let updatedTask: ChecklistTask | null = null;
        const nextChecklist = prev.checklist.map((t) => {
          if (t.id !== taskId) return t;
          const nextCompleted =
            completed !== undefined ? completed : !t.completed;
          updatedTask = {
            ...t,
            completed: nextCompleted,
            observations:
              observations !== undefined ? observations : t.observations,
            lastCompletedAt: nextCompleted ? today : t.lastCompletedAt,
            completedBy: nextCompleted ? actor : t.completedBy,
          };
          return updatedTask;
        });

        const nextOutbox =
          prev.cloudConfig.enabled && updatedTask
            ? enqueue(prev.outbox, 'checklist', 'upsert', updatedTask)
            : prev.outbox;

        return {
          ...prev,
          checklist: nextChecklist,
          outbox: nextOutbox,
        };
      });
    },
    [state.userProfile.name],
  );

  const saveChecklistSession = useCallback(
    (notes: string, resetAfterSave: boolean) => {
      const actor = operatorName();
      const nowIso = new Date().toISOString();

      setState((prev) => {
        const completedCount = prev.checklist.filter((t) => t.completed).length;
        const session: ChecklistSession = {
          id: generateId('chk-sess'),
          timestamp: nowIso,
          performedBy: actor,
          completedCount,
          totalCount: prev.checklist.length,
          notes,
          tasks: prev.checklist.map((t) => ({ ...t })),
        };

        const entry: HistoryEntry = {
          id: generateId('hist'),
          timestamp: nowIso,
          action: 'Checklist',
          equipmentId: null,
          equipmentType: 'Checklist Sala ERA',
          serialNumber: `${completedCount}/${prev.checklist.length} tareas`,
          internalNumber: 'CHECKLIST',
          newStatus:
            completedCount === prev.checklist.length
              ? 'Completo'
              : 'Parcial',
          newLocation: 'Cuartel',
          observations: notes || 'Ronda de checklist guardada en bitÃ¡cora',
          performedBy: actor,
          synced: !prev.cloudConfig.enabled,
        };

        const nextChecklist = resetAfterSave
          ? prev.checklist.map((t) => ({
              ...t,
              completed: false,
              observations: '',
            }))
          : prev.checklist;

        let nextOutbox = prev.outbox;
        if (prev.cloudConfig.enabled) {
          nextOutbox = enqueue(
            nextOutbox,
            'checklist_session',
            'upsert',
            session,
          );
          nextOutbox = enqueue(nextOutbox, 'history', 'upsert', entry);
          if (resetAfterSave) {
            for (const t of nextChecklist) {
              nextOutbox = enqueue(nextOutbox, 'checklist', 'upsert', t);
            }
          }
        }

        return {
          ...prev,
          checklist: nextChecklist,
          checklistSessions: [session, ...prev.checklistSessions],
          history: [entry, ...prev.history],
          outbox: nextOutbox,
        };
      });
    },
    [state.userProfile.name],
  );

  const updateUserProfile = useCallback((profile: UserProfile) => {
    setState((prev) => ({ ...prev, userProfile: profile }));
  }, []);

  const updateCloudConfig = useCallback((config: Partial<CloudConfig>) => {
    setState((prev) => ({
      ...prev,
      cloudConfig: { ...prev.cloudConfig, ...config },
    }));
  }, []);

  const importJsonBackup = useCallback((raw: string) => {
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!Array.isArray(parsed.equipment)) {
      throw new Error('El archivo JSON no contiene un inventario vÃ¡lido.');
    }
    setState((prev) => ({
      ...prev,
      equipment: parsed.equipment as EquipmentItem[],
      checklist: Array.isArray(parsed.checklist)
        ? (parsed.checklist as ChecklistTask[])
        : prev.checklist,
      checklistSessions: Array.isArray(parsed.checklistSessions)
        ? (parsed.checklistSessions as ChecklistSession[])
        : prev.checklistSessions,
      history: Array.isArray(parsed.history)
        ? (parsed.history as HistoryEntry[])
        : prev.history,
    }));
  }, []);

  const resetSeed = useCallback(async () => {
    const fresh = await resetToInitialSeed();
    setState(fresh);
  }, []);

  return (
    <EraContext.Provider
      value={{
        state,
        loaded,
        isOnline,
        syncing,
        syncError,
        isAdmin,
        requestAdminSignIn: requestAdminSignInAction,
        signOutAdmin: signOutAdminAction,
        updateEquipment,
        createEquipment,
        deleteEquipment,
        toggleChecklistTask,
        saveChecklistSession,
        updateUserProfile,
        updateCloudConfig,
        triggerSync,
        importJsonBackup,
        resetSeed,
      }}
    >
      {children}
    </EraContext.Provider>
  );
};

export function useEra(): EraContextValue {
  const ctx = useContext(EraContext);
  if (!ctx) {
    throw new Error('useEra must be used within EraProvider');
  }
  return ctx;
}
