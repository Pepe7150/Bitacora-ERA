-- Ejecutar en Supabase SQL Editor para proteger tipo, modelo, serie y eliminación
-- de equipos existentes. Se valida el correo firmado en el JWT de Supabase Auth.
create or replace function public.guard_equipment_identity_changes()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if lower(coalesce(auth.jwt() ->> 'email', ''))
     <> 'jose.ignacio.arriagada1@gmail.com' then
    if tg_op = 'DELETE' then
      raise exception 'Solo la cuenta administradora puede eliminar equipos.'
        using errcode = '42501';
    end if;

    if new.type is distinct from old.type
       or new.model is distinct from old.model
       or new.serial_number is distinct from old.serial_number then
      raise exception 'Solo la cuenta administradora puede cambiar tipo, modelo o número de serie.'
        using errcode = '42501';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists guard_equipment_identity_changes on public.era_equipment;
create trigger guard_equipment_identity_changes
before update of type, model, serial_number on public.era_equipment
for each row execute function public.guard_equipment_identity_changes();

drop trigger if exists guard_equipment_deletion on public.era_equipment;
create trigger guard_equipment_deletion
before delete on public.era_equipment
for each row execute function public.guard_equipment_identity_changes();
