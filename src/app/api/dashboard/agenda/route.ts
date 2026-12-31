import { agendaTeam } from "@/lib/automations/agenda-team";
import { NextResponse, type NextRequest } from "next/server";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { createServiceClient } from "@/lib/supabase/service";
import { createSeries, endSeries, listSeries, planSeries } from "@/lib/automations/agenda-series";
import { chargesReady, listCharges, refundCharge } from "@/lib/automations/agenda-charges";
import { deliverChargeMessages } from "@/lib/automations/agenda-charge-notices";
import { minimumCharge } from "@/lib/automations/agenda-charge-view";
import { joinWaitlist, listWaitlist, readWaitlistWindow, releaseWaitlist } from "@/lib/automations/agenda-waitlist";
import { calendarDate, parseCalendarRange } from "@/lib/automations/calendar-view";
import { readAgendaActivation, requireAgendaActivation } from "@/lib/automations/agenda-activation";
import {
  resolveDashboardCompanyId,
  statusForDashboardCompanyScopeError,
} from "@/lib/client-os/dashboard-route-scope";
import {
  getAgenda,
  poolAppointments,
  reserveFromPool,
  sameServiceTables,
  validateResource,
  agendaErrorMessage,
  type AgendaResource,
} from "@/lib/automations/agenda";
import { largestParty, poolKey } from "@/lib/automations/agenda-pool";
import { normalizeBrazilianWhatsappPhone } from "@/lib/agents/responsible-human";
import type { SupabaseClient } from "@supabase/supabase-js";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
/** The chosen table or person, or everyone offering the same service when any will do. */
async function chosenPool(client: SupabaseClient, org: string, resourceId: unknown, any: boolean) {
  if (typeof resourceId !== "string" || !uuid.test(resourceId)) throw new Error("Escolha o atendimento.");
  const rows = await client.from("customer_agenda_resources").select("*").eq("organization_id", org).eq("enabled", true);
  const all = (rows.data ?? []) as AgendaResource[], own = all.find(r => r.id === resourceId);
  if (rows.error || !own) throw new Error("Atendimento indisponível.");
  return { own, pool: any ? all.filter(r => poolKey(r) === poolKey(own) && r.weekly_hours.length) : [own], all };
}
/** Someone who called or walked in: use the saved contact, or save a new one. */
async function contactFor(client: SupabaseClient, org: string, contact: { name?: unknown; phone?: unknown }) {
  const name = typeof contact.name === "string" ? contact.name.trim().slice(0, 120) : "";
  const phone = normalizeBrazilianWhatsappPhone(typeof contact.phone === "string" ? contact.phone : "");
  if (!name || !phone) throw new Error("Informe o nome e um telefone com DDD.");
  const find = () => client.from("leads").select("id").eq("organization_id", org).eq("channel", "whatsapp").eq("phone_number", phone).maybeSingle();
  const saved = await find();
  if (saved.error) throw new Error("Não foi possível consultar o contato.");
  if (saved.data) return String(saved.data.id);
  const created = await client.from("leads").insert({ organization_id: org, channel: "whatsapp", phone_number: phone, display_name: name, source: "agenda_panel" }).select("id").single();
  const id = created.data?.id ?? (await find()).data?.id;
  if (!id) throw new Error("Não foi possível cadastrar o contato.");
  return String(id);
}
export async function GET(request: NextRequest) {
  const workspace = await getOperationWorkspace();
  if (!workspace)
    return NextResponse.json({ error: "Sessão obrigatória." }, { status: 401 });
  try {
    const period = parseCalendarRange(request.nextUrl.searchParams.get("from"), request.nextUrl.searchParams.get("to"));
    const org = resolveDashboardCompanyId({
        workspace,
        requestedCompanyId: request.nextUrl.searchParams.get("companyId"),
      }),
      client = createServiceClient();
    if (request.nextUrl.searchParams.get("statusOnly") === "true") {
      return NextResponse.json({ settings: await readAgendaActivation(client, org) }, { headers: { "Cache-Control": "no-store" } });
    }
    let leadQuery = client
      .from("leads")
      .select("id,display_name")
      .eq("organization_id", org)
      .order("display_name")
      .limit(100);
    const search = request.nextUrl.searchParams
      .get("search")
      ?.trim()
      .slice(0, 100);
    if (search)
      leadQuery = leadQuery.ilike(
        "display_name",
        `%${search.replace(/[\\%_]/g, "\\$&")}%`,
      );
    const leads = await leadQuery;
    if (leads.error) throw new Error("Não foi possível consultar os contatos.");
    const notices = await client
      .from("customer_agenda_notices")
      .select("id,audience,kind,status,due_at,reason")
      .eq("organization_id", org)
      .order("updated_at", { ascending: false })
      .limit(20);
    if (notices.error)
      throw new Error("Não foi possível consultar os avisos da agenda.");
    const requests = await client.from("customer_agenda_requests").select("id,status,reason,due_at").eq("organization_id", org).order("created_at", { ascending: false }).limit(20);
    if (requests.error) throw new Error("Não foi possível consultar encaminhamentos.");
    const agenda = await getAgenda(client, org, undefined, period);
    const waitlist = request.nextUrl.searchParams.get("setup") === "true" ? await listWaitlist(client, org) : undefined;
    const series = waitlist ? await listSeries(client, org) : undefined;
    const charges = waitlist ? await listCharges(client, org) : undefined;
    const charging = waitlist ? { allowed: agenda.settings.charges_allowed === true, ready: await chargesReady(client, org), canRelease: workspace.profile.isPlatformAdmin === true } : undefined;
    const connections = request.nextUrl.searchParams.get("setup")==="true" && workspace.profile.isPlatformAdmin && workspace.organization?.planCode === "internal"
      ? await client.from("customer_agenda_google_connections").select("resource_id,account,meet,invite_email").eq("organization_id",org)
      : null;
    return NextResponse.json({
      ...agenda,
      waitlist, series, charges, charging,
      google: connections ? (connections.data ?? []) : undefined,
      team: request.nextUrl.searchParams.get("setup") === "true" ? await agendaTeam(client, org) : undefined,
      truncated: Boolean(period && agenda.bookings.length >= 1000),
      notices: [...(notices.data ?? []).map(n => ({ ...n, source: "notice" })), ...(requests.data ?? []).map(n => ({ ...n, audience: "responsible", kind: "handoff", source: "request" }))],
      leads: leads.data,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Agenda indisponível.",
      },
      { status: statusForDashboardCompanyScopeError(error, 400) },
    );
  }
}
export async function POST(request: NextRequest) {
  const workspace = await getOperationWorkspace();
  if (!workspace)
    return NextResponse.json({ error: "Sessão obrigatória." }, { status: 401 });
  try {
    const body = await request.json(),
      org = resolveDashboardCompanyId({
        workspace,
        requestedCompanyId:
          typeof body.companyId === "string" ? body.companyId : null,
      }),
      client = createServiceClient();
    if (
      !workspace.profile.isPlatformAdmin &&
      !["owner", "admin", "manager"].includes(
        workspace.organization?.role ?? "",
      )
    )
      return NextResponse.json(
        { error: "Somente responsáveis pela empresa podem alterar a agenda." },
        { status: 403 },
      );
    if (body.action === "remove_resources" || body.action === "restart") {
      const removing = body.action === "remove_resources";
      if (removing && (!Array.isArray(body.resourceIds) || !body.resourceIds.length || body.resourceIds.length > 300 || body.resourceIds.some((id: unknown) => typeof id !== "string" || !uuid.test(id)))) throw new Error("Escolha o que excluir.");
      const done = await client.rpc(removing ? "remove_agenda_resources" : "restart_agenda", { p_org: org, ...(removing && { p_ids: body.resourceIds }) });
      const busy = /AGENDA_IN_USE:(\d+)/.exec(done.error?.message ?? "")?.[1];
      if (busy) return NextResponse.json({ error: `Há ${busy === "1" ? "1 reserva, horário fixo ou vaga guardada" : `${busy} reservas, horários fixos ou vagas guardadas`} pela frente. ${(await readAgendaActivation(client, org)).enabled ? "Cancele ou remarque antes." : "Ative a agenda para ver e cancelar ou remarcar antes."} Nada foi apagado.` }, { status: 409 });
      if (done.error) throw new Error(agendaErrorMessage(done.error.message));
    } else if (body.action === "set_enabled") {
      if (typeof body.enabled !== "boolean")
        throw new Error("Informe o estado da agenda.");
      const result = await client.from("customer_agenda_settings").upsert(
        {
          organization_id: org,
          enabled: body.enabled,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "organization_id" },
      );
      if (result.error) throw new Error("Falha ao salvar a agenda.");
    } else if (body.action === "set_store_booking") {
      if (!["direct", "whatsapp", "both"].includes(body.channel) || typeof body.tableButton !== "boolean")
        throw new Error("Escolha como o cliente poderá agendar na loja.");
      const current = await requireAgendaActivation(client, org);
      if (body.channel !== "direct" || body.tableButton) {
        const team = await agendaTeam(client, org);
        if (!current.whatsappEnabled || !team.options.some(a => a.enabled && a.connected && (!current.bookingAgentId || a.id === current.bookingAgentId)))
          throw new Error("Conecte e habilite o WhatsApp responsável pela agenda antes de exibir o botão.");
      }
      if (body.tableButton) {
        const tables = await client.from("customer_agenda_resources").select("weekly_hours")
          .eq("organization_id", org).eq("enabled", true).eq("kind", "table");
        if (tables.error || !tables.data?.some(t => t.weekly_hours?.length))
          throw new Error("Cadastre uma mesa ativa com horários antes de exibir o botão de reservas.");
      }
      const saved = await client.from("customer_agenda_settings").update({
        store_booking_channel: body.channel, store_table_button: body.tableButton, updated_at: new Date().toISOString(),
      }).eq("organization_id", org).eq("enabled", true).select("organization_id").single();
      if (saved.error) throw new Error("Não foi possível salvar as opções da loja.");
    } else if (body.action === "set_agent") {
      const choice = body.choice;
      if (choice !== "manual" && choice !== "auto") {
        const team = await agendaTeam(client, org);
        if (!team.options.some(a => a.id === choice && a.enabled && a.connected))
          throw new Error("Escolha um agente habilitado e conectado ao WhatsApp desta empresa.");
      }
      const saved = await client.from("customer_agenda_settings").update({
        booking_agent_id: choice === "manual" || choice === "auto" ? null : choice,
        whatsapp_enabled: choice !== "manual", updated_at: new Date().toISOString(),
      }).eq("organization_id", org).select("organization_id").single();
      if (saved.error) throw new Error("Não foi possível salvar o atendente da agenda.");
    } else if (body.action === "set_presence") {
      if (![0, 3, 24, 48].includes(body.hours)) throw new Error("Escolha quando perguntar se o cliente vem.");
      await requireAgendaActivation(client, org);
      const saved = await client.from("customer_agenda_settings").update({ presence_hours: body.hours, updated_at: new Date().toISOString() }).eq("organization_id", org);
      if (saved.error) throw new Error("Não foi possível salvar a confirmação de presença.");
    } else if (body.action === "set_waitlist") {
      if (![0, 30, 60, 120].includes(body.minutes)) throw new Error("Escolha quanto tempo a vaga fica guardada.");
      await requireAgendaActivation(client, org);
      const saved = await client.from("customer_agenda_settings").update({ waitlist_minutes: body.minutes, updated_at: new Date().toISOString() }).eq("organization_id", org);
      if (saved.error) throw new Error("Não foi possível salvar a lista de espera.");
      // Turned on again: who was waiting is compared with the calendar once more.
      if (body.minutes) await client.from("customer_agenda_waitlist").update({ check_due: new Date().toISOString() }).eq("organization_id", org).eq("status", "waiting");
    } else if (body.action === "set_series") {
      if (typeof body.allowed !== "boolean") throw new Error("Escolha quem pode marcar horário fixo.");
      await requireAgendaActivation(client, org);
      const saved = await client.from("customer_agenda_settings").update({ series_by_agent: body.allowed, updated_at: new Date().toISOString() }).eq("organization_id", org);
      if (saved.error) throw new Error("Não foi possível salvar o horário fixo.");
    } else if (body.action === "release_charges") {
      if (!workspace.profile.isPlatformAdmin) return NextResponse.json({ error: "Somente a administração libera a reserva paga." }, { status: 403 });
      if (typeof body.allowed !== "boolean") throw new Error("Escolha se a empresa pode cobrar pela reserva.");
      await requireAgendaActivation(client, org);
      const saved = await client.from("customer_agenda_settings").update({ charges_allowed: body.allowed, updated_at: new Date().toISOString() }).eq("organization_id", org);
      if (saved.error) throw new Error("Não foi possível salvar a liberação.");
    } else if (body.action === "set_charge_hold") {
      if (![15, 30, 60, 120].includes(body.minutes)) throw new Error("Escolha quanto tempo o horário fica guardado.");
      await requireAgendaActivation(client, org);
      const saved = await client.from("customer_agenda_settings").update({ charge_hold_minutes: body.minutes, updated_at: new Date().toISOString() }).eq("organization_id", org);
      if (saved.error) throw new Error("Não foi possível salvar o prazo do Pix.");
    } else if (body.action === "set_charge_rules") {
      if (!Array.isArray(body.resourceIds) || !body.resourceIds.length || body.resourceIds.length > 300 || body.resourceIds.some((id: unknown) => typeof id !== "string" || !uuid.test(id))) throw new Error("Escolha o atendimento.");
      const free = body.mode === "free", amount = Math.round(Number(body.amount) * 100) / 100;
      if (!["free", "deposit", "full", "fee"].includes(body.mode)) throw new Error("Escolha como o cliente reserva.");
      if (!free) {
        const allowed = await client.from("customer_agenda_settings").select("charges_allowed").eq("organization_id", org).maybeSingle();
        if (!allowed.data?.charges_allowed) throw new Error("A reserva paga ainda não está liberada para esta empresa.");
        if (!await chargesReady(client, org)) throw new Error("Conecte a conta Asaas da empresa antes de cobrar pela reserva.");
        if (typeof body.amount !== "number" || !Number.isFinite(amount) || amount < minimumCharge || amount > 50000) throw new Error("Informe um valor de R$ 5,00 a R$ 50.000,00.");
        if (!["all", "new_or_missed", "missed"].includes(body.audience) || typeof body.perPerson !== "boolean") throw new Error("Escolha quem paga pela reserva.");
        if (!Number.isInteger(body.refundHours) || body.refundHours < 0 || body.refundHours > 720) throw new Error("Escolha até quando o dinheiro é devolvido.");
      }
      const saved = await client.from("customer_agenda_resources").update(free ? { charge_mode: "free", charge_amount: null, charge_per_person: false }
        : { charge_mode: body.mode, charge_amount: amount, charge_per_person: body.perPerson, charge_audience: body.audience, charge_refund_hours: body.refundHours }).eq("organization_id", org).is("removed_at", null).in("id", body.resourceIds).select("id");
      if (saved.error || saved.data?.length !== new Set(body.resourceIds).size) throw new Error("Falha ao salvar a cobrança. Atualize a página e confira.");
    } else if (body.action === "refund_charge") {
      if (!uuid.test(body.chargeId ?? "")) throw new Error("Pagamento inválido.");
      const result = await refundCharge(client, org, body.chargeId, workspace.user.id, body.outside === true);
      if (result === "refunded") await deliverChargeMessages(client, body.chargeId).catch(() => null);
    } else if (body.action === "series_end") {
      if (!uuid.test(body.seriesId ?? "")) throw new Error("Horário fixo inválido.");
      if (await endSeries(client, org, body.seriesId, workspace.user.id) === null) throw new Error("Esse horário fixo já foi encerrado. Atualize a lista.");
    } else if (body.action === "waitlist_add") {
      await requireAgendaActivation(client, org);
      const { own, pool } = await chosenPool(client, org, body.resourceId, body.any === true);
      const settings = await readAgendaActivation(client, org);
      const party = own.kind === "table" ? Number(body.partySize) : 1;
      if (!Number.isInteger(party) || party < 1) throw new Error("Informe quantas pessoas vão.");
      if (own.kind === "table" && party > largestParty(pool, settings.joinTables)) throw new Error(`O maior grupo possível aqui é de ${largestParty(pool, settings.joinTables)} pessoas.`);
      const window = readWaitlistWindow({ firstDay: body.firstDay, lastDay: body.lastDay, fromTime: body.fromTime, toTime: body.toTime }, calendarDate(new Date(), settings.timezone));
      const leadId = uuid.test(body.leadId ?? "") ? String(body.leadId) : body.contact ? await contactFor(client, org, body.contact) : null;
      const lead = leadId ? await client.from("leads").select("id").eq("organization_id", org).eq("id", leadId).maybeSingle() : null;
      if (!lead?.data) throw new Error("Escolha o contato que vai esperar.");
      await joinWaitlist(client, { ...window, org, leadId: leadId!, resourceIds: pool.map(r => r.id), party });
    } else if (body.action === "waitlist_remove") {
      if (!uuid.test(body.waitlistId ?? "")) throw new Error("Espera inválida.");
      const removed = await releaseWaitlist(client, { id: body.waitlistId, organization_id: org, offer_token: null }, "left");
      if (!removed) throw new Error("Essa espera já foi encerrada. Atualize a lista.");
    } else if (body.action === "set_default_resource") {
      if (body.resourceId !== null) {
        if (!uuid.test(body.resourceId ?? "")) throw new Error("Atendimento inválido.");
        const resource = await client.from("customer_agenda_resources").select("id").eq("organization_id", org).eq("id", body.resourceId).eq("enabled", true).maybeSingle();
        if (resource.error || !resource.data) throw new Error("Escolha um atendimento ativo desta empresa.");
      }
      const saved = await client.from("customer_agenda_settings").update({ default_resource_id: body.resourceId, updated_at: new Date().toISOString() }).eq("organization_id", org);
      if (saved.error) throw new Error("Falha ao salvar o calendário padrão.");
    } else if (body.action === "block" && body.resourceId === "all") {
      await requireAgendaActivation(client, org);
      if (!Number.isFinite(Date.parse(body.startsAt)) || !Number.isFinite(Date.parse(body.endsAt))) throw new Error("Confira o período do bloqueio.");
      const saved = await client.rpc("block_whole_agenda", { p_org: org, p_start: body.startsAt, p_end: body.endsAt, p_title: body.title, p_key: body.requestKey });
      if (saved.error) throw new Error(saved.error.message.includes("SLOT_UNAVAILABLE")
        ? "Há reservas nesse período. Remarque ou cancele antes de fechar tudo. Nada foi bloqueado." : agendaErrorMessage(saved.error.message));
    } else if (body.action === "block") {
      await requireAgendaActivation(client, org);
      if (!uuid.test(body.resourceId ?? "") || !Number.isFinite(Date.parse(body.startsAt)) || !Number.isFinite(Date.parse(body.endsAt))) throw new Error("Confira o período do bloqueio.");
      const saved = await client.rpc("block_customer_agenda", { p_org: org, p_resource: body.resourceId, p_start: body.startsAt, p_end: body.endsAt, p_title: body.title, p_key: body.requestKey });
      if (saved.error) throw new Error(agendaErrorMessage(saved.error.message));
    } else if (body.action === "retry_notice") {
      if (!uuid.test(body.noticeId ?? "")) throw new Error("Aviso inválido.");
      const table = body.source === "request" ? "customer_agenda_requests" : "customer_agenda_notices";
      const saved = await client.from(table).update({ status: "pending", attempts: 0, due_at: new Date().toISOString() }).eq("organization_id", org).eq("id", body.noticeId).eq("status", "failed").select("id").maybeSingle();
      if (saved.error || !saved.data) throw new Error("Somente avisos com falha conhecida podem ser tentados novamente. Confira a situação atual.");
    } else if (body.action === "unblock") {
      if (!uuid.test(body.blockId ?? "")) throw new Error("Bloqueio inválido.");
      const block = await client.from("customer_agenda_blocks").select("request_key").eq("organization_id", org).eq("id", body.blockId).maybeSingle();
      const key = String(block.data?.request_key ?? "");
      const remove = client.from("customer_agenda_blocks").delete().eq("organization_id", org);
      // What closed together opens together.
      const saved = await (key.startsWith("all:") ? remove.like("request_key", `${key.slice(0, key.lastIndexOf(":")).replace(/[\\%_]/g, "\\$&")}:%`) : remove.eq("id", body.blockId));
      if (saved.error) throw new Error("Falha ao liberar período.");
    } else if (body.action === "set_timezone") {
      if (typeof body.timezone !== "string")
        throw new Error("Informe o fuso horário.");
      try {
        new Intl.DateTimeFormat("pt-BR", { timeZone: body.timezone }).format();
      } catch {
        throw new Error("Fuso horário inválido.");
      }
      const saved = await client.from("customer_agenda_settings").upsert({
        organization_id: org,
        timezone: body.timezone,
        updated_at: new Date().toISOString(),
      });
      if (saved.error) throw new Error("Falha ao salvar o fuso.");
    } else if (body.action === "create_resources") {
      if (!Array.isArray(body.resources) || !body.resources.length || body.resources.length > 200) throw new Error("Cadastre de 1 a 200 mesas ou profissionais por vez.");
      const rows = body.resources.map((row: Record<string, unknown>) => validateResource(row ?? {}));
      const names = rows.map((row: { kind: string; service_name: string; name: string }) => `${poolKey(row as AgendaResource)}:${row.name.toLowerCase()}`);
      if (new Set(names).size !== names.length) throw new Error("Há nomes repetidos nesta lista.");
      if (body.initialChoice !== undefined && !["manual", "auto"].includes(body.initialChoice)) {
        const team = await agendaTeam(client, org);
        if (!team.options.some(a => a.id === body.initialChoice && a.connected && a.enabled))
          throw new Error("O atendente precisa estar habilitado e conectado nesta empresa.");
      }
      // The first setup is filled in with the agenda still off: it only opens once there is something to book.
      const ready = await client.from("customer_agenda_settings").upsert({ organization_id: org }, { onConflict: "organization_id", ignoreDuplicates: true });
      if (ready.error) throw new Error("Falha ao preparar a agenda.");
      const saved = await client.rpc("create_agenda_resources", { p_org: org, p_rows: rows, p_choice: body.initialChoice ?? null, p_join: typeof body.joinTables === "boolean" ? body.joinTables : null });
      const problem = saved.error?.message ?? "";
      if (problem) throw new Error(problem.includes("STALE_AGENDA_SETUP") ? "A agenda mudou. Feche e atualize antes de continuar."
        : problem.includes("DUPLICATE_RESOURCE") ? "Já existe um cadastro com um desses nomes para este serviço."
        : problem.includes("AGENDA_LIMIT") ? "O limite é de 300 mesas e profissionais por empresa." : "Falha ao salvar os cadastros.");
      if (body.activate === true) {
        const on = await client.from("customer_agenda_settings").update({ enabled: true, updated_at: new Date().toISOString() }).eq("organization_id", org);
        if (on.error) throw new Error("O atendimento foi salvo, mas a agenda não foi ativada. Feche esta janela e toque em Ativar agenda.");
      }
    } else if (body.action === "update_resources") {
      // Shared rules of one service. Each table or person keeps its own name and size.
      if (!Array.isArray(body.resourceIds) || !body.resourceIds.length || body.resourceIds.length > 300 || body.resourceIds.some((id: unknown) => typeof id !== "string" || !uuid.test(id)))
        throw new Error("Escolha os cadastros que mudam.");
      const { service_name, duration_minutes, return_days, weekly_hours, blocked_dates, location_address, location_url, buffer_minutes, min_notice_minutes, pooled, enabled, closed_on_holidays, open_holidays } = validateResource({ ...(body.resource ?? {}), name: "x", capacity: 1 });
      const saved = await client.from("customer_agenda_resources")
        .update({ service_name, duration_minutes, return_days, weekly_hours, blocked_dates, location_address, location_url, buffer_minutes, min_notice_minutes, pooled, enabled, closed_on_holidays, open_holidays })
        .eq("organization_id", org).is("removed_at", null).in("id", body.resourceIds).select("id");
      if (saved.error || saved.data?.length !== new Set(body.resourceIds).size) throw new Error("Falha ao salvar o serviço. Atualize a página e confira.");
      if (typeof body.joinTables === "boolean") {
        const joined = await client.from("customer_agenda_settings").update({ join_tables: body.joinTables, updated_at: new Date().toISOString() }).eq("organization_id", org);
        if (joined.error) throw new Error("Os horários foram salvos, mas a opção de juntar mesas não.");
      }
    } else if (
      body.action === "create_resource" ||
      body.action === "update_resource"
    ) {
      const resource = validateResource(body.resource ?? {});
      if (
        body.action === "update_resource" &&
        !uuid.test(body.resourceId ?? "")
      )
        throw new Error("Recurso inválido.");
      const initial = body.action === "create_resource" && body.initialChoice !== undefined;
      if (initial && body.initialChoice !== "manual") {
        const team = await agendaTeam(client, org);
        if (!team.options.some(a=>a.id===body.initialChoice && a.connected && a.enabled))
          throw new Error("O atendente precisa estar habilitado e conectado nesta empresa.");
      }
      const result = initial
        ? await client.rpc("create_initial_agenda_resource",{p_org:org,p_resource:resource,p_choice:body.initialChoice})
        : body.action === "create_resource"
          ? await client
              .from("customer_agenda_resources")
              .insert({ ...resource, organization_id: org })
          : await client
              .from("customer_agenda_resources")
              .update({ ...resource, enabled: body.resource.enabled !== false })
              .eq("organization_id", org)
              .eq("id", body.resourceId)
              .is("removed_at", null)
              .select("id")
              .single();
      if (result.error?.message.includes("STALE_AGENDA_SETUP")) throw new Error("A agenda mudou. Feche e atualize antes de continuar.");
      if (result.error) throw new Error("Falha ao salvar o serviço ou mesa.");
    } else if (body.action === "availability") {
      await requireAgendaActivation(client, org);
      if (!Number.isFinite(Date.parse(body.from))) throw new Error("Informe a data da consulta.");
      const { own, pool, all } = await chosenPool(client, org, body.resourceId, body.any === true);
      let reschedule: { id: string; resource_id: string; google_binding: string | null } | null = null;
      if (body.bookingId) {
        const booking = await client.from("customer_agenda_bookings").select("id,resource_id,google_binding").eq("organization_id", org).eq("id", body.bookingId).single();
        if (booking.error || booking.data.resource_id !== own.id) throw new Error("Agendamento inválido.");
        reschedule = booking.data;
      }
      const options = reschedule && !reschedule.google_binding ? sameServiceTables(own, all) : pool;
      const party = Number(body.partySize ?? 1);
      if (own.kind === "table") {
        const most = largestParty(options, (await readAgendaActivation(client, org)).joinTables);
        if (party > most) throw new Error(`O maior grupo possível aqui é de ${most} pessoas.`);
      }
      const day = typeof body.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.day) ? body.day : undefined;
      return NextResponse.json({
        slots: await poolAppointments(client, org, options.map(r => r.id), new Date(body.from),
          { party, excludeBookingId: reschedule?.id, prefer: reschedule?.resource_id, calendarDay: day }),
      });
    } else if (body.action === "book" || body.action === "reschedule") {
      await requireAgendaActivation(client, org);
      if (
        !uuid.test(body.resourceId ?? "") ||
        (!uuid.test(body.leadId ?? "") && (body.action !== "book" || !body.contact)) ||
        typeof body.requestKey !== "string" ||
        !body.requestKey ||
        !Number.isFinite(Date.parse(body.startsAt))
      )
        throw new Error("Confira os dados da reserva.");
      const { own, pool, all } = await chosenPool(client, org, body.resourceId, body.any === true);
      const leadId = uuid.test(body.leadId ?? "") ? String(body.leadId) : await contactFor(client, org, body.contact);
      const conversation = await client
        .from("conversations")
        .select("id,whatsapp_instance_id")
        .eq("organization_id", org)
        .eq("lead_id", leadId)
        .eq("channel", "whatsapp")
        .order("last_message_at", { ascending: false, nullsFirst: false })
        .limit(1)
        .maybeSingle();
      if (conversation.error)
        throw new Error(
          "Não foi possível consultar o atendimento deste contato.",
        );
      const attendance = conversation.data
        ? await client
            .from("agent_runs")
            .select("agent_id")
            .eq("organization_id", org)
            .eq("metadata->>conversationId", conversation.data.id)
            .eq("run_status", "completed")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle()
        : null;
      if (attendance?.error)
        throw new Error("Não foi possível consultar o agente responsável.");
      const { data: routing, error: routingError } = await client.from("customer_agenda_settings")
        .select("booking_agent_id,whatsapp_enabled").eq("organization_id",org).single();
      if (routingError) throw new Error("Não foi possível verificar o atendente.");
      const agentId = routing.whatsapp_enabled === false ? null : conversation.data ? (attendance?.data?.agent_id ?? null) :
        routing.booking_agent_id ? routing.booking_agent_id : (uuid.test(body.agentId ?? "") ? body.agentId : null);
      if (body.action === "book" && body.everyWeeks) {
        if (![1, 2, 3, 4].includes(body.everyWeeks)) throw new Error("Escolha de quantas em quantas semanas repetir.");
        const settings = await readAgendaActivation(client, org), start = new Date(body.startsAt), first = calendarDate(start, settings.timezone);
        const lastDay = body.lastDay ? String(body.lastDay) : null;
        if (lastDay && (!/^\d{4}-\d{2}-\d{2}$/.test(lastDay) || !Number.isFinite(Date.parse(lastDay)) || lastDay < first)) throw new Error("O último dia precisa vir depois do primeiro.");
        const wanted = { org, leadId, pool, party: Number(body.partySize ?? 1), start, weeks: body.everyWeeks as number, lastDay, timezone: settings.timezone, key: `panel:${body.requestKey}`.slice(0, 180), conversationId: conversation.data?.id ?? null, agentId, joinTables: settings.joinTables };
        const plan = await planSeries(client, wanted);
        if (!plan.data?.made.length) return NextResponse.json({ error: agendaErrorMessage(plan.error ?? "SLOT_UNAVAILABLE") }, { status: 409 });
        // Some day does not fit: the person decides before anything is written.
        if (plan.data.skipped.length && body.acceptSkipped !== true) return NextResponse.json({ plan: { made: plan.data.made, skipped: plan.data.skipped }, leadId });
        const created = await createSeries(client, wanted, plan.data);
        if (created.error) return NextResponse.json({ error: agendaErrorMessage(created.error) }, { status: 409 });
        return NextResponse.json(await getAgenda(client, org));
      }
      const replacing = body.action === "reschedule"
        ? await client.from("customer_agenda_bookings").select("id,resource_id,google_binding").eq("organization_id", org).eq("id", body.bookingId).single() : null;
      if (replacing && (replacing.error || !Number.isInteger(body.version))) throw new Error("Agendamento inválido.");
      const result = await reserveFromPool(client, {
        organizationId: org,
        resources: replacing && replacing.data!.resource_id === own.id && !replacing.data!.google_binding ? sameServiceTables(own, all) : pool,
        leadId, start: new Date(body.startsAt), party: Number(body.partySize ?? 1), key: body.requestKey,
        replace: replacing ? { id: replacing.data!.id, version: body.version, resourceId: replacing.data!.resource_id } : null,
        conversationId: conversation.data?.id ?? null,
        agentId,
      });
      if (result.error)
        return NextResponse.json({ error: agendaErrorMessage(result.error) }, { status: 409 });
    } else if (
      ["confirm", "cancel", "complete", "no_show"].includes(body.action)
    ) {
      if (!uuid.test(body.bookingId ?? "") || !Number.isInteger(body.version))
        throw new Error("Agendamento inválido.");
      const result = await client.rpc("update_customer_appointment", {
        p_org: org,
        p_booking: body.bookingId,
        p_version: body.version,
        p_action: body.action,
        p_actor: workspace.user.id,
      });
      if (result.error)
        return NextResponse.json(
          { error: agendaErrorMessage(result.error.message) },
          { status: 409 },
        );
    } else throw new Error("Ação inválida.");
    return NextResponse.json(await getAgenda(client, org));
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Não foi possível salvar.",
      },
      { status: statusForDashboardCompanyScopeError(error, 400) },
    );
  }
}
