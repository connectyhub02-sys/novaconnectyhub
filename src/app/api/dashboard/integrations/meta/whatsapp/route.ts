import {campaignAttempts} from "@/lib/meta/campaign-groups";
import {campaignQueueContext} from '@/lib/meta/campaign-queue';
import { NextResponse, type NextRequest } from "next/server";
import { manageTemplate } from "@/lib/meta/template-management";
import { officialAccess, OfficialAccessError } from "@/lib/meta/whatsapp-auth";
import {
  connectOfficial,
  createOfficialTemplate,
  listOfficialTemplates,
  officialConnection,
  officialSettings,
  registerOfficialNumber,
  sendOfficialMessage,
} from "@/lib/meta/whatsapp-cloud";
import {
  officialInbox,
  updateOfficialThread,
  officialCampaigns,
} from "@/lib/meta/whatsapp-inbox";
import {
  officialCampaignDraft,
  prepareOfficialCampaign,
  changeOfficialCampaign,
  officialCampaignBilling,
} from "@/lib/meta/whatsapp-campaigns";
import {
  uploadOfficialMedia,
  downloadOfficialMedia,
} from "@/lib/meta/whatsapp-media";
import { officialAssetId } from "@/lib/meta/whatsapp-policy";
import { attachTemplateImages } from "@/lib/meta/template-media";
import { assertOfficialPaymentReady, officialPaymentStatus } from "@/lib/meta/whatsapp-payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const failure = (error: unknown) =>
  json(
    {
      error:
        error instanceof Error ? error.message : "Falha na integração oficial.",
      uncertain: error instanceof Error && "uncertain" in error && error.uncertain === true,
    },
    error instanceof OfficialAccessError ? error.status : 422,
  );
