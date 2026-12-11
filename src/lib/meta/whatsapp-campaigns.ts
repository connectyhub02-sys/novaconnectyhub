import "server-only";
import {campaignQueueContext,syncCampaignQueueAccounts} from "./campaign-queue";
import {armConfirmedCapacityPauses,campaignCapacityGate,recoveryStillEligible} from "./campaign-capacity";
import {RecipientSelfSendError} from './provider-error';
import {campaignPause,automaticCampaignPause,retryableTemplateLookup} from "./campaign-pause-policy";
import {loadContactList} from './contact-lists';
import {normalizeCampaignParameters,resolveCampaignParameters} from "./campaign-personalization";
import {campaignContacts} from "./campaign-contacts";
import {campaignScheduledAt} from "./campaign-schedule";
import { templateDefinition } from "./template-media-policy";
import { templateImagesForSend } from "./template-media";
import type { SupabaseClient } from "@supabase/supabase-js";
import { assertBillableAccess } from "@/lib/billing/trial";
import {
  templateParameters,
  templateVisibleText,
} from "./whatsapp-workspace-policy";
import {
  officialConnection,
  listOfficialTemplates,
  sendOfficialMessage,
} from "./whatsapp-cloud";
import { collectOutboundLinks } from "@/lib/whatsapp/outbound-links";
import { MetaMessageBillingError, campaignCostEstimate, expectedMessageCategory, formatBrl } from "./message-billing-policy";
import { currentRate, loadMetaMessageWalletSummary, walletAvailable } from "./message-billing";
import { assertOfficialPaymentReady } from "./whatsapp-payment";

/** What starting this campaign may cost in BRL, for senders billed by ConnectyHub. */
export async function officialCampaignBilling(client: SupabaseClient, org: string, campaign: { id: string; phone_number_id: string; template_snapshot: { category?: string } }) {
  const summary = await loadMetaMessageWalletSummary(client, org);
  const sender = summary.senders.find((item) => item.phone_number_id === campaign.phone_number_id);
  if (sender?.billing_mode !== "connectyhub_credit_line") return { billedBy: "customer_meta" as const };
  const pending = await client.from("meta_whatsapp_campaign_recipients").select("id", { head: true, count: "exact" })
    .eq("organization_id", org).eq("campaign_id", campaign.id).in("status", ["pending", "processing"]);
  if (pending.error) throw new Error("Não foi possível contar os destinatários pendentes.");
  const category = expectedMessageCategory("template", campaign.template_snapshot?.category);
  const unitPrice = currentRate(summary, category);
  return { billedBy: "connectyhub" as const, category, recipients: pending.count ?? 0, unitPriceBrl: unitPrice,
    estimateBrl: campaignCostEstimate(pending.count ?? 0, unitPrice), availableBrl: walletAvailable(summary), debtBrl: Number(summary.wallet?.debt_brl ?? 0) };
}

export type CampaignEditSnapshot = {
  id:string; status:string; updatedAt:string; name:string; sender:string; template: import('./whatsapp-workspace-policy').OfficialTemplate;
  parameters: import('./campaign-personalization').CampaignParameter[]; consentNote:string; scheduledAt:string;
  contacts: import('./campaign-contacts').CampaignContact[]; listName:string|null;
};
export async function officialCampaignDraft(client:SupabaseClient,org:string,id:unknown):Promise<CampaignEditSnapshot>{
  if(typeof id!=="string"||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))throw new Error("Campanha inválida.");
  const result=await client.rpc('meta_campaign_edit_snapshot',{p_org:org,p_id:id});
  if(result.error||!result.data)throw new Error("Só é possível editar campanhas desta conta que aguardam confirmação ou estão programadas e ainda não começaram. Atualize o painel.");
  return result.data;
}

