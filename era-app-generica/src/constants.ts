import type { HarnessComponents } from './types';

export const EQUIPMENT_MODELS = [
  'MSA Firehawk M7',
  'MSA G1',
  'Scott X3 Pro',
] as const;

export const EQUIPMENT_LOCATIONS = [
  'Cuartel',
  'Carro 1',
  'Carro 2',
  'Sin ubicacion',
] as const;

export const EQUIPMENT_STATUSES = [
  'Operativo',
  'No Operativo',
  'Por Revisar',
] as const;

export const CHECKLIST_AREAS = [
  'Aseo y orden',
  'BitÃ¡cora',
  'RevisiÃ³n de equipos',
  'Botellas de aire',
  'Control de inventario',
] as const;

export const HARNESS_COMPONENT_LABELS: {
  key: keyof HarnessComponents;
  label: string;
}[] = [
  { key: 'sello', label: 'Sello' },
  { key: 'pulmon', label: 'PulmÃ³n' },
  { key: 'arnes', label: 'ArnÃ©s' },
  { key: 'bateria', label: 'BaterÃ­a' },
  { key: 'otraFalla', label: 'Otra falla' },
];

export const DEFAULT_HARNESS_COMPONENTS: HarnessComponents = {
  sello: 'Operativo',
  pulmon: 'Operativo',
  arnes: 'Operativo',
  bateria: 'Operativo',
  otraFalla: 'Operativo',
};