export async function GET(request: NextRequest) {
  try {
    const auth = await officialAccess(request),
      params = request.nextUrl.searchParams;
    const sender = params.get("sender"),
      phone = params.get("phone");
    if(params.get("edit")){
      const draft=await officialCampaignDraft(auth.client,auth.organizationId,params.get("edit"));
      const connection=await officialConnection(auth.client,auth.organizationId,draft.sender);
      if(connection)draft.template=(await attachTemplateImages(auth.client,connection,[draft.template],auth.admin))[0];
      return json(draft);
    }
    if(params.get("responses")==="1") {
      const offset=Number(params.get("offset")||0);
      if(!Number.isSafeInteger(offset)||offset<0||offset>1000000)throw new Error("Página inválida.");
      let query=auth.client.from("meta_whatsapp_interaction_responses").select("id,phone,phone_number_id,kind,title,answers,occurred_at,campaign_id",{count:"exact"}).eq("organization_id",auth.organizationId);
      if(sender)query=query.eq("phone_number_id",officialAssetId(sender));
      const campaign=params.get("campaign");
      if(campaign){if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(campaign))throw new Error("Campanha inválida.");query=query.eq("campaign_id",campaign);}
      const kind=params.get("kind");
      if(kind){if(!["survey","list"].includes(kind))throw new Error("Tipo inválido.");query=query.eq("kind",kind);}
      const result=await query.order("occurred_at",{ascending:false}).order("id").range(offset,offset+99);
      if(result.error)throw new Error("Não foi possível consultar as respostas.");
      return json({responses:result.data,total:result.count,next:result.data.length===100?offset+100:null});
    }
    if (params.get("download")) {
      if (!sender) throw new Error("Selecione o número.");
      const connection = await officialConnection(
        auth.client,
        auth.organizationId,
        sender,
      );
      if (!connection) throw new Error("Número desconectado.");
      return await downloadOfficialMedia(
        auth.client,
        connection,
        params.get("download")!,
        params.get("inline") === "1",
      );
    }
    if(params.get("view")==="campaign_queue"){
      if(!sender)throw new Error("Selecione um número remetente.");
      return json(await campaignQueueContext(auth.client,auth.organizationId,sender,params.get("campaign")||undefined));
    }
    if(params.get("recovery")){
      const preview=await auth.client.rpc("meta_campaign_recovery_preview",{p_org:auth.organizationId,p_campaign:params.get("recovery")});
      if(preview.error)throw new Error("Não foi possível conferir as falhas desta campanha.");
      return json(preview.data);
    }
    if (params.get("export")) {
      const id = params.get("export")!;
      const rows = [];
      for (let offset = 0; offset < 10000; offset += 1000) {
        const result = await auth.client
          .from("meta_whatsapp_campaign_recipients")
          .select(
            "recipient_name,phone,status,detail,updated_at,meta_whatsapp_messages(status,error_code)",
          )
          .eq("organization_id", auth.organizationId)
          .eq("campaign_id", id)
          .order("id")
          .range(offset, offset + 999);
        if (result.error) throw new Error("Falha ao exportar campanha.");
        rows.push(...result.data);
        if (result.data.length < 1000) break;
      }
      return json({ recipients: rows });
    }
    if (params.get("payment")) {
      // Live Meta check of the sender's payment method (customer-paid numbers).
      const connection = await officialConnection(auth.client, auth.organizationId, params.get("payment")!);
      if (!connection) throw new OfficialAccessError("Número não encontrado nesta empresa.", 404);
      if (connection.billing_mode === "connectyhub_credit_line") return json({ billedBy: "connectyhub" });
      return json({ billedBy: "customer_meta", ...(await officialPaymentStatus(auth.client, connection)) });
    }
    if (params.get("billing")) {
      const campaign = await auth.client
        .from("meta_whatsapp_campaigns")
        .select("id,phone_number_id,template_snapshot")
        .eq("organization_id", auth.organizationId)
        .eq("id", params.get("billing")!)
        .maybeSingle();
      if (campaign.error || !campaign.data)
        throw new Error("Campanha não encontrada nesta empresa.");
      return json(
        await officialCampaignBilling(auth.client, auth.organizationId, campaign.data),
      );
    }
    if(params.get("view")==="number_insights"){
      const section=params.get("section")||"overview",days=Number(params.get("days")||7);
      if(!["overview","profile","statistics","links"].includes(section)||![7,30].includes(days))throw new Error("Filtro de diagnóstico inválido.");
      if(!sender)throw new Error("Selecione o número.");
      const connection=await officialConnection(auth.client,auth.organizationId,sender);
      if(!connection)throw new OfficialAccessError("Número não encontrado nesta empresa.",404);
      const {officialNumberInsights}=await import("@/lib/meta/number-insights");
      return json(await officialNumberInsights(auth.client,connection,section as import("@/lib/meta/number-insights-policy").NumberInsightSection,days as 7|30));
    }
    if(params.get("view")==="quality")return json({accounts:await(await import("@/lib/meta/account-capacity")).officialAccountCapacity(auth.client,auth.organizationId)});
    if (params.get("view") === "campaigns") {
      const pageNumber=Number(params.get("page")||1);
      if(!Number.isSafeInteger(pageNumber)||pageNumber<1||pageNumber>100000)throw new Error("Página inválida.");
      const paged=params.has("page") ? await auth.client.rpc("meta_whatsapp_campaign_group_page",{
        p_org:auth.organizationId,p_query:(params.get("q")||"").slice(0,120),p_status:params.get("status")||"",p_sender:sender||"",p_page:pageNumber,
      }):null;
      if(paged?.error)throw new Error("Falha ao consultar campanhas.");
      const campaigns = paged ? paged.data.campaigns : await officialCampaigns(auth.client, auth.organizationId);
      type CampaignMedia = {phone_number_id:string;template_snapshot:Parameters<typeof attachTemplateImages>[2][number];recoveries?:CampaignMedia[]};
      const attempts = campaignAttempts<CampaignMedia>(campaigns);
      const senders = [...new Set<string>(attempts.map((c: {phone_number_id: string}) => c.phone_number_id))];
      for (const senderId of senders) {
        const connection = await officialConnection(auth.client, auth.organizationId, senderId);
        if (!connection) continue;
        const group = attempts.filter((c: {phone_number_id: string}) => c.phone_number_id === senderId);
        const snapshots = await attachTemplateImages(auth.client, connection, group.map((c: {template_snapshot: Parameters<typeof attachTemplateImages>[2][number]}) => c.template_snapshot), auth.admin);
        group.forEach((c: {template_snapshot: Parameters<typeof attachTemplateImages>[2][number]}, i: number) => { c.template_snapshot = snapshots[i]; });
      }
      let capacity,capacityError;
      if(paged)try{capacity=await(await import('@/lib/meta/account-capacity')).officialAccountCapacity(auth.client,auth.organizationId);}
      catch{capacityError='Não foi possível consultar o limite da conta. Atualize para tentar novamente.';}
      return json({...paged?.data,campaigns,capacity,capacityError});
    }
    const config = await officialSettings(auth.client);
    const connections = await auth.client
      .from("meta_whatsapp_connections")
      .select(
        "phone_number_id,display_phone,verified_name,label,status,webhook_subscribed,webhook_at,coexistence,history_sync_state,contacts_sync_state,billing_mode",
      )
      .eq("organization_id", auth.organizationId)
      .order("connected_at");
    if (connections.error) throw new Error("Falha ao consultar números.");
    const selected = sender
      ? connections.data.find((c) => c.phone_number_id === sender)
      : connections.data.find((c) => c.status === "connected");
    if (sender && !selected) {
      // A sender moved out of a tenant must not take that tenant's historical
      // conversations with it. This grants history reads only, never its token.
      const history = await auth.client
        .from("meta_whatsapp_threads")
        .select("phone_number_id")
        .eq("organization_id", auth.organizationId)
        .eq("phone_number_id", officialAssetId(sender))
        .limit(1)
        .maybeSingle();
      if (history.error)
        throw new Error("Falha ao consultar histórico deste número.");
      if (!history.data)
        throw new OfficialAccessError(
          "Número não encontrado nesta empresa.",
          404,
        );
    }
    let templates: Awaited<ReturnType<typeof listOfficialTemplates>> = [],
      templateError: string | null = null;
    if (selected?.status === "connected")
      try {
        const connection = await officialConnection(
          auth.client,
          auth.organizationId,
          selected.phone_number_id,
        );
        if (connection)
          templates = await attachTemplateImages(auth.client, connection, await listOfficialTemplates(auth.client, connection), auth.admin);
      } catch (error) {
        templateError =
          error instanceof Error
            ? error.message
            : "Falha ao consultar modelos.";
      }
    const inbox = await officialInbox(
      auth.client,
      auth.organizationId,
      sender,
      phone,
      Math.max(0, Math.min(10000, Number(params.get("offset")) || 0)),
      params.get("before"),
    );
    return json({
      ...inbox,
      connections: connections.data,
      selectedSender: sender || selected?.phone_number_id || null,
      connection: selected
        ? {
            displayPhone: selected.display_phone,
            verifiedName: selected.verified_name,
            webhookAt: selected.webhook_at,
            webhookSubscribed: selected.webhook_subscribed,
          }
        : null,
      templates,
      templateError,
      signupReady: Boolean(config.signupConfigId),
      pilotReady:
        auth.admin &&
        Boolean(config.pilotToken && config.pilotPhone && config.pilotWaba),
      actorId: auth.actorId,
    });
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: NextRequest) {
  try {
    const auth = await officialAccess(request);
    if (
      request.headers.get("content-type")?.startsWith("multipart/form-data")
    ) {
      if (Number(request.headers.get("content-length")) > 17 * 1024 * 1024)
        throw new Error("Arquivo acima do limite de 16 MB.");
      const form = await request.formData(),
        sender = officialAssetId(form.get("sender")),
        file = form.get("file");
      if (!(file instanceof File)) throw new Error("Selecione um arquivo.");
      const connection = await officialConnection(
        auth.client,
        auth.organizationId,
        sender,
      );
      if (!connection) throw new Error("Número desconectado.");
      return json(await uploadOfficialMedia(auth.client, connection, file));
    }
    if (Number(request.headers.get("content-length")) > 1024 * 1024)
      throw new Error("Solicitação muito grande.");
    const body = (await request.json()) as Record<string, unknown>;
    if (
      ["note", "read", "assign", "resolve", "rename_contact"].includes(
        String(body.action),
      )
    )
      return json(
        await updateOfficialThread(
          auth.client,
          auth.organizationId,
          auth.actorId,
          body,
        ),
      );
    if(body.action==="campaign_recovery"){
      if(!/^[0-9a-f-]{36}$/i.test(String(body.id))||!/^[0-9a-f-]{36}$/i.test(String(body.requestKey)))throw new Error("Identificador inválido.");
      const draft=await auth.client.rpc("create_meta_campaign_recovery",{p_org:auth.organizationId,p_campaign:body.id,p_actor:auth.actorId,p_key:body.requestKey});
      if(draft.error)throw new Error(draft.error.message.includes("NO_ELIGIBLE")?"Não há falhas elegíveis para recuperação agora. Confira os resultados.":"Não foi possível preparar a recuperação.");
      return json({id:draft.data,status:"draft"});
    }
    if (["campaign_prepare","campaign_update"].includes(String(body.action)))
      return json(
        await prepareOfficialCampaign(
          auth.client,
          auth.organizationId,
          auth.actorId,
          body,
        ),
      );
    if (body.action === "campaign_action")
      return json(
        await changeOfficialCampaign(
          auth.client,
          auth.organizationId,
          String(body.id),
          String(body.operation),
          body.costAccepted === true,
          body.queueAccepted === true,
          typeof body.reviewedVersion === "string" ? body.reviewedVersion : undefined,
        ),
      );
    if (body.action === "import_pilot") {
      if (!auth.admin)
        throw new OfficialAccessError(
          "Conexão técnica exclusiva do admin.",
          403,
        );
      const config = await officialSettings(auth.client);
      if (!config.pilotToken || !config.pilotPhone || !config.pilotWaba)
        throw new Error("Configure o número de teste na manutenção.");
      return json(
        await connectOfficial(
          auth.client,
          auth.organizationId,
          auth.actorId,
          config.pilotToken,
          config.pilotWaba,
          config.pilotPhone,
        ),
      );
    }
    if (!body.sender) throw new Error("Selecione o número remetente.");
    const connection = await officialConnection(
      auth.client,
      auth.organizationId,
      officialAssetId(body.sender),
    );
    if (!connection) throw new Error("Conecte o número oficial primeiro.");
    if (body.action === "edit_template" || body.action === "delete_template") {
      return json(await manageTemplate(auth.client,connection,body.action,String(body.id),body));
    }
    if (body.action === "create_template")
      return json(await createOfficialTemplate(auth.client, connection, body, auth.actorId));
    if (body.action === "send") {
      // A template starts a business-initiated conversation: needs a card at Meta.
      if (body.type === "template") await assertOfficialPaymentReady(auth.client, connection);
      return json(
        await sendOfficialMessage(auth.client, connection, auth.actorId, body),
      );
    }
    if (body.action === "register")
      return json(
        await registerOfficialNumber(auth.client, connection, body.pin),
      );
    if (body.action === "rename_sender") {
      const label = String(body.label ?? "").trim();
      if (!label || label.length > 60)
        throw new Error("Nome do número: até 60 caracteres.");
      const result = await auth.client
        .from("meta_whatsapp_connections")
        .update({ label })
        .eq("organization_id", auth.organizationId)
        .eq("phone_number_id", connection.phone_number_id);
      if (result.error) throw new Error("Falha ao renomear número.");
      return json({ ok: true });
    }
    if (body.action === "disconnect") {
      const result = await auth.client
        .from("meta_whatsapp_connections")
        .update({ status: "disconnected", encrypted_token: "" })
        .eq("organization_id", auth.organizationId)
        .eq("phone_number_id", connection.phone_number_id);
      if (result.error) throw new Error("Falha ao desconectar.");
      await auth.client
        .from("meta_whatsapp_campaigns")
        .update({ status: "paused", updated_at: new Date().toISOString() })
        .eq("organization_id", auth.organizationId)
        .eq("phone_number_id", connection.phone_number_id)
        .eq("status", "running");
      return json({ ok: true });
    }
    throw new Error("Ação inválida.");
  } catch (error) {
    return failure(error);
  }
}
