export type Activity = {
  id: string;
  journey: string;
  updated_at: string;
  created_at: string;
  status: string;
  scheduled_for: string;
  sent_at: string | null;
  reason: string | null;
  leads?: { display_name: string | null } | null;
};
export const statusLabels: Record<string, string> = {
  pending: "Programado",
  processing: "Preparando",
  sending: "Enviando",
  sent: "Aceito pelo WhatsApp",
  skipped: "Cancelado",
  failed: "Falhou",
  uncertain: "Confirmar entrega",
};
export const journeys: Record<string,string> = {
  recovery:"Pagamento pendente",conversation:"Retomada de conversa",return:"Retorno programado",
  birthday:"Aniversário",post_sale:"Pós-venda",recommendation:"Recomendação",
  browse:"Navegou e não comprou",reactivation:"Reativação",
};
export const reasonLabels: Record<string, string> = {
  "Não foi possível conferir os responsáveis do agente.": "Falha ao verificar os responsáveis do agente",
  missing_agent: "Agente indisponível para este número",
  delivery_reviewed_without_resend:"Conferido sem reenvio",
  attendance_agent_mismatch: "O envio não corresponde ao agente do atendimento",
  agent_assignment_changed: "A conexão mudou de agente; o remetente original foi preservado",
  disabled_by_company: "Desativado pela empresa",
  next_contact_window: "Aguardando horário permitido",
  lead_replied_after_reference: "O lead respondeu",
  conversation_changed_during_generation: "A conversa foi atualizada",
  order_changed_before_send: "O pedido mudou",
  sales_catalog_order_not_pending: "O pedido não está mais pendente",
  financial_review: "Pagamento em análise",
  disabled: "Automação desativada",
  max_follow_ups_reached: "Limite de retomadas atingido",
  contact_interval: "Intervalo entre contatos",
  unresolved_delivery: "Aguardando confirmação de um envio anterior",
  reference_not_found: "A conversa avançou além desta retomada",
  human_intervention: "Atendimento humano em andamento",
  empty_generation: "Nenhuma abordagem pertinente foi gerada",
  provider_rejected_or_unconfirmed: "O WhatsApp não confirmou o envio",
  lead_active_hour: "Aguardando o horário em que o lead costuma usar o WhatsApp",
  weekly_contact_limit: "Limite de 2 contatos por semana para este lead",
  recovery_discount_unavailable: "O desconto não pôde ser aplicado; a última retomada não foi enviada",
  sent_by_store_push: "O cliente aceitou os avisos da loja e recebeu a mensagem no navegador",
  delivery_confirmation_missing:
    "A confirmação de entrega precisa ser verificada",
};

export function activityText(row: Activity) {
  const push = row.status==="sent" && row.reason==="sent_by_store_push";
  return {
    journey: journeys[row.journey] ?? row.journey,
    status: push ? "Aviso da loja" : statusLabels[row.status] ?? row.status,
    lead: row.leads?.display_name || "Contato cadastrado",
    detail: row.reason ? reasonLabels[row.reason] ?? "Execução registrada para análise." : "",
  };
}

function cell(value: string) {
  const clean=value.replace(/[\r\n\t]+/g," ");
  const safe=/^\s*[=+@-]/.test(clean) ? "'"+clean : clean;
  return '"'+safe.replaceAll('"','""')+'"';
}

export function activityCsv(rows:Activity[], timezone:string) {
  const clock=new Intl.DateTimeFormat("pt-BR",{timeZone:timezone,dateStyle:"short",timeStyle:"medium"});
  const date=(value:string|null)=>value ? clock.format(new Date(value)) : "";
  const header=["Última atualização","Automação","Status","Contato","Detalhe","Agendamento","Envio","Fuso horário","Identificador"];
  const data=rows.map(row=>{
    const text=activityText(row);
    return [date(row.updated_at),text.journey,text.status,text.lead,text.detail,date(row.scheduled_for),date(row.sent_at),timezone,row.id];
  });
  return "\uFEFF"+[header,...data].map(line=>line.map(cell).join(";")).join("\r\n");
}
