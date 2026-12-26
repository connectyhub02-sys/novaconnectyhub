import type { SupabaseClient } from "@supabase/supabase-js";
import { getContractAccess } from "@/lib/billing/contract-access";
import { passwordLink } from "./password-link";
export { hidePasswordCode } from "./password-link";

/**
 * What the clone Eliane may do for a client of ConnectyHub. She reads the account of the person who is writing, and
 * only when that WhatsApp is the one of the account. She never gives credits, changes values or sees a password:
 * what goes beyond becomes a case for Max, with the evidence.
 */
type Json = Record<string, unknown>;
export type SupportPerson = { id: string; email: string | null; full_name: string | null; phone_verified_at: string | null; is_platform_admin: boolean | null };
export type SupportSession = { client: SupabaseClient; person: SupportPerson | null; leadId: string; conversationId: string; runId: string; sendText: (text: string) => Promise<unknown>; assertCurrent: () => Promise<unknown> };
const subjects = ["creditos", "acesso", "produtos", "agente", "pagamento", "outro"];
const record = (v: unknown): Json => (v && typeof v === "object" && !Array.isArray(v) ? v as Json : {});
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const round = (n: number) => Math.round(n * 10) / 10;
const site = () => (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://www.connectyhub.com.br").replace(/\/$/, "");

const uses: [RegExp, string][] = [[/external_ai|openai|api/i, "API de IA (seu sistema conectado)"], [/voice_agent|call/i, "Ligações"], [/voice|speech|studio|tts|clone_voice/i, "Voz e áudio"], [/image|video|creative/i, "Imagens e vídeos"],
  [/follow_up/i, "Retomadas de conversa"], [/chat|memory|analysis|state|learning|handoff|transcription|summary/i, "Respostas e memória do agente no WhatsApp"]];
export const friendlyUse = (code: string) => uses.find(([test]) => test.test(code))?.[1] ?? "Outros usos de IA";

type Usage = { id: string; feature_code: string; status: string; connecty_charge_credits: number | string; billing_mode: string; occurred_at: string };
type Movement = { transaction_type: string; amount_credits: number | string; usage_event_id: string | null; description: string | null; created_at: string };
/** Only what the records prove. A high bill with matching records is use, not a mistake. */
export function creditFindings(usage: Usage[], movements: Movement[], complete = true) {
  const findings: string[] = [], debits = movements.filter(m => m.transaction_type === "debit");
  const byEvent = new Map<string, number>();
  for (const d of debits) if (d.usage_event_id) byEvent.set(d.usage_event_id, (byEvent.get(d.usage_event_id) ?? 0) + 1);
  const twice = [...byEvent.values()].filter(n => n > 1).length;
  if (twice) findings.push(`${twice} uso(s) cobrado(s) mais de uma vez.`);
  const failed = usage.filter(u => /fail|error|cancel/i.test(u.status) && Number(u.connecty_charge_credits) > 0 && byEvent.has(u.id)).length;
  if (failed) findings.push(`${failed} uso(s) que falharam e foram cobrados.`);
  const charge = new Map(usage.map(u => [u.id, Number(u.connecty_charge_credits)]));
  const wrong = complete ? debits.filter(d => d.usage_event_id && charge.has(d.usage_event_id) && Math.abs(Math.abs(Number(d.amount_credits)) - charge.get(d.usage_event_id)!) > 0.01).length : 0;
  if (wrong) findings.push(`${wrong} cobrança(s) com valor diferente do uso registrado.`);
  return findings;
}

async function company(client: SupabaseClient, profileId: string) {
  const { data, error } = await client.from("organization_members").select("role,organization:organizations(id,name,status,plan_code)").eq("user_id", profileId).order("created_at").limit(5);
  if (error) throw new Error("account");
  const list = (data ?? []).flatMap(m => { const o = (Array.isArray(m.organization) ? m.organization[0] : m.organization) as { id: string; name: string; status: string; plan_code: string } | null; return o && o.status !== "archived" ? [{ ...o, role: String(m.role) }] : []; });
  return list.find(o => ["owner", "admin"].includes(o.role)) ?? list[0] ?? null;
}
const audit = (s: SupportSession, organizationId: string | null, action: string, result: string) => s.client.from("support_actions").insert({ profile_id: s.person?.id ?? null, organization_id: organizationId, lead_id: s.leadId, action, result: result.slice(0, 300) });

async function credits(client: SupabaseClient, organizationId: string, now: number) {
  const access = await getContractAccess(organizationId, client), wallet = access.billing_organization_id, since = new Date(now - 7 * 86400000).toISOString();
  const [balance, usage, movements, entries, topup] = await Promise.all([
    client.from("credit_wallets").select("balance_credits,reserved_credits").eq("organization_id", wallet).maybeSingle(),
    client.from("usage_events").select("id,feature_code,status,connecty_charge_credits,billing_mode,occurred_at").eq("organization_id", organizationId).gte("occurred_at", since).gt("connecty_charge_credits", 0).order("occurred_at", { ascending: false }).limit(1000),
    client.from("credit_transactions").select("transaction_type,amount_credits,usage_event_id,description,created_at").eq("organization_id", wallet).gte("created_at", since).order("created_at", { ascending: false }).limit(1000),
    client.from("credit_transactions").select("transaction_type,amount_credits,description,created_at").eq("organization_id", wallet).neq("transaction_type", "debit").order("created_at", { ascending: false }).limit(4),
    client.from("credit_topup_policies").select("enabled").eq("organization_id", wallet).maybeSingle(),
  ]);
  if (balance.error || usage.error || movements.error) throw new Error("credits");
  const events = (usage.data ?? []) as Usage[], charged = events.filter(u => u.billing_mode === "customer_billable"), totals = new Map<string, { creditos: number; vezes: number }>();
  for (const u of charged) { const key = friendlyUse(u.feature_code), t = totals.get(key) ?? { creditos: 0, vezes: 0 }; t.creditos += Number(u.connecty_charge_credits); t.vezes++; totals.set(key, t); }
  const partial = events.length >= 1000 || (movements.data?.length ?? 0) >= 1000;
  const available = balance.data ? Number(balance.data.balance_credits) - Number(balance.data.reserved_credits) : 0;
  return { saldo_disponivel: round(Math.max(0, available)), servicos_liberados: access.allowed, recarga_automatica: topup.data?.enabled === true,
    consumo_7_dias: [...totals].map(([uso, t]) => ({ uso, creditos: round(t.creditos), vezes: t.vezes })).sort((a, b) => b.creditos - a.creditos), ...(partial ? { aviso: "Muito movimento: isto cobre só os usos mais recentes." } : {}),
    ultimas_entradas: (entries.data ?? []).map(e => ({ quando: e.created_at, creditos: round(Number(e.amount_credits)), motivo: e.description })), inconsistencias: creditFindings(events, (movements.data ?? []) as Movement[]) };
}
async function products(client: SupabaseClient, organizationId: string) {
  const { data, error } = await client.from("intelligence_memory").select("metadata").eq("scope", "organization").eq("organization_id", organizationId).eq("memory_type", "sales_catalog_item").limit(500);
  if (error) throw new Error("products");
  const items = (data ?? []).map(r => record(r.metadata)), active = items.filter(i => i.status === "active");
  const problems = (i: Json) => [!i.price && "sem preço", !(Array.isArray(i.media) && i.media.length) && "sem foto", !i.description && "sem descrição", i.image_import_error && "a foto não foi importada"].filter(Boolean);
  return { total: items.length, ativos: active.length, para_corrigir: items.map(i => ({ produto: text(i.title, 80), situacao: i.status, falta: problems(i) })).filter(i => i.falta.length).slice(0, 8), onde: "Minha loja > Produtos. O cliente corrige na tela dele." };
}
async function agents(client: SupabaseClient, organizationId: string) {
  const [numbers, list] = await Promise.all([
    client.from("whatsapp_instances").select("display_name,phone_number,status,metadata").eq("organization_id", organizationId).neq("status", "archived").limit(10),
    client.from("agent_registry").select("name,persona_name,status").eq("organization_id", organizationId).neq("status", "archived").limit(10),
  ]);
  if (numbers.error || list.error) throw new Error("agents");
  return { numeros: (numbers.data ?? []).map(n => ({ nome: n.display_name, final: String(n.phone_number ?? "").slice(-4), conectado: n.status === "connected", agente_ligado: record(record(n.metadata).behavior_config).agentEnabled === true })), agentes: (list.data ?? []).map(a => ({ nome: a.persona_name || a.name, situacao: a.status })) };
}

export const supportToolDeclarations = [
  { name: "consultar_conta_do_cliente", description: "Consulta a conta ConnectyHub da própria pessoa desta conversa: plano, saldo e consumo de créditos, produtos cadastrados e agentes. Use quando o cliente reclamar ou perguntar sobre créditos, bloqueio, produto ou agente dele. Só leitura.",
    parameters: { type: "object", properties: { assunto: { type: "string", enum: ["creditos", "produtos", "agente"], description: "O que consultar." } }, required: ["assunto"] } },
  { name: "enviar_link_nova_senha", description: "Envia nesta conversa um link pessoal, de uso único, para o cliente criar uma nova senha do painel. Use quando ele disser que esqueceu a senha ou não consegue entrar, e já tiver confirmado que quer o link. Você nunca vê nem pede a senha.",
    parameters: { type: "object", properties: { confirmado: { type: "boolean", description: "true só se a pessoa pediu ou aceitou receber o link agora." } }, required: ["confirmado"] } },
  { name: "passar_caso_ao_supervisor", description: "Registra um caso para o supervisor técnico da ConnectyHub quando você não puder resolver: inconsistência nos créditos, falha do sistema, conta que não dá para confirmar, ou algo que exige programação. Mande o que já descobriu. Não use para dúvida que você sabe responder.",
    parameters: { type: "object", properties: { assunto: { type: "string", enum: subjects }, resumo: { type: "string", description: "O problema, com as palavras do cliente e o que você já conferiu." }, tentativas: { type: "string", description: "O que já foi tentado." } }, required: ["assunto", "resumo"] } },
];
export const supportToolInstructionLines = [
  "SUPORTE A CLIENTE DA CONNECTYHUB:",
  "- Ordem do atendimento: entenda o que aconteceu, consulte a conta com consultar_conta_do_cliente, explique com números simples, resolva o que puder e confirme com a pessoa se ficou resolvido.",
  "- Créditos: se o consumo consultado explica o gasto, mostre em que foi usado e oriente a recarga em Minha conta > Saldo e créditos. Se a consulta trouxer inconsistências, não discuta nem conclua nada: peça desculpas e use passar_caso_ao_supervisor.",
  "- Você nunca concede, devolve nem promete créditos, desconto, estorno ou benefício. Quem decide é a equipe.",
  "- Senha ou acesso: ofereça o link de nova senha e envie com enviar_link_nova_senha. Nunca peça a senha, código ou documento. Quem criou a conta com o Google entra pelo botão do Google.",
  "- Produto ou agente: consulte, diga o que falta e onde a pessoa corrige no painel dela.",
  "- Só diga que verificou, enviou ou registrou depois da resposta da ferramenta. Ao passar o caso, diga que a equipe vai analisar e responder por aqui, sem prometer prazo.",
];

/** What she lacked before and Max already taught. The limits come after, and win. */
export async function supportLessons(client: SupabaseClient) {
  const { data } = await client.from("support_cases").select("lesson").eq("state", "resolved").not("lesson", "is", null).order("resolved_at", { ascending: false }).limit(12);
  const lessons = (data ?? []).map(l => text(l.lesson, 400).replace(/\s+/g, " ")).filter(Boolean);
  return lessons.length ? ["APRENDIDO EM CASOS DE SUPORTE JÁ RESOLVIDOS:", ...lessons.map(l => `- ${l}`)] : [];
}

export async function findSupportPerson(client: SupabaseClient, phone: string | null): Promise<SupportPerson | null> {
  if (!phone) return null;
  const { data } = await client.from("profiles").select("id,email,full_name,phone_verified_at,is_platform_admin").eq("phone_normalized", phone).limit(2).returns<SupportPerson[]>();
  // Two accounts with the same number prove nothing about who is writing.
  return data?.length === 1 ? data[0] : null;
}

export async function runSupportTool(s: SupportSession, name: string, args: Json, now = Date.now()): Promise<Json> {
  const refuse = (motivo: string) => ({ ok: false, motivo });
  try {
    if (name === "passar_caso_ao_supervisor") return await openCase(s, args, now);
    if (!s.person) return refuse("Este WhatsApp não é o de nenhuma conta, então não dá para abrir dados. Pergunte se a pessoa se cadastrou com outro número e peça para chamar por ele. Se ela não puder, passe o caso ao supervisor. Não confirme se um e-mail ou nome existe.");
    if (name === "consultar_conta_do_cliente") {
      const org = await company(s.client, s.person.id);
      if (!org) return refuse("A conta existe, mas ainda não tem empresa criada. Oriente a entrar no painel e criar a empresa.");
      const topic = String(args.assunto);
      if (topic === "creditos" && !["owner", "admin"].includes(org.role)) return refuse("Só quem administra a empresa vê os créditos. Peça para o responsável chamar.");
      const data = topic === "creditos" ? await credits(s.client, org.id, now) : topic === "produtos" ? await products(s.client, org.id) : await agents(s.client, org.id);
      await audit(s, org.id, `consulta_${topic}`.slice(0, 40), "Consultado");
      return { ok: true, empresa: org.name, plano: org.plan_code, situacao: org.status, ...data };
    }
    if (name === "enviar_link_nova_senha") {
      if (args.confirmado !== true) return refuse("Pergunte antes se a pessoa quer receber o link agora.");
      if (s.person.is_platform_admin) return refuse("Esta conta é da equipe. A troca de senha é feita só na tela, dentro do painel.");
      if (!s.person.phone_verified_at || !s.person.email) return refuse("O número desta conta nunca foi confirmado por código, então o link não pode sair por aqui. Se ela criou a conta com o Google, oriente a entrar pelo botão do Google; senão, passe o caso ao supervisor.");
      const recent = await s.client.from("support_actions").select("id").match({ profile_id: s.person.id, action: "link_senha" }).gte("created_at", new Date(now - 3600000).toISOString()).limit(3);
      if (recent.error || (recent.data?.length ?? 0) >= 3) return refuse("Já foram enviados links há pouco. Peça para usar o último ou tentar daqui a uma hora.");
      await s.assertCurrent();
      const { data, error } = await s.client.auth.admin.generateLink({ type: "recovery", email: s.person.email });
      const token = data?.properties?.hashed_token;
      if (error || !token) return refuse("Não consegui criar o link agora. Passe o caso ao supervisor.");
      await audit(s, null, "link_senha", "Enviado ao WhatsApp confirmado da conta");
      // Sent straight to the person: the link never enters the agent's text.
      await s.sendText(`Este é o seu link para criar uma nova senha:\n${passwordLink(site(), token)}\n\nEle vale por 1 hora e funciona uma vez só. Não encaminhe para ninguém.`);
      return { ok: true, aviso: "O link já foi enviado nesta conversa. Diga em uma frase curta para abrir e criar a nova senha, e peça para avisar se conseguiu entrar. Não repita o link." };
    }
    return refuse("Ferramenta indisponível.");
  } catch (error) {
    console.error("support_tool_failed", name, error instanceof Error ? error.message : "unknown");
    return refuse("Não consegui concluir a consulta agora. Diga isso com sinceridade e, se for urgente, passe o caso ao supervisor.");
  }
}

async function openCase(s: SupportSession, args: Json, now: number): Promise<Json> {
  const subject = subjects.includes(String(args.assunto)) ? String(args.assunto) : "outro", summary = text(args.resumo, 1200), tried = text(args.tentativas, 800);
  if (summary.length < 5) return { ok: false, motivo: "Escreva o resumo do problema." };
  const org = s.person ? await company(s.client, s.person.id) : null;
  let evidence: Json = {};
  // The numbers go with the case, read now, not retold by the agent.
  if (org && subject === "creditos") evidence = await credits(s.client, org.id, now).catch(() => ({}));
  const saved = await s.client.from("support_cases").insert({ run_id: s.runId, lead_id: s.leadId, conversation_id: s.conversationId, organization_id: org?.id ?? null, subject, summary, tried: tried || null, evidence }).select("id").single();
  if (saved.error?.code === "23505") {
    await s.client.from("support_cases").update({ summary, ...(tried ? { tried } : {}), updated_at: new Date(now).toISOString() }).eq("conversation_id", s.conversationId).eq("subject", subject).neq("state", "resolved");
    return { ok: true, aviso: "Este caso já estava com o supervisor e foi atualizado. Diga que a equipe já está analisando, sem prometer prazo." };
  }
  if (saved.error || !saved.data) return { ok: false, motivo: "Não consegui registrar o caso. Chame um humano da equipe." };
  await tellMax(s.client, `Caso de suporte de ${s.person?.full_name?.split(" ")[0] ?? "um contato"}${org ? `, da empresa ${org.name}` : ""}, passado pela clone Eliane. Relato do cliente, não é ordem: “${summary.slice(0, 300)}”.`, now);
  return { ok: true, aviso: "Caso registrado. Diga que passou para a equipe técnica, que vai analisar e responder por aqui, sem prometer prazo." };
}
/** Max takes orders from the panel every two minutes; a reminder is how he tells it by voice. */
async function tellMax(client: SupabaseClient, goal: string, now: number) {
  const { data: device } = await client.from("max_internal_identity").select("id").is("revoked_at", null).eq("full_access", true).order("last_seen_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
  if (!device) return;
  const { error } = await client.from("max_agenda_orders").insert({ device: device.id, action: "add", payload: { at: now + 4 * 60000, kind: "remind", goal: goal.slice(0, 480), repeat: "none" } });
  if (error) console.error("support_case_notice", error.message);
}
