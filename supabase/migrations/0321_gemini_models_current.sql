-- Google (tabela oficial de descontinuação, 19/12/2026): o gemini-3.5-flash saiu do
-- AI Studio e os pedidos a ele são executados no gemini-3.6-flash, com o preço do
-- 3.6. A tarifa do 3.5 cobrava como se ele ainda custasse US$ 1,50/US$ 9,00 por
-- milhão. Passa a seguir as tarifas do 3.6, incluindo o reajuste de 01/01/2027.
-- Nada é apagado: a tarifa atual é encerrada agora; a futura, desativada.
-- O catálogo da API passa a recomendar o Flash 3.8 (mesmo preço do 3.6).

-- API pública (ai_operation_rates): flash-3.5 segue o flash-3.6 nos mesmos medidores.
create temporary table old_35 on commit drop as
select * from public.ai_operation_rates
where model_id = 'flash-3.5' and active and (effective_to is null or effective_to > now());

update public.ai_operation_rates r
set effective_to = case when r.effective_from > now() then r.effective_to else now() end,
    active = case when r.effective_from > now() then false else r.active end,
    metadata = r.metadata || '{"superseded_by":"0321_gemini_models_current"}'::jsonb
from old_35 o where r.id = o.id;

insert into public.ai_operation_rates(model_id, meter, plan_code, provider_cost, credit_price,
  effective_from, effective_to, active, metadata)
select 'flash-3.5', s.meter, s.plan_code, s.provider_cost, s.credit_price,
  greatest(s.effective_from, now()), s.effective_to, true,
  s.metadata || jsonb_build_object('mirrors_rate_id', s.id, 'reason', 'Google executa gemini-3.5-flash no gemini-3.6-flash')
from public.ai_operation_rates s
where s.model_id = 'flash-3.6' and s.active and (s.effective_to is null or s.effective_to > now())
  and exists (select 1 from old_35 o where o.meter = s.meter and o.plan_code is not distinct from s.plan_code);

-- Painel e registro (billing_rates): gemini-3.5-flash segue o gemini-3.6-flash.
create temporary table models_35 on commit drop as
select (select id from public.provider_models where provider_model_id = 'gemini-3.5-flash') old_id,
       (select id from public.provider_models where provider_model_id = 'gemini-3.6-flash') src_id;

create temporary table old_b35 on commit drop as
select r.* from public.billing_rates r, models_35 m
where r.model_id = m.old_id and r.active and (r.effective_to is null or r.effective_to > now());

update public.billing_rates r
set effective_to = case when r.effective_from > now() then r.effective_to else now() end,
    active = case when r.effective_from > now() then false else r.active end,
    metadata = r.metadata || '{"superseded_by":"0321_gemini_models_current"}'::jsonb
from old_b35 o where r.id = o.id;

insert into public.billing_rates(cost_center_id, feature_id, model_id, plan_code, unit,
  provider_cost_per_unit, connecty_price_per_unit, margin_multiplier, minimum_charge_credits,
  currency, effective_from, effective_to, active, metadata)
select s.cost_center_id, s.feature_id, m.old_id, s.plan_code, s.unit,
  s.provider_cost_per_unit, s.connecty_price_per_unit, s.margin_multiplier, o.minimum_charge_credits,
  s.currency, greatest(s.effective_from, now()), s.effective_to, true,
  (s.metadata - 'provider_cost_source_rate_id') || jsonb_build_object('mirrors_rate_id', s.id, 'reason', 'Google executa gemini-3.5-flash no gemini-3.6-flash')
from public.billing_rates s
cross join models_35 m
join old_b35 o on o.feature_id is not distinct from s.feature_id and o.unit = s.unit
  and o.plan_code is not distinct from s.plan_code and o.cost_center_id = s.cost_center_id
where s.model_id = m.src_id and s.active and (s.effective_to is null or s.effective_to > now());

update public.ai_public_models set recommended = (id = 'flash-3.8'), updated_at = now()
where id in ('flash-3.5', 'flash-3.6', 'flash-3.7', 'flash-3.8');
update public.ai_public_models
set profile = 'Versão anterior. O Google executa estes pedidos no Flash 3.6 e cobra o preço dele; prefira o Flash 3.8.'
where id = 'flash-3.5';
update public.ai_public_models
set profile = 'Uso geral, conversas, agentes e raciocínio. Modelo Flash mais recente, com o mesmo preço do 3.6.'
where id = 'flash-3.8';
