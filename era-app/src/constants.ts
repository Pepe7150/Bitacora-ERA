import type { HarnessComponents } from './types';

export const EQUIPMENT_MODELS = [
  'MSA Firehawk M7',
  'MSA G1',
  'Scott X3 Pro',
] as const;

export const EQUIPMENT_LOCATIONS = [
  'SECCION ERA',
  'B-7 CABINA',
  'B-7 CORTINA',
  'RX-7 CABINA',
  'RX-7 CORTINA',
  'SIN UBICACION',
] as const;

export const EQUIPMENT_STATUSES = [
  'Operativo',
  'No Operativo',
  'Por Revisar',
] as const;

export const CHECKLIST_AREAS = [
  'Aseo y orden',
  'Bitácora',
  'Revisión de equipos',
  'Botellas de aire',
  'Control de inventario',
] as const;

export const HARNESS_COMPONENT_LABELS: {
  key: keyof HarnessComponents;
  label: string;
}[] = [
  { key: 'sello', label: 'Sello' },
  { key: 'pulmon', label: 'Pulmón' },
  { key: 'arnes', label: 'Arnés' },
  { key: 'bateria', label: 'Batería' },
  { key: 'otraFalla', label: 'Otra falla' },
];

export const DEFAULT_HARNESS_COMPONENTS: HarnessComponents = {
  sello: 'Operativo',
  pulmon: 'Operativo',
  arnes: 'Operativo',
  bateria: 'Operativo',
  otraFalla: 'Operativo',
};
