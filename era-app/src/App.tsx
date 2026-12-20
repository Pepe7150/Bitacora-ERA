import React, { useState } from 'react';
import {
  ClipboardCheck,
  Cloud,
  CloudOff,
  LayoutDashboard,
  Package,
  QrCode,
  ScrollText,
  WifiOff,
} from 'lucide-react';
import { BitacoraView } from './components/BitacoraView';
import { ChecklistView } from './components/ChecklistView';
import { DashboardView } from './components/DashboardView';
import { EquipmentFormModal } from './components/EquipmentFormModal';
import { InventoryView } from './components/InventoryView';
import { ScannerView } from './components/ScannerView';
import { EraProvider, useEra } from './context/EraContext';
import type { EquipmentItem } from './types';

type NavTab = 'resumen' | 'inventario' | 'escaner' | 'checklist' | 'bitacora';

const AppShell: React.FC = () => {
  const {
    state,
    loaded,
    isOnline,
    syncing,
    isAdmin,
    updateEquipment,
    createEquipment,
    deleteEquipment,
    triggerSync,
  } = useEra();

  const [activeTab, setActiveTab] = useState<NavTab>('resumen');
  const [invLocationFilter, setInvLocationFilter] = useState<string>('ALL');
  const [invAlertOnly, setInvAlertOnly] = useState<boolean>(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EquipmentItem | null>(null);
  const [prefillSerial, setPrefillSerial] = useState<string>('');

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#083148] text-slate-300">
        Cargando inventario ERA...
      </div>
    );
  }

  const openEditModal = (item: EquipmentItem) => {
    setEditingItem(item);
    setPrefillSerial('');
    setModalOpen(true);
  };

  const openCreateModal = (serial = '') => {
    setEditingItem(null);
    setPrefillSerial(serial);
    setModalOpen(true);
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col bg-[#083148]">
      {/* Top App Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-[#f08312]/35 bg-[#083148]/95 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#083148] ring-1 ring-white/15">
              <img src="/company-isotipo-blue.png" alt="" className="h-8 w-8 object-contain" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-tight text-white">
                Bitácora ERA
              </h1>
              <p className="text-[11px] text-slate-400">
                {state.userProfile.name
                  ? `${state.userProfile.name} • ${state.userProfile.company}`
                  : 'Modo Local / Sin usuario asignado'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!isOnline && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300 ring-1 ring-amber-500/30">
                <WifiOff className="h-3 w-3" />
                Offline
              </span>
            )}
            {state.cloudConfig.enabled ? (
              <button
                type="button"
                onClick={() => void triggerSync()}
                className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-300 ring-1 ring-sky-500/30"
              >
                <Cloud className={`h-3 w-3 ${syncing ? 'animate-pulse' : ''}`} />
                {state.outbox.length > 0
                  ? `Cola (${state.outbox.length})`
                  : 'Nube'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('bitacora')}
                className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-300"
              >
                <CloudOff className="h-3 w-3" />
                Local
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="no-print flex-1 px-4 pt-4 pb-24">
        {activeTab === 'resumen' && (
          <DashboardView
            onOpenScanner={() => setActiveTab('escaner')}
            onFilterInventory={({ location, alertOnly }) => {
              setInvLocationFilter(location ?? 'ALL');
              setInvAlertOnly(Boolean(alertOnly));
              setActiveTab('inventario');
            }}
            onSelectEquipment={openEditModal}
          />
        )}

        {activeTab === 'inventario' && (
          <InventoryView
            key={`${invLocationFilter}-${invAlertOnly}`}
            initialLocationFilter={invLocationFilter}
            initialAlertOnly={invAlertOnly}
            onSelectEquipment={openEditModal}
            onCreateEquipment={() => openCreateModal()}
          />
        )}

        {activeTab === 'escaner' && (
          <ScannerView
            onCreateWithSerial={(serial) => openCreateModal(serial)}
          />
        )}

        {activeTab === 'checklist' && <ChecklistView />}

        {activeTab === 'bitacora' && <BitacoraView />}
      </main>

      {/* Bottom Navigation Bar */}
      <nav className="no-print fixed right-0 bottom-0 left-0 z-40 mx-auto max-w-2xl border-t border-[#f08312]/35 bg-[#083148]/95 px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <div className="grid grid-cols-5 gap-1">
          {[
            {
              id: 'resumen' as const,
              label: 'Resumen',
              icon: LayoutDashboard,
            },
            {
              id: 'inventario' as const,
              label: 'Equipos',
              icon: Package,
            },
            {
              id: 'escaner' as const,
              label: 'Escáner',
              icon: QrCode,
              highlight: true,
            },
            {
              id: 'checklist' as const,
              label: 'Checklist',
              icon: ClipboardCheck,
            },
            {
              id: 'bitacora' as const,
              label: 'Bitácora',
              icon: ScrollText,
            },
          ].map((nav) => {
            const Icon = nav.icon;
            const active = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => {
                  if (nav.id === 'inventario') {
                    setInvLocationFilter('ALL');
                    setInvAlertOnly(false);
                  }
                  setActiveTab(nav.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition ${
                  nav.highlight
                    ? active
                      ? 'bg-[#f08312] text-[#083148] shadow-md shadow-[#f08312]/25'
                      : 'bg-[#f08312]/15 text-[#f08312]'
                    : active
                      ? 'text-white'
                      : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{nav.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modal Crear / Editar Equipo */}
      {modalOpen && (
        <EquipmentFormModal
          item={editingItem}
          initialSerial={prefillSerial}
          onClose={() => setModalOpen(false)}
          onSave={(payload) => {
            if ('id' in payload) {
              updateEquipment(payload, 'Edicion');
            } else {
              createEquipment(payload);
            }
          }}
          onDelete={(id) => deleteEquipment(id)}
          canEditPermanentFields={isAdmin}
          canDelete={isAdmin}
        />
      )}
    </div>
  );
};

export function App() {
  return (
    <EraProvider>
      <AppShell />
    </EraProvider>
  );
}

export default App;
