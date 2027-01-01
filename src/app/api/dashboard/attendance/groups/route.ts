import { NextResponse, type NextRequest } from "next/server";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { assertBillableAccess, BillingAccessError } from "@/lib/billing/trial";
import { getClientAgentsWorkspace } from "@/lib/client-os/agents";
import { currentOrganizationToClientCompany } from "@/lib/client-os/current-company";
import { inngest } from "@/lib/inngest/client";
import { createServiceClient } from "@/lib/supabase/service";
import { resolveClientWhatsappOperationalContext } from "@/lib/whatsapp/channel-operations";
import { closeRoomNow, loadGroupCenter, loadGroupChat, openRoomNow, sendGroupMessage, syncGroupCenter, type ChatAttachment } from "@/lib/whatsapp/group-center";
import { toVoiceNote } from "@/lib/whatsapp/voice-note";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const headers = { "Cache-Control": "no-store" };
const uuid = /^[0-9a-f-]{36}$/i;
const place = /^[0-9-]{5,40}@(g\.us|newsletter)$/;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

/** The signed-in company and one of its own agents; nothing of this comes from the request. */
async function open(agentId: string) {
  const workspace = await getOperationWorkspace();
  if (!workspace) return fail("Sessão obrigatória.", 401);
  if (!workspace.organization) return fail("Cadastre uma empresa antes de usar os grupos.", 422);
  if (!uuid.test(agentId)) return fail("Escolha o agente.", 422);
  const { agents } = await getClientAgentsWorkspace({ userId: workspace.user.id, organizationId: workspace.organization.id, company: currentOrganizationToClientCompany(workspace.organization) });
  const agent = agents.find(item => item.id === agentId);
  if (!agent) return fail("Escolha um agente da sua empresa.", 422);
  const client = createServiceClient();
  return { workspace, organizationId: workspace.organization.id, agentIds: agents.map(item => item.id), agent, agentName: agent.personaName || agent.name, client, context: await resolveClientWhatsappOperationalContext(client, workspace.organization.id, agent.id) };
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams, chat = params.get("chat"), before = params.get("before");
  if (chat && !place.test(chat)) return fail("Grupo inválido.", 400);
  if (before && !Number.isFinite(Date.parse(before))) return fail("Página inválida.", 400);
  try {
    const found = await open(params.get("agentId") ?? "");
    if (found instanceof NextResponse) return found;
    const { client, context, organizationId, agentName, agent, agentIds } = found;
    return NextResponse.json(chat
      ? { chat: await loadGroupChat(client, context, { organizationId, jid: chat, agentName, before: before ? new Date(before).toISOString() : null }) }
      : { center: await loadGroupCenter(client, context, { organizationId, agentId: agent.id, agentName, agentIds }) }, { headers });
  } catch (error) {
    console.error("[AttendanceGroups]", error instanceof Error ? error.message : error);
    return fail(error instanceof Error && /^(Conecte|Não foi possível)/.test(error.message) ? error.message : "Não foi possível abrir os grupos agora.", 503);
  }
}

const maxFile = 16 * 1024 * 1024;
async function readAttachment(file: FormDataEntryValue | null): Promise<ChatAttachment | null> {
  if (!(file instanceof File) || !file.size) return null;
  if (file.size > maxFile) throw new Error("Envie um arquivo de até 16 MB.");
  const type = file.type.split(";")[0], name = file.name.replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 120) || "arquivo";
  const kind = /^image\/(jpeg|png|webp)$/.test(type) ? "image" : type === "video/mp4" ? "video" : type.startsWith("audio/") || type === "video/webm" ? "audio"
    : /^(application\/pdf|text\/(plain|csv)|application\/(msword|vnd\.(ms-excel|openxmlformats-officedocument\.[a-z.]+)))$/.test(type) ? "document" : null;
  if (!kind) throw new Error("Este tipo de arquivo não é aceito. Envie foto, vídeo MP4, áudio, PDF ou documento.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ready = kind === "audio" ? await toVoiceNote(bytes) : Buffer.from(bytes);
  return { kind, name, data: `data:${kind === "audio" ? "audio/ogg" : type};base64,${ready.toString("base64")}` };
}

export async function POST(request: NextRequest) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > maxFile + 1024 * 1024) return fail("Envie um arquivo de até 16 MB.", 413);
  const form = await request.formData().catch(() => null), value = (key: string) => { const item = form?.get(key); return typeof item === "string" ? item.trim() : ""; };
  if (!form) return fail("Pedido inválido.", 400);
  const jid = value("chat"), action = value("action");
  if (action !== "sync" && !place.test(jid)) return fail("Escolha o grupo ou canal.", 400);
  try {
    const found = await open(value("agentId"));
    if (found instanceof NextResponse) return found;
    const { client, context, organizationId, workspace, agent } = found;
    await assertBillableAccess({ organizationId });
    if (action === "sync") return NextResponse.json({ ok: true, ...await syncGroupCenter(client, context, { organizationId, force: value("force") === "1" }) }, { headers });
    if (action === "send") {
      const text = value("text").replace(/\r\n/g, "\n"), attachment = await readAttachment(form.get("file"));
      if (!text && !attachment) return fail("Escreva a mensagem.", 422);
      if (text.length > 4000) return fail("A mensagem pode ter até 4.000 letras.", 422);
      await sendGroupMessage(client, context, { organizationId, jid, text, attachment, userId: workspace.user.id, userName: workspace.profile.fullName ?? "Equipe", admin: workspace.profile.isPlatformAdmin });
      return NextResponse.json({ ok: true, message: "Mensagem enviada." }, { headers });
    }
    if (action === "open_room" || action === "close_room") {
      const ids: string[] = [];
      if (action === "close_room") ids.push(await closeRoomNow(client, context, jid));
      else {
        const target = await client.from("whatsapp_channel_targets").select("id").eq("whatsapp_instance_id", context.instance.id).eq("provider_jid", jid).eq("target_type", "group").maybeSingle();
        if (!target.data) return fail("Atualize a lista de grupos antes de abrir a sala.", 422);
        ids.push((await openRoomNow(client, context, { organizationId, agentId: agent.id, jid, targetId: target.data.id, minutes: Number(value("minutes")) || 60 })).items[0].id);
      }
      for (const itemId of ids) await inngest.send({ name: "connectyhub/whatsapp.outbound.requested", data: { itemId } });
      return NextResponse.json({ ok: true, message: action === "close_room" ? "A sala está fechando." : "A sala está abrindo." }, { headers });
    }
    return fail("Ação inválida.", 400);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Não foi possível concluir.", error instanceof BillingAccessError ? 402 : 400);
  }
}
