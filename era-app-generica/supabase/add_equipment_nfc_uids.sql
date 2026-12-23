-- Ejecuta una vez en Supabase SQL Editor para agregar soporte NFC
-- a la tabla de equipos ya existente.
alter table public.era_equipment
  add column if not exists nfc_uids jsonb not null default '[]'::jsonb;
