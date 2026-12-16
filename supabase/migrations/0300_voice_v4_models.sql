-- Provider /v1/models for this workspace on 2026-12-16: multipliers 1 and 0.5.
-- Match active TTS prices for equivalent tiers. Never enable an existing disabled model.
do $voice$
declare
  cc uuid;
  tts uuid;
  item record;
  target uuid;
  base public.billing_rates%rowtype;
begin
  select id into strict cc from public.provider_cost_centers where provider='elevenlabs';
  select id into strict tts from public.provider_features where cost_center_id=cc and feature_code='text_to_speech';
  perform pg_advisory_xact_lock(hashtext('connectyhub/voice/v4'));
  for item in select * from (values
    ('eleven_v4','Eleven v4','eleven_v3',1.0),
    ('eleven_v4_turbo','Eleven v4 Turbo','eleven_turbo_v2_5',0.5)
  ) as models(code,label,reference_model,factor) loop
    insert into public.provider_models(cost_center_id,provider_model_id,display_name,feature_code,
      supports_billing,enabled,input_unit,output_unit,metadata)
    values(cc,item.code,item.label,'text_to_speech',true,true,'character','character',
      jsonb_build_object('source','voice_v4_20261216','character_cost_multiplier',item.factor))
    on conflict(cost_center_id,provider_model_id) do nothing returning id into target;
    if target is null then continue; end if;
    select r.* into strict base from public.billing_rates r
      join public.provider_models m on m.id=r.model_id and m.cost_center_id=cc
      where r.cost_center_id=cc and r.feature_id=tts and m.provider_model_id=item.reference_model
      and r.unit='character' and r.active and r.plan_code is null and r.effective_from<=now()
      and (r.effective_to is null or r.effective_to>now())
      and r.provider_cost_per_unit>0 and r.connecty_price_per_unit>0;
    insert into public.billing_rates(cost_center_id,feature_id,model_id,unit,provider_cost_per_unit,
      connecty_price_per_unit,margin_multiplier,minimum_charge_credits,currency,effective_from,active,metadata)
    values(cc,tts,target,'character',base.provider_cost_per_unit,base.connecty_price_per_unit,
      base.margin_multiplier,base.minimum_charge_credits,base.currency,now(),true,
      jsonb_build_object('source','voice_v4_20261216','rate_basis',base.id,'character_cost_multiplier',item.factor));
  end loop;
end $voice$;
