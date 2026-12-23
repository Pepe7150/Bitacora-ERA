import { HARNESS_COMPONENT_LABELS } from '../constants';
import type { EquipmentItem, HarnessComponents } from '../types';

/**
 * Normaliza códigos de barras / números de serie eliminando asteriscos Code 39,
 * espacios internos y pasando a mayúsculas (misma lógica que Escáner Rápido en Sheets).
 */
export function normalizeCode(raw: string): string {
  return raw.replace(/\*/g, '').replace(/\s+/g, '').trim().toUpperCase();
}

/** Normaliza un UID NFC eliminando separadores de presentación. */
export function normalizeNfcUid(raw: string): string {
  return raw.replace(/[^a-f\d]/gi, '').toUpperCase();
}

/**
 * Busca un equipo por código de barras escaneado, N° de serie o N° interno.
 */
export function findEquipmentByCode(
  items: EquipmentItem[],
  query: string,
): EquipmentItem | undefined {
  const norm = normalizeCode(query);
  if (!norm) return undefined;

  return items.find((item) => {
    const serialNorm = normalizeCode(item.serialNumber);
    const internalNorm = normalizeCode(item.internalNumber);
    const nfcMatch = (item.nfcUids ?? []).some(
      (uid) => normalizeNfcUid(uid) === normalizeNfcUid(query),
    );
    return (
      (serialNorm !== '' && serialNorm === norm) ||
      (internalNorm !== '' && internalNorm === norm) ||
      (normalizeNfcUid(query) !== '' && nfcMatch)
    );
  });
}

/**
 * Evalúa si un cilindro tiene su Prueba Hidrostática vencida (> 5 años),
 * faltante o ilegible/parcial.
 */
export function getHydrostaticStatus(
  value?: string,
  referenceDate = new Date(),
): {
  state: 'ok' | 'expired' | 'missing' | 'warning';
  label: string;
} {
  const trimmed = (value ?? '').trim();
  if (!trimmed || trimmed.toUpperCase() === 'SIN PRUEBA') {
    return { state: 'missing', label: 'Sin prueba hidrostática' };
  }

  // ISO date YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const testDate = new Date(`${trimmed}T00:00:00`);
    if (!Number.isNaN(testDate.getTime())) {
      const fiveYearsLater = new Date(testDate);
      fiveYearsLater.setFullYear(fiveYearsLater.getFullYear() + 5);
      if (fiveYearsLater < referenceDate) {
        return { state: 'expired', label: `PH vencida (${trimmed})` };
      }
      return { state: 'ok', label: `PH vigente (${trimmed})` };
    }
  }

  return { state: 'warning', label: `PH por verificar (${trimmed})` };
}

/**
 * Devuelve la lista de componentes con falla en un arnés.
 */
export function getHarnessFaults(components?: HarnessComponents): string[] {
  if (!components) return [];
  return HARNESS_COMPONENT_LABELS.filter(
    ({ key }) => components[key] === 'No Operativo',
  ).map(({ label }) => label);
}

/**
 * Detecta si hay inconsistencia entre fallas de componentes y estado Operativo.
 */
export function hasHarnessStatusMismatch(item: EquipmentItem): boolean {
  if (item.type !== 'Arnés') return false;
  const faults = getHarnessFaults(item.components);
  return faults.length > 0 && item.status === 'Operativo';
}

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  if (/^\d{4}-\d{2}-\d{2}/.test(iso)) {
    const [y, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }
  return iso;
}

export function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.origin;
  } catch {
    return trimmed.replace(/\/rest\/v1$/i, '');
  }
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
