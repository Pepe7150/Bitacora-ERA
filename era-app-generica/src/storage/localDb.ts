import initialSeed from '../data/initialSeed.json';
import type {
  AppState,
  ChecklistSession,
  ChecklistTask,
  EquipmentItem,
  HistoryEntry,
} from '../types';
import { normalizeChecklistTask } from '../utils/checklistMigrations';

const DB_NAME = 'bitacora-era-generica-db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'singleton';
const LS_FALLBACK_KEY = 'bitacora_era_generica_state_v1';

export function buildDefaultState(): AppState {
  return {
    equipment: initialSeed.equipment as EquipmentItem[],
    checklist: initialSeed.checklist as ChecklistTask[],
    checklistSessions: [],
    history: initialSeed.history as HistoryEntry[],
    userProfile: {
      name: '',
      role: 'Voluntario/a',
      company: 'Cuerpo de Bomberos',
    },
    cloudConfig: {
      supabaseUrl: import.meta.env.VITE_SUPABASE_URL ?? '',
      supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
      enabled: Boolean(
        import.meta.env.VITE_SUPABASE_URL &&
          import.meta.env.VITE_SUPABASE_ANON_KEY,
      ),
      lastSyncAt: null,
    },
    outbox: [],
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function normalizeLoadedState(raw: Partial<AppState> | null | undefined): AppState {
  const defaults = buildDefaultState();
  if (!raw) return defaults;
  return {
    equipment: Array.isArray(raw.equipment) && raw.equipment.length > 0 ? raw.equipment : defaults.equipment,
    checklist: (Array.isArray(raw.checklist) && raw.checklist.length > 0
      ? raw.checklist
      : defaults.checklist).map(normalizeChecklistTask),
    checklistSessions: Array.isArray(raw.checklistSessions)
      ? (raw.checklistSessions as ChecklistSession[])
      : [],
    history: Array.isArray(raw.history) ? raw.history : defaults.history,
    userProfile: { ...defaults.userProfile, ...(raw.userProfile ?? {}) },
    cloudConfig: { ...defaults.cloudConfig, ...(raw.cloudConfig ?? {}) },
    outbox: Array.isArray(raw.outbox) ? raw.outbox : [],
  };
}

export async function loadAppState(): Promise<AppState> {
  try {
    const db = await openDb();
    const loaded = await new Promise<Partial<AppState> | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve(req.result as Partial<AppState> | undefined);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (loaded) {
      return normalizeLoadedState(loaded);
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      return normalizeLoadedState(JSON.parse(raw) as Partial<AppState>);
    }
  } catch {
    // Ignore parse errors
  }

  return buildDefaultState();
}

export async function saveAppState(state: AppState): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Always mirror in localStorage as safety net
  }

  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Quota exceeded or unavailable
  }
}

export async function resetToInitialSeed(): Promise<AppState> {
  const defaults = buildDefaultState();
  await saveAppState(defaults);
  return defaults;
}



