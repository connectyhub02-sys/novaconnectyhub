"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { createServiceClient } from "@/lib/supabase/service";
import { callOrkesio, OrkesioError } from "./client";
import { inboxForOrganization, toWhatsappContactId } from "./business";
import { noteBlockedPhone } from "./lead-block";

const profileFields = new Set(["description", "address", "email"]);

async function context(formData: FormData) {
  const workspace = await getMetaWorkspace();
  const pagePath = workspace?.profile.isPlatformAdmin ? "/admin/whatsapp-business" : "/dashboard/whatsapp-business";
  const organizationId = workspace?.organization?.id;
  if (!organizationId) redirect("/login?next=%2Fdashboard%2Fwhatsapp-business");
  const instanceId = String(formData.get("instanceId") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(instanceId)) throw new Error("Número inválido.");
  const client = createServiceClient();
  if (workspace?.profile.isPlatformAdmin) {
    // Refuse stale or archived instances before opening the internal inbox.
    const { data } = await client.from("whatsapp_instances").select("id")
      .eq("organization_id", organizationId).eq("id", instanceId).eq("status", "connected").maybeSingle();
    if (!data || workspace.organization?.planCode !== "internal") throw new Error("Número interno indisponível.");
  }
  const inbox = await inboxForOrganization(client, organizationId, instanceId);
  const note = (contactId: string, blocked: boolean) => noteBlockedPhone(client, organizationId, contactId, blocked, workspace?.user?.id ?? null);
  return { inbox, instanceId, pagePath, note };
}

function back(pagePath: string, instanceId: string, tab: string, outcome: { ok?: string; erro?: string }): never {
  revalidatePath(pagePath);
  const params = new URLSearchParams({ n: instanceId, aba: tab });
  if (outcome.ok) params.set("ok", outcome.ok);
  if (outcome.erro) params.set("erro", outcome.erro);
  redirect(`${pagePath}?${params.toString()}`);
}

function failure(error: unknown) {
  if (error instanceof OrkesioError) {
    if (error.code === "inbox_not_connected" || error.code === "disconnected") return "O número está desconectado. Conecte o WhatsApp e tente de novo.";
    if (error.code === "not_admin" || error.status === 404) return "Este número não é uma conta WhatsApp Business.";
    return error.message;
  }
  return error instanceof Error ? error.message : "Não foi possível salvar agora.";
}

export async function saveBusinessProfileField(formData: FormData) {
  const { inbox, instanceId, pagePath } = await context(formData);
  const field = String(formData.get("field") ?? "");
  const value = String(formData.get("value") ?? "").trim();
  if (!profileFields.has(field)) back(pagePath, instanceId, "perfil", { erro: "Campo inválido." });
  const limit = field === "description" ? 512 : field === "address" ? 256 : 128;
  if (value.length > limit) back(pagePath, instanceId, "perfil", { erro: `Use no máximo ${limit} caracteres.` });
  if (field === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) back(pagePath, instanceId, "perfil", { erro: "E-mail inválido." });
  let outcome: { ok?: string; erro?: string };
  try {
    await callOrkesio(inbox, { method: "PATCH", path: "/business-profiles/me", body: { [field]: value } });
    outcome = { ok: "Perfil comercial atualizado no WhatsApp." };
  } catch (error) {
    outcome = { erro: failure(error) };
  }
  back(pagePath, instanceId, "perfil", outcome);
}

export async function createQuickReply(formData: FormData) {
  const { inbox, instanceId, pagePath } = await context(formData);
  const shortcut = String(formData.get("shortcut") ?? "").trim().replace(/^\/+/, "").slice(0, 40);
  const text = String(formData.get("text") ?? "").trim().slice(0, 4000);
  const onWhatsapp = formData.get("onWhatsapp") === "on";
  if (!shortcut || !text) back(pagePath, instanceId, "respostas", { erro: "Informe o atalho e o texto da resposta." });
  let outcome: { ok?: string; erro?: string };
  try {
    await callOrkesio(inbox, { method: "POST", path: "/replies", body: { shortcut, on_whatsapp: onWhatsapp, message: { type: "text", text } } });
    outcome = { ok: onWhatsapp ? "Resposta rápida criada, também no celular." : "Resposta rápida criada." };
  } catch (error) {
    outcome = { erro: failure(error) };
  }
  back(pagePath, instanceId, "respostas", outcome);
}

export async function deleteQuickReply(formData: FormData) {
  const { inbox, instanceId, pagePath } = await context(formData);
  const replyId = String(formData.get("replyId") ?? "");
  let outcome: { ok?: string; erro?: string };
  try {
    await callOrkesio(inbox, { method: "DELETE", path: `/replies/${encodeURIComponent(replyId)}` });
    outcome = { ok: "Resposta rápida apagada." };
  } catch (error) {
    outcome = { erro: failure(error) };
  }
  back(pagePath, instanceId, "respostas", outcome);
}

export async function blockWhatsappContact(formData: FormData) {
  const { inbox, instanceId, pagePath, note } = await context(formData);
  const contactId = toWhatsappContactId(String(formData.get("contact") ?? ""));
  const tab = String(formData.get("returnTab") ?? "bloqueados");
  if (!contactId || contactId.replace(/\D/g, "").length < 10) back(pagePath, instanceId, tab, { erro: "Informe o número com DDD (e DDI, se não for do Brasil)." });
  let outcome: { ok?: string; erro?: string };
  try {
    await callOrkesio(inbox, { method: "PUT", path: "/blocks", body: { contact_id: contactId } });
    await note(contactId, true);
    outcome = { ok: "Contato bloqueado no WhatsApp." };
  } catch (error) {
    outcome = { erro: failure(error) };
  }
  back(pagePath, instanceId, tab, outcome);
}

export async function unblockWhatsappContact(formData: FormData) {
  const { inbox, instanceId, pagePath, note } = await context(formData);
  const contactId = String(formData.get("contact") ?? "");
  let outcome: { ok?: string; erro?: string };
  try {
    await callOrkesio(inbox, { method: "DELETE", path: `/blocks/${encodeURIComponent(contactId)}` });
    await note(contactId, false);
    outcome = { ok: "Contato desbloqueado." };
  } catch (error) {
    outcome = { erro: failure(error) };
  }
  back(pagePath, instanceId, "bloqueados", outcome);
}

export async function saveProtectionRegion(formData: FormData) {
  const { inbox, instanceId, pagePath } = await context(formData);
  const [state, city] = String(formData.get("region") ?? "").split("|");
  if (state && !/^[a-z]{2}$/.test(state)) back(pagePath, instanceId, "protecao", { erro: "Região inválida." });
  if (city && !/^[a-z0-9_-]{2,60}$/.test(city)) back(pagePath, instanceId, "protecao", { erro: "Cidade inválida." });
  const body: Record<string, unknown> = { mode: "internal", country: "br" };
  if (state) body.state = state;
  if (city) body.city = city;
  let outcome: { ok?: string; erro?: string };
  try {
    await callOrkesio(inbox, { method: "PATCH", path: "/inbox/proxy", body });
    outcome = { ok: "Proteção ajustada. O número reconecta sozinho em alguns segundos." };
  } catch (error) {
    outcome = { erro: failure(error) };
  }
  back(pagePath, instanceId, "protecao", outcome);
}
