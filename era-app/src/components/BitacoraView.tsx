import React, { useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Upload,
  User,
  ShieldCheck,
} from 'lucide-react';
import { useEra } from '../context/EraContext';
import {
  exportBackupToJson,
  exportWorkbookToXlsx,
} from '../utils/excelExport';
import { normalizeSupabaseUrl } from '../utils/eraHelpers';
import { StatusBadge } from './StatusBadge';

export const BitacoraView: React.FC = () => {
  const {
    state,
    isOnline,
    syncing,
    syncError,
    isAdmin,
    requestAdminSignIn,
    signOutAdmin,
    updateUserProfile,
    updateCloudConfig,
    triggerSync,
    importJsonBackup,
    resetSeed,
  } = useEra();

  const [tab, setTab] = useState<'history' | 'export' | 'settings'>('history');
  const [name, setName] = useState(state.userProfile.name);
  const [role, setRole] = useState(state.userProfile.role);
  const [company, setCompany] = useState(state.userProfile.company);
  const [sbUrl, setSbUrl] = useState(state.cloudConfig.supabaseUrl);
  const [sbKey, setSbKey] = useState(state.cloudConfig.supabaseAnonKey);
  const [sbEnabled, setSbEnabled] = useState(state.cloudConfig.enabled);
  const [showKey, setShowKey] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [adminLinkSent, setAdminLinkSent] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile({
      name: name.trim(),
      role: role.trim(),
      company: company.trim(),
    });
    notify('Perfil del voluntario actualizado.');
  };

  const handleSaveCloud = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = normalizeSupabaseUrl(sbUrl);
    setSbUrl(cleanUrl);
    const cleanKey = sbKey.trim();
    const shouldEnable =
      !sbEnabled && !state.cloudConfig.enabled && cleanUrl !== '' && cleanKey !== ''
        ? true
        : sbEnabled;
    setSbEnabled(shouldEnable);

    const nextConfig = {
      supabaseUrl: cleanUrl,
      supabaseAnonKey: cleanKey,
      enabled: shouldEnable,
      lastSyncAt: state.cloudConfig.lastSyncAt,
    };
    updateCloudConfig(nextConfig);

    if (shouldEnable && cleanUrl && cleanKey) {
      const res = await triggerSync(nextConfig);
      if (res.ok) {
        notify(
          `Sincronizado con Supabase (${res.pulled ?? 0} equipos en la nube).`,
        );
      }
    } else {
      notify('Configuración de nube guardada.');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importJsonBackup(text);
      notify('Respaldo JSON restaurado correctamente.');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Error al leer el archivo JSON.',
      );
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-900 p-1 ring-1 ring-slate-800">
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`rounded-lg py-2 text-xs font-bold transition ${
            tab === 'history'
              ? 'bg-slate-800 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Bitácora ({state.history.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('export')}
          className={`rounded-lg py-2 text-xs font-bold transition ${
            tab === 'export'
              ? 'bg-slate-800 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Excel / Backup
        </button>
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`rounded-lg py-2 text-xs font-bold transition ${
            tab === 'settings'
              ? 'bg-slate-800 text-white'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          Usuario / Nube
        </button>
      </div>

      {feedback && (
        <div className="rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-bold text-white">
          {feedback}
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-2.5">
          {state.history.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-800 py-10 text-center text-sm text-slate-400">
              No hay movimientos en la bitácora aún.
            </div>
          ) : (
            state.history.map((h) => (
              <div
                key={h.id}
                className="rounded-2xl border border-slate-800 bg-slate-900 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                        {h.action}
                      </span>
                      <span className="text-xs font-bold text-white">
                        {h.equipmentType} • {h.serialNumber}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400">
                      {h.internalNumber ? `${h.internalNumber} • ` : ''}
                      {h.previousLocation && h.previousLocation !== h.newLocation
                        ? `${h.previousLocation} → ${h.newLocation}`
                        : h.newLocation}
                    </div>
                  </div>
                  <StatusBadge status={h.newStatus} />
                </div>

                {h.observations && (
                  <p className="mt-2 rounded-xl bg-slate-950/70 px-3 py-1.5 text-xs text-slate-200">
                    {h.observations}
                  </p>
                )}

                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Por: {h.performedBy}</span>
                  <span>{new Date(h.timestamp).toLocaleString('es-CL')}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'export' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-emerald-500/15 p-3 text-emerald-400">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-bold text-white">
                  Exportar a Excel (.xlsx)
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Genera un libro Excel compatible con Google Sheets con 5 hojas:
                  Resumen operativo, Cilindros, Arneses, Checklist y Bitácora.
                  Funciona incluso sin internet.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    exportWorkbookToXlsx(state);
                    notify('Archivo Excel descargado.');
                  }}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <Download className="h-4 w-4" />
                  Descargar Bitácora (.xlsx)
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Respaldo JSON Local
            </h3>
            <p className="text-xs text-slate-400">
              Guarda o restaura una copia exacta del estado completo de la app.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  exportBackupToJson(state);
                  notify('Respaldo JSON descargado.');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-100 hover:bg-slate-700"
              >
                <Download className="h-4 w-4" />
                Exportar JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-bold text-slate-100 hover:bg-slate-700"
              >
                <Upload className="h-4 w-4" />
                Importar JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-red-900/50 bg-red-950/20 p-4">
            <h3 className="text-sm font-bold text-red-200">
              Restaurar Datos Originales del Excel
            </h3>
            <p className="mt-1 text-xs text-red-200/70">
              Reinicia el inventario local al snapshot original extraído de
              “Bitácora sección ERA.xlsx”.
            </p>
            <button
              type="button"
              onClick={async () => {
                if (
                  window.confirm(
                    '¿Seguro que deseas restaurar los datos locales al Excel original?',
                  )
                ) {
                  await resetSeed();
                  notify('Datos restaurados al Excel original.');
                }
              }}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-red-600/20 px-3.5 py-2 text-xs font-bold text-red-300 ring-1 ring-red-500/40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar Semilla Inicial
            </button>
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="space-y-4">
          <section className="space-y-3 rounded-2xl border border-amber-900/50 bg-amber-950/20 p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <ShieldCheck className="h-4 w-4 text-amber-300" />
              Cuenta administradora
            </div>
            <p className="text-xs text-slate-300">
              Solo esta cuenta puede cambiar cualquier dato de equipos existentes y eliminarlos del inventario.
            </p>
            <p className="text-xs text-slate-400">jose.ignacio.arriagada1@gmail.com</p>
            {isAdmin ? (
              <button type="button" onClick={() => void signOutAdmin()} className="rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-white">
                Cerrar sesión de administrador
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  setAdminAuthError(null);
                  const result = await requestAdminSignIn();
                  if (result.error) setAdminAuthError(result.error);
                  else setAdminLinkSent(true);
                }}
                disabled={!state.cloudConfig.enabled}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Enviar enlace de acceso al correo
              </button>
            )}
            {adminLinkSent && !isAdmin && <p className="text-xs text-emerald-300">Revisa tu correo y abre el enlace desde este dispositivo.</p>}
            {adminAuthError && <p className="text-xs text-red-300">{adminAuthError}</p>}
            {!state.cloudConfig.enabled && <p className="text-[11px] text-amber-200">Primero activa la sincronización de Supabase para iniciar sesión.</p>}
          </section>

          {/* Perfil Voluntario */}
          <form
            onSubmit={handleSaveProfile}
            className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <User className="h-4 w-4 text-red-400" />
              Identificación del Voluntario
            </div>
            <p className="text-xs text-slate-400">
              Este nombre quedará registrado automáticamente en cada escaneo,
              edición y checklist.
            </p>
            <div className="space-y-2.5">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej: Vol. Juan Pérez"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Cargo (ej. Encargado ERA)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Compañía"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-bold text-slate-950"
            >
              Guardar Perfil
            </button>
          </form>

          {/* Sincronización Supabase */}
          <form
            onSubmit={handleSaveCloud}
            className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900 p-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                {state.cloudConfig.enabled ? (
                  <Cloud className="h-4 w-4 text-sky-400" />
                ) : (
                  <CloudOff className="h-4 w-4 text-slate-400" />
                )}
                Sincronización Multiusuario (Supabase)
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  isOnline
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {isOnline ? 'En línea' : 'Sin conexión'}
              </span>
            </div>

            <p className="text-xs text-slate-400">
              En Supabase ve a <strong>Project Settings → API Keys</strong>.
              Puedes pegar la <strong>Publishable key</strong> (
              <code className="text-slate-200">sb_publishable_...</code>) o la
              clave <strong>anon</strong> de la pestaña{' '}
              <em>Legacy anon, service_role API keys</em>. La URL debe venir de{' '}
              <strong>Data API / Project URL</strong> (
              <code className="text-slate-200">https://xxxx.supabase.co</code>).
            </p>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <input
                type="checkbox"
                checked={sbEnabled}
                onChange={(e) => setSbEnabled(e.target.checked)}
                className="h-4 w-4 rounded accent-sky-500"
              />
              Activar sincronización con Supabase
            </label>

            <div className="space-y-2">
              <input
                type="url"
                value={sbUrl}
                onChange={(e) => setSbUrl(e.target.value)}
                placeholder="Project URL: https://tu-proyecto.supabase.co"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              />
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={sbKey}
                  onChange={(e) => setSbKey(e.target.value)}
                  placeholder="Publishable key (sb_publishable_...) o Anon key (eyJ...)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pr-10 pl-3 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Mostrar u ocultar clave"
                >
                  {showKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={syncing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`}
                />
                {syncing ? 'Sincronizando...' : 'Guardar y Sincronizar'}
              </button>
              {state.cloudConfig.enabled && (
                <button
                  type="button"
                  disabled={syncing}
                  onClick={async () => {
                    const res = await triggerSync();
                    if (res.ok) {
                      notify(
                        `Sincronización completa (${res.pulled ?? 0} equipos).`,
                      );
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  Sincronizar Ahora
                </button>
              )}
            </div>

            <div className="text-[11px] text-slate-400">
              Pendientes en cola offline: <strong>{state.outbox.length}</strong>
              {state.cloudConfig.lastSyncAt && (
                <>
                  {' '}
                  • Última sinc:{' '}
                  {new Date(state.cloudConfig.lastSyncAt).toLocaleString(
                    'es-CL',
                  )}
                </>
              )}
            </div>

            {syncError && (
              <div className="rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-300">
                {syncError}
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
};
