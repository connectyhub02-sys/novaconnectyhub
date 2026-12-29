import "server-only";
import { randomInt } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAppBaseUrl } from "@/lib/sales-catalog/mercado-pago";
import { decryptCredentialValue, hashCredentialValue } from "@/lib/security/credentials-crypto";
import { fetchWhatsappOutbound } from "@/lib/whatsapp/outbound-delivery";
import { sameAttendancePhone } from "@/lib/whatsapp/responsible-attendance";
import { loadUazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";
import {
  ensureTrialForCompletedSignup,
  formatBrazilPhone,
  getAccountCompletionStatusForUser,
  loadSignupWhatsappTransport,
  markSignupCompleteIfReady,
  normalizeBrazilPhone,
  syncVerifiedPhoneWhatsappAvatar,
} from "./signup-completion";

/**
 * The person proves the number by writing to us: the panel shows a code, WhatsApp opens with the message ready
 * and the code that arrives, with the number that sent it, releases the account. We never write first.
 */
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const codePattern = /\bCH-([A-HJ-NP-Z2-9]{6})\b/i;
const codeMinutes = 60;
const codesPerHour = 20;
const table = "account_phone_verification_codes";
const hashCode = (code: string) => hashCredentialValue(`signup-whatsapp:${code.toUpperCase()}`);
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function readReleaseCode(text: string | null | undefined) {
  return text?.match(codePattern)?.[1].toUpperCase() ?? null;
}

/** The same Brazilian mobile, with and without the ninth digit. */
function phoneForms(phone: string) {
  if (/^55\d{2}9[6-9]\d{7}$/.test(phone)) return [phone, phone.slice(0, 4) + phone.slice(5)];
  if (/^55\d{2}[6-9]\d{7}$/.test(phone)) return [`${phone.slice(0, 4)}9${phone.slice(4)}`, phone];
  return [phone];
}

async function belongsToAnotherAccount(client: SupabaseClient, phone: string, userId: string) {
  const { data, error } = await client.from("profiles").select("id")
    .in("phone_normalized", phoneForms(phone)).not("phone_verified_at", "is", null).neq("id", userId).limit(1);
  if (error) throw new Error("Não foi possível conferir este WhatsApp.");
  return Boolean(data?.length);
}

export async function startWhatsappRelease(client: SupabaseClient, input: { userId: string; phone: string }) {
  const phone = normalizeBrazilPhone(input.phone);
  if (!phone) throw new Error("Informe um WhatsApp válido com DDD.");
  if (await belongsToAnotherAccount(client, phone, input.userId)) throw new Error("Este WhatsApp já está em outro cadastro.");
  const { count, error: countError } = await client.from(table).select("id", { count: "exact", head: true })
    .eq("user_id", input.userId).gte("created_at", new Date(Date.now() - 3600000).toISOString());
  if (countError) throw new Error("Não foi possível preparar a liberação. Tente novamente.");
  if ((count ?? 0) >= codesPerHour) throw new Error("Foram muitas tentativas seguidas. Aguarde alguns minutos.");

  const { instance } = await loadSignupWhatsappTransport(client);
  const number = normalizeBrazilPhone(instance.phone_number);
  if (!number) throw new Error("Nosso WhatsApp está indisponível agora. Tente em alguns minutos.");

  const code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join("");
  const now = new Date();
  // Earlier codes stay valid until they expire: the person may have an older message ready to send.
  const { data, error } = await client.from(table).insert({
    user_id: input.userId, phone: formatBrazilPhone(phone), phone_normalized: phone, code_hash: hashCode(code),
    expires_at: new Date(now.getTime() + codeMinutes * 60000).toISOString(), metadata: { source: "whatsapp_release" },
  }).select("id").single<{ id: string }>();
  if (error || !data) throw new Error("Não foi possível preparar a liberação. Tente novamente.");

  // A confirmed number is only replaced when the message arrives.
  const { error: profileError } = await client.from("profiles")
    .update({ phone: formatBrazilPhone(phone), phone_normalized: phone, updated_at: now.toISOString() })
    .eq("id", input.userId).is("phone_verified_at", null);
  if (profileError) throw new Error("Não foi possível salvar o seu WhatsApp.");

  const message = `Olá! Acabei de fazer meu cadastro na ConnectyHub. Meu código é CH-${code}. Pode liberar minha conta?`;
  const [full] = phoneForms(number);
  return { id: data.id, code: `CH-${code}`, number: full, numberLabel: formatBrazilPhone(full), message };
}

/** What the waiting screen asks. Any code of the same person counts, so an older message also releases it. */
export async function readWhatsappRelease(client: SupabaseClient, input: { userId: string; id: string }) {
  const { data: row } = await client.from(table).select("status, error_message, expires_at, created_at")
    .eq("id", input.id).eq("user_id", input.userId)
    .maybeSingle<{ status: string; error_message: string | null; expires_at: string; created_at: string }>();
  if (!row) return { state: "expired" as const, error: null };
  const { data: verified } = await client.from(table).select("id").eq("user_id", input.userId).eq("status", "verified")
    .gte("verified_at", row.created_at).limit(1);
  if (verified?.length) return { state: "released" as const, error: null };
  if (row.status === "failed") return { state: "failed" as const, error: row.error_message };
  if (row.status !== "pending" || Date.parse(row.expires_at) <= Date.now()) return { state: "expired" as const, error: null };
  return { state: "waiting" as const, error: null };
}

export type ReleasedAccount = { userId: string; phone: string; firstName: string | null; welcome: boolean; path: string };
export type ReleaseClaim = { released: ReleasedAccount; note?: undefined } | { released?: undefined; note: string };
const refuse = (note: string): ReleaseClaim => ({ note: `Nota interna: ${note}` });

/** Reads the code in a message that reached our number. Only the code and the sender decide; no model takes part. */
export async function claimWhatsappRelease(client: SupabaseClient, input: { text: string | null; phone: string | null }): Promise<ReleaseClaim | null> {
  const code = readReleaseCode(input.text);
  if (!code) return null;
  const { data: rows, error } = await client.from(table).select("id, user_id, phone_normalized, status, expires_at")
    .eq("code_hash", hashCode(code)).order("created_at", { ascending: false }).limit(1)
    .returns<Array<{ id: string; user_id: string; phone_normalized: string; status: string; expires_at: string }>>();
  if (error) throw new Error("release_lookup_failed");
  const row = rows?.[0];
  const again = "Oriente a voltar à tela do cadastro no painel, tocar em Abrir o WhatsApp e enviar a mensagem nova. Não diga que a conta foi liberada.";
  if (!row) return refuse(`o código de cadastro desta mensagem não existe. ${again}`);
  if (row.status === "verified") return refuse("a conta deste código já foi liberada antes. Diga que está tudo certo e que é só voltar ao painel.");
  if (row.status !== "pending" || Date.parse(row.expires_at) <= Date.now()) return refuse(`o código de cadastro desta mensagem venceu. ${again}`);
  const sender = normalizeBrazilPhone(input.phone);
  if (!sender) return refuse("não foi possível ler o número deste WhatsApp, então a conta não foi liberada. Só aceitamos números do Brasil no cadastro.");

  // The number that wrote is the proven one, even when another was typed. The typed form keeps its ninth digit.
  const phone = sameAttendancePhone(`+${row.phone_normalized}`, `+${sender}`) ? row.phone_normalized : phoneForms(sender)[0];
  const taken = async (): Promise<ReleaseClaim> => {
    await client.from(table).update({ status: "failed", error_message: "Este WhatsApp já está em outro cadastro. Use outro número." }).eq("id", row.id);
    return refuse("este WhatsApp já está em outro cadastro, então a conta nova não foi liberada. Oriente a entrar na conta antiga ou a se cadastrar com outro número. Não revele dados da outra conta.");
  };
  if (await belongsToAnotherAccount(client, phone, row.user_id)) return taken();
  const before = await getAccountCompletionStatusForUser({ userId: row.user_id, client });

  const now = new Date().toISOString();
  const claimed = await client.from(table).update({ status: "verified", verified_at: now, phone: formatBrazilPhone(phone), phone_normalized: phone })
    .eq("id", row.id).eq("status", "pending").select("id").maybeSingle();
  if (claimed.error) throw new Error("release_claim_failed");
  if (!claimed.data) return refuse("a conta deste código já foi liberada antes. Diga que está tudo certo e que é só voltar ao painel.");
  const saved = await client.from("profiles").update({
    phone: formatBrazilPhone(phone), phone_normalized: phone, phone_verified_at: now,
    phone_whatsapp_exists: true, phone_whatsapp_checked_at: now, updated_at: now,
  }).eq("id", row.user_id);
  if (saved.error?.code === "23505") return taken();
  if (saved.error) {
    await client.from(table).update({ status: "pending", verified_at: null }).eq("id", row.id);
    throw new Error("release_profile_failed");
  }
  await client.from(table).update({ status: "expired" }).eq("user_id", row.user_id).eq("status", "pending");

  const status = await markSignupCompleteIfReady(client, { userId: row.user_id, source: "whatsapp_release" });
  const welcome = status.isComplete && !before.signupCompletedAt;
  let path = "/dashboard/minha-conta";
  if (welcome) path = await prepareWorkspace(client, row.user_id);
  return { released: { userId: row.user_id, phone, firstName: firstName(status.fullName), welcome, path } };
}

/** Signup never creates a company. Only the accounts that came for a single service get its internal workspace. */
async function prepareWorkspace(client: SupabaseClient, userId: string) {
  const { data } = await client.auth.admin.getUserById(userId);
  const intent = data.user?.user_metadata?.signup_intent;
  const service = intent === "intelligence_service" ? { rpc: "ensure_intelligence_workspace", path: "/dashboard/consultas?tab=creditos" }
    : intent === "video_service" ? { rpc: "ensure_video_service_workspace", path: "/dashboard" } : null;
  if (service) {
    const { error } = await client.rpc(service.rpc, { p_user: userId });
    if (error) console.error("release_service_workspace_failed", { message: error.message });
    return service.path;
  }
  // Accounts from before this flow may already have a company waiting for the confirmed number.
  await ensureTrialForCompletedSignup({ userId, client }).catch(() => null);
  return "/dashboard/comecar";
}

function firstName(value: string | null) {
  const name = value?.trim().split(/\s+/)[0] ?? "";
  return name.length > 1 ? name.charAt(0).toLocaleUpperCase("pt-BR") + name.slice(1).toLocaleLowerCase("pt-BR") : null;
}

export function releaseMessages(account: Pick<ReleasedAccount, "firstName" | "welcome" | "path">, baseUrl: string) {
  const name = account.firstName ? `, ${account.firstName}` : "";
  const button = `Voltar ao painel|${baseUrl}${account.path}`;
  if (!account.welcome) return [{ path: "/send/menu", body: { type: "button", text: `Prontinho${name}! Este WhatsApp já está confirmado na sua conta.`, choices: [button], footerText: "ConnectyHub" } }];
  return [
    { path: "/send/text", body: { text: `Oi${name}! Tudo bem? Só um momentinho, já estou liberando a sua conta.`, linkPreview: false } },
    { path: "/send/menu", body: {
      type: "button", file: `${baseUrl}/brand/conta-liberada.jpg`, mimetype: "image",
      text: `Parabéns${name}! Sua conta na ConnectyHub foi liberada. 🎉\n\nAgora é só voltar ao painel. Eu te acompanho para montar a sua empresa e deixar o seu atendimento pronto.`,
      choices: [button], footerText: "ConnectyHub",
    } },
  ];
}

/** The two messages of a person at the desk: "um momentinho" and, seconds later, the released account. */
export async function sendReleaseMessages(client: SupabaseClient, input: {
  account: ReleasedAccount; organizationId: string; conversationId: string; leadId: string | null; tokenEncrypted: string; instanceId: string;
}, wait = pause) {
  const credentials = await loadUazapiCredentials(client), token = decryptCredentialValue(input.tokenEncrypted);
  for (const [index, message] of releaseMessages(input.account, getAppBaseUrl()).entries()) {
    await wait(index === 0 ? 1500 : 5000);
    const response = await fetchWhatsappOutbound(`${credentials.baseUrl}${message.path}`, {
      method: "POST", headers: { "Content-Type": "application/json", token }, signal: AbortSignal.timeout(25000),
      body: JSON.stringify({ number: input.account.phone, ...message.body, track_source: "connectyhub", track_id: `signup_release_${input.account.userId}_${index}` }),
    }, { instanceId: input.instanceId, client });
    // The account is already released: a lost first message never holds the one with the way back.
    if (!response.ok) { console.error("release_message_failed", { index, status: response.status }); continue; }
    const receipt = await response.json().catch(() => null) as { messageid?: string } | null;
    // The provider also reports this message to our webhook: the same id keeps a single line in the conversation.
    await client.from("conversation_messages").insert({
      provider_message_id: receipt?.messageid ?? null,
      organization_id: input.organizationId, conversation_id: input.conversationId, lead_id: input.leadId, whatsapp_instance_id: input.instanceId,
      provider: "uazapi", direction: "outbound", message_type: message.path === "/send/menu" ? "interactive" : "text",
      text_content: message.body.text, occurred_at: new Date().toISOString(), payload: { delivery_source: "signup_release" },
    });
  }
  await syncVerifiedPhoneWhatsappAvatar(client, { userId: input.account.userId, phoneNormalized: input.account.phone }).catch(() => null);
}
