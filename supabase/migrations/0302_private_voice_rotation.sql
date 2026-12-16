-- Old supplier IDs are aliases solely within the original project and only for TTS.
alter table public.voice_clones add column if not exists previous_provider_voice_id text;
create unique index if not exists voice_clones_prior_id_per_project on public.voice_clones
(organization_id,project_id,previous_provider_voice_id) where previous_provider_voice_id is not null;
