import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { linkPendingStorePushConsents, resolveStoreVisitorLead } from "./store-push";
import { readStoreHandoffCode } from "./store-handoff-code";
import { touchSiteVisitor } from "@/lib/tracking/site-visitors";
import { platformWhatsappOrganizationSlug } from "@/lib/whatsapp/conversation-panel-scope";

type Json = Record<string, unknown>;
const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {});

/** Saves the exact location a store visitor shared; goes straight to the lead file when the store knows them. */
export async function saveStoreVisitorLocation(client: SupabaseClient, input: {
  organizationId: string; visitorId: string; sessionId: string | null; latitude: number; longitude: number; accuracy: number | null;
}) {
  const leadId = await resolveStoreVisitorLead(client, input.organizationId, { visitorId: input.visitorId, sessionId: input.sessionId });
  const now = new Date().toISOString();
  await client.from("store_visitor_locations").upsert({
    organization_id: input.organizationId, visitor_cookie_id: input.visitorId, lead_id: leadId,
    latitude: input.latitude, longitude: input.longitude, accuracy_m: input.accuracy, captured_at: now,
  }, { onConflict: "organization_id,visitor_cookie_id" });
  if (leadId) await copyLocationToLead(client, input.organizationId, leadId);
  return { leadId };
}

/** The newest exact location of the lead's browsers becomes the lead's `precise_location`. */
export async function copyLocationToLead(client: SupabaseClient, organizationId: string, leadId: string) {
  const { data: identities } = await client.from("lead_web_identities").select("identity_value")
    .eq("organization_id", organizationId).eq("lead_id", leadId).eq("identity_type", "visitor_cookie").limit(20);
  const visitors = (identities ?? []).map(row => row.identity_value as string).filter(Boolean);
  if (visitors.length) {
    await client.from("store_visitor_locations").update({ lead_id: leadId })
      .eq("organization_id", organizationId).in("visitor_cookie_id", visitors).is("lead_id", null);
  }
  const { data: location } = await client.from("store_visitor_locations").select("latitude,longitude,accuracy_m,captured_at")
    .eq("organization_id", organizationId).eq("lead_id", leadId).order("captured_at", { ascending: false }).limit(1).maybeSingle();
  if (!location) return;
  const { data: lead } = await client.from("leads").select("metadata").eq("organization_id", organizationId).eq("id", leadId).maybeSingle();
  if (!lead) return;
  const metadata = record(lead.metadata);
  const current = record(metadata.precise_location);
  if (current.captured_at === location.captured_at) return;
  await client.from("leads").update({ metadata: { ...metadata, precise_location: {
    latitude: location.latitude, longitude: location.longitude, accuracy_m: location.accuracy_m, captured_at: location.captured_at, source: "store_gps",
  } } }).eq("organization_id", organizationId).eq("id", leadId);
}

/**
 * The visitor typed a contact in the store: the cold visitor file now points to that lead (hot).
 * A typed contact proves nothing, so the browser is only recognised as the lead (`recognizeBrowser`)
 * when this same sign-up created the lead. Otherwise the link exists only in the owner's panel, and
 * the store never shows the browser the name or phone of a lead that already existed.
 */
export async function linkStoreContactToVisitor(client: SupabaseClient, input: {
  organizationId: string; leadId: string; visitorId: string; sessionId: string | null; recognizeBrowser: boolean;
}) {
  const now = new Date().toISOString();
  if (input.recognizeBrowser) {
    for (const [type, value] of [["visitor_cookie", input.visitorId], ["session_cookie", input.sessionId]] as const) {
      if (!value) continue;
      const { data: existing, error } = await client.from("lead_web_identities").select("id,lead_id,metadata")
        .eq("organization_id", input.organizationId).eq("identity_type", type).eq("identity_value", value).maybeSingle();
      if (error) throw new Error(error.message);
      // A browser that already belongs to someone is never moved to another person.
      if (existing?.lead_id) continue;
      const link = { lead_id: input.leadId, confidence: 0.9, last_seen_at: now, metadata: { ...record(existing?.metadata), linked_by: "store_newsletter" } };
      const saved = existing
        ? await client.from("lead_web_identities").update(link).eq("id", existing.id).is("lead_id", null)
        : await client.from("lead_web_identities").insert({ organization_id: input.organizationId, identity_type: type, identity_value: value, first_seen_at: now, ...link });
      if (saved.error) throw new Error(saved.error.message);
    }
    await client.from("commerce_sessions").update({ lead_id: input.leadId })
      .eq("organization_id", input.organizationId).eq("visitor_cookie_id", input.visitorId).is("lead_id", null);
    await linkPendingStorePushConsents(client, input.organizationId, input.leadId).catch(() => 0);
    await copyLocationToLead(client, input.organizationId, input.leadId).catch(() => undefined);
  }
  const { data: visitor, error } = await client.from("site_visitors").select("lead_id")
    .eq("organization_id", input.organizationId).eq("visitor_cookie_id", input.visitorId).maybeSingle();
  if (error) throw new Error(error.message);
  if (visitor?.lead_id) return;
  await touchSiteVisitor(client, {
    organizationId: input.organizationId, visitorId: input.visitorId, eventType: "store_newsletter_subscribed",
    payload: { session_cookie_id: input.sessionId, lead_id: input.leadId },
  });
}

