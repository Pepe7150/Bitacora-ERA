import React, { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { CapacitorNfc } from '@capgo/capacitor-nfc';
import type { PluginListenerHandle } from '@capgo/capacitor-nfc';
import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  MapPin,
  PlusCircle,
  Repeat,
  Save,
  ScanLine,
  Search,
} from 'lucide-react';
import {
  EQUIPMENT_LOCATIONS,
  EQUIPMENT_STATUSES,
  HARNESS_COMPONENT_LABELS,
} from '../constants';
import { useEra } from '../context/EraContext';
import type {
  ComponentStatus,
  EquipmentItem,
  EquipmentStatus,
  HarnessComponents,
} from '../types';
import {
  findEquipmentByCode,
  formatShortDate,
  getHarnessFaults,
  normalizeNfcUid,
  todayIso,
} from '../utils/eraHelpers';
import { playScanBeep, unlockScanAudio } from '../utils/scanSound';
import { StatusBadge, TypeBadge } from './StatusBadge';

interface ScannerViewProps {
  onCreateWithSerial: (serial: string) => void;
}

interface WebNfcReadingEvent {
  serialNumber: string;
  message: { records: unknown[] };
}

interface WebNfcReader {
  scan: () => Promise<void>;
  abort: () => Promise<void>;
  addEventListener: (
    type: 'reading' | 'readingerror',
    listener: (event: WebNfcReadingEvent) => void,
  ) => void;
}

