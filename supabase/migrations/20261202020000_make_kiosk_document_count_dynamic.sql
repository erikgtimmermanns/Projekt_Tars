-- Die Anzahl der Kiosk-Unterlagen wird im Frontend-Manifest verwaltet und ist
-- nicht mehr auf vier Einträge begrenzt. Die Datenbank prüft nur, dass der
-- Index nicht negativ ist; das Tablet kann ausschließlich Manifest-Einträge
-- auswählen.
alter table public.kiosk_state
    drop constraint if exists kiosk_state_selected_kiosk_document_index_check;

alter table public.kiosk_state
    add constraint kiosk_state_selected_kiosk_document_index_check
    check (selected_kiosk_document_index is null or selected_kiosk_document_index >= 0);

create or replace function public.set_kiosk_document_index(p_index integer)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
    if p_index < 0 then
        raise exception 'Unsupported kiosk document index';
    end if;

    update public.kiosk_state
    set selected_kiosk_document_index = p_index,
        selected_kiosk_at = now()
    where id = 1
      and selected_kiosk_view = 'documents';

    if not found then
        raise exception 'Documents are not the active kiosk view';
    end if;
end;
$function$;

revoke all on function public.set_kiosk_document_index(integer) from public;
grant execute on function public.set_kiosk_document_index(integer) to anon, authenticated;
