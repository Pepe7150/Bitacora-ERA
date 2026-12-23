-- Esquema para sincronizaciÃ³n en la nube (Supabase) â€” BitÃ¡cora Equipos ERA
-- Ejecuta este script en el SQL Editor de tu proyecto Supabase.

create table if not exists public.era_equipment (
  id text primary key,
  type text not null check (type in ('Cilindro', 'ArnÃ©s')),
  model text not null,
  serial_number text not null default '',
  internal_number text not null default '',
  nfc_uids jsonb not null default '[]'::jsonb,
  last_inspection text not null default '',
  hydrostatic_test text not null default '',
  status text not null check (status in ('Operativo', 'No Operativo', 'Por Revisar')),
  observations text not null default '',
  location text not null default 'Equipos ERA',
  components jsonb,
  updated_at timestamptz not null default now(),
  updated_by text not null default ''
);

create table if not exists public.era_checklist_tasks (
  id text primary key,
  area text not null,
  task text not null,
  completed boolean not null default false,
  observations text not null default '',
  last_completed_at text,
  completed_by text
);

create table if not exists public.era_checklist_sessions (
  id text primary key,
  timestamp timestamptz not null default now(),
  performed_by text not null,
  completed_count integer not null,
  total_count integer not null,
  notes text not null default '',
  tasks jsonb not null
);

create table if not exists public.era_history (
  id text primary key,
  timestamp timestamptz not null default now(),
  action text not null,
  equipment_id text,
  equipment_type text not null default '',
  serial_number text not null default '',
  internal_number text not null default '',
  previous_status text,
  new_status text not null default '',
  previous_location text,
  new_location text not null default '',
  observations text not null default '',
  performed_by text not null default ''
);

-- Ãndices para bÃºsqueda rÃ¡pida
create index if not exists idx_era_equipment_serial on public.era_equipment (serial_number);
create index if not exists idx_era_history_timestamp on public.era_history (timestamp desc);

-- Permisos de tabla requeridos por la API REST (Publishable / Anon Key)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table
  public.era_equipment,
  public.era_checklist_tasks,
  public.era_checklist_sessions,
  public.era_history
to anon, authenticated;

-- Habilitar RLS con polÃ­ticas abiertas para uso interno con Publishable / Anon Key
alter table public.era_equipment enable row level security;
alter table public.era_checklist_tasks enable row level security;
alter table public.era_checklist_sessions enable row level security;
alter table public.era_history enable row level security;

drop policy if exists "Acceso lectura/escritura equipos" on public.era_equipment;
create policy "Acceso lectura/escritura equipos" on public.era_equipment
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "Acceso lectura/escritura checklist" on public.era_checklist_tasks;
create policy "Acceso lectura/escritura checklist" on public.era_checklist_tasks
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "Acceso lectura/escritura sesiones" on public.era_checklist_sessions;
create policy "Acceso lectura/escritura sesiones" on public.era_checklist_sessions
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "Acceso lectura/escritura historial" on public.era_history;
create policy "Acceso lectura/escritura historial" on public.era_history
  for all to anon, authenticated using (true) with check (true);


