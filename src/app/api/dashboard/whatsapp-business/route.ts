import { NextResponse } from "next/server";
import { inboxForOrganization, listOrganizationNumbers, loadBusinessOverview, toWhatsappContactId } from "@/lib/orkesio/business";
import { callOrkesio } from "@/lib/orkesio/client";
import { blockFailure, leadBlocked, noteBlockedPhone, setLeadBlocked } from "@/lib/orkesio/lead-block";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { validatePublicWriteRequest } from "@/lib/security/public-request-guard";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const limits: Record<string, number> = { description: 512, address: 256, email: 128 };

/** The company always comes from the session, never from the request. */
export async function GET(request: Request) {
  const workspace = await getMetaWorkspace(), organizationId = workspace?.organization?.id;
  if (!organizationId) return json({ error: "Entre de novo no painel." }, 401);
  const client = createServiceClient(), params = new URL(request.url).searchParams;
  try {
    const leadId = params.get("leadId");
    if (leadId) return json({ blocked: await leadBlocked(client, organizationId, leadId) });
    const numbers = await listOrganizationNumbers(client, organizationId);
    const selected = numbers.find(n => n.id === params.get("instanceId")) ?? numbers.find(n => n.connected) ?? null;
    return json({ numbers, overview: selected?.connected ? await loadBusinessOverview(client, organizationId, selected) : null });
  } catch (error) { return json({ error: blockFailure(error) }, 502); }
}

export async function POST(request: Request) {
  const guard = validatePublicWriteRequest({ headers: request.headers, requestUrl: request.url, routeKey: "whatsapp-business", maxPayloadBytes: 12000, rateLimit: { limit: 60, windowMs: 60000 } });
  if (!guard.ok) return json({ error: guard.message }, guard.status);
  const workspace = await getMetaWorkspace(), organizationId = workspace?.organization?.id, by = workspace?.user?.id ?? null;
  if (!organizationId) return json({ error: "Entre de novo no painel." }, 401);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const client = createServiceClient();
  try {
    if ((body?.action === "block" || body?.action === "unblock") && typeof body.leadId === "string") {
      return json({ ok: true, blocked: await setLeadBlocked(client, organizationId, body.leadId, body.action === "block", by) });
    }
    if (typeof body?.instanceId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.instanceId)) return json({ error: "Informe o número (instanceId)." }, 400);
    const inbox = await inboxForOrganization(client, organizationId, body.instanceId);
    if (body.action === "block" || body.action === "unblock") {
      const contact = toWhatsappContactId(text(body.contact, 80));
      if (contact.replace(/\D/g, "").length < 10) return json({ error: "Informe o número com DDD." }, 400);
      await callOrkesio(inbox, body.action === "block" ? { method: "PUT", path: "/blocks", body: { contact_id: contact } } : { method: "DELETE", path: `/blocks/${encodeURIComponent(contact)}` });
      await noteBlockedPhone(client, organizationId, contact, body.action === "block", by);
    } else if (body.action === "reply_create") {
      const shortcut = text(body.shortcut, 41).replace(/^\/+/, "").slice(0, 40), message = text(body.text, 4000);
      if (!shortcut || !message) return json({ error: "Informe o atalho e o texto." }, 400);
      await callOrkesio(inbox, { method: "POST", path: "/replies", body: { shortcut, on_whatsapp: body.onWhatsapp === true, message: { type: "text", text: message } } });
    } else if (body.action === "reply_delete" && text(body.replyId, 120)) {
      await callOrkesio(inbox, { method: "DELETE", path: `/replies/${encodeURIComponent(text(body.replyId, 120))}` });
    } else if (body.action === "profile" && typeof body.field === "string" && Object.hasOwn(limits, body.field)) {
      const value = text(body.value, 1000);
      if (value.length > limits[body.field]) return json({ error: `Use no máximo ${limits[body.field]} letras.` }, 400);
      if (body.field === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return json({ error: "E-mail inválido." }, 400);
      await callOrkesio(inbox, { method: "PATCH", path: "/business-profiles/me", body: { [body.field]: value } });
    } else return json({ error: "Pedido inválido." }, 400);
    return json({ ok: true });
  } catch (error) { return json({ error: blockFailure(error) }, 502); }
}