export async function prepareOfficialCampaign(
  client: SupabaseClient,
  org: string,
  actor: string,
  body: Record<string, unknown>,
) {
  const editing=body.action === 'campaign_update';
  const draft=editing?await officialCampaignDraft(client,org,body.id):null;

  const keepAudience=!!draft&&body.keepAudience===true;
  const sender = String(body.sender ?? "");
  if (!sender) throw new Error("Selecione o número remetente.");
  const scheduled = campaignScheduledAt(body.scheduledAt);
  const connection = await officialConnection(client, org, sender);
  if (!connection?.webhook_subscribed)
    throw new Error(
      "Conecte o número oficial e confirme o recebimento dos eventos.",
    );
  const name = String(body.name ?? "").trim(),
    consent = String(body.consentNote ?? "").trim();
  if (!name || name.length > 120)
    throw new Error("Dê um nome de até 120 caracteres à campanha.");
  if (body.consent !== true || consent.length < 5 || consent.length > 500)
    throw new Error(
      "Confirme a autorização dos destinatários e registre sua origem.",
    );
  if (
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(
      String(body.requestKey),
    )
  )
    throw new Error("Identificador de campanha inválido.");
  if(body.listId&&(!Number.isSafeInteger(body.listRevision)||Number(body.listRevision)<1))throw new Error('Selecione novamente a lista de contatos.');
  const audience=!keepAudience&&body.listId?await loadContactList(client,org,body.listId,body.listRevision):null;
  const contacts = keepAudience?draft!.contacts:audience?audience.contacts:campaignContacts(body.phones);
  const named = contacts.some(c=>!!c.name);
  const phones = contacts.map(c=>c.phone);
  const template = (await listOfficialTemplates(client, connection)).find(
    (t) =>
      t.name === body.templateName &&
      t.language === body.language &&
      t.status === "APPROVED",
  );
  if (!template)
    throw new Error("Escolha um modelo aprovado para este número.");
  const parameters=normalizeCampaignParameters(body.parameters);
  const images=await templateImagesForSend(client, connection, template, false);
  for(const contact of contacts){
    const rendered=templateParameters(template,resolveCampaignParameters(parameters,contact.name),images);
    if(collectOutboundLinks({text:templateVisibleText(template,rendered.text)}).length)
      throw new Error("Este modelo contém links sem rastreamento suportado.");
  }
  if(draft){
    const result=await client.rpc('update_meta_campaign_draft',{
      p_org:org,p_id:draft.id,p_expected:body.expectedUpdatedAt,p_key:body.requestKey,p_sender:sender,p_name:name,
      p_template:template,p_parameters:parameters,p_consent:consent,p_contacts:keepAudience?null:contacts,p_keep:keepAudience,
      p_list:audience?.id??null,p_revision:audience?.revision??null,p_scheduled:scheduled,
    });
    if(result.error)throw new Error(result.error.message?.includes('LIST_CHANGED')?"A lista mudou. Selecione-a novamente.":"A campanha mudou ou já foi confirmada. Atualize o painel e confira antes de editar novamente.");
    return {id:result.data};
  }
  const result = await client.rpc(audience?"create_meta_campaign_from_list":named ? "create_meta_whatsapp_campaign_with_contacts" : "create_meta_whatsapp_campaign", {
    p_org: org,
    p_actor: actor,
    p_key: body.requestKey,
    p_sender: sender,
    p_name: name,
    p_template: template,
    p_parameters: parameters,
    p_consent: consent,
    ...(audience?{p_list:audience.id,p_revision:audience.revision}:{p_phones:named?contacts:phones}),
    p_scheduled: scheduled,
  });
  if (result.error)
    throw new Error(
      result.error.message?.includes('LIST_CHANGED')?'A lista foi atualizada. Selecione-a novamente e confira o público.':"Não foi possível preparar a campanha. Confira os números, a lista e a conexão.",
    );
  return { id: result.data };
}

