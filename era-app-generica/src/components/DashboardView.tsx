import React, { useMemo } from 'react';
import {
  AlertTriangle,
  BatteryWarning,
  Clock,
  Flame,
  MapPin,
  QrCode,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { EQUIPMENT_LOCATIONS, EQUIPMENT_MODELS } from '../constants';
import { useEra } from '../context/EraContext';
import type { EquipmentItem } from '../types';
import {
  formatShortDate,
  getHarnessFaults,
  getHydrostaticStatus,
  hasHarnessStatusMismatch,
} from '../utils/eraHelpers';
import { StatusBadge, TypeBadge } from './StatusBadge';

interface DashboardViewProps {
  onOpenScanner: () => void;
  onFilterInventory: (filter: { location?: string; alertOnly?: boolean }) => void;
  onSelectEquipment: (item: EquipmentItem) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onOpenScanner,
  onFilterInventory,
  onSelectEquipment,
}) => {
  const { state } = useEra();

  const stats = useMemo(() => {
    const cilindros = state.equipment.filter((e) => e.type === 'Cilindro');
    const arneses = state.equipment.filter((e) => e.type === 'ArnÃ©s');
    const cilOp = cilindros.filter((e) => e.status === 'Operativo').length;
    const arnOp = arneses.filter((e) => e.status === 'Operativo').length;
    const total = state.equipment.length;
    const totalOp = cilOp + arnOp;

    const byLocation = EQUIPMENT_LOCATIONS.map((loc) => {
      const inLoc = state.equipment.filter((e) => e.location === loc);
      const cil = inLoc.filter((e) => e.type === 'Cilindro');
      const arn = inLoc.filter((e) => e.type === 'ArnÃ©s');
      return {
        location: loc,
        cilOp: cil.filter((e) => e.status === 'Operativo').length,
        cilTotal: cil.length,
        arnOp: arn.filter((e) => e.status === 'Operativo').length,
        arnTotal: arn.length,
        total: inLoc.length,
      };
    });

    const byModel = EQUIPMENT_MODELS.map((model) => {
      const items = state.equipment.filter((e) => e.model === model);
      const op = items.filter((e) => e.status === 'Operativo').length;
      return {
        model,
        op,
        total: items.length,
        pct: items.length ? Math.round((op / items.length) * 100) : 0,
      };
    });

    const noHydro = cilindros.filter(
      (c) => getHydrostaticStatus(c.hydrostaticTest).state !== 'ok',
    );
    const noInternal = state.equipment.filter(
      (e) => !e.internalNumber.trim(),
    );
    const batteryFaults = arneses.filter(
      (a) => a.components?.bateria === 'No Operativo',
    );
    const mechanicalFaults = arneses.filter((a) => {
      const f = getHarnessFaults(a.components).filter((x) => x !== 'BaterÃ­a');
      return f.length > 0;
    });
    const mismatches = arneses.filter(hasHarnessStatusMismatch);

    const oldest = [...state.equipment]
      .sort((a, b) =>
        (a.lastInspection || '0000-00-00').localeCompare(
          b.lastInspection || '0000-00-00',
        ),
      )
      .slice(0, 8);

    const checklistDone = state.checklist.filter((t) => t.completed).length;

    return {
      cilindrosCount: cilindros.length,
      cilOp,
      arnesesCount: arneses.length,
      arnOp,
      total,
      totalOp,
      pctTotal: total ? Math.round((totalOp / total) * 100) : 0,
      pctCil: cilindros.length
        ? Math.round((cilOp / cilindros.length) * 100)
        : 0,
      pctArn: arneses.length ? Math.round((arnOp / arneses.length) * 100) : 0,
      byLocation,
      byModel,
      noHydroCount: noHydro.length,
      noInternalCount: noInternal.length,
      batteryFaultsCount: batteryFaults.length,
      mechanicalFaultsCount: mechanicalFaults.length,
      mismatchesCount: mismatches.length,
      oldest,
      checklistDone,
      checklistTotal: state.checklist.length,
    };
  }, [state.equipment, state.checklist]);

  return (
    <div className="space-y-5 pb-6">
      {/* Banner AcciÃ³n RÃ¡pida */}
      <div className="rounded-2xl bg-gradient-to-br from-[#083148] via-[#124c61] to-[#083148] p-4 shadow-lg ring-1 ring-[#f08312]/30">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#f08312]">
              <Flame className="h-3 w-3" /> Equipos ERA Operativa
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-white">
              {stats.pctTotal}% Operatividad
            </h2>
            <p className="text-xs text-slate-100/90">
              {stats.totalOp} de {stats.total} equipos listos para servicio â€¢
              Checklist {stats.checklistDone}/{stats.checklistTotal}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenScanner}
            className="flex shrink-0 flex-col items-center justify-center gap-1 rounded-2xl bg-[#f08312] px-4 py-3 text-xs font-extrabold text-[#083148] shadow-md transition active:scale-95"
          >
            <QrCode className="h-6 w-6" />
            Escanear
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-black/25 p-3 backdrop-blur-xs">
            <div className="text-[11px] font-semibold uppercase text-slate-200/80">
              Cilindros
            </div>
            <div className="mt-0.5 flex items-baseline justify-between">
              <span className="text-xl font-extrabold text-white">
                {stats.cilOp}/{stats.cilindrosCount}
              </span>
              <span className="text-xs font-bold text-emerald-300">
                {stats.pctCil}%
              </span>
            </div>
          </div>
          <div className="rounded-xl bg-black/25 p-3 backdrop-blur-xs">
            <div className="text-[11px] font-semibold uppercase text-slate-200/80">
              Arneses
            </div>
            <div className="mt-0.5 flex items-baseline justify-between">
              <span className="text-xl font-extrabold text-white">
                {stats.arnOp}/{stats.arnesesCount}
              </span>
              <span className="text-xs font-bold text-amber-300">
                {stats.pctArn}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Alertas de Mantenimiento */}
      <section>
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-slate-300">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            Alertas de Mantenimiento
          </h3>
          <button
            type="button"
            onClick={() => onFilterInventory({ alertOnly: true })}
            className="text-xs font-semibold text-red-400 hover:text-red-300"
          >
            Ver afectados â†’
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onFilterInventory({ alertOnly: true })}
            className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3 text-left transition hover:border-amber-500/40"
          >
            <div className="rounded-xl bg-amber-500/15 p-2.5 text-amber-400">
              <BatteryWarning className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-white">
                {stats.batteryFaultsCount}
              </div>
              <div className="text-[11px] leading-tight text-slate-400">
                Arneses falla baterÃ­a
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onFilterInventory({ alertOnly: true })}
            className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3 text-left transition hover:border-red-500/40"
          >
            <div className="rounded-xl bg-red-500/15 p-2.5 text-red-400">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-white">
                {stats.mechanicalFaultsCount}
              </div>
              <div className="text-[11px] leading-tight text-slate-400">
                Falla sello / pulmÃ³n / arnÃ©s
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onFilterInventory({ alertOnly: true })}
            className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3 text-left transition hover:border-sky-500/40"
          >
            <div className="rounded-xl bg-sky-500/15 p-2.5 text-sky-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-white">
                {stats.noHydroCount}
              </div>
              <div className="text-[11px] leading-tight text-slate-400">
                Cilindros PH vencida / s/p
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onFilterInventory({ alertOnly: true })}
            className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3 text-left transition hover:border-slate-700"
          >
            <div className="rounded-xl bg-slate-800 p-2.5 text-slate-300">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <div className="text-lg font-extrabold text-white">
                {stats.noInternalCount}
              </div>
              <div className="text-[11px] leading-tight text-slate-400">
                Equipos sin NÂ° interno
              </div>
            </div>
          </button>
        </div>

        {stats.mismatchesCount > 0 && (
          <div className="mt-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            <strong>{stats.mismatchesCount} arnÃ©s(es)</strong> figuran como{' '}
            <em>Operativo</em> pese a tener falla registrada en sus componentes
            (ej. baterÃ­a).
          </div>
        )}
      </section>

      {/* DistribuciÃ³n por Carro / UbicaciÃ³n */}
      <section>
        <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-slate-300">
          <MapPin className="h-4 w-4 text-sky-400" />
          DistribuciÃ³n por UbicaciÃ³n
        </h3>
        <div className="space-y-2">
          {stats.byLocation
            .filter((l) => l.total > 0)
            .map((loc) => (
              <button
                key={loc.location}
                type="button"
                onClick={() => onFilterInventory({ location: loc.location })}
                className="flex w-full items-center justify-between rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-left transition hover:border-slate-700 active:scale-[0.99]"
              >
                <div>
                  <div className="text-sm font-bold text-white">
                    {loc.location}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-400">
                    Cilindros: {loc.cilOp}/{loc.cilTotal} op â€¢ Arneses:{' '}
                    {loc.arnOp}/{loc.arnTotal} op
                  </div>
                </div>
                <span className="rounded-xl bg-slate-800 px-3 py-1 text-xs font-bold text-slate-200">
                  {loc.total}
                </span>
              </button>
            ))}
        </div>
      </section>

      {/* Resumen por Modelo */}
      <section>
        <h3 className="mb-2.5 text-sm font-bold uppercase tracking-wider text-slate-300">
          Operatividad por Modelo
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {stats.byModel.map((m) => (
            <div
              key={m.model}
              className="rounded-2xl border border-slate-800 bg-slate-900 p-3"
            >
              <div className="truncate text-[11px] font-semibold text-slate-400">
                {m.model}
              </div>
              <div className="mt-1 text-lg font-extrabold text-white">
                {m.pct}%
              </div>
              <div className="text-[11px] text-slate-400">
                {m.op}/{m.total} op.
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Prioridad RevisiÃ³n MÃ¡s Antigua */}
      <section>
        <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-slate-300">
          <Clock className="h-4 w-4 text-red-400" />
          RevisiÃ³n MÃ¡s Antigua (Prioridad)
        </h3>
        <div className="space-y-2">
          {stats.oldest.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectEquipment(item)}
              className="flex w-full items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900 px-3.5 py-2.5 text-left transition hover:border-slate-700"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <TypeBadge type={item.type} />
                  <span className="truncate text-sm font-bold text-white">
                    {item.internalNumber || item.serialNumber || item.model}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-xs text-slate-400">
                  {item.model} â€¢ {item.location} â€¢ Rev:{' '}
                  {formatShortDate(item.lastInspection)}
                </div>
              </div>
              <StatusBadge status={item.status} />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};


