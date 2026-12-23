import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Printer,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_HARNESS_COMPONENTS,
  EQUIPMENT_LOCATIONS,
  EQUIPMENT_MODELS,
  EQUIPMENT_STATUSES,
  HARNESS_COMPONENT_LABELS,
} from '../constants';
import type {
  ComponentStatus,
  EquipmentItem,
  EquipmentStatus,
  EquipmentType,
  HarnessComponents,
} from '../types';
import {
  getHarnessFaults,
  getHydrostaticStatus,
  todayIso,
} from '../utils/eraHelpers';
import { BarcodeSvg } from './BarcodeSvg';

interface EquipmentFormModalProps {
  item: EquipmentItem | null;
  initialSerial?: string;
  onClose: () => void;
  onSave: (
    data: EquipmentItem | Omit<EquipmentItem, 'id' | 'updatedAt' | 'updatedBy'>,
  ) => void;
  onDelete?: (id: string) => void;
  canEditPermanentFields?: boolean;
  canDelete?: boolean;
}

export const EquipmentFormModal: React.FC<EquipmentFormModalProps> = ({
  item,
  initialSerial = '',
  onClose,
  onSave,
  onDelete,
  canEditPermanentFields = false,
  canDelete = false,
}) => {
  const isNew = item === null;

  const [type, setType] = useState<EquipmentType>(item?.type ?? 'Cilindro');
  const [model, setModel] = useState<string>(item?.model ?? EQUIPMENT_MODELS[0]);
  const [serialNumber, setSerialNumber] = useState<string>(
    item?.serialNumber ?? initialSerial,
  );
  const [internalNumber, setInternalNumber] = useState<string>(
    item?.internalNumber ?? '',
  );
  const [location, setLocation] = useState<string>(
    item?.location ?? 'Cuartel',
  );
  const [status, setStatus] = useState<EquipmentStatus>(
    item?.status ?? 'Operativo',
  );
  const [lastInspection, setLastInspection] = useState<string>(
    item?.lastInspection ?? todayIso(),
  );
  const [hydrostaticTest, setHydrostaticTest] = useState<string>(
    item?.hydrostaticTest ?? '',
  );
  const [observations, setObservations] = useState<string>(
    item?.observations ?? '',
  );
  const [components, setComponents] = useState<HarnessComponents>(
    item?.components ?? { ...DEFAULT_HARNESS_COMPONENTS },
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const faults = type === 'ArnÃ©s' ? getHarnessFaults(components) : [];
  const hydroStatus =
    type === 'Cilindro' ? getHydrostaticStatus(hydrostaticTest) : null;

  const handleToggleComponent = (
    key: keyof HarnessComponents,
    nextVal: ComponentStatus,
  ) => {
    const nextComponents = { ...components, [key]: nextVal };
    setComponents(nextComponents);

    const nextFaults = getHarnessFaults(nextComponents);
    if (nextFaults.length > 0 && status === 'Operativo') {
      setStatus('No Operativo');
    } else if (nextFaults.length === 0 && status === 'No Operativo') {
      setStatus('Operativo');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      type,
      model,
      serialNumber: serialNumber.trim(),
      internalNumber: internalNumber.trim(),
      location,
      status,
      lastInspection: lastInspection || todayIso(),
      hydrostaticTest: type === 'Cilindro' ? hydrostaticTest.trim() : undefined,
      observations: observations.trim(),
      components: type === 'ArnÃ©s' ? components : undefined,
    };

    if (item) {
      onSave({ ...item, ...payload });
    } else {
      onSave(payload);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-slate-900 ring-1 ring-slate-800 sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {isNew
                ? 'Registrar Nuevo Equipo ERA'
                : `${item.internalNumber || item.serialNumber || item.model}`}
            </h2>
            <p className="text-xs text-slate-400">
              {isNew
                ? 'Completa la ficha tÃ©cnica para el inventario'
                : `${item.type} â€¢ ${item.model}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4"
        >
          {/* Tipo */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Tipo de Equipo
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['Cilindro', 'ArnÃ©s'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={!isNew && !canEditPermanentFields}
                  onClick={() => setType(t)}
                  className={`rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                    type === t
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  } ${!isNew && !canEditPermanentFields ? 'cursor-not-allowed opacity-75' : ''}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Modelo */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Modelo
            </label>
            <div className="grid grid-cols-3 gap-2">
              {EQUIPMENT_MODELS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={!isNew && !canEditPermanentFields}
                  onClick={() => setModel(m)}
                  className={`rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                    model === m
                      ? 'bg-slate-100 text-slate-950'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  } ${!isNew && !canEditPermanentFields ? 'cursor-not-allowed opacity-60' : ''}`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Serie e Interno */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">
                NÂ° de Serie (CÃ³digo Barras)
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                disabled={!isNew && !canEditPermanentFields}
                placeholder="Ej: ACT23549"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-60"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">
                NÂ° Interno
              </label>
              <input
                type="text"
                value={internalNumber}
                onChange={(e) => setInternalNumber(e.target.value)}
                placeholder={type === 'Cilindro' ? 'Ej: BM-01' : 'Ej: AM-06'}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-hidden"
              />
            </div>
          </div>
          {!isNew && !canEditPermanentFields && (
            <p className="-mt-2 text-[11px] text-amber-300">
              El tipo, modelo y nÃºmero de serie solo los puede corregir la cuenta administradora.
            </p>
          )}

          {/* Estado General */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Estado General
            </label>
            <div className="grid grid-cols-3 gap-2">
              {EQUIPMENT_STATUSES.map((st) => {
                const active = status === st;
                const activeStyle =
                  st === 'Operativo'
                    ? 'bg-emerald-600 text-white'
                    : st === 'No Operativo'
                      ? 'bg-red-600 text-white'
                      : 'bg-amber-600 text-white';
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`rounded-xl px-2 py-2.5 text-xs font-bold transition ${
                      active
                        ? activeStyle
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>
          </div>

          {/* UbicaciÃ³n */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              UbicaciÃ³n Actual
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {EQUIPMENT_LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocation(loc)}
                  className={`rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                    location === loc
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>

          {/* EspecÃ­fico Cilindro: Prueba HidrostÃ¡tica */}
          {type === 'Cilindro' && (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Prueba HidrostÃ¡tica (PH)
                </label>
                {hydroStatus && (
                  <span
                    className={`text-[11px] font-semibold ${
                      hydroStatus.state === 'ok'
                        ? 'text-emerald-400'
                        : hydroStatus.state === 'expired'
                          ? 'text-red-400'
                          : 'text-amber-400'
                    }`}
                  >
                    {hydroStatus.label}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="date"
                  value={
                    /^\d{4}-\d{2}-\d{2}$/.test(hydrostaticTest)
                      ? hydrostaticTest
                      : ''
                  }
                  onChange={(e) => setHydrostaticTest(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-red-500 focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={() => setHydrostaticTest('SIN PRUEBA')}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    hydrostaticTest === 'SIN PRUEBA'
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  SIN PRUEBA
                </button>
              </div>
              {hydrostaticTest &&
                !/^\d{4}-\d{2}-\d{2}$/.test(hydrostaticTest) &&
                hydrostaticTest !== 'SIN PRUEBA' && (
                  <p className="mt-1.5 text-xs text-slate-400">
                    Valor actual: <strong className="text-slate-200">{hydrostaticTest}</strong>
                  </p>
                )}
            </div>
          )}

          {/* EspecÃ­fico ArnÃ©s: Componentes */}
          {type === 'ArnÃ©s' && (
            <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  InspecciÃ³n de Componentes
                </span>
                {faults.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {faults.length} falla(s)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Todo OK
                  </span>
                )}
              </div>

              <div className="space-y-2">
                {HARNESS_COMPONENT_LABELS.map(({ key, label }) => {
                  const val = components[key];
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between rounded-xl bg-slate-900 px-3 py-2"
                    >
                      <span className="text-sm font-medium text-slate-200">
                        {label}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleComponent(key, 'Operativo')}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                            val === 'Operativo'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          OK
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleComponent(key, 'No Operativo')
                          }
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                            val === 'No Operativo'
                              ? 'bg-red-600 text-white'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          Falla
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {faults.length > 0 && status === 'Operativo' && (
                <div className="mt-2.5 rounded-xl bg-amber-500/15 p-2.5 text-xs text-amber-300 ring-1 ring-amber-500/30">
                  AtenciÃ³n: marcaste falla en {faults.join(', ')}, pero el estado general sigue en <strong>Operativo</strong>.
                </div>
              )}
            </div>
          )}

          {/* Ãšltima RevisiÃ³n y Observaciones */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">
                Ãšltima RevisiÃ³n
              </label>
              <input
                type="date"
                value={lastInspection}
                onChange={(e) => setLastInspection(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-red-500 focus:outline-hidden"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-400">
                Observaciones
              </label>
              <input
                type="text"
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                placeholder="Ej: Cambio de baterÃ­a, fuga quickfill..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-hidden"
              />
            </div>
          </div>

          {/* CÃ³digo de barras Code 39 */}
          {serialNumber.trim() && (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-slate-800 bg-slate-950/80 p-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Etiqueta Code 39 ({internalNumber || serialNumber})
              </span>
              <BarcodeSvg value={serialNumber} format="CODE39" height={42} />
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <Printer className="h-3.5 w-3.5" />
                Imprimir Etiqueta
              </button>
            </div>
          )}

          {/* Eliminar si ya existe */}
          {!isNew && canDelete && onDelete && (
            <div className="pt-1">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400 hover:text-red-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar equipo del inventario
                </button>
              ) : (
                <div className="flex items-center justify-between rounded-xl bg-red-500/15 p-3 ring-1 ring-red-500/30">
                  <span className="text-xs font-semibold text-red-200">
                    Â¿Confirmar eliminaciÃ³n?
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-lg bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-200"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDelete(item.id);
                        onClose();
                      }}
                      className="rounded-lg bg-red-600 px-3 py-1 text-xs font-bold text-white"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

        <div className="flex gap-2 border-t border-slate-800 bg-slate-900/95 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl bg-slate-800 py-3 text-sm font-semibold text-slate-200 hover:bg-slate-700"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="inline-flex flex-[2] items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-bold text-white shadow-lg shadow-red-600/20 hover:bg-red-500"
          >
            <Save className="h-4 w-4" />
            {isNew ? 'Guardar Equipo' : 'Guardar Cambios'}
          </button>
        </div>
      </div>
    </div>
  );
};