/** Visitor tapped the store's WhatsApp button; the code goes in the message text. */
export async function recordStoreWhatsappHandoff(client: SupabaseClient, input: {
  organizationId: string; code: string; visitorId: string; sessionId: string | null; pagePath: string | null; productId: string | null; userId?: string | null;
}) {
  const {data:created,error}=await client.from("store_whatsapp_handoffs").upsert({
    organization_id: input.organizationId, code: input.code, visitor_cookie_id: input.visitorId,
    session_cookie_id: input.sessionId, page_path: input.pagePath, product_id: input.productId, user_id: input.userId ?? null,
  }, { onConflict: "organization_id,code", ignoreDuplicates: true }).select("code").maybeSingle();
  if(error || !created)return;
  const payload={visitor_cookie_id:input.visitorId,session_cookie_id:input.sessionId,page_path:input.pagePath};
  await touchSiteVisitor(client,{organizationId:input.organizationId,visitorId:input.visitorId,
    eventType:"store_whatsapp_clicked",payload}).catch(()=>undefined);
  await client.from("site_visitors").update({whatsapp_clicked_at:new Date().toISOString()})
    .eq("organization_id",input.organizationId).eq("visitor_cookie_id",input.visitorId).eq("is_bot",false);
  await client.from("intelligence_events").insert({
    scope:"organization",organization_id:input.organizationId,source_type:"client_marketing_tracking",
    source_id:input.visitorId,event_type:"store_whatsapp_clicked",title:"Clicou no botão do WhatsApp",
    summary:"Clique na loja. O vínculo depende da chegada da mensagem.",confidence:1,
    visibility:"organization",tags:["lead_tracking","store_handoff"],payload,
  });
}

/**
 * The WhatsApp message arrived with the code: that browser (pages, notices, GPS) is this lead.
 * Codes are valid for 7 days and claimed once.
 */
export async function claimStoreWhatsappHandoff(client: SupabaseClient, input: { organizationId: string; leadId: string; conversationId: string | null; text: string | null }) {
  const code = readStoreHandoffCode(input.text);
  if (!code) return null;
  if(code.length===24){
    if(!input.conversationId)return null;
    const {createHash}=await import("node:crypto");
    const {data,error}=await client.rpc("claim_private_whatsapp",{
      p_hash:createHash("sha256").update(code).digest("hex"),p_org:input.organizationId,
      p_lead:input.leadId,p_thread:input.conversationId,
    });
    if(error) throw Error("Falha ao confirmar a origem social.");
    return data===true?{code,pagePath:null}:null;
  }
  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const { data: handoff } = await client.from("store_whatsapp_handoffs")
    .update({ lead_id: input.leadId, claimed_at: new Date().toISOString() })
    .eq("organization_id", input.organizationId).eq("code", code).is("claimed_at", null).gte("created_at", since)
    .select("visitor_cookie_id,session_cookie_id,page_path,product_id,user_id").maybeSingle();
  if (!handoff) return null;
  const now = new Date().toISOString();
  // A shared browser must not move another person's conversations or orders.
  const safeBrowser = await mergeEarlierLeadsOfBrowser(client, {
    organizationId: input.organizationId, keepLeadId: input.leadId,
    identities: [["visitor_cookie", handoff.visitor_cookie_id], ["session_cookie", handoff.session_cookie_id]],
  });
  if(!safeBrowser)return null;
  for (const [type, value] of [["visitor_cookie", handoff.visitor_cookie_id], ["session_cookie", handoff.session_cookie_id]] as const) {
    if (!value) continue;
    const { data: existing } = await client.from("lead_web_identities").select("id,metadata")
      .eq("organization_id", input.organizationId).eq("identity_type", type).eq("identity_value", value).limit(1).maybeSingle();
    const metadata = { ...record(existing?.metadata), linked_by: "store_whatsapp_handoff" };
    if (existing) {
      await client.from("lead_web_identities").update({ lead_id: input.leadId, conversation_id: input.conversationId, confidence: 0.95, last_seen_at: now, metadata }).eq("id", existing.id);
    } else {
      await client.from("lead_web_identities").insert({ organization_id: input.organizationId, lead_id: input.leadId, conversation_id: input.conversationId,
        identity_type: type, identity_value: value, confidence: 0.95, first_seen_at: now, last_seen_at: now, metadata });
    }
  }
  // The visitor file (cold lead) is now this lead: hot.
  await client.from("site_visitors").update({ lead_id: input.leadId, temperature: "quente", updated_at: now })
    .eq("organization_id", input.organizationId).eq("visitor_cookie_id", handoff.visitor_cookie_id);
  await client.from("commerce_sessions").update({ lead_id: input.leadId })
    .eq("organization_id", input.organizationId).eq("visitor_cookie_id", handoff.visitor_cookie_id).is("lead_id", null);
  // The lead file finds this browser's visits by these ids.
  const { data: lead } = await client.from("leads").select("metadata").eq("organization_id", input.organizationId).eq("id", input.leadId).maybeSingle();
  if (lead) {
    const metadata = record(lead.metadata);
    await client.from("leads").update({ metadata: { ...metadata,
      web_identity: { visitor_cookie_id: handoff.visitor_cookie_id, session_cookie_id: handoff.session_cookie_id, linked_at: now },
      ...(handoff.user_id ? { platform_user_id: handoff.user_id } : {}),
    } }).eq("organization_id", input.organizationId).eq("id", input.leadId);
  }
  if (await isPlatformOrganization(client, input.organizationId)) {
    // ConnectyHub's own site and panel: those visits were recorded without a company. They belong to
    // ConnectyHub's WhatsApp lead now, with the browser's notices.
    await client.from("intelligence_events").update({ organization_id: input.organizationId })
      .is("organization_id", null).in("source_type", ["platform_marketing_tracking", "platform_user_activity"])
      .eq("payload->>visitor_cookie_id", handoff.visitor_cookie_id);
    await client.from("push_subscriptions").update({ lead_id: input.leadId })
      .eq("visitor_cookie_id", handoff.visitor_cookie_id).eq("subscription_scope", "platform").is("lead_id", null);
  }
  await linkPendingStorePushConsents(client, input.organizationId, input.leadId).catch(() => 0);
  await copyLocationToLead(client, input.organizationId, input.leadId).catch(() => undefined);
  await client.from("intelligence_events").insert({
    scope: "organization", organization_id: input.organizationId, source_type: "client_marketing_tracking", source_id: handoff.visitor_cookie_id,
    event_type: "store_whatsapp_handoff", title: "Cliente veio da loja para o WhatsApp",
    summary: `O cliente navegou na loja${handoff.page_path ? ` (${handoff.page_path})` : ""} e chamou no WhatsApp pelo botão.`,
    confidence: 1, visibility: "organization", tags: ["store_handoff", "lead_tracking"],
    payload: { visitor_cookie_id: handoff.visitor_cookie_id, session_cookie_id: handoff.session_cookie_id, lead_id: input.leadId, page_path: handoff.page_path, product_id: handoff.product_id },
  }).then(() => undefined, () => undefined);
  return { code, pagePath: handoff.page_path as string | null };
}

