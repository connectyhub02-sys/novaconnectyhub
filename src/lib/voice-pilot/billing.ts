import type { SupabaseClient } from "@supabase/supabase-js";
import { meterUsageEvent } from "@/lib/billing/metered-usage";
import { baseRate, voiceAgentCharge, voiceAgentFeature } from "@/lib/voice-agents/service";

/** Menor tempo que vale a pena atender: com menos saldo que isso, a ligação vira mensagem. */
export const minimumCallSeconds = 60;
const charged = ["Conversa atendida", "Áudio enviado"];

/** Preço por minuto e saldo de quem paga. A linha da própria ConnectyHub não tem débito. */
export async function voiceCredit(db: SupabaseClient, org: string) {
  const own = await db.from("organizations").select("plan_code,billing_organization_id").eq("id", org).single();
  if (own.error) throw Error("storage");
  const payer = own.data.billing_organization_id ?? org;
  const [plan, wallet] = await Promise.all([
    payer === org ? own : db.from("organizations").select("plan_code").eq("id", payer).single(),
    db.from("credit_wallets").select("balance_credits,reserved_credits").eq("organization_id", payer).maybeSingle(),
  ]);
  if (plan.error || wallet.error) throw Error("storage");
  const free = plan.data.plan_code === "internal";
  const price = (await baseRate(db, plan.data.plan_code ?? null)).connectyPricePerUnit;
  const available = Math.max(0, Number(wallet.data?.balance_credits ?? 0) - Number(wallet.data?.reserved_credits ?? 0));
  const seconds = free ? Infinity : Math.floor((available / price) * 60);
  return { free, price, seconds, enough: seconds >= minimumCallSeconds };
}
export type VoiceCredit = Awaited<ReturnType<typeof voiceCredit>>;

/** Cobra as ligações terminadas. Cada ligação tem um identificador próprio: repetir a rotina não cobra de novo. */
export async function meterVoiceCalls(db: SupabaseClient, now = Date.now()) {
  const { data, error } = await db.from("voice_sdr_events").select("id,organization_id,lead_id,kind,result,seconds,created_at")
    .is("metered_at", null).gt("seconds", 0).gte("created_at", new Date(now - 3 * 86400000).toISOString()).order("created_at").limit(50);
  if (error) throw Error("Voice calls unavailable");
  let done = 0;
  for (const call of data ?? []) {
    try {
      let credits = 0, usage: string | null = null;
      if (charged.includes(call.result)) {
        const { price, free } = await voiceCredit(db, call.organization_id);
        const charge = voiceAgentCharge(call.seconds, null, { connectyPricePerUnit: price, minimumChargeCredits: 0 });
        const metered = await meterUsageEvent(db, {
          organizationId: call.organization_id, leadId: call.lead_id, provider: "elevenlabs", featureCode: voiceAgentFeature, modelId: "elevenlabs-agents",
          minutes: charge.minutes, connectyChargeCreditsOverride: charge.credits, providerCostOverride: charge.providerCostBrl,
          requestId: "voice-call:" + call.id, debitDescription: "Ligação de voz no WhatsApp", occurredAt: call.created_at,
          metadata: { source: "whatsapp_voice_call", call_id: call.id, kind: call.kind, duration_seconds: call.seconds },
        });
        credits = free ? 0 : metered.chargeCredits;
        usage = metered.usageEventId;
      }
      const saved = await db.from("voice_sdr_events").update({ metered_at: new Date(now).toISOString(), charged_credits: credits, usage_event_id: usage }).eq("id", call.id).is("metered_at", null);
      if (!saved.error) done++;
    } catch (e) {
      console.error("voice_call_metering_pending", { call: call.id, message: e instanceof Error ? e.message : "unknown" });
    }
  }
  return { processed: done };
}
