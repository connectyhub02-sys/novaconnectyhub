import { officialPhone, variableCount } from "./whatsapp-policy";
import type { SurveyDraft } from "./interaction-policy";

export const officialTemplatePresets = [
  {
    name: "novidades_e_ofertas",
    title: "Novidades e ofertas",
    category: "MARKETING",
    text: "Olá! Temos novidades para você. Quer receber mais informações? Para não receber novas mensagens, responda SAIR.",
    buttons: ["Quero conhecer", "Falar com atendente", "SAIR"],
  },
  {
    name: "confirmacao_de_pedido",
    title: "Confirmação de pedido",
    category: "UTILITY",
    text: "Recebemos seu pedido e estamos preparando os próximos passos. Se precisar de ajuda com esta compra, fale com nossa equipe.",
    buttons: ["Preciso de ajuda"],
  },
  {
    name: "lembrete_de_agendamento",
    title: "Lembrete de agendamento",
    category: "UTILITY",
    text: "Olá! Este é um lembrete do seu agendamento conosco. Podemos confirmar sua presença?",
    buttons: ["Confirmar", "Remarcar"],
  },
  {
    name: "retorno_solicitado",
    title: "Retorno solicitado",
    category: "MARKETING",
    text: "Olá! Estamos retornando seu pedido de informações. Podemos continuar por aqui? Para não receber novas mensagens, responda SAIR.",
    buttons: ["Continuar", "SAIR"],
  },
] as const;

