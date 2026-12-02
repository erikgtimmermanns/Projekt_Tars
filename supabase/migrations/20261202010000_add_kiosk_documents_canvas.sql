-- Die vier Unterlagen werden als vom Tablet gesteuerte Kioskansicht ausgewählt.
-- Diese Migration ist auch sicher, wenn eine frühere Dokument-Migration bereits
-- in der Datenbank ausgeführt wurde, der Git-Branch jedoch zurückgesetzt wurde.
alter table public.kiosk_settings
    add column if not exists documents_enabled boolean not null default false;

alter table public.kiosk_state
    add column if not exists selected_kiosk_document_index integer;

alter table public.kiosk_state
    drop constraint if exists kiosk_state_selected_kiosk_view_check;

alter table public.kiosk_state
    add constraint kiosk_state_selected_kiosk_view_check
    check (selected_kiosk_view is null or selected_kiosk_view in ('alliance-comparison', 'nasa-apod', 'coud-chart', 'documents'));

alter table public.kiosk_state
    drop constraint if exists kiosk_state_selected_kiosk_document_index_check;

alter table public.kiosk_state
    add constraint kiosk_state_selected_kiosk_document_index_check
    check (selected_kiosk_document_index is null or selected_kiosk_document_index between 0 and 3);

create or replace function public.set_kiosk_visitor_selection(p_visitor_id text)
returns void
language sql
security definer
set search_path = pg_catalog, public
as $function$
    update public.kiosk_state
    set selected_visitor_id = p_visitor_id,
        selected_visitor_at = case when p_visitor_id is null then null else now() end,
        selected_kiosk_view = null,
        selected_kiosk_chart_range = null,
        selected_kiosk_document_index = null,
        selected_kiosk_url = null,
        selected_kiosk_at = null
    where id = 1;
$function$;

create or replace function public.set_kiosk_view_selection(p_view text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
    if p_view is not null and p_view not in ('alliance-comparison', 'nasa-apod', 'coud-chart', 'documents') then
        raise exception 'Unsupported kiosk view';
    end if;

    update public.kiosk_state
    set selected_visitor_id = null,
        selected_visitor_at = null,
        selected_kiosk_view = p_view,
        selected_kiosk_chart_range = case when p_view = 'coud-chart' then '1D' else null end,
        selected_kiosk_document_index = case when p_view = 'documents' then 0 else null end,
        selected_kiosk_url = case when p_view = 'alliance-comparison' then 'https://seekampf.de/statistik' else null end,
        selected_kiosk_at = case when p_view is null then null else now() end
    where id = 1;
end;
$function$;

create or replace function public.set_kiosk_document_index(p_index integer)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
    if p_index not between 0 and 3 then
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

create or replace function public.set_kiosk_url_selection(p_url text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $function$
begin
    if p_url is not null and p_url <> 'https://seekampf.de/statistik' then
        raise exception 'Unsupported kiosk URL';
    end if;

    update public.kiosk_state
    set selected_visitor_id = null,
        selected_visitor_at = null,
        selected_kiosk_view = case when p_url is null then null else 'alliance-comparison' end,
        selected_kiosk_chart_range = null,
        selected_kiosk_document_index = null,
        selected_kiosk_url = p_url,
        selected_kiosk_at = case when p_url is null then null else now() end
    where id = 1;
end;
$function$;

revoke all on function public.set_kiosk_view_selection(text) from public;
grant execute on function public.set_kiosk_view_selection(text) to anon, authenticated;
revoke all on function public.set_kiosk_document_index(integer) from public;
grant execute on function public.set_kiosk_document_index(integer) to anon, authenticated;
