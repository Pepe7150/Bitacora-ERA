import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Filter,
  Plus,
  Printer,
  Search,
  X,
} from 'lucide-react';
import { EQUIPMENT_LOCATIONS } from '../constants';
import { useEra } from '../context/EraContext';
import type { EquipmentItem } from '../types';
import {
  formatShortDate,
  getHarnessFaults,
  getHydrostaticStatus,
  hasHarnessStatusMismatch,
  normalizeCode,
} from '../utils/eraHelpers';
import { BarcodeSvg } from './BarcodeSvg';
import { StatusBadge, TypeBadge } from './StatusBadge';

interface InventoryViewProps {
  initialLocationFilter?: string;
  initialAlertOnly?: boolean;
  onSelectEquipment: (item: EquipmentItem) => void;
  onCreateEquipment: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  initialLocationFilter = 'ALL',
  initialAlertOnly = false,
  onSelectEquipment,
  onCreateEquipment,
}) => {
  const { state } = useEra();
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'Cilindro' | 'Arnés'>(
    'ALL',
  );
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [locationFilter, setLocationFilter] = useState<string>(
    initialLocationFilter,
  );
  const [alertOnly, setAlertOnly] = useState<boolean>(initialAlertOnly);
  const [showFilters, setShowFilters] = useState(
    initialLocationFilter !== 'ALL' || initialAlertOnly,
  );
  const [showLabelsModal, setShowLabelsModal] = useState(false);

  const hasAlert = (item: EquipmentItem): boolean => {
    if (!item.internalNumber.trim()) return true;
    if (item.status === 'No Operativo' || item.status === 'Por Revisar') {
      return true;
    }
    if (item.type === 'Cilindro') {
      return getHydrostaticStatus(item.hydrostaticTest).state !== 'ok';
    }
    return (
      getHarnessFaults(item.components).length > 0 ||
      hasHarnessStatusMismatch(item)
    );
  };

  const filtered = useMemo(() => {
    const q = normalizeCode(search);
    const qLower = search.trim().toLowerCase();

    return state.equipment.filter((item) => {
      if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (locationFilter !== 'ALL' && item.location !== locationFilter)
        return false;
      if (alertOnly && !hasAlert(item)) return false;

      if (q) {
        const matchNorm =
          normalizeCode(item.serialNumber).includes(q) ||
          normalizeCode(item.internalNumber).includes(q);
        const matchText =
          item.model.toLowerCase().includes(qLower) ||
          item.observations.toLowerCase().includes(qLower) ||
          item.location.toLowerCase().includes(qLower);
        if (!matchNorm && !matchText) return false;
      }
      return true;
    });
  }, [
    state.equipment,
    search,
    typeFilter,
    statusFilter,
    locationFilter,
    alertOnly,
  ]);

  const printableLabels = useMemo(
    () => filtered.filter((e) => e.serialNumber.trim() !== ''),
    [filtered],
  );

  return (
    <div className="space-y-3.5 pb-6">
      {/* Barra de búsqueda y acciones */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar serie, N° interno (BM-01), modelo..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2.5 pr-3 pl-9 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-hidden"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className={`rounded-xl border p-2.5 transition ${
            showFilters || locationFilter !== 'ALL' || alertOnly
              ? 'border-red-500/50 bg-red-500/15 text-red-300'
              : 'border-slate-800 bg-slate-900 text-slate-300'
          }`}
          aria-label="Filtros"
        >
          <Filter className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setShowLabelsModal(true)}
          className="rounded-xl border border-slate-800 bg-slate-900 p-2.5 text-slate-300 hover:text-white"
          title="Imprimir Etiquetas"
          aria-label="Imprimir Etiquetas"
        >
          <Printer className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={onCreateEquipment}
          className="inline-flex items-center gap-1 rounded-xl bg-red-600 px-3 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-red-500"
        >
          <Plus className="h-4 w-4" />
          Nuevo
        </button>
      </div>

      {/* Tabs Tipo */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-900 p-1 ring-1 ring-slate-800">
        {(['ALL', 'Cilindro', 'Arnés'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              typeFilter === t
                ? 'bg-slate-800 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t === 'ALL'
              ? `Todos (${state.equipment.length})`
              : t === 'Cilindro'
                ? `Cilindros (${state.equipment.filter((e) => e.type === 'Cilindro').length})`
                : `Arneses (${state.equipment.filter((e) => e.type === 'Arnés').length})`}
          </button>
        ))}
      </div>

      {/* Panel Filtros */}
      {showFilters && (
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-3.5">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
                Estado
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
              >
                <option value="ALL">Todos los estados</option>
                <option value="Operativo">Operativo</option>
                <option value="No Operativo">No Operativo</option>
                <option value="Por Revisar">Por Revisar</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-slate-400">
                Ubicación
              </label>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
              >
                <option value="ALL">Todas las ubicaciones</option>
                {EQUIPMENT_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-200">
              <input
                type="checkbox"
                checked={alertOnly}
                onChange={(e) => setAlertOnly(e.target.checked)}
                className="h-4 w-4 rounded accent-red-600"
              />
              Solo con alertas (fallas, sin PH o sin N° interno)
            </label>

            <button
              type="button"
              onClick={() => {
                setStatusFilter('ALL');
                setLocationFilter('ALL');
                setAlertOnly(false);
                setSearch('');
              }}
              className="text-xs font-semibold text-red-400"
            >
              Limpiar
            </button>
          </div>
        </div>
      )}

      {/* Contador */}
      <div className="flex items-center justify-between px-1 text-xs text-slate-400">
        <span>Mostrando {filtered.length} equipo(s)</span>
        {locationFilter !== 'ALL' && (
          <span className="rounded-md bg-sky-500/15 px-2 py-0.5 font-semibold text-sky-300">
            {locationFilter}
          </span>
        )}
      </div>

      {/* Lista */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 py-10 text-center text-sm text-slate-400">
            No se encontraron equipos con los filtros actuales.
          </div>
        ) : (
          filtered.map((item) => {
            const faults =
              item.type === 'Arnés' ? getHarnessFaults(item.components) : [];
            const hydro =
              item.type === 'Cilindro'
                ? getHydrostaticStatus(item.hydrostaticTest)
                : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectEquipment(item)}
                className="w-full rounded-2xl border border-slate-800 bg-slate-900 p-3.5 text-left transition hover:border-slate-700 active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <TypeBadge type={item.type} />
                      <span className="text-sm font-extrabold text-white">
                        {item.internalNumber || 'Sin N° Int.'}
                      </span>
                      <span className="text-xs text-slate-400">
                        • {item.model}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400">
                      <span>
                        Serie:{' '}
                        <strong className="font-mono text-slate-200">
                          {item.serialNumber || '—'}
                        </strong>
                      </span>
                      <span>
                        Ubic:{' '}
                        <strong className="text-sky-300">{item.location}</strong>
                      </span>
                      <span>Rev: {formatShortDate(item.lastInspection)}</span>
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                </div>

                {/* Detalles rápidos de alertas / observaciones */}
                {(faults.length > 0 ||
                  (hydro && hydro.state !== 'ok') ||
                  item.observations) && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2 text-[11px]">
                    {faults.map((f) => (
                      <span
                        key={f}
                        className="inline-flex items-center gap-1 rounded-md bg-red-500/15 px-2 py-0.5 font-semibold text-red-300"
                      >
                        <AlertTriangle className="h-3 w-3" />
                        Falla {f}
                      </span>
                    ))}
                    {hydro && hydro.state !== 'ok' && (
                      <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                        {hydro.label}
                      </span>
                    )}
                    {item.observations && (
                      <span className="truncate text-slate-300">
                        “{item.observations}”
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Modal Etiquetas Imprimibles */}
      {showLabelsModal && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-950">
          <div className="no-print flex items-center justify-between border-b border-slate-800 bg-slate-900 px-4 py-3">
            <div>
              <h3 className="text-base font-bold text-white">
                Etiquetas Code 39 ({printableLabels.length})
              </h3>
              <p className="text-xs text-slate-400">
                Listas para imprimir desde el navegador o guardar como PDF
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white"
              >
                <Printer className="h-4 w-4" />
                Imprimir
              </button>
              <button
                type="button"
                onClick={() => setShowLabelsModal(false)}
                className="rounded-xl bg-slate-800 p-2 text-slate-300"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {printableLabels.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col items-center rounded-xl border border-slate-300 bg-white p-2.5 text-center text-black"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    {item.type} • {item.model}
                  </div>
                  <div className="text-xs font-extrabold">
                    {item.internalNumber || '(Sin N° Int.)'} — {item.location}
                  </div>
                  <div className="mt-1">
                    <BarcodeSvg
                      value={item.serialNumber}
                      format="CODE39"
                      height={36}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
