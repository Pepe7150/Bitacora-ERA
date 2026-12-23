import { describe, expect, it } from 'vitest';
import initialSeed from '../data/initialSeed.json';
import type { EquipmentItem } from '../types';
import {
  findEquipmentByCode,
  getHarnessFaults,
  getHydrostaticStatus,
  hasHarnessStatusMismatch,
  normalizeCode,
  normalizeSupabaseUrl,
} from './eraHelpers';

describe('eraHelpers', () => {
  it('normaliza cÃ³digos Code 39 con asteriscos y espacios', () => {
    expect(normalizeCode('*laf 347635 ts*')).toBe('LAF347635TS');
    expect(normalizeCode(' ok286118 ')).toBe('OK286118');
  });

  it('encuentra cilindros y arneses en un flujo unificado por serie o NÂ° interno', () => {
    const items = initialSeed.equipment as EquipmentItem[];
    expect(findEquipmentByCode(items, '*ACT23549*')?.internalNumber).toBe(
      'BM-01',
    );
    expect(findEquipmentByCode(items, 'am-16')?.model).toBe('MSA Firehawk M7');
    expect(findEquipmentByCode(items, 'LAF269832TS')?.internalNumber).toBe(
      'AM-09',
    );
    expect(findEquipmentByCode(items, 'NO-EXISTE')).toBeUndefined();
  });

  it('evalÃºa correctamente la vigencia de prueba hidrostÃ¡tica (5 aÃ±os)', () => {
    const ref = new Date('2026-12-18T00:00:00');
    expect(getHydrostaticStatus('SIN PRUEBA', ref).state).toBe('missing');
    expect(getHydrostaticStatus('', ref).state).toBe('missing');
    expect(getHydrostaticStatus('2020-01-01', ref).state).toBe('expired');
    expect(getHydrostaticStatus('2023-05-01', ref).state).toBe('ok');
    expect(getHydrostaticStatus('XX/23', ref).state).toBe('warning');
  });

  it('detecta fallas de componentes y discrepancias en arneses', () => {
    const faults = getHarnessFaults({
      sello: 'Operativo',
      pulmon: 'No Operativo',
      arnes: 'Operativo',
      bateria: 'No Operativo',
      otraFalla: 'Operativo',
    });
    expect(faults).toEqual(['PulmÃ³n', 'BaterÃ­a']);

    const mismatchItem: EquipmentItem = {
      id: 'arn-test',
      type: 'ArnÃ©s',
      model: 'Scott X3 Pro',
      serialNumber: '40151599',
      internalNumber: '',
      lastInspection: '2026-12-12',
      status: 'Operativo',
      observations: '',
      location: 'Carro 2',
      components: {
        sello: 'Operativo',
        pulmon: 'Operativo',
        arnes: 'Operativo',
        bateria: 'No Operativo',
        otraFalla: 'Operativo',
      },
    };
    expect(hasHarnessStatusMismatch(mismatchItem)).toBe(true);
  });

  it('contiene la semilla completa del Excel (66 cilindros, 43 arneses, 16 tareas)', () => {
    const items = initialSeed.equipment as EquipmentItem[];
    expect(items.filter((e) => e.type === 'Cilindro')).toHaveLength(66);
    expect(items.filter((e) => e.type === 'ArnÃ©s')).toHaveLength(43);
    expect(initialSeed.checklist).toHaveLength(16);
  });

  it('limpia rutas /rest/v1 de la URL de Supabase', () => {
    expect(
      normalizeSupabaseUrl('https://yaqpfukpgbsmxedcxwpe.supabase.co/rest/v1/'),
    ).toBe('https://yaqpfukpgbsmxedcxwpe.supabase.co');
    expect(
      normalizeSupabaseUrl('https://yaqpfukpgbsmxedcxwpe.supabase.co/'),
    ).toBe('https://yaqpfukpgbsmxedcxwpe.supabase.co');
  });
});
