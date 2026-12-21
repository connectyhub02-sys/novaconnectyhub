/**
 * Campaign and lead-form templates per kind of business. The panel shows only the templates of the company's own
 * niche (plus the general ones when it has none). Everything is a starting point: the person edits before creating.
 */
export type TemplateDestination = "STORE" | "WHATSAPP" | "LEAD_FORM";
export type CampaignTemplate = {
  id: string; name: string; why: string; destination: TemplateDestination; objective: string; goalIndex?: number;
  budget: number; days: number; category?: "NONE" | "HOUSING" | "EMPLOYMENT" | "CREDIT"; ageMin?: number; ageMax?: number;
  message: string; headline: string; description?: string; cta: string;
  questions?: ("FULL_NAME" | "PHONE" | "EMAIL" | "CITY")[]; custom?: { label: string; options: string[] }[]; higherIntent?: boolean;
  /** Remarketing templates need a saved audience (store visitors, engaged people or CRM list). */
  audienceHint?: string;
};

const wa = (over: Partial<CampaignTemplate> & Pick<CampaignTemplate, "id" | "name" | "why" | "message" | "headline">): CampaignTemplate =>
  ({ destination: "WHATSAPP", objective: "OUTCOME_ENGAGEMENT", budget: 30, days: 7, cta: "WHATSAPP_MESSAGE", ...over });
const form = (over: Partial<CampaignTemplate> & Pick<CampaignTemplate, "id" | "name" | "why" | "message" | "headline">): CampaignTemplate =>
  ({ destination: "LEAD_FORM", objective: "OUTCOME_LEADS", budget: 40, days: 14, cta: "SIGN_UP", questions: ["FULL_NAME", "PHONE"], ...over });
const store = (over: Partial<CampaignTemplate> & Pick<CampaignTemplate, "id" | "name" | "why" | "message" | "headline">): CampaignTemplate =>
  ({ destination: "STORE", objective: "OUTCOME_SALES", budget: 50, days: 14, cta: "SHOP_NOW", ...over });
const remarketing = (id: string, what: string): CampaignTemplate => store({ id, name: "Lembrete para quem visitou a loja", why: `Volta a aparecer para quem já viu ${what} e não comprou. Costuma ser a venda mais barata.`,
  budget: 20, days: 14, message: `Ainda pensando? ${what[0].toUpperCase() + what.slice(1)} que você viu continua disponível. 👉 Toque e finalize a sua compra.`, headline: "Ainda está aqui pra você",
  audienceHint: "Inclua o público \"Visitantes da loja (30 dias)\" e exclua \"Compradores\" na aba Públicos." });

