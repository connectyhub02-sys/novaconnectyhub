-- Voz Gemini 3.8 (Flash TTS e Flash-Lite TTS), substitutos indicados pelo Google
-- para os TTS 2.5 e 3.1, que serão desligados em 30/01/2027.
-- Preços oficiais (páginas dos modelos, 20/12/2026), em US$ por 1M de tokens:
--   3.8 Flash TTS:      texto 0,50 / áudio 9,00 até 31/12/2026; 1,00 / 18,00 a partir de 01/01/2027
--   3.8 Flash-Lite TTS: texto 0,50 / áudio 6,00 até 31/12/2026; 1,00 / 12,00 a partir de 01/01/2027
--   Lote: metade do padrão (resumo da página de preços).
-- Custo em R$ a 6/US$ (mesma margem de câmbio das demais tarifas); preço = 2x o custo.

create temporary table tts_new(provider_model_id text, public_id text, name text, in_now numeric, out_now numeric) on commit drop;
insert into tts_new values
  ('gemini-3.8-flash-tts', 'flash-3.8-tts', 'Flash 3.8 Voz', 0.50, 9.00),
  ('gemini-3.8-flash-lite-tts', 'flash-lite-3.8-tts', 'Flash-Lite 3.8 Voz', 0.50, 6.00);

insert into public.provider_models(cost_center_id, provider_model_id, display_name, feature_code, supports_billing, enabled, input_unit, output_unit, metadata)
select o.cost_center_id, n.provider_model_id, 'Gemini ' || n.name, o.feature_code, o.supports_billing, true, o.input_unit, o.output_unit,
  o.metadata || jsonb_build_object('pricing_source', 'https://aistudio.google.com/docs/models/' || n.provider_model_id, 'audit', '2026-12-20', 'replaces', 'gemini-3.1-flash-tts-preview')
from tts_new n
join public.provider_models o on o.provider_model_id = 'gemini-3.1-flash-tts-preview'
on conflict (cost_center_id, provider_model_id) do nothing;

-- Tokens (voice_generation_audio): período atual e reajuste de 2027.
insert into public.billing_rates(cost_center_id, feature_id, model_id, plan_code, unit,
  provider_cost_per_unit, connecty_price_per_unit, margin_multiplier, minimum_charge_credits,
  currency, effective_from, effective_to, active, metadata)
select r.cost_center_id, r.feature_id, m.id, r.plan_code, r.unit,
  usd * 6 / 1e6, usd * 6 / 1e6 * 2 / 0.01, 2, r.minimum_charge_credits, r.currency,
  case when p.period = 'now' then now() else '2027-01-01'::timestamptz end,
  case when p.period = 'now' then '2027-01-01'::timestamptz else null end,
  true,
  jsonb_build_object('usd_per_million', usd, 'usd_fx_guardrail', 6, 'markup_on_provider_cost', 2, 'credit_unit_brl', 0.01,
    'pricing_source', 'https://aistudio.google.com/docs/models/' || n.provider_model_id, 'audit', '2026-12-20')
from tts_new n
join public.provider_models m on m.provider_model_id = n.provider_model_id
join public.provider_models o on o.provider_model_id = 'gemini-3.1-flash-tts-preview' and o.cost_center_id = m.cost_center_id
join public.billing_rates r on r.model_id = o.id and r.active and (r.effective_to is null or r.effective_to > now()) and r.unit in ('input_token', 'output_token')
cross join lateral (values ('now'), ('2027')) p(period)
cross join lateral (select (case when r.unit = 'input_token' then n.in_now else n.out_now end) * (case when p.period = 'now' then 1 else 2 end) as usd) u;

-- Cobranças por caractere herdadas do 3.1 (respostas de voz): mesma tarifa, já em 2x.
insert into public.billing_rates(cost_center_id, feature_id, model_id, plan_code, unit,
  provider_cost_per_unit, connecty_price_per_unit, margin_multiplier, minimum_charge_credits,
  currency, effective_from, effective_to, active, metadata)
select r.cost_center_id, r.feature_id, m.id, r.plan_code, r.unit,
  r.provider_cost_per_unit, r.connecty_price_per_unit, r.margin_multiplier, r.minimum_charge_credits, r.currency,
  now(), null, true, r.metadata || jsonb_build_object('copied_from_rate_id', r.id, 'audit', '2026-12-20')
from tts_new n
join public.provider_models m on m.provider_model_id = n.provider_model_id
join public.provider_models o on o.provider_model_id = 'gemini-3.1-flash-tts-preview' and o.cost_center_id = m.cost_center_id
join public.billing_rates r on r.model_id = o.id and r.active and (r.effective_to is null or r.effective_to > now()) and r.unit = 'character';

-- API pública.
insert into public.ai_public_models(id, provider_model_id, name, family, profile, consumption, recommended, capabilities, enabled, metadata)
select n.public_id, n.provider_model_id, n.name, o.family,
  case when n.public_id = 'flash-3.8-tts'
    then 'Voz natural em 130 idiomas, incluindo português. Recomendado para fala. Devolve audio/wav (24 kHz, mono, 16 bits); envie só o texto a ser falado.'
    else 'Voz em grande volume e menor custo, 101 idiomas, incluindo português. Devolve audio/wav (24 kHz, mono, 16 bits); envie só o texto a ser falado.' end,
  o.consumption, false, o.capabilities, true, o.metadata
from tts_new n join public.ai_public_models o on o.id = 'flash-3.1-tts-preview'
on conflict (id) do nothing;

update public.ai_public_models
set profile = 'Geração de fala a partir de texto. Desligado pelo Google em 30/01/2027; use o Flash 3.8 Voz.', updated_at = now()
where id in ('flash-3.1-tts-preview', 'flash-2.5-preview-tts', 'pro-2.5-preview-tts');

insert into public.ai_operation_rates(model_id, meter, plan_code, provider_cost, credit_price, effective_from, effective_to, active, metadata)
select n.public_id, x.meter, null, usd * 6 / 1e6, usd * 6 / 1e6 * 2 / 0.01,
  case when p.period = 'now' then now() else '2027-01-01'::timestamptz end,
  case when p.period = 'now' then '2027-01-01'::timestamptz else null end,
  true,
  jsonb_build_object('usd_per_million', usd, 'usd_fx_guardrail', 6, 'markup_on_provider_cost', 2,
    'pricing_source', 'https://aistudio.google.com/docs/models/' || n.provider_model_id, 'audit', '2026-12-20')
from tts_new n
cross join lateral (values ('input', 1.0, false), ('audio_output', 1.0, true), ('batch_input', 0.5, false), ('batch_audio_output', 0.5, true)) x(meter, factor, is_output)
cross join lateral (values ('now'), ('2027')) p(period)
cross join lateral (select (case when x.is_output then n.out_now else n.in_now end) * x.factor * (case when p.period = 'now' then 1 else 2 end) as usd) u;
