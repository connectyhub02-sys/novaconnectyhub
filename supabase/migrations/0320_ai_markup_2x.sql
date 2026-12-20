-- Decisão do titular (19/12/2026): a IA passa a ser vendida por 2x o custo do
-- fornecedor, não 4x. O custo continua registrado a R$ 6/US$ (margem de câmbio e
-- impostos), então o preço fica ~2,3x o custo em dólar pela cotação comercial.
-- Nada é apagado: a tarifa vigente é encerrada agora e uma cópia com metade do
-- preço passa a valer a partir de agora. Tarifas futuras (ex.: reajuste do Google
-- em 01/01/2027) ganham cópia com 2x e a antiga é desativada sem nunca ter valido.
-- Mínimos por chamada e tarifas que não estavam em 4x ficam como estão.

create temporary table repriced_billing on commit drop as
select r.*, r.effective_from > now() as future
from public.billing_rates r
where r.active
  and (r.effective_to is null or r.effective_to > now())
  and r.provider_cost_per_unit > 0
  and abs(r.connecty_price_per_unit * 0.01 / r.provider_cost_per_unit - 4) <= 0.01;

update public.billing_rates r
set effective_to = case when p.future then r.effective_to else now() end,
    active = case when p.future then false else r.active end,
    metadata = r.metadata || jsonb_build_object('superseded_by_markup_2x', '2026-12-19')
from repriced_billing p
where r.id = p.id;

insert into public.billing_rates(cost_center_id, feature_id, model_id, plan_code, unit,
  provider_cost_per_unit, connecty_price_per_unit, margin_multiplier, minimum_charge_credits,
  currency, effective_from, effective_to, active, metadata)
select cost_center_id, feature_id, model_id, plan_code, unit,
  provider_cost_per_unit, connecty_price_per_unit / 2, 2, minimum_charge_credits,
  currency, case when future then effective_from else now() end, effective_to, true,
  metadata || jsonb_build_object('markup_on_provider_cost', 2, 'repriced_from_rate_id', id, 'repriced_at', '2026-12-19')
from repriced_billing;

-- Tarifas que apontam para outra como fonte de custo devem seguir a cópia nova.
update public.billing_rates r
set metadata = jsonb_set(r.metadata, '{provider_cost_source_rate_id}', to_jsonb(n.id::text))
from public.billing_rates n
where r.active and n.active
  and r.metadata ? 'repriced_from_rate_id'
  and r.metadata ? 'provider_cost_source_rate_id'
  and n.metadata->>'repriced_from_rate_id' = r.metadata->>'provider_cost_source_rate_id';

create temporary table repriced_ai on commit drop as
select r.*, r.effective_from > now() as future
from public.ai_operation_rates r
where r.active
  and (r.effective_to is null or r.effective_to > now())
  and r.provider_cost > 0
  and abs(r.credit_price * 0.01 / r.provider_cost - 4) <= 0.01;

update public.ai_operation_rates r
set effective_to = case when p.future then r.effective_to else now() end,
    active = case when p.future then false else r.active end,
    metadata = r.metadata || jsonb_build_object('superseded_by_markup_2x', '2026-12-19')
from repriced_ai p
where r.id = p.id;

insert into public.ai_operation_rates(model_id, meter, plan_code, provider_cost, credit_price,
  effective_from, effective_to, active, metadata)
select model_id, meter, plan_code, provider_cost, credit_price / 2,
  case when future then effective_from else now() end, effective_to, true,
  metadata || jsonb_build_object('markup_on_provider_cost', 2, 'repriced_from_rate_id', id, 'repriced_at', '2026-12-19')
from repriced_ai;

update public.cost_center_settings
set value = '{"value":2}'::jsonb
where setting_key = 'credit_target_markup';