export async function changeOfficialCampaign(
  client: SupabaseClient,
  org: string,
  id: string,
  action: string,
  costAccepted: boolean,
  queueAccepted = false,
  reviewedVersion?:string,
) {
  const row = await client
    .from("meta_whatsapp_campaigns")
    .select("*")
    .eq("organization_id", org)
    .eq("id", id)
    .maybeSingle();
  if (row.error || !row.data)
    throw new Error("Campanha não encontrada nesta empresa.");
  const c = row.data;
  const transitions: Record<string, { from: string[]; to: string }> = {
    start: { from: ["draft", "paused"], to: "running" },
    pause: { from: ["running", "paused"], to: "paused" },
    cancel: { from: ["draft", "running", "paused"], to: "cancelled" },
  };
  const transition = transitions[action];
  if (!transition || !transition.from.includes(c.status))
    throw new Error("A campanha não permite essa ação no estado atual.");
  if (action === "start") {
    if(c.status==='draft' && (!reviewedVersion||reviewedVersion!==c.updated_at))throw new Error("A campanha mudou. Atualize e revise os dados novamente antes de confirmar.");
    if(c.retry_after && Date.parse(c.retry_after)>Date.now())throw new Error("A Meta limitou temporariamente as consultas. Aguarde até "+new Date(c.retry_after).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"})+" (Brasília) antes de tentar retomar.");
    if (!costAccepted)
      throw new Error(
        "Revise e confirme os destinatários e a cobrança de uso da Meta antes de iniciar.",
      );
    const connection = await officialConnection(client, org, c.phone_number_id);
    if (!connection?.webhook_subscribed)
      throw new Error("Remetente desconectado.");
    const template = (await listOfficialTemplates(client, connection)).find(
      (t) =>
        t.name === c.template_name &&
        t.language === c.language &&
        t.status === "APPROVED",
    );
    if (
      !template ||
      templateDefinition(template.components) !==
        templateDefinition(c.template_snapshot.components)
    )
      throw new Error(
        "O modelo mudou ou deixou de estar aprovado. Prepare uma nova campanha.",
      );
    templateParameters(template, resolveCampaignParameters(c.parameters,"Nome do contato"), await templateImagesForSend(client, connection, template, false));
    // Customer-paid senders: Meta blocks campaigns while the WABA has no card.
    await assertOfficialPaymentReady(client, connection);
    const billing = await officialCampaignBilling(client, org, c);
    if (billing.billedBy === "connectyhub") {
      if (billing.estimateBrl === null) throw new Error("Ainda não há tarifa para este tipo de mensagem. Fale com o suporte da ConnectyHub.");
      if (billing.debtBrl > 0) throw new Error("Regularize a diferença pendente no saldo do WhatsApp oficial antes de iniciar.");
      if (billing.availableBrl < billing.estimateBrl)
        throw new Error(`Saldo do WhatsApp oficial insuficiente: esta campanha pode custar até ${formatBrl(billing.estimateBrl)} e há ${formatBrl(billing.availableBrl)} disponíveis. Recarregue em Saldo e créditos.`);
    }
  }
  if(action === "start"){
    const queue=await campaignQueueContext(client,org,c.phone_number_id,c.id);
    const result=await client.rpc('enqueue_meta_campaign_reviewed',{p_org:org,p_id:id,p_expected:c.status,p_version:c.updated_at,p_account:queue.accountKey,p_can_send:!queue.capacityBlocked,p_allow_queue:queueAccepted});
    if(result.error)throw new Error(result.error.message?.includes('QUEUE_REQUIRED')?'Esta conta já tem uma campanha em andamento ou está sem capacidade. Confirme a entrada na fila ou programe um horário.':'A fila mudou. Atualize e revise a campanha novamente.');
    return result.data;
  }
  const update = client
    .from("meta_whatsapp_campaigns")
    .update({ status: transition.to, updated_at: new Date().toISOString(), auto_resume:false, pause_details:null, ...(action === "pause" ? {pause_code:"manual",pause_reason:"Campanha pausada pelo usuário. Retomada automática desativada.",paused_at:new Date().toISOString(),retry_after:null} : action === "start" ? {pause_code:null,pause_reason:null,paused_at:null,retry_after:null,auto_retry_attempts:0} : {}) })
    .eq("organization_id", org)
    .eq("id", id);
  // A manual stop still wins if the scheduler just changed paused -> running.
  const result = await (action === "pause" ? update.in("status",["running","paused"]) : update.eq("status",c.status))
    .select("id")
    .maybeSingle();
  if (result.error || !result.data)
    throw new Error("A campanha mudou. Atualize antes de tentar novamente.");
  if (action === "cancel") {
    const cancelled = await client
      .from("meta_whatsapp_campaign_recipients")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("organization_id", org)
      .eq("campaign_id", id)
      .eq("status", "pending");
    if (cancelled.error)
      throw new Error(
        "Campanha cancelada; atualização dos pendentes será reconciliada pela fila.",
      );
  }
  return { status: transition.to, scheduledAt: c.scheduled_at };
}

// Each recipient has a stable send key; a timeout is terminal/uncertain, never a blind resend.
export async function dispatchOfficialCampaignBatch(client: SupabaseClient) {
  await syncCampaignQueueAccounts(client);
  await armConfirmedCapacityPauses(client);
  const capacityGate=campaignCapacityGate(client);
  const resumed=await client.rpc("resume_due_meta_campaigns");
  if(resumed.error)throw new Error("Falha ao conferir retomadas automáticas.");
  const claim = await client.rpc("claim_meta_whatsapp_campaign_batch", {
    p_limit: 20,
  });
  if (claim.error) throw new Error("Falha ao reservar a fila oficial.");
  let processed = 0;
  const started = Date.now();
  for (const r of claim.data ?? []) {
    const campaign = await client
      .from("meta_whatsapp_campaigns")
      .select("*")
      .eq("organization_id", r.organization_id)
      .eq("id", r.campaign_id)
      .maybeSingle();
    if (campaign.error)
      throw new Error("Falha ao consultar campanha reservada.");
    const c = campaign.data;
    if (!c || c.status !== "running" || new Date(c.scheduled_at).getTime() > Date.now() || Date.now() - started > 200000) {
      const released = await client
        .from("meta_whatsapp_campaign_recipients")
        .update({
          status: c?.status === "cancelled" ? "cancelled" : "pending",
          updated_at: new Date().toISOString(),
        })
        .eq("id", r.id)
        .eq("status", "processing");
      if (released.error)
        throw new Error("Falha ao liberar destinatário pausado.");
      continue;
    }
    const turn=await client.rpc('meta_campaign_has_turn',{p_org:r.organization_id,p_id:r.campaign_id});
    if(turn.error)throw new Error('Não foi possível confirmar a vez desta campanha. Nenhum novo envio foi iniciado.');
    if(turn.data!==true){
      const release=await client.from('meta_whatsapp_campaign_recipients').update({status:'pending',updated_at:new Date().toISOString()}).eq('organization_id',r.organization_id).eq('id',r.id).eq('status','processing');
      if(release.error)throw new Error('Falha ao devolver o contato à fila da conta.');
      continue;
    }
    let status = "sent",
      detail: string | null = null,
      messageId: string | null = null;
    try {
      await assertBillableAccess({ client, organizationId: c.organization_id });
      const connection = await officialConnection(
        client,
        c.organization_id,
        c.phone_number_id,
      );
      if (!connection) throw new Error("Número oficial desconectado.");
      if(r.recovery_source_id&&!await recoveryStillEligible(client,c.organization_id,r.recovery_source_id)){
        const skipped=await client.from("meta_whatsapp_campaign_recipients").update({status:"skipped",detail:"O envio original deixou de ser uma falha elegível. Não foi repetido.",updated_at:new Date().toISOString()}).eq("organization_id",r.organization_id).eq("id",r.id).eq("status","processing");
        if(skipped.error)throw new Error("Falha ao registrar contato já resolvido.");
        processed++;continue;
      }
      const capacity=await capacityGate(c.organization_id,c.phone_number_id,c.auto_retry_attempts);
      if(capacity.pause){
        const waiting=await client.from("meta_whatsapp_campaign_recipients").update({status:"pending",detail:capacity.pause.pause_reason,updated_at:new Date().toISOString()}).eq("organization_id",r.organization_id).eq("id",r.id).eq("status","processing");
        const paused=await client.from("meta_whatsapp_campaigns").update({status:"paused",...capacity.pause,updated_at:new Date().toISOString()}).eq("organization_id",c.organization_id).eq("id",c.id).eq("status","running");
        if(waiting.error||paused.error)throw new Error("Falha ao registrar espera de capacidade. A reserva será recuperada.");
        continue;
      }
      capacity.reserve();
      const result = await sendOfficialMessage(
        client,
        connection,
        c.created_by,
        {
          type: "template",
          phone: r.phone,
          requestKey: r.request_key,
          templateName: c.template_name,
          language: c.language,
          parameters: resolveCampaignParameters(c.parameters,r.recipient_name),
          expectedTemplate: c.template_snapshot.components,
          consent: true,
          consentNote: c.consent_note,
          campaignId: c.id,
        },
      );
      messageId = result.id;
      if (["sending", "uncertain"].includes(result.status))
        status = "uncertain";
      if (result.status === "failed") status = "failed";
      if(status === "sent" && c.auto_retry_attempts>0){
        const reset=await client.from("meta_whatsapp_campaigns").update({auto_retry_attempts:0}).eq("organization_id",c.organization_id).eq("id",c.id).eq("status","running");
        if(reset.error)throw new Error("Envio registrado; falha ao atualizar as tentativas da campanha.");
      }
    } catch (error) {
      if (error instanceof MetaMessageBillingError) {
        // Nothing was sent: the recipient waits for a top-up instead of being skipped.
        const waiting = await client.from("meta_whatsapp_campaign_recipients").update({ status: "pending", detail: error.message, updated_at: new Date().toISOString() })
          .eq("id", r.id).eq("organization_id", r.organization_id).eq("status", "processing");
        const paused = await client.from("meta_whatsapp_campaigns").update({ status: "paused", ...campaignPause(error), updated_at: new Date().toISOString() })
          .eq("id", c.id).eq("organization_id", c.organization_id).eq("status", "running");
        if (waiting.error || paused.error) throw new Error("Falha ao pausar a campanha sem saldo. A reserva será recuperada sem repetição.");
        continue;
      }
      const existing = await client
        .from("meta_whatsapp_messages")
        .select("id,status")
        .eq("organization_id", r.organization_id)
        .eq("request_key", r.request_key)
        .maybeSingle();
      if (existing.error)
        throw new Error(
          "Não foi possível conferir o resultado do envio. A reserva será recuperada.",
        );
      if(error instanceof RecipientSelfSendError && !existing.data){
        const skipped=await client.from('meta_whatsapp_campaign_recipients').update({status:'skipped',detail:error.message,updated_at:new Date().toISOString()}).eq('id',r.id).eq('organization_id',r.organization_id).eq('status','processing');
        if(skipped.error)throw new Error('Não foi possível registrar o contato que é o remetente.');
        processed++;
        continue;
      }
      if(retryableTemplateLookup(error,!!existing.data)) {
        const waiting=await client.from("meta_whatsapp_campaign_recipients").update({status:"pending",detail:(error as Error).message.slice(0,500),updated_at:new Date().toISOString()}).eq("id",r.id).eq("organization_id",r.organization_id).eq("status","processing");
        const paused=await client.from("meta_whatsapp_campaigns").update({status:"paused",...automaticCampaignPause(error,c.auto_retry_attempts),updated_at:new Date().toISOString()}).eq("id",c.id).eq("organization_id",c.organization_id).eq("status","running");
        if(waiting.error||paused.error)throw new Error("Não foi possível registrar a espera da Meta. A reserva será recuperada sem repetição.");
        continue;
      }
      messageId = existing.data?.id ?? null;
      status = existing.data
        ? ["accepted", "sent", "delivered", "read"].includes(
            existing.data.status,
          )
          ? "sent"
          : existing.data.status === "failed"
            ? "failed"
            : "uncertain"
        : "skipped";
      detail =
        error instanceof Error
          ? error.message.slice(0, 500)
          : "Falha no envio oficial";
      // Pause on provider rejections or disconnected/billing state; do not burn a whole audience.
      if (
        status !== "skipped" ||
        !/desativado|não receber|parada/i.test(detail)
      ) {
        const paused = await client
          .from("meta_whatsapp_campaigns")
          .update({ status: "paused", ...campaignPause(error), updated_at: new Date().toISOString() })
          .eq("id", c.id)
          .eq("organization_id", c.organization_id)
          .eq("status", "running");
        if (paused.error)
          throw new Error(
            "Falha ao pausar a campanha. A reserva será recuperada sem repetição.",
          );
      }
    }
    const saved = await client
      .from("meta_whatsapp_campaign_recipients")
      .update({
        status,
        message_id: messageId,
        detail,
        updated_at: new Date().toISOString(),
      })
      .eq("id", r.id)
      .eq("organization_id", r.organization_id)
      .eq("status", "processing");
    if (saved.error)
      throw new Error(
        "Falha ao salvar resultado da fila. Não repetir o envio.",
      );
    processed++;
  }
  const campaigns = await client
    .from("meta_whatsapp_campaigns")
    .select("id,organization_id")
    .eq("status", "running")
    .limit(100);
  if (campaigns.error) throw new Error("Falha ao finalizar campanhas.");
  for (const c of campaigns.data ?? []) {
    const remaining = await client
      .from("meta_whatsapp_campaign_recipients")
      .select("id", { head: true, count: "exact" })
      .eq("organization_id", c.organization_id)
      .eq("campaign_id", c.id)
      .in("status", ["pending", "processing"]);
    if (remaining.error)
      throw new Error("Falha ao contar pendências da campanha.");
    if (remaining.count === 0) {
      const completed = await client
        .from("meta_whatsapp_campaigns")
        .update({ status: "completed", updated_at: new Date().toISOString() })
        .eq("id", c.id)
        .eq("organization_id", c.organization_id)
        .eq("status", "running");
      if (completed.error) throw new Error("Falha ao concluir a campanha.");
    }
  }
  return { processed };
}
