export type EquipmentType = 'Cilindro' | 'Arnés';

export type EquipmentStatus = 'Operativo' | 'No Operativo' | 'Por Revisar';

export type ComponentStatus = 'Operativo' | 'No Operativo';

export interface HarnessComponents {
  sello: ComponentStatus;
  pulmon: ComponentStatus;
  arnes: ComponentStatus;
  bateria: ComponentStatus;
  otraFalla: ComponentStatus;
}

export interface EquipmentItem {
  id: string;
  type: EquipmentType;
  model: string;
  serialNumber: string;
  internalNumber: string;
  nfcUids?: string[];
  lastInspection: string;
  hydrostaticTest?: string;
  status: EquipmentStatus;
  observations: string;
  location: string;
  components?: HarnessComponents;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ChecklistTask {
  id: string;
  area: string;
  task: string;
  completed: boolean;
  observations: string;
  lastCompletedAt: string | null;
  completedBy: string | null;
}

export interface ChecklistSession {
  id: string;
  timestamp: string;
  performedBy: string;
  completedCount: number;
  totalCount: number;
  notes: string;
  tasks: ChecklistTask[];
}

export interface HistoryEntry {
  id: string;
  timestamp: string;
  action: 'Escaner' | 'Edicion' | 'Alta' | 'Checklist' | 'NFC';
  equipmentId: string | null;
  equipmentType: string;
  serialNumber: string;
  internalNumber: string;
  previousStatus?: string;
  newStatus: string;
  previousLocation?: string;
  newLocation: string;
  observations: string;
  performedBy: string;
  synced?: boolean;
}

export interface UserProfile {
  name: string;
  role: string;
  company: string;
}

export interface CloudConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  enabled: boolean;
  lastSyncAt: string | null;
}

export interface SyncOutboxItem {
  id: string;
  entity: 'equipment' | 'checklist' | 'history' | 'checklist_session';
  operation: 'upsert' | 'delete';
  payload: unknown;
  createdAt: string;
}

export interface AppState {
  equipment: EquipmentItem[];
  checklist: ChecklistTask[];
  checklistSessions: ChecklistSession[];
  history: HistoryEntry[];
  userProfile: UserProfile;
  cloudConfig: CloudConfig;
  outbox: SyncOutboxItem[];
}
