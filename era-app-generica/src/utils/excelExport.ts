import * as XLSX from 'xlsx';
import type { AppState, EquipmentItem } from '../types';
import { todayIso } from './eraHelpers';

export function exportWorkbookToXlsx(state: AppState): void {
  const wb = XLSX.utils.book_new();

  const cilindros = state.equipment.filter((e) => e.type === 'Cilindro');
  const arneses = state.equipment.filter((e) => e.type === 'ArnÃ©s');
  const cilOp = cilindros.filter((e) => e.status === 'Operativo').length;
  const arnOp = arneses.filter((e) => e.status === 'Operativo').length;
  const totalEq = state.equipment.length;
  const totalOp = cilOp + arnOp;

  const resumenRows = [
    ['Resumen Operativo â€” Equipos ERA', '', '', ''],
    ['Fecha de exportaciÃ³n', new Date().toLocaleString('es-CL'), '', ''],
    [],
    ['Tipo de Equipo', 'Total Unidades', 'Operativos', '% Operatividad'],
    [
      'Cilindros',
      cilindros.length,
      cilOp,
      cilindros.length ? `${Math.round((cilOp / cilindros.length) * 100)}%` : '0%',
    ],
    [
      'Arneses',
      arneses.length,
      arnOp,
      arneses.length ? `${Math.round((arnOp / arneses.length) * 100)}%` : '0%',
    ],
    [
      'Total ERA',
      totalEq,
      totalOp,
      totalEq ? `${Math.round((totalOp / totalEq) * 100)}%` : '0%',
    ],
  ];
  const wsResumen = XLSX.utils.aoa_to_sheet(resumenRows);
  XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen operativo');

  const cilRows = cilindros.map((c: EquipmentItem) => ({
    Modelo: c.model,
    'NÂ° de serie': c.serialNumber,
    'NÂ° interno': c.internalNumber,
    'UID NFC': (c.nfcUids ?? [])
      .map((uid) => uid.match(/.{1,2}/g)?.join(':') ?? uid)
      .join(', '),
    'Ultima Revision': c.lastInspection,
    'Prueba HidrostÃ¡tica': c.hydrostaticTest ?? '',
    Estado: c.status,
    Observaciones: c.observations,
    Ubicacion: c.location,
    'CÃ³digo de Barras': c.serialNumber ? `*${c.serialNumber.toUpperCase()}*` : '',
  }));
  const wsCil = XLSX.utils.json_to_sheet(cilRows);
  XLSX.utils.book_append_sheet(wb, wsCil, 'Cilindros');

  const arnRows = arneses.map((a: EquipmentItem) => ({
    Modelo: a.model,
    'NÂ° de serie': a.serialNumber,
    'NÂ° interno': a.internalNumber,
    'UID NFC': (a.nfcUids ?? [])
      .map((uid) => uid.match(/.{1,2}/g)?.join(':') ?? uid)
      .join(', '),
    'Ultima Revision': a.lastInspection,
    Sello: a.components?.sello ?? 'Operativo',
    'PulmÃ³n': a.components?.pulmon ?? 'Operativo',
    'ArnÃ©s': a.components?.arnes ?? 'Operativo',
    'BaterÃ­a': a.components?.bateria ?? 'Operativo',
    'Otra falla': a.components?.otraFalla ?? 'Operativo',
    Estado: a.status,
    Observaciones: a.observations,
    Ubicacion: a.location,
    'CÃ³digo de Barras': a.serialNumber ? `*${a.serialNumber.toUpperCase()}*` : '',
  }));
  const wsArn = XLSX.utils.json_to_sheet(arnRows);
  XLSX.utils.book_append_sheet(wb, wsArn, 'Arneses');

  const chkRows = state.checklist.map((t) => ({
    Ãrea: t.area,
    Tarea: t.task,
    Estado: t.completed ? 'Completada' : 'Pendiente',
    Observaciones: t.observations,
    'Fecha Ãºltima realizaciÃ³n': t.lastCompletedAt ?? '',
    'Realizado por': t.completedBy ?? '',
  }));
  const wsChk = XLSX.utils.json_to_sheet(chkRows);
  XLSX.utils.book_append_sheet(wb, wsChk, 'Checklist');

  const histRows = state.history.map((h) => ({
    Fecha: h.timestamp,
    AcciÃ³n: h.action,
    Tipo: h.equipmentType,
    'NÂ° de serie': h.serialNumber,
    'NÂ° interno': h.internalNumber,
    'Estado Nuevo': h.newStatus,
    'UbicaciÃ³n Nueva': h.newLocation,
    Observaciones: h.observations,
    Voluntario: h.performedBy,
  }));
  const wsHist = XLSX.utils.json_to_sheet(histRows);
  XLSX.utils.book_append_sheet(wb, wsHist, 'BitÃ¡cora');

  XLSX.writeFile(wb, `Bitacora_ERA_${todayIso()}.xlsx`);
}

export function exportBackupToJson(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Respaldo_Bitacora_ERA_${todayIso()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}