export type TemplateComponent = {
  type: string; format?: string; text?: string;
  example?: { header_handle?: string[]; body_text?: string[][] };
  buttons?: Array<{type: string; text: string; url?: string; phone_number?: string; example?: string[]; flow_id?: string; flow_json?: string; flow_action?: string; navigate_screen?: string}>;
  cards?: Array<{ components: TemplateComponent[] }>;
};
export type OfficialTemplate = {
  id: string; name: string; status: string; language: string; category: string;
  components: TemplateComponent[];
  survey?: SurveyDraft;
  actionTargets?: Record<string,string>;
  interactionError?: string;
  media?: { ready: boolean; assets: Array<{id: string; filename: string; previewUrl: string}>; error?: string };
};
export function templateVisibleText(template: OfficialTemplate, bodyText: string) {
  return template.components.flatMap(c => c.type === "CAROUSEL"
    ? (c.cards || []).flatMap(card => card.components.map(part => part.text || ""))
    : [c.type === "BODY" ? bodyText : c.text || ""]).filter(Boolean).join("\n");
}
export function templateParameters(template: OfficialTemplate, values: unknown, imageIds?: string[], context?: {flowToken: string; urlTokens: Record<string,string>}) {
  if(template.category === "AUTHENTICATION") throw new Error("Envie códigos individualmente pela API de autenticação.");
  if(template.interactionError) throw new Error(template.interactionError);
  const text = template.components.find(c => c.type === "BODY")?.text || "";
  const count = variableCount(text);
  const params = Array.isArray(values) ? values : [];
  if (params.length !== count || params.some(v => typeof v !== "string" || !v.trim() || v.length > 500 || /[\r\n]/.test(v))) throw new Error(`Preencha os ${count} valores das variáveis do modelo.`);
  const images = imageIds ?? (template.media?.ready ? template.media.assets.map(a => a.id) : []);
  let imageIndex = 0;
  const components: Array<Record<string, unknown>> = [];
  function buttons(list: NonNullable<TemplateComponent["buttons"]>, prefix = "") {
    return list.flatMap((b, index): Array<Record<string,unknown>> => {
      if(b.type === "QUICK_REPLY") return [{ type: "button", sub_type: "quick_reply", index: String(index), parameters: [{type: "payload", payload: `${prefix}${b.text}`}] }];
      if(b.type === "PHONE_NUMBER" && /^\+?[1-9]\d{7,14}$/.test(b.phone_number || "")) return [];
      if(b.type === "URL" && template.actionTargets?.[`${prefix}${index}`]) return [{type:"button",sub_type:"url",index:String(index),parameters:[{type:"text",text:context?.urlTokens[`${prefix}${index}`] || "preview"}]}];
      if(b.type === "FLOW" && template.survey && b.flow_id) return [{type:"button",sub_type:"flow",index:String(index),parameters:[{type:"action",action:{flow_token:context?.flowToken || "preview"}}]}];
      throw new Error("Recrie este modelo no estúdio para vincular os links ou a pesquisa ao envio.");
    });
  }
  function header() {
    const id = images[imageIndex++];
    if (!id) throw new Error("A imagem deste modelo ainda não está vinculada. Crie o modelo com imagem no estúdio para reutilizá-la automaticamente.");
    return {type: "header", parameters: [{type: "image", image: {id}}]};
  }
  for (const c of template.components) {
    if (c.type === "BODY") { if (count) components.push({ type: "body", parameters: params.map(text => ({type: "text", text})) }); }
    else if (c.type === "HEADER" && c.format === "IMAGE") components.push(header());
    else if ((c.type === "HEADER" && c.format === "TEXT") || c.type === "FOOTER") { if (/\{\{/.test(c.text || "")) throw new Error("Variáveis disponíveis apenas no texto principal."); }
    else if (c.type === "BUTTONS") components.push(...buttons(c.buttons || []));
    else if (c.type === "CAROUSEL") {
      if (template.category !== "MARKETING" || !c.cards || c.cards.length < 2 || c.cards.length > 10) throw new Error("Carrossel inválido.");
      components.push({type: "carousel", cards: c.cards.map((card, card_index) => {
        const parts: Array<Record<string, unknown>> = [];
        if (card.components.filter(part => part.type === "HEADER" && part.format === "IMAGE").length !== 1) throw new Error("Cada cartão precisa de uma imagem.");
        for (const part of card.components) {
          if (part.type === "HEADER" && part.format === "IMAGE") parts.push(header());
          else if (part.type === "BODY" && !/\{\{/.test(part.text || "")) { /* Fixed approved card text is resolved by Meta. */ }
          else if (part.type === "BUTTONS") parts.push(...buttons(part.buttons || [], `cartao_${card_index + 1}:`));
          else throw new Error("Componente do carrossel ainda não suportado.");
        }
        return {card_index, components: parts};
      })});
    } else throw new Error("Este modelo usa um componente ainda não suportado no envio de campanhas.");
  }
  if (images.length !== imageIndex) throw new Error("A quantidade de imagens difere do modelo aprovado.");
  return {text: text.replace(/\{\{(\d+)\}\}/g, (_, n) => String(params[Number(n) - 1])), components};
}
export function campaignPhones(value: unknown) {
  if (typeof value !== "string" || value.length > 300000)
    throw new Error("Importe até 10.000 telefones.");
  const rows = value
    .split(/[\n;,]+/)
    .map((v) => v.trim())
    .filter(Boolean);
  if (!rows.length || rows.length > 10000)
    throw new Error("Informe entre 1 e 10.000 telefones com DDI e DDD.");
  return [...new Set(rows.map(officialPhone))];
}
export function replyButtons(value: unknown) {
  if (
    !Array.isArray(value) ||
    value.length < 1 ||
    value.length > 3 ||
    value.some(
      (v) => typeof v !== "string" || !v.trim() || v.trim().length > 20,
    )
  )
    throw new Error("Use de 1 a 3 botões com até 20 caracteres.");
  const buttons = value.map((v) => (v as string).trim());
  if (new Set(buttons).size !== buttons.length)
    throw new Error("Cada botão precisa de um texto diferente.");
  return buttons.map((title, i) => ({
    type: "reply",
    reply: { id: `reply_${i + 1}`, title },
  }));
}

export { variableCount } from "./whatsapp-policy";
