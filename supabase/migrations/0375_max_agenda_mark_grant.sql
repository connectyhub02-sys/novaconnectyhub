begin;
-- The device table is writable one column at a time; the mark of the single agenda was missing from the list.
grant update(agenda_here) on public.max_internal_identity to service_role;
commit;
