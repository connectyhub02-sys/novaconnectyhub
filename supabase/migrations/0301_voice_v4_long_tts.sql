-- The asynchronous Studio path requires a verified rate snapshot for each model.
insert into public.studio_capabilities(operation,model_id,provider,feature_code,enabled,confirmed_at,cost_evidence,confirmed_rates)
select 'long_tts',m.provider_model_id,'elevenlabs','text_to_speech',true,now(),
  'Fatores 1 e 0,5 no catálogo autenticado da ElevenLabs em 16/12/2026. Mesma tarifa por caractere do áudio avulso.',
  jsonb_build_array(jsonb_build_object('id',r.id,'unit',r.unit,
    'providerCostPerUnit',r.provider_cost_per_unit,'connectyPricePerUnit',r.connecty_price_per_unit,
    'minimumChargeCredits',r.minimum_charge_credits))
from public.billing_rates r
join public.provider_models m on m.id=r.model_id and m.cost_center_id=r.cost_center_id
join public.provider_features f on f.id=r.feature_id and f.feature_code='text_to_speech'
join public.provider_cost_centers cc on cc.id=r.cost_center_id and cc.provider='elevenlabs'
where r.active and r.effective_from<=now() and (r.effective_to is null or r.effective_to>now())
  and r.unit='character' and r.plan_code is null and r.metadata->>'source'='voice_v4_20261216'
  and m.provider_model_id in ('eleven_v4','eleven_v4_turbo') and m.enabled
  and r.minimum_charge_credits>=5 and r.connecty_price_per_unit>0 and r.provider_cost_per_unit>0
on conflict (operation,model_id) do nothing;
