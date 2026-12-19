import React from 'react';
import type { EquipmentStatus, EquipmentType } from '../types';

export const StatusBadge: React.FC<{ status: EquipmentStatus | string }> = ({
  status,
}) => {
  if (status === 'Operativo') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
        Operativo
      </span>
    );
  }
  if (status === 'No Operativo') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-semibold text-red-300 ring-1 ring-red-500/30">
        <span className="h-1.5 w-1.5 rounded-full bg-red-400" />
        No Operativo
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
      {status || 'Por Revisar'}
    </span>
  );
};

export const TypeBadge: React.FC<{ type: EquipmentType }> = ({ type }) => {
  const isCilindro = type === 'Cilindro';
  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
        isCilindro
          ? 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/30'
          : 'bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/30'
      }`}
    >
      {type}
    </span>
  );
};
