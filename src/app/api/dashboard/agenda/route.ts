import { agendaTeam } from "@/lib/automations/agenda-team";
import { NextResponse, type NextRequest } from "next/server";
import { getOperationWorkspace } from "@/lib/admin/operation-workspace";
import { createServiceClient } from "@/lib/supabase/service";
import { parseCalendarRange } from "@/lib/automations/calendar-view";
import { readAgendaActivation, requireAgendaActivation } from "@/lib/automations/agenda-activation";
import {
  resolveDashboardCompanyId,
  statusForDashboardCompanyScopeError,
} from "@/lib/client-os/dashboard-route-scope";
import {
  getAgenda,
  availableAppointments,
  validateResource,
  agendaErrorMessage,
} from "@/lib/automations/agenda";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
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
    const connections = request.nextUrl.searchParams.get("setup")==="true" && (workspace.profile.isPlatformAdmin || ["owner","admin"].includes(workspace.organization?.role ?? ""))
      ? await client.from("customer_agenda_google_connections").select("resource_id,account,meet,invite_email").eq("organization_id",org)
      : null;
    return NextResponse.json({
      ...agenda,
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
    if (body.action === "set_enabled") {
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
    } else if (body.action === "set_default_resource") {
      if (body.resourceId !== null) {
        if (!uuid.test(body.resourceId ?? "")) throw new Error("Atendimento inválido.");
        const resource = await client.from("customer_agenda_resources").select("id").eq("organization_id", org).eq("id", body.resourceId).eq("enabled", true).maybeSingle();
        if (resource.error || !resource.data) throw new Error("Escolha um atendimento ativo desta empresa.");
      }
      const saved = await client.from("customer_agenda_settings").update({ default_resource_id: body.resourceId, updated_at: new Date().toISOString() }).eq("organization_id", org);
      if (saved.error) throw new Error("Falha ao salvar o calendário padrão.");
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
      const saved = await client.from("customer_agenda_blocks").delete().eq("organization_id", org).eq("id", body.blockId);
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
              .select("id")
              .single();
      if (result.error?.message.includes("STALE_AGENDA_SETUP")) throw new Error("A agenda mudou. Feche e atualize antes de continuar.");
      if (result.error) throw new Error("Falha ao salvar o serviço ou mesa.");
    } else if (body.action === "availability") {
      await requireAgendaActivation(client, org);
      if (
        !uuid.test(body.resourceId ?? "") ||
        !Number.isFinite(Date.parse(body.from))
      )
        throw new Error("Informe recurso e data válidos.");
      let excludeId: string | undefined;
      if (body.bookingId) {
        const booking = await client
          .from("customer_agenda_bookings")
          .select("id")
          .eq("organization_id", org)
          .eq("id", body.bookingId)
          .eq("resource_id", body.resourceId)
          .single();
        if (booking.error) throw new Error("Agendamento inválido.");
        excludeId = booking.data.id;
      }
      return NextResponse.json({
        slots: await availableAppointments(
          client,
          org,
          body.resourceId,
          new Date(body.from),
          Number(body.partySize ?? 1),
          excludeId,
        ),
      });
    } else if (body.action === "book" || body.action === "reschedule") {
      await requireAgendaActivation(client, org);
      if (
        !uuid.test(body.resourceId ?? "") ||
        !uuid.test(body.leadId ?? "") ||
        typeof body.requestKey !== "string" ||
        !body.requestKey ||
        !Number.isFinite(Date.parse(body.startsAt))
      )
        throw new Error("Confira os dados da reserva.");
      const conversation = await client
        .from("conversations")
        .select("id,whatsapp_instance_id")
        .eq("organization_id", org)
        .eq("lead_id", body.leadId)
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
      const target = await client.from("customer_agenda_resources").select("google_connected").eq("organization_id",org).eq("id",body.resourceId).single();
      if(target.error) throw new Error("Atendimento indisponível.");
      if(target.data.google_connected){
        const slots=await availableAppointments(client,org,body.resourceId,new Date(body.startsAt),Number(body.partySize??1),body.action==="reschedule"?body.bookingId:undefined);
        if(!slots.some(s=>Date.parse(s.starts_at)===Date.parse(body.startsAt))) throw new Error("Este horário não está mais disponível. Consulte novas opções.");
      }
      const result = await client.rpc("reserve_customer_appointment", {
        p_org: org,
        p_resource: body.resourceId,
        p_lead: body.leadId,
        p_start: body.startsAt,
        p_party: Number(body.partySize ?? 1),
        p_key: body.requestKey,
        p_replace: body.action === "reschedule" ? body.bookingId : null,
        p_version: body.version ?? null,
        p_conversation: conversation.data?.id ?? null,
        p_agent:
          routing.whatsapp_enabled === false ? null : conversation.data ? (attendance?.data?.agent_id ?? null) :
          routing.booking_agent_id ? routing.booking_agent_id :
          (uuid.test(body.agentId ?? "") ? body.agentId : null),
      });
      if (result.error)
        return NextResponse.json(
          { error: agendaErrorMessage(result.error.message) },
          { status: 409 },
        );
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
