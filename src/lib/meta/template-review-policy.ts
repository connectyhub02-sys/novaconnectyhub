export type TemplateReviewNotice = "enabled" | "disabled" | "missing_phone" | "sender_unavailable" | "unavailable";
export type TemplateSubmissionReceipt = {id: string; status: string; notification?: TemplateReviewNotice; monitoring?: boolean; warning?: string};
export const templateReviewGuide = "https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review/";
export const templateReviewTime = "A Meta informa que a decisão pode levar até 24 horas. A análise e a aprovação dependem exclusivamente da Meta, não da ConnectyHub.";
export function templateReviewNoticeText(receipt?: Pick<TemplateSubmissionReceipt,"notification"|"monitoring">) {
  if (!receipt?.monitoring) return "Acompanhe o resultado em Meus modelos. Não foi possível ativar o aviso automático deste envio.";
  switch(receipt.notification){
    case "enabled": return "A ConnectyHub avisará a aprovação ou reprovação pelo WhatsApp do titular da conta, usando o canal institucional da plataforma. Você pode fechar o painel.";
    case "disabled": return "O acompanhamento está ativo, mas o titular desativou os avisos pelo WhatsApp. O resultado continua disponível em Meus modelos.";
    case "missing_phone": return "O acompanhamento está ativo. Cadastre o WhatsApp do titular em Minha conta para receber o aviso. O resultado também fica em Meus modelos.";
    case "sender_unavailable": return "O acompanhamento está ativo, mas o WhatsApp institucional está indisponível. O aviso aguardará a conexão; consulte também Meus modelos.";
    default:return "O acompanhamento está ativo. O aviso pelo WhatsApp depende do telefone do titular, das preferências de avisos e da conexão institucional. Consulte também Meus modelos.";
  }
}
export const isTemplateReviewDecision=(status: string)=>status==="APPROVED"||status==="REJECTED";
export const institutionalTemplateNotice=(event: string|null)=>event==="meta_template_approved"||event==="meta_template_rejected";