export const ScannerView: React.FC<ScannerViewProps> = ({
  onCreateWithSerial,
}) => {
  const { state, updateEquipment } = useEra();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [lastScannedCode, setLastScannedCode] = useState('');
  const [nfcActive, setNfcActive] = useState(false);
  const [nfcMessage, setNfcMessage] = useState('');
  const [nfcReads, setNfcReads] = useState<string[]>([]);
  const [pendingNfcUid, setPendingNfcUid] = useState<string | null>(null);
  const [nfcLinkTargetId, setNfcLinkTargetId] = useState('');
  const [nfcLinkSearch, setNfcLinkSearch] = useState('');
  const nfcReaderRef = useRef<WebNfcReader | null>(null);
  const nfcListenerRef = useRef<PluginListenerHandle | null>(null);
  const nfcSessionEndListenerRef = useRef<PluginListenerHandle | null>(null);
  const nfcUidHandlerRef = useRef<(uid: string) => void>(() => undefined);
  const nativeNfcRef = useRef(false);

  const [matchedItem, setMatchedItem] = useState<EquipmentItem | null>(null);
  const [notFoundCode, setNotFoundCode] = useState<string | null>(null);

  // Quick update fields
  const [newStatus, setNewStatus] = useState<EquipmentStatus>('Operativo');
  const [newLocation, setNewLocation] = useState<string>('SECCION ERA');
  const [newObs, setNewObs] = useState<string>('');
  const [newHydro, setNewHydro] = useState<string>('');
  const [newComponents, setNewComponents] = useState<
    HarnessComponents | undefined
  >(undefined);

  // Batch / Round mode
  const [batchMode, setBatchMode] = useState(false);
  const [batchTargetLocation, setBatchTargetLocation] =
    useState<string>('B-7 CORTINA');
  const [toast, setToast] = useState<string | null>(null);

  const displayNfcUid = (uid: string) =>
    normalizeNfcUid(uid).match(/.{1,2}/g)?.join(':') ?? uid;

  const selectEquipment = (item: EquipmentItem) => {
    setMatchedItem(item);
    setNotFoundCode(null);
    setNewStatus(item.status);
    setNewLocation(batchMode ? batchTargetLocation : item.location);
    setNewObs(item.observations);
    setNewHydro(item.hydrostaticTest ?? '');
    setNewComponents(item.components ? { ...item.components } : undefined);
    if (navigator.vibrate) navigator.vibrate(80);
  };

  const handleNfcUid = (rawUid: string) => {
    const uid = normalizeNfcUid(rawUid);
    if (!uid) {
      setNfcMessage('Se detectó una etiqueta, pero no llegó un UID válido.');
      return;
    }
    playScanBeep();
    setNfcReads((previous) =>
      previous.includes(uid) ? previous : [uid, ...previous].slice(0, 10),
    );
    const linkedItem = findEquipmentByCode(state.equipment, uid);
    if (linkedItem) {
      setPendingNfcUid(null);
      setNfcMessage(`Etiqueta vinculada: ${linkedItem.internalNumber || linkedItem.serialNumber}.`);
      selectEquipment(linkedItem);
      return;
    }
    setMatchedItem(null);
    setNotFoundCode(null);
    if (pendingNfcUid === uid) return;
    setPendingNfcUid(uid);
    setNfcLinkTargetId(matchedItem?.id ?? '');
    setNfcLinkSearch('');
    setNfcMessage('UID nuevo detectado. Selecciona el equipo al que pertenece para vincularlo.');
    if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
  };
  nfcUidHandlerRef.current = handleNfcUid;

  const linkPendingNfcUid = () => {
    if (!pendingNfcUid || !nfcLinkTargetId) return;
    const target = state.equipment.find((item) => item.id === nfcLinkTargetId);
    if (!target) return;
    const alreadyLinked = state.equipment.find((item) =>
      (item.nfcUids ?? []).some(
        (uid) => normalizeNfcUid(uid) === pendingNfcUid,
      ),
    );
    if (alreadyLinked) {
      setNfcMessage(`Este UID ya está vinculado a ${alreadyLinked.internalNumber || alreadyLinked.serialNumber}.`);
      setPendingNfcUid(null);
      return;
    }
    const updated = {
      ...target,
      nfcUids: [...(target.nfcUids ?? []), pendingNfcUid],
    };
    updateEquipment(updated, 'NFC');
    setPendingNfcUid(null);
    setNfcMessage(`UID vinculado a ${target.internalNumber || target.serialNumber}.`);
    selectEquipment(updated);
    showToast(`Etiqueta NFC vinculada a ${target.internalNumber || target.serialNumber}`);
  };

  const unlinkNfcUid = (uid: string) => {
    if (!matchedItem) return;
    const updated = {
      ...matchedItem,
      nfcUids: (matchedItem.nfcUids ?? []).filter(
        (existing) => normalizeNfcUid(existing) !== normalizeNfcUid(uid),
      ),
    };
    updateEquipment(updated, 'NFC');
    setMatchedItem(updated);
    setNfcMessage(`Se quitó la etiqueta ${displayNfcUid(uid)} del equipo.`);
    showToast('Vínculo NFC eliminado');
  };

  const stopCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.stop();
      controlsRef.current = null;
    }
    setCameraActive(false);
  };

  const stopNfc = async () => {
    if (nativeNfcRef.current) {
      nativeNfcRef.current = false;
      setNfcActive(false);
      try {
        await CapacitorNfc.stopScanning();
      } catch {
        // The native reader session may already have ended.
      }
      await nfcListenerRef.current?.remove();
      nfcListenerRef.current = null;
      await nfcSessionEndListenerRef.current?.remove();
      nfcSessionEndListenerRef.current = null;
      return;
    }

    const reader = nfcReaderRef.current;
    nfcReaderRef.current = null;
    setNfcActive(false);
    if (!reader) return;
    try {
      await reader.abort();
    } catch {
      // The scan may already have ended or lost its NFC session.
    }
  };

  useEffect(() => {
    return () => {
      if (controlsRef.current) {
        controlsRef.current.stop();
      }
      void nfcReaderRef.current?.abort().catch(() => undefined);
      if (nativeNfcRef.current) {
        void CapacitorNfc.stopScanning().catch(() => undefined);
      }
      void nfcListenerRef.current?.remove();
      void nfcSessionEndListenerRef.current?.remove();
    };
  }, []);

  const startNfc = async () => {
    unlockScanAudio();
    setNfcMessage('Acerca una etiqueta al teléfono. La prueba no escribe en ella.');
    setNfcReads([]);

    if (Capacitor.isNativePlatform()) {
      try {
        const { supported } = await CapacitorNfc.isSupported();
        if (!supported) {
          setNfcMessage('Este dispositivo no informa un lector NFC compatible.');
          return;
        }

        nativeNfcRef.current = true;
        nfcListenerRef.current = await CapacitorNfc.addListener(
          'nfcEvent',
          (event) => {
            const uid = event.tag?.id
              ?.map((byte) => byte.toString(16).padStart(2, '0').toUpperCase())
              .join(':');
            if (!uid) {
              setNfcMessage('Se detectó una etiqueta, pero no llegó su UID.');
              return;
            }
            nfcUidHandlerRef.current(uid);
          },
        );
        nfcSessionEndListenerRef.current = await CapacitorNfc.addListener(
          'nfcSessionEnd',
          ({ reason }) => {
            nativeNfcRef.current = false;
            setNfcActive(false);
            void nfcListenerRef.current?.remove();
            nfcListenerRef.current = null;
            nfcSessionEndListenerRef.current = null;
            if (reason !== 'userCancelled') {
              setNfcMessage('La sesión NFC terminó. Toca Leer etiqueta NFC para iniciarla otra vez.');
            }
          },
        );
        await CapacitorNfc.startScanning({
          iosSessionType: 'tag',
          iosPollingOptions: ['iso15693'],
          invalidateAfterFirstRead: false,
          alertMessage: 'Acerca el tag RFID ERA al iPhone.',
        });
        setNfcActive(true);
      } catch (err) {
        nativeNfcRef.current = false;
        await nfcListenerRef.current?.remove();
        nfcListenerRef.current = null;
        await nfcSessionEndListenerRef.current?.remove();
        nfcSessionEndListenerRef.current = null;
        setNfcActive(false);
        setNfcMessage(
          err instanceof Error
            ? `No se pudo iniciar el lector nativo: ${err.message}`
            : 'No se pudo iniciar el lector NFC nativo.',
        );
      }
      return;
    }

    const NDEFReaderCtor = (
      window as Window & { NDEFReader?: new () => WebNfcReader }
    ).NDEFReader;
    if (!NDEFReaderCtor) {
      setNfcMessage(
        'Este navegador no ofrece Web NFC. Prueba con Chrome en Android y un enlace HTTPS.',
      );
      return;
    }

    const reader = new NDEFReaderCtor();
    nfcReaderRef.current = reader;
    reader.addEventListener('reading', (event) => {
      const uid = event.serialNumber?.trim();
      if (uid) {
        nfcUidHandlerRef.current(uid);
      } else {
        setNfcMessage(
          'El navegador detectó una etiqueta, pero no entregó su UID.',
        );
      }
    });
    reader.addEventListener('readingerror', () => {
      setNfcMessage(
        'Se detectó una etiqueta, pero el navegador no pudo leer su contenido NDEF.',
      );
    });

    try {
      await reader.scan();
      setNfcActive(true);
    } catch (err) {
      nfcReaderRef.current = null;
      setNfcActive(false);
      setNfcMessage(
        err instanceof Error
          ? `No se pudo iniciar NFC: ${err.message}`
          : 'No se pudo iniciar NFC. Revisa permisos, HTTPS y que NFC esté activado.',
      );
    }
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3500);
  };

  const handleCodeDetected = (rawCode: string) => {
    const clean = rawCode.replace(/\*/g, '').trim();
    if (!clean) return;
    setLastScannedCode(clean);
    setManualCode(clean);

    const found = findEquipmentByCode(state.equipment, clean);
    if (found) {
      setMatchedItem(found);
      setNotFoundCode(null);
      setNewStatus(found.status);
      setNewLocation(batchMode ? batchTargetLocation : found.location);
      setNewObs(found.observations);
      setNewHydro(found.hydrostaticTest ?? '');
      setNewComponents(found.components ? { ...found.components } : undefined);
      if (navigator.vibrate) {
        navigator.vibrate(80);
      }
    } else {
      setMatchedItem(null);
      setNotFoundCode(clean);
      if (navigator.vibrate) {
        navigator.vibrate([60, 40, 60]);
      }
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!videoRef.current) return;
    try {
      const reader = new BrowserMultiFormatReader();
      setCameraActive(true);
      const controls = await reader.decodeFromConstraints(
        {
          video: {
            facingMode: { ideal: 'environment' },
          },
        },
        videoRef.current,
        (result) => {
          if (result) {
            const text = result.getText();
            if (text && text !== lastScannedCode) {
              handleCodeDetected(text);
              if (!batchMode) {
                stopCamera();
              }
            }
          }
        },
      );
      controlsRef.current = controls;
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `No se pudo iniciar la cámara (${err.message}). Puedes ingresar o escanear con lector Bluetooth abajo.`
          : 'No se pudo acceder a la cámara. Verifica permisos HTTPS o usa el buscador manual.',
      );
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleCodeDetected(manualCode);
  };

  const handleToggleComponent = (
    key: keyof HarnessComponents,
    val: ComponentStatus,
  ) => {
    if (!newComponents) return;
    const next = { ...newComponents, [key]: val };
    setNewComponents(next);
    const faults = getHarnessFaults(next);
    if (faults.length > 0) {
      setNewStatus('No Operativo');
    } else {
      setNewStatus('Operativo');
    }
  };

  const handleSaveScanUpdate = () => {
    if (!matchedItem) return;
    const updated: EquipmentItem = {
      ...matchedItem,
      status: newStatus,
      location: newLocation,
      observations: newObs.trim(),
      lastInspection: todayIso(),
      hydrostaticTest:
        matchedItem.type === 'Cilindro' ? newHydro.trim() : undefined,
      components:
        matchedItem.type === 'Arnés' ? newComponents : undefined,
    };

    updateEquipment(updated, 'Escaner');
    setMatchedItem(updated);
    showToast(
      `Registrado: ${updated.internalNumber || updated.serialNumber} → ${updated.status} (${updated.location})`,
    );
  };

  return (
    <div className="space-y-4 pb-6">
      {toast && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Modo Ronda Rápida */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900 p-3.5">
        <div className="flex items-center gap-2.5">
          <div
            className={`rounded-xl p-2 ${
              batchMode
                ? 'bg-amber-500/20 text-amber-400'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            <Repeat className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">
              Modo Ronda de Carro / Sala
            </div>
            <div className="text-[11px] text-slate-400">
              Fija una ubicación destino al escanear varios equipos seguidos
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setBatchMode((v) => !v)}
          className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
            batchMode
              ? 'bg-amber-500 text-slate-950'
              : 'bg-slate-800 text-slate-300'
          }`}
        >
          {batchMode ? 'Activo' : 'Activar'}
        </button>

        {batchMode && (
          <div className="mt-2 flex w-full items-center gap-2 border-t border-slate-800 pt-2.5">
            <MapPin className="h-4 w-4 text-amber-400" />
            <span className="text-xs text-slate-300">Ubicación fija:</span>
            <select
              value={batchTargetLocation}
              onChange={(e) => setBatchTargetLocation(e.target.value)}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              {EQUIPMENT_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Visor de Cámara */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
        <div className="relative flex aspect-[16/10] w-full items-center justify-center bg-black">
          <video
            ref={videoRef}
            className={`h-full w-full object-cover ${
              cameraActive ? 'block' : 'hidden'
            }`}
            muted
            playsInline
          />
          {cameraActive ? (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-32 w-64 rounded-2xl border-2 border-red-500/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 p-6 text-center">
              <div className="rounded-2xl bg-red-600/15 p-4 text-red-400 ring-1 ring-red-500/30">
                <ScanLine className="h-8 w-8" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">
                  Escáner Unificado (Cilindros y Arneses)
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  Lee etiquetas Code 39, Code 128 o QR desde la cámara del teléfono
                </p>
              </div>
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-red-600/25 hover:bg-red-500"
              >
                <Camera className="h-4 w-4" />
                Activar Cámara
              </button>
            </div>
          )}
        </div>

        {cameraActive && (
          <div className="flex items-center justify-between bg-slate-900 px-4 py-2.5">
            <span className="text-xs font-medium text-emerald-400">
              Apunta al código de barras de la etiqueta...
            </span>
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200"
            >
              <CameraOff className="h-3.5 w-3.5" />
              Detener
            </button>
          </div>
        )}

        {cameraError && (
          <div className="border-t border-slate-800 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            {cameraError}
          </div>
        )}
      </div>

      {/* Lectura y vinculo de etiquetas NFC */}
      <section className="rounded-2xl border border-sky-500/25 bg-sky-500/5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-white">Lectura y vinculo RFID / NFC</h3>
            <p className="mt-1 text-xs text-slate-400">
              Lee una o varias etiquetas del equipo. Los UID quedan guardados con el numero de serie del inventario.
            </p>
          </div>
          {nfcActive ? (
            <button
              type="button"
              onClick={() => void stopNfc()}
              className="rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-slate-200"
            >
              Detener NFC
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startNfc()}
              className="rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-500"
            >
              Leer etiqueta NFC
            </button>
          )}
        </div>
        {nfcMessage && (
          <p className="mt-3 rounded-xl bg-slate-950/70 px-3 py-2 text-xs text-sky-100">
            {nfcMessage}
          </p>
        )}
        {pendingNfcUid && (
          <div className="mt-3 space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
            <p className="text-xs font-bold text-amber-100">Etiqueta todav?a sin vincular</p>
            <code className="block break-all font-mono text-xs text-amber-200">
              {displayNfcUid(pendingNfcUid)}
            </code>
            <input
              type="search"
              value={nfcLinkSearch}
              onChange={(event) => setNfcLinkSearch(event.target.value)}
              placeholder="Filtrar por serie o numero interno"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500"
            />
            <select
              value={nfcLinkTargetId}
              onChange={(event) => setNfcLinkTargetId(event.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="">Selecciona el equipo</option>
              {state.equipment
                .filter((item) => {
                  const query = nfcLinkSearch.trim().toLocaleLowerCase();
                  return !query || [item.internalNumber, item.serialNumber, item.model]
                    .some((value) => value.toLocaleLowerCase().includes(query));
                })
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.internalNumber || 'Sin numero interno'} - {item.serialNumber || item.model}
                  </option>
                ))}
            </select>
            <button
              type="button"
              disabled={!nfcLinkTargetId}
              onClick={linkPendingNfcUid}
              className="w-full rounded-lg bg-sky-600 px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Vincular UID al equipo seleccionado
            </button>
          </div>
        )}
        {nfcReads.length > 0 && (
          <div className="mt-3 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Etiquetas leidas en esta sesion
            </p>
            {nfcReads.map((uid) => (
              <code
                key={uid}
                className="block break-all rounded-lg bg-slate-950 px-3 py-2 text-xs text-emerald-300"
              >
                {displayNfcUid(uid)}
              </code>
            ))}
          </div>
        )}
      </section>

      {/* Entrada Manual / Pistola Bluetooth */}
      <form onSubmit={handleManualSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            placeholder="Escribir o escanear serie / N° interno (ej. OK286118, BM-01)..."
            className="w-full rounded-xl border border-slate-800 bg-slate-900 py-3 pr-3 pl-9 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-hidden"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-white"
        >
          Buscar
        </button>
      </form>

      {/* Resultado No Encontrado */}
      {notFoundCode && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
          <div className="text-sm font-bold text-amber-200">
            Código no encontrado: “{notFoundCode}”
          </div>
          <p className="mt-1 text-xs text-amber-100/80">
            No coincide con ningún N° de serie o N° interno en Cilindros ni
            Arneses.
          </p>
          <button
            type="button"
            onClick={() => onCreateWithSerial(notFoundCode)}
            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950"
          >
            <PlusCircle className="h-4 w-4" />
            Registrar Nuevo Equipo con este Código
          </button>
        </div>
      )}

      {/* Tarjeta de Equipo Encontrado + Actualización Rápida */}
      {matchedItem && (
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-xl">
          <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <TypeBadge type={matchedItem.type} />
                <span className="text-lg font-extrabold text-white">
                  {matchedItem.internalNumber || 'Sin N° Int.'}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {matchedItem.model} • Serie:{' '}
                <strong className="font-mono text-slate-200">
                  {matchedItem.serialNumber || '—'}
                </strong>
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                Última rev: {formatShortDate(matchedItem.lastInspection)}
              </div>
            </div>
            <StatusBadge status={matchedItem.status} />
          </div>

          {(matchedItem.nfcUids ?? []).length > 0 && (
            <div className="space-y-1.5 rounded-xl bg-slate-950/70 p-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Etiquetas NFC vinculadas ({matchedItem.nfcUids?.length ?? 0})
              </p>
              {(matchedItem.nfcUids ?? []).map((uid) => (
                <div key={normalizeNfcUid(uid)} className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 break-all text-xs text-sky-200">
                    {displayNfcUid(uid)}
                  </code>
                  <button
                    type="button"
                    onClick={() => unlinkNfcUid(uid)}
                    className="shrink-0 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-300"
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Nuevo Estado */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Estado
            </label>
            <div className="grid grid-cols-3 gap-2">
              {EQUIPMENT_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setNewStatus(st)}
                  className={`rounded-xl py-2.5 text-xs font-bold transition ${
                    newStatus === st
                      ? st === 'Operativo'
                        ? 'bg-emerald-600 text-white'
                        : st === 'No Operativo'
                          ? 'bg-red-600 text-white'
                          : 'bg-amber-600 text-white'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* Nueva Ubicación */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Ubicación
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {EQUIPMENT_LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setNewLocation(loc)}
                  className={`rounded-xl px-2.5 py-2 text-xs font-semibold transition ${
                    newLocation === loc
                      ? 'bg-sky-600 text-white'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>

          {/* Componentes si es Arnés */}
          {matchedItem.type === 'Arnés' && newComponents && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Checklist Rápido de Componentes
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {HARNESS_COMPONENT_LABELS.map(({ key, label }) => {
                  const isOk = newComponents[key] === 'Operativo';
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        handleToggleComponent(
                          key,
                          isOk ? 'No Operativo' : 'Operativo',
                        )
                      }
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold ring-1 transition ${
                        isOk
                          ? 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30'
                          : 'bg-red-500/15 text-red-300 ring-red-500/40'
                      }`}
                    >
                      <span>{label}</span>
                      <span>{isOk ? 'OK' : 'Falla'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Prueba Hidrostática si es Cilindro */}
          {matchedItem.type === 'Cilindro' && (
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Prueba Hidrostática
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={/^\d{4}-\d{2}-\d{2}$/.test(newHydro) ? newHydro : ''}
                  onChange={(e) => setNewHydro(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => setNewHydro('SIN PRUEBA')}
                  className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                    newHydro === 'SIN PRUEBA'
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  SIN PRUEBA
                </button>
              </div>
            </div>
          )}

          {/* Observaciones */}
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Observaciones
            </label>
            <input
              type="text"
              value={newObs}
              onChange={(e) => setNewObs(e.target.value)}
              placeholder="Ej: Recargada a 4500 PSI, sin batería..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-500 focus:border-red-500 focus:outline-hidden"
            />
          </div>

          <button
            type="button"
            onClick={handleSaveScanUpdate}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-red-600/25 hover:bg-red-500 active:scale-[0.99]"
          >
            <Save className="h-4 w-4" />
            Registrar Actualización en Bitácora
          </button>
        </div>
      )}

      {/* Últimas actualizaciones registradas */}
      <section>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
          Últimos Escaneos / Movimientos
        </h3>
        <div className="space-y-2">
          {state.history.slice(0, 5).map((h) => (
            <div
              key={h.id}
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 text-xs"
            >
              <div className="min-w-0">
                <div className="font-bold text-white">
                  {h.equipmentType} • {h.serialNumber}{' '}
                  {h.internalNumber ? `(${h.internalNumber})` : ''}
                </div>
                <div className="truncate text-slate-400">
                  {h.newLocation} • {h.performedBy} •{' '}
                  {formatShortDate(h.timestamp)}
                </div>
              </div>
              <StatusBadge status={h.newStatus} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