const groups: { niches: string[]; templates: CampaignTemplate[] }[] = [
  { niches: ["pizzaria_delivery", "restaurante_lanchonete"], templates: [
    wa({ id: "food_order", name: "Pedido pelo WhatsApp", why: "Fome é agora: quem vê o prato chama e pede na hora.", budget: 25, days: 7, ageMin: 18,
      message: "🍕 Bateu a fome? Peça agora pelo WhatsApp e receba quentinho em casa.\n\n👉 Toque em \"Enviar mensagem\" e faça seu pedido.", headline: "Peça pelo WhatsApp" }),
    store({ id: "food_menu", name: "Cardápio na loja", why: "Leva direto ao cardápio com preço e carrinho; o Pixel aprende quem compra.", budget: 25, days: 7,
      message: "Nosso cardápio completo, com preço e entrega. Monte seu pedido em poucos toques.", headline: "Veja o cardápio" }),
    remarketing("food_remarketing", "o cardápio"),
  ]},
  { niches: ["moda_varejo", "ecommerce", "farmacia", "autopecas", "loja_suplementos", "academia_suplementos"], templates: [
    store({ id: "retail_sales", name: "Vendas na loja", why: "A Meta procura quem compra, usando o Pixel da sua loja.", message: "Novidades com entrega para todo o Brasil. 👉 Toque e escolha o seu.", headline: "Compre agora" }),
    wa({ id: "retail_wa", name: "Atendimento no WhatsApp", why: "Para quem tem dúvida de tamanho, modelo ou compatibilidade antes de comprar.", message: "Tem dúvida de tamanho, modelo ou preço? Fale com a gente no WhatsApp e compre com segurança.", headline: "Tire sua dúvida" }),
    remarketing("retail_remarketing", "o produto"),
  ]},
  { niches: ["imobiliaria", "corretor_imoveis"], templates: [
    form({ id: "realestate_form", name: "Cadastro de interessados em imóvel", why: "Filtra por renda, região e forma de pagamento antes do corretor ligar.", category: "HOUSING", budget: 50, days: 21, higherIntent: true,
      message: "Encontre o imóvel certo para você. Deixe seu contato e receba opções dentro do seu orçamento.", headline: "Receba opções de imóveis",
      custom: [{ label: "Faixa de renda familiar", options: ["Até R$ 3 mil", "R$ 3 a 6 mil", "R$ 6 a 10 mil", "Acima de R$ 10 mil"] }, { label: "Forma de pagamento", options: ["Financiamento", "À vista", "Consórcio", "Ainda não sei"] }, { label: "Região de interesse", options: [] }] }),
    wa({ id: "realestate_visit", name: "Agendar visita pelo WhatsApp", why: "Quem já gostou do imóvel fala direto com o corretor.", category: "HOUSING", budget: 40, days: 14,
      message: "Gostou deste imóvel? Agende sua visita pelo WhatsApp, sem compromisso.", headline: "Agende sua visita" }),
  ]},
  { niches: ["estetica_clinica", "esteticista", "dentista", "clinica_odontologica", "barbearia_salao", "barbeiro", "nutricionista", "personal_trainer", "psicologo", "clinica_psicologia"], templates: [
    wa({ id: "care_booking", name: "Agendamento pelo WhatsApp", why: "A pessoa chama, o atendente tira a dúvida e já marca o horário.", budget: 25, days: 14,
      message: "Horários disponíveis esta semana. Chame no WhatsApp e agende o seu.", headline: "Agende seu horário" }),
    form({ id: "care_evaluation", name: "Avaliação: cadastro de interessados", why: "Para quem quer pensar antes; o cadastro chega ao CRM e o agente retorna.", budget: 30, days: 14,
      message: "Faça sua avaliação. Deixe seu contato e a gente retorna para combinar o melhor horário.", headline: "Quero agendar avaliação",
      custom: [{ label: "Qual o seu objetivo?", options: [] }, { label: "Melhor período", options: ["Manhã", "Tarde", "Noite"] }] }),
  ]},
  { niches: ["advogado", "escritorio_advocacia", "contador", "escritorio_contabilidade", "arquiteto", "escritorio_arquitetura", "corretor_seguros", "corretora_seguros", "fotografo"], templates: [
    form({ id: "pro_consult", name: "Pedido de consulta ou orçamento", why: "Profissional vende confiança: o formulário qualifica antes da primeira conversa.", budget: 35, days: 21, higherIntent: true,
      message: "Conte rapidamente o que você precisa e receba um retorno de um especialista.", headline: "Fale com um especialista",
      custom: [{ label: "Sobre o que é?", options: [] }, { label: "Para quando precisa?", options: ["Urgente", "Este mês", "Só pesquisando"] }] }),
    wa({ id: "pro_wa", name: "Conversa direta no WhatsApp", why: "Para dúvidas rápidas que viram atendimento.", budget: 25, days: 14,
      message: "Tem uma dúvida? Fale com a gente pelo WhatsApp. Resposta rápida e sem compromisso.", headline: "Tire sua dúvida" }),
  ]},
  { niches: ["eletricista", "encanador", "tecnico_ar_condicionado", "empresa_eletrica", "empresa_hidraulica", "empresa_climatizacao", "oficina_mecanica", "mecanico", "servicos_locais"], templates: [
    wa({ id: "local_quote", name: "Orçamento pelo WhatsApp na sua região", why: "Serviço local: só aparece perto de você e a pessoa manda foto do problema.", budget: 20, days: 14,
      message: "Precisa de conserto ou instalação? Mande uma foto pelo WhatsApp e receba o orçamento.", headline: "Orçamento pelo WhatsApp" }),
    form({ id: "local_form", name: "Cadastro para orçamento", why: "Junta endereço e tipo de serviço antes do técnico ligar.", budget: 25, days: 14, questions: ["FULL_NAME", "PHONE", "CITY"],
      message: "Peça seu orçamento em 1 minuto. A gente retorna hoje.", headline: "Peça seu orçamento", custom: [{ label: "Qual serviço?", options: [] }] }),
  ]},
  { niches: ["educacao_cursos", "professor_particular"], templates: [
    form({ id: "edu_enroll", name: "Pré-matrícula", why: "Interessado deixa o contato e o agente apresenta turmas e valores.", budget: 40, days: 21,
      message: "Turmas abertas. Faça sua pré-matrícula e receba os detalhes do curso.", headline: "Faça sua pré-matrícula",
      custom: [{ label: "Qual curso te interessa?", options: [] }, { label: "Melhor horário de aula", options: ["Manhã", "Tarde", "Noite", "Online"] }] }),
    wa({ id: "edu_wa", name: "Tire dúvidas sobre o curso", why: "Quem pergunta pelo WhatsApp costuma estar perto de decidir.", message: "Quer saber valores, horários e conteúdo? Fale com a gente no WhatsApp.", headline: "Saiba mais pelo WhatsApp" }),
  ]},
  { niches: ["revenda_veiculos"], templates: [
    form({ id: "car_form", name: "Interessados em veículo", why: "Filtra por forma de pagamento e troca antes do vendedor ligar.", budget: 50, days: 14,
      message: "Seu próximo carro está aqui. Deixe seu contato e receba as condições.", headline: "Quero condições",
      custom: [{ label: "Forma de pagamento", options: ["Financiamento", "À vista", "Consórcio"] }, { label: "Tem carro na troca?", options: ["Sim", "Não"] }] }),
    wa({ id: "car_wa", name: "Fale com o vendedor", why: "Conversa direta sobre o veículo do anúncio.", budget: 40, message: "Gostou? Fale com um vendedor pelo WhatsApp e agende o test drive.", headline: "Fale com o vendedor" }),
  ]},
  { niches: ["agencia_marketing", "empresa_software"], templates: [
    form({ id: "b2b_demo", name: "Pedido de demonstração", why: "Venda consultiva: o formulário qualifica empresa e porte.", budget: 50, days: 21, higherIntent: true, questions: ["FULL_NAME", "PHONE", "EMAIL"],
      message: "Veja na prática como funciona. Agende uma demonstração gratuita com o nosso time.", headline: "Agende uma demonstração",
      custom: [{ label: "Nome da empresa", options: [] }, { label: "Tamanho da equipe", options: ["Só eu", "2 a 10", "11 a 50", "Mais de 50"] }] }),
    store({ id: "b2b_trial", name: "Teste grátis na página", why: "Leva para a página de cadastro; o Pixel aprende quem assina.", objective: "OUTCOME_LEADS", budget: 40, cta: "SIGN_UP",
      message: "Comece grátis hoje. Sem cartão, sem compromisso.", headline: "Teste grátis" }),
  ]},
];
const general: CampaignTemplate[] = [
  wa({ id: "general_wa", name: "Conversas no WhatsApp", why: "O jeito mais simples de começar: a pessoa chama e o atendente responde.", message: "Fale com a gente pelo WhatsApp e tire suas dúvidas.", headline: "Fale com a gente" }),
  form({ id: "general_form", name: "Cadastro de interessados", why: "Junta contatos direto no CRM para o agente retornar.", message: "Deixe seu contato e receba as condições.", headline: "Quero saber mais" }),
  store({ id: "general_store", name: "Vendas na loja", why: "Leva para a sua loja ConnectyHub e mede compras pelo Pixel.", message: "Conheça nossos produtos e compre em poucos toques.", headline: "Compre agora" }),
];

/** Templates of this niche only (the general ones when the niche has none). */
export function templatesFor(activity: string | null | undefined) {
  const own = groups.find(g => activity && g.niches.includes(activity))?.templates;
  return own?.length ? own : general;
}
export const allTemplateNiches = groups.flatMap(g => g.niches);