export async function loadPlatformWhatsappOrganizationId(client: SupabaseClient) {
  const { data } = await client.from("organizations").select("id").eq("slug", platformWhatsappOrganizationSlug).limit(1).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

async function isPlatformOrganization(client: SupabaseClient, organizationId: string) {
  return (await loadPlatformWhatsappOrganizationId(client)) === organizationId;
}

/** Lead files this browser already belonged to, other than keepLeadId, merged into it. */
async function mergeEarlierLeadsOfBrowser(client: SupabaseClient, input: {
  organizationId: string; keepLeadId: string; identities: ReadonlyArray<readonly [string, string | null]>;
}) {
  const others = new Set<string>();
  for (const [type, value] of input.identities) {
    if (!value) continue;
    const { data,error } = await client.from("lead_web_identities").select("lead_id")
      .eq("organization_id", input.organizationId).eq("identity_type", type).eq("identity_value", value);
    if(error)return false;
    for (const row of (data ?? []) as Array<{ lead_id: string | null }>) {
      if (row.lead_id && row.lead_id !== input.keepLeadId) others.add(row.lead_id);
    }
  }
  if(others.size>1)return false;
  for(const id of others){
    const existing=await client.from("leads").select("id,channel,phone_number")
      .eq("organization_id",input.organizationId).eq("id",id).maybeSingle();
    if(existing.error || !existing.data)return false;
    if(["instagram_direct","facebook_messenger","whatsapp"].includes(existing.data.channel) || existing.data.phone_number){
      const {linkedChannels}=await import("@/lib/leads/private-channels");
      const group=await linkedChannels(client,input.organizationId,input.keepLeadId);
      if(!group.some(row=>row.lead_id===id))return false;
      // Already linked with better evidence. Never physically merge private channels.
      others.delete(id);
    }
  }
  const merged: string[] = [];
  for (const dropLeadId of others) {
    const { data, error } = await client.rpc("merge_leads_into", { p_org: input.organizationId, p_keep: input.keepLeadId, p_drop: dropLeadId });
    if (error) { console.warn("lead_merge_failed", error.message); continue; }
    if ((data as { merged?: boolean } | null)?.merged) merged.push(dropLeadId);
  }
  if (merged.length) {
    await client.from("intelligence_events").insert({
      scope: "organization", organization_id: input.organizationId, source_type: "client_marketing_tracking",
      source_id: input.keepLeadId, event_type: "lead_files_merged", title: "Arquivos do mesmo cliente unidos",
      summary: "O histórico da visita à loja foi vinculado ao atendimento no WhatsApp.",
      confidence: 0.95, visibility: "organization", tags: ["lead_merge", "store_whatsapp_handoff"],
      payload: { lead_id: input.keepLeadId, merged_lead_ids: merged },
    });
  }
  return merged.length===others.size;
}
