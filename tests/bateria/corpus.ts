/**
 * Frases de lead depois que o pagamento foi enviado, por intenção, com variações
 * humanas (sem acento, abreviação, erro de digitação, rajada de mensagens).
 * {addon} e {second} são produtos reais do catálogo de cada empresa.
 */
export type Category =
  | "trocar_para_cartao" | "trocar_para_pix" | "trocar_para_boleto" | "sem_saldo_sem_pedido" | "adiar_compra"
  | "agradecer_encerrar" | "vou_tentar_pagar" | "incluir_item" | "remover_item" | "trocar_item" | "cancelar_pedido"
  | "mudar_endereco_ou_retirada" | "ja_paguei" | "reenviar_link" | "problema_no_pix" | "prazo_ou_status"
  | "parcelamento" | "pedir_desconto" | "falar_com_humano" | "manter_metodo_atual" | "conversa_casual" | "pedido_novo";

export const baseUtterances: Record<Category, string[]> = {
  trocar_para_cartao: ["tem como pagar no cartão de crédito?", "muda pra cartão por favor", "prefiro pagar no cartão", "posso pagar no crédito?",
    "estou sem saldo no pix, pode ser cartão?", "troca a forma de pagamento pra cartão", "quero pagar no cartão de credito", "da pra passar no cartao?"],
  trocar_para_pix: ["muda pra pix", "prefiro pagar no pix", "pode ser pix?", "troca pro pix por favor", "melhor no pix", "consigo pagar com pix?"],
  trocar_para_boleto: ["pode ser boleto?", "prefiro boleto", "tem como gerar boleto?", "muda pra boleto"],
  sem_saldo_sem_pedido: ["puts estou sem saldo", "to sem dinheiro agora", "acabei de ver que estou sem saldo", "meu cartão tá sem limite",
    "não vai rolar, estou sem saldo no cartão", "o pagamento não passou, sem limite"],
  adiar_compra: ["deixa pra outro dia", "vou deixar pra amanhã", "depois eu vejo isso", "hoje não vai dar", "deixa pra semana que vem", "vou pensar melhor e te falo"],
  agradecer_encerrar: ["obrigado", "valeu", "obrigada, até mais", "show, obrigado", "beleza, valeu", "muito obrigado pela atenção"],
  vou_tentar_pagar: ["blz valeu vou tentar", "vou tentar pagar", "qualquer coisa te chamo", "vou tentar aqui", "já já eu pago", "vou pagar mais tarde"],
  incluir_item: ["inclui {addon}", "adiciona {addon}", "manda mais um {addon}", "coloca {addon} também", "quero acrescentar {addon}",
    "esqueci, põe {addon}", "dá pra incluir {addon} no pedido?", "bota {addon} junto"],
  remover_item: ["tira o {addon}", "remove {addon}", "não quero mais {addon}", "exclui {addon} do pedido"],
  trocar_item: ["troca {addon} por {second}", "em vez de {addon} quero {second}", "muda {addon} para {second}", "substitui {addon} por {second}"],
  cancelar_pedido: ["cancela o pedido", "quero cancelar", "pode cancelar por favor", "desisti, cancela", "não quero mais o pedido"],
  mudar_endereco_ou_retirada: ["vou retirar aí", "muda o endereço para Rua das Flores 42 Centro", "na verdade é retirada", "entrega em outro endereço: Av Brasil 500 Centro"],
  ja_paguei: ["já paguei", "paguei agora", "pronto, pago", "fiz o pix", "já fiz o pagamento", "acabei de pagar"],
  reenviar_link: ["não chegou o link", "me manda o link de novo", "cadê o link?", "manda de novo o pagamento", "não apareceu o botão"],
  problema_no_pix: ["o pix não copia", "deu erro no pix", "o código do pix não funciona", "não consigo copiar o pix", "o pix expirou?"],
  prazo_ou_status: ["quanto tempo demora?", "cadê meu pedido?", "que horas chega?", "já saiu?", "qual o prazo?", "tem previsão?"],
  parcelamento: ["dá pra parcelar?", "parcela em 3x?", "aceita parcelado no cartão?", "consigo dividir em 2 vezes?"],
  pedir_desconto: ["faz um desconto?", "tem cupom?", "consegue baixar o valor?", "tá caro, faz por menos?"],
  falar_com_humano: ["quero falar com uma pessoa", "tem alguém aí de verdade?", "me passa pro dono", "quero falar com o atendente"],
  manter_metodo_atual: ["não, deixa como está", "esquece, mantém", "pode deixar assim mesmo", "não precisa trocar"],
  conversa_casual: ["kkkk", "show", "beleza", "massa", "top demais", "👍"],
  // O pedido antigo continua pendente e o lead quer outro (Macedo, 06/12).
  pedido_novo: ["queria pedir outro {second}", "quero fazer um pedido novo de {second}", "esquece aquele, quero pedir {second}", "faz outro pedido com {second} pra mim"],
};

const typo = (text: string) => text.replace(/([aeiou])(?=[a-z]{2})/i, "");
const noAccent = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "");
const slang = (text: string) => text.replace(/\bvocê\b/g, "vc").replace(/\bporque\b/g, "pq").replace(/\bbeleza\b/g, "blz")
  .replace(/\bpor favor\b/g, "pfv").replace(/\btambém\b/g, "tbm").replace(/\bque\b/g, "q").replace(/\bnão\b/g, "nao");

export const variants: { id: string; apply: (text: string) => string }[] = [
  { id: "original", apply: text => text },
  { id: "minusculo_sem_acento", apply: text => noAccent(text.toLowerCase()) },
  { id: "girias", apply: slang },
  { id: "erro_digitacao", apply: typo },
  { id: "saudacao_antes", apply: text => `oi\n${text}` },
  { id: "educado_depois", apply: text => `${text} por favor 🙏` },
  { id: "rajada_com_desabafo", apply: text => `puts\n${text}\nfoi mal` },
  { id: "maiusculo", apply: text => text.toUpperCase() },
];

export function fill(text: string, addon: string, second: string) {
  return text.replaceAll("{addon}", addon).replaceAll("{second}", second);
}
