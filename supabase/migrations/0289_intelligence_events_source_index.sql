-- Visitor files read one browser's path by source_id. Built concurrently: run outside a transaction.
create index concurrently if not exists intelligence_events_source_occurred_idx
  on public.intelligence_events (source_id, occurred_at desc)
  where source_id is not null;
