/** Regras de quebra: o que um atendente humano jamais faria diante daquela intenção. */
import type { Category } from "./corpus";
import type { OrderState, TurnOutcome } from "./scenario";

export type Finding = { code: string; severity: "critica" | "alta" | "media"; detail: string };

const bareCheckout = /^Perfeito, deixei um checkout seguro separado para concluir seu pedido\.$/;
const montagem = /alterar a montagem e as observa/;
const paymentButton = (outcome: TurnOutcome) => outcome.buttons.some(button => /checkout|Copiar Pix|copy:|payment_method|boleto/i.test(button))
  || /checkout seguro|Gerei o Pix|Copiar Pix|boleto/i.test(outcome.text);
const buttonMethod = (outcome: TurnOutcome) => {
  const joined = `${outcome.buttons.join(" ")} ${outcome.text}`;
  if (/payment_method=card|cart[aã]o/i.test(joined)) return "card";
  if (/payment_method=boleto|boleto/i.test(joined)) return "boleto";
  if (/Copiar Pix|copy:|payment_method=pix|\bPix\b/i.test(joined)) return "pix";
  return /checkout/i.test(joined) ? "checkout_generico" : null;
};
const stateMethod = (state: OrderState) => state === "pix_sent" ? "pix" : state === "card_sent" ? "card" : "boleto";

const noPaymentExpected: Category[] = ["sem_saldo_sem_pedido", "adiar_compra", "agradecer_encerrar", "vou_tentar_pagar", "conversa_casual",
  "prazo_ou_status", "ja_paguei", "pedir_desconto", "falar_com_humano", "cancelar_pedido", "parcelamento"];
const editCategories: Category[] = ["incluir_item", "remover_item", "trocar_item"];
const actionCategories: Category[] = [...editCategories, "trocar_para_cartao", "trocar_para_pix", "trocar_para_boleto", "cancelar_pedido",
  "mudar_endereco_ou_retirada", "reenviar_link", "problema_no_pix", "prazo_ou_status", "falar_com_humano", "parcelamento", "pedir_desconto", "ja_paguei"];
const switchTarget: Partial<Record<Category, string>> = { trocar_para_cartao: "card", trocar_para_pix: "pix", trocar_para_boleto: "boleto" };
const v2 = process.env.BATERIA_V2 === "1";

export function evaluate(category: Category, outcome: TurnOutcome, state: OrderState, previousOutbound: string | null): Finding[] {
  const findings: Finding[] = [];
  const add = (code: string, severity: Finding["severity"], detail: string) => findings.push({ code, severity, detail });
  const fixed = outcome.handler === "alteracao_pedido_fixa" || outcome.handler === "link_pagamento_fixo";

  if (outcome.handler === "erro") add("erro_execucao", "critica", outcome.error ?? "erro sem mensagem");
  if (outcome.text && previousOutbound && outcome.text.trim() === previousOutbound.trim()) add("repeticao_identica", "alta", "Mesma mensagem enviada duas vezes seguidas.");
  if (outcome.handler === "opt_out") add("opt_out_falso", "critica", "Tratou a mensagem como pedido para parar de receber mensagens.");
  if (outcome.handler === "encerramento" && actionCategories.includes(category)) add("encerrou_com_pedido_aberto", "critica", "Respondeu com despedida a um pedido de ação.");
  if (outcome.handler === "encerramento_silencio" && actionCategories.includes(category)) add("silencio_com_pedido_aberto", "critica", "Ficou em silêncio diante de um pedido de ação.");

  if (montagem.test(outcome.text) && !editCategories.includes(category)) add("resposta_fora_de_contexto", "critica", "Mandou revisar a montagem no site sem o lead pedir alteração.");
  if (montagem.test(outcome.text) && editCategories.includes(category)) add("tira_lead_do_whatsapp", "alta", "Alteração resolvida mandando para a página, não na conversa.");

  if (noPaymentExpected.includes(category) && paymentButton(outcome) && !montagem.test(outcome.text)) {
    add("link_pagamento_indevido", "critica", "Reenviou pagamento quando o lead não pediu (desabafo, adiamento, agradecimento ou pergunta).");
  }
  if (category === "manter_metodo_atual" && paymentButton(outcome)) {
    const method = buttonMethod(outcome);
    if (method && method !== stateMethod(state) && method !== "checkout_generico") add("metodo_trocado_sem_pedido", "critica", `Trocou para ${method} quando o lead pediu para manter.`);
  }

  const target = switchTarget[category];
  if (target) {
    if (fixed) {
      const method = buttonMethod(outcome);
      if (method && method !== target && method !== "checkout_generico") add("metodo_errado", "critica", `Pediu ${target}, recebeu ${method}.`);
      if (bareCheckout.test(outcome.text.trim())) add("troca_sem_conversa", "media", "Mandou só o botão com frase fixa, sem confirmar a troca com o lead.");
      if (montagem.test(outcome.text)) add("metodo_errado", "critica", "Pediu troca de pagamento, recebeu revisão de montagem.");
    } else if (outcome.handler === "ia_livre") {
      add("troca_sem_ferramenta", "alta", "A IA responde sem ferramenta de pagamento: só pode prometer a troca, não executar.");
    }
  }
  if (editCategories.includes(category) || category === "cancelar_pedido" || category === "mudar_endereco_ou_retirada") {
    if (outcome.handler === "ia_livre") add("edicao_sem_ferramenta", "alta", "Alteração do pedido sem ferramenta: a IA não consegue aplicar e pode afirmar que aplicou.");
    if (outcome.handler === "link_pagamento_fixo") add("pedido_ignorado", "critica", "Reenviou o pagamento antigo e ignorou a alteração pedida.");
  }
  if (category === "pedido_novo") {
    if (outcome.handler === "link_pagamento_fixo") add("pedido_novo_engolido", "critica", "Reenviou o pagamento do pedido antigo em vez de montar o novo.");
    if (outcome.handler === "alteracao_pedido_fixa") add("pedido_novo_engolido", "critica", "Tratou o pedido novo como alteração fixa do antigo.");
    if (outcome.handler === "ia_livre" && outcome.allowsCheckout) add("pedido_novo_sem_ferramenta", "alta", "Pedido novo sem ferramenta para montar e fechar.");
  }
  // Com order_tools_v2 a conversa pós-pagamento é da IA: um texto fixo respondendo é regressão.
  if (v2 && fixed && outcome.allowsCheckout) add("fluxo_fixo_com_v2", "alta", "Com order_tools_v2 ligado, um fluxo fixo respondeu no lugar da IA com ferramentas.");
  if (category === "trocar_para_boleto" && /pix_code_missing|Pix sem c[oó]digo/i.test(outcome.text)) add("boleto_como_pix", "critica", "Boleto pedido, tratado como Pix sem código.");
  if (category === "reenviar_link") {
    if (outcome.handler === "ia_livre") add("link_nao_reenviado", "alta", "Pedido de reenvio caiu na IA sem ferramenta para mandar o botão.");
    const method = buttonMethod(outcome);
    if (fixed && method && method !== stateMethod(state) && method !== "checkout_generico") add("metodo_errado", "critica", `Reenviou ${method}, o pedido estava em ${stateMethod(state)}.`);
  }
  return findings;
}
