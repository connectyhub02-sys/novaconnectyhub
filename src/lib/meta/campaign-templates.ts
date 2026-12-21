/**
 * Campaign and lead-form templates per kind of business. The panel shows only the templates of the company's own
 * niche (plus the general ones when it has none). Everything is a starting point: the person edits before creating.
 * Each template carries a full explanation (structure, budget, area, learning time, what happens after) so the owner
 * knows exactly what the "Usar este modelo" button builds.
 */
export type TemplateDestination = "STORE" | "WHATSAPP" | "LEAD_FORM";
export type TemplateAfter = "whatsapp" | "site" | "team";
export type CampaignTemplate = {
  id: string; name: string; why: string; destination: TemplateDestination; objective: string; goalIndex?: number;
  budget: number; days: number; category?: "NONE" | "HOUSING" | "EMPLOYMENT" | "CREDIT"; ageMin?: number; ageMax?: number;
  message: string; headline: string; description?: string; cta: string;
  questions?: ("FULL_NAME" | "PHONE" | "EMAIL" | "CITY")[]; custom?: { label: string; options: string[] }[]; higherIntent?: boolean;
  /** Remarketing templates need a saved audience (store visitors, engaged people or CRM list). */
  audienceHint?: string;
  /** ADSET = verba fixa por público (ABO); CAMPAIGN = a Meta distribui (CBO). */
  budgetMode?: "ADSET" | "CAMPAIGN";
  /** Where the ad shows, in plain words. */
  area?: string;
  /** Step by step of how the campaign works, as the customer lives it. */
  how?: string[];
  /** What happens after the person answers (forms) or talks (WhatsApp). */
  after?: string;
  /** For forms: next step offered on the thank-you screen. */
  afterAction?: TemplateAfter;
  /** Who it is for, one line. */
  bestFor?: string;
};

/** Look of each business family, so the owner recognises "this one is for me" at a glance. */
export type TemplateTheme = { emoji: string; from: string; to: string; label: string };
const themes: Record<string, TemplateTheme> = {
  food: { emoji: "🍕", from: "#f97316", to: "#ef4444", label: "Alimentação" },
  retail: { emoji: "🛍️", from: "#8b5cf6", to: "#ec4899", label: "Loja e varejo" },
  fitness: { emoji: "💪", from: "#16a34a", to: "#0ea5e9", label: "Academia e treino" },
  beauty: { emoji: "💇", from: "#db2777", to: "#f59e0b", label: "Beleza e estética" },
  health: { emoji: "🩺", from: "#0284c7", to: "#14b8a6", label: "Saúde" },
  realestate: { emoji: "🏠", from: "#0f766e", to: "#65a30d", label: "Imóveis" },
  professional: { emoji: "💼", from: "#334155", to: "#2563eb", label: "Serviços profissionais" },
  local: { emoji: "🔧", from: "#ca8a04", to: "#ea580c", label: "Serviços na sua região" },
  education: { emoji: "🎓", from: "#4f46e5", to: "#06b6d4", label: "Educação" },
  vehicles: { emoji: "🚗", from: "#1e293b", to: "#dc2626", label: "Veículos" },
  b2b: { emoji: "🚀", from: "#2563eb", to: "#7c3aed", label: "Empresas e software" },
  general: { emoji: "📣", from: "#2563eb", to: "#0ea5e9", label: "Para qualquer negócio" },
};

type Base = Partial<CampaignTemplate> & Pick<CampaignTemplate, "id" | "name" | "why" | "message" | "headline">;
const wa = (over: Base): CampaignTemplate =>
  ({ destination: "WHATSAPP", objective: "OUTCOME_ENGAGEMENT", budget: 30, days: 7, cta: "WHATSAPP_MESSAGE",
    after: "A conversa chega no Atendimento da ConnectyHub. O atendente responde na hora, tira dúvidas e leva para a compra ou o agendamento. Cada conversa vira um lead no CRM, com a campanha de origem.", ...over });
const form = (over: Base): CampaignTemplate =>
  ({ destination: "LEAD_FORM", objective: "OUTCOME_LEADS", budget: 40, days: 14, cta: "SIGN_UP", questions: ["FULL_NAME", "PHONE"], afterAction: "whatsapp",
    after: "O cadastro cai direto no CRM com as respostas. Na tela de agradecimento a pessoa já pode chamar no WhatsApp; se não chamar, a equipe vê o lead novo e retorna.", ...over });
const store = (over: Base): CampaignTemplate =>
  ({ destination: "STORE", objective: "OUTCOME_SALES", budget: 50, days: 14, cta: "SHOP_NOW",
    after: "A pessoa cai na sua loja ConnectyHub, vê preço e compra pelo carrinho. O Pixel registra visita, carrinho e compra, e a Meta passa a buscar quem compra.", ...over });
const remarketing = (id: string, what: string): CampaignTemplate => store({ id, name: "Lembrete para quem visitou a loja", why: `Volta a aparecer para quem já viu ${what} e não comprou. Costuma ser a venda mais barata.`,
  budget: 20, days: 14, bestFor: "Quem já tem visitas na loja nos últimos 30 dias.", area: "Só quem visitou a sua loja nos últimos 30 dias.",
  how: ["A pessoa visitou a loja e saiu sem comprar.", "Nos dias seguintes ela vê este anúncio no Instagram e no Facebook.", "Toca, volta para o mesmo produto e finaliza a compra."],
  message: `Ainda pensando? ${what[0].toUpperCase() + what.slice(1)} que você viu continua disponível. 👉 Toque e finalize a sua compra.`, headline: "Ainda está aqui pra você",
  audienceHint: "Inclua o público \"Visitantes da loja (30 dias)\" e exclua \"Compradores\" na aba Públicos." });
const lookalike = (id: string, who: string): CampaignTemplate => store({ id, name: "Pessoas parecidas com quem já comprou", why: `A Meta procura ${who} parecidos com os seus melhores clientes.`,
  budgetMode: "CAMPAIGN", budget: 40, days: 21, bestFor: "Quem já tem pelo menos 100 clientes ou compradores.", area: "Brasil ou sua região, só pessoas com perfil parecido.",
  how: ["Você cria na aba Públicos um público semelhante (1%) a partir dos compradores ou do CRM.", "A campanha mostra o anúncio só para gente com perfil parecido.", "Quem se interessa vai para a loja e compra."],
  message: "Feito para quem gosta do que é bom. Conheça e aproveite as condições desta semana. 👉", headline: "Conheça agora",
  audienceHint: "Crie na aba Públicos um \"Semelhante 1%\" de Compradores ou do CRM e inclua no público." });

const groups: { theme: keyof typeof themes; niches: string[]; templates: CampaignTemplate[] }[] = [
  { theme: "food", niches: ["pizzaria_delivery", "restaurante_lanchonete"], templates: [
    wa({ id: "food_order", name: "Pedido pelo WhatsApp", why: "Fome é agora: quem vê o prato chama e pede na hora.", budget: 25, days: 7, ageMin: 18, area: "Raio de entrega em volta do seu endereço (ex.: 5 km).",
      bestFor: "Delivery e retirada no balcão.", how: ["O anúncio mostra o prato na hora do almoço ou do jantar.", "A pessoa toca em \"Enviar mensagem\" e cai no seu WhatsApp.", "O atendente mostra o cardápio, fecha o pedido e passa o tempo de entrega."],
      message: "🍕 Bateu a fome? Peça agora pelo WhatsApp e receba quentinho em casa.\n\n👉 Toque em \"Enviar mensagem\" e faça seu pedido.", headline: "Peça pelo WhatsApp" }),
    store({ id: "food_menu", name: "Cardápio na loja", why: "Leva direto ao cardápio com preço e carrinho; o Pixel aprende quem compra.", budget: 25, days: 7, area: "Raio de entrega em volta do seu endereço.",
      bestFor: "Quem já tem o cardápio cadastrado na loja.", how: ["O anúncio mostra o prato com o preço.", "A pessoa abre o cardápio, monta o pedido e paga.", "O pedido chega para você já pago."],
      message: "Nosso cardápio completo, com preço e entrega. Monte seu pedido em poucos toques.", headline: "Veja o cardápio" }),
    wa({ id: "food_promo_day", name: "Promoção do dia da semana", why: "Movimenta os dias fracos (segunda a quarta) com uma oferta só daquele dia.", budget: 20, days: 7, area: "Raio de entrega em volta do seu endereço.",
      bestFor: "Quem tem dias da semana com pouco movimento.", how: ["Você escolhe um dia fraco e uma oferta (ex.: segunda da pizza grande).", "O anúncio roda na véspera e no dia.", "Quem chama recebe a oferta e faz o pedido."],
      message: "🔥 Só hoje: oferta especial no nosso cardápio. Chame no WhatsApp e garanta a sua!", headline: "Oferta só hoje" }),
    form({ id: "food_events", name: "Encomendas e eventos", why: "Junta pedidos grandes (festas, empresas) com data e quantidade antes de você ligar.", budget: 25, days: 21, area: "Sua cidade.",
      bestFor: "Quem faz encomenda, salgados para festa ou marmita para empresa.", how: ["A pessoa vê o anúncio de encomendas.", "Responde data, quantidade de pessoas e tipo de evento.", "Você recebe o pedido completo no CRM e manda o orçamento."],
      message: "Vai fazer festa ou evento? Peça seu orçamento de encomenda em 1 minuto.", headline: "Orçamento de encomenda",
      custom: [{ label: "Data do evento", options: [] }, { label: "Quantas pessoas?", options: ["Até 20", "20 a 50", "50 a 100", "Mais de 100"] }] }),
    remarketing("food_remarketing", "o cardápio"),
  ]},
  { theme: "fitness", niches: ["academia_suplementos", "personal_trainer"], templates: [
    wa({ id: "gym_trial", name: "Aula experimental grátis", why: "O jeito mais forte de trazer aluno novo: a pessoa conhece a academia sem pagar nada.", budget: 30, days: 14, ageMin: 18, ageMax: 55,
      area: "Raio de 3 a 5 km em volta da academia (quem mora ou trabalha perto).", bestFor: "Academias, estúdios e boxes que querem matrícula nova.",
      how: ["O anúncio oferece uma aula experimental grátis.", "A pessoa chama no WhatsApp e escolhe dia e horário.", "O atendente agenda, manda o endereço e lembra na véspera.", "Na aula, a recepção apresenta os planos."],
      message: "💪 Venha treinar com a gente! Agende sua aula experimental GRÁTIS e conheça a estrutura.\n\n👉 Toque em \"Enviar mensagem\" e escolha o seu horário.", headline: "Aula experimental grátis" }),
    form({ id: "gym_lead", name: "Matrícula com desconto: cadastro de interessados", why: "Junta interessados com objetivo e horário preferido; a recepção chama já sabendo o que oferecer.", budget: 35, days: 14, ageMin: 18,
      area: "Raio de 3 a 5 km em volta da academia.", bestFor: "Campanhas de matrícula (início de ano, volta às aulas, pré-verão).", higherIntent: true,
      how: ["O anúncio mostra a oferta de matrícula.", "A pessoa responde objetivo, melhor horário e se já treina.", "O cadastro chega no CRM e o atendente chama no WhatsApp com o plano certo."],
      message: "Matrícula com condição especial este mês. Deixe seu contato e receba os planos e horários.", headline: "Quero a condição especial",
      custom: [{ label: "Qual o seu objetivo?", options: ["Emagrecer", "Ganhar massa", "Saúde e disposição", "Condicionamento"] }, { label: "Melhor horário para treinar", options: ["Manhã", "Tarde", "Noite"] }, { label: "Já treina hoje?", options: ["Sim", "Parei há pouco", "Nunca treinei"] }] }),
    wa({ id: "gym_challenge", name: "Desafio de 30 dias", why: "Um desafio com começo e fim dá motivo para começar agora, não \"segunda que vem\".", budget: 30, days: 10, ageMin: 18, ageMax: 50,
      area: "Raio de 5 km em volta da academia.", bestFor: "Turmas novas, funcional, cross e estúdios.",
      how: ["O anúncio convida para o desafio com data de início.", "A pessoa chama no WhatsApp e garante a vaga.", "O atendente explica as regras, o valor e fecha a inscrição."],
      message: "🏁 Desafio 30 dias: comece dia 1º com acompanhamento e turma motivada. Vagas limitadas!\n\n👉 Chame e garanta sua vaga.", headline: "Garanta sua vaga no desafio" }),
    wa({ id: "gym_comeback", name: "Volta de ex-alunos", why: "Quem já foi aluno volta mais fácil e mais barato do que um desconhecido.", budget: 20, days: 14,
      area: "Público do CRM: ex-alunos e quem conversou e não fechou.", bestFor: "Quem tem lista de alunos antigos no CRM.",
      how: ["Você cria na aba Públicos a lista do CRM (ex-alunos).", "Só essas pessoas veem o anúncio de volta.", "Quem chama recebe uma condição de retorno."],
      message: "Sentimos sua falta! 💚 Volte a treinar com uma condição especial de retorno. Chame no WhatsApp.", headline: "Volte a treinar",
      audienceHint: "Crie na aba Públicos a lista do CRM com ex-alunos e quem não fechou, e use como público." }),
    store({ id: "gym_plans", name: "Venda de planos na loja", why: "Para quem já decidiu: escolhe o plano e paga direto, sem conversa.", budget: 40, days: 14, area: "Raio de 5 km em volta da academia.",
      bestFor: "Academias com planos cadastrados na loja ConnectyHub.", how: ["O anúncio mostra os planos e o preço.", "A pessoa escolhe o plano na loja e paga.", "A matrícula chega para você já paga."],
      message: "Escolha seu plano e comece hoje. Pagamento rápido e seguro. 👉 Toque e veja os planos.", headline: "Veja os planos" }),
    lookalike("gym_lookalike", "novos alunos"),
  ]},
  { theme: "retail", niches: ["moda_varejo", "ecommerce", "farmacia", "autopecas", "loja_suplementos"], templates: [
    store({ id: "retail_sales", name: "Vendas na loja", why: "A Meta procura quem compra, usando o Pixel da sua loja.", budgetMode: "CAMPAIGN", area: "Brasil inteiro (se você entrega) ou sua cidade.",
      bestFor: "Lojas com produtos cadastrados e Pixel medindo.", how: ["O anúncio mostra o produto com preço.", "A pessoa toca, vê o produto na loja e compra pelo carrinho.", "O Pixel avisa a Meta de cada compra, e ela passa a mostrar para gente parecida."],
      message: "Novidades com entrega para todo o Brasil. 👉 Toque e escolha o seu.", headline: "Compre agora" }),
    wa({ id: "retail_wa", name: "Atendimento no WhatsApp", why: "Para quem tem dúvida de tamanho, modelo ou compatibilidade antes de comprar.", area: "Sua cidade ou o Brasil, conforme a entrega.",
      bestFor: "Produtos que geram dúvida (numeração, compatibilidade, receita).", how: ["O anúncio convida a tirar a dúvida.", "A pessoa chama no WhatsApp.", "O atendente responde e manda o link do produto para finalizar."],
      message: "Tem dúvida de tamanho, modelo ou preço? Fale com a gente no WhatsApp e compre com segurança.", headline: "Tire sua dúvida" }),
    store({ id: "retail_launch", name: "Lançamento ou coleção nova", why: "Mostra a novidade para quem segue você e para gente parecida, com prazo.", budget: 40, days: 10, area: "Brasil ou sua cidade.",
      bestFor: "Coleção nova, produto novo ou reposição de estoque.", how: ["O anúncio apresenta a novidade.", "A pessoa vê a coleção na loja.", "Compra direto ou chama no WhatsApp."],
      message: "Chegou! ✨ Coleção nova disponível agora, em quantidade limitada. 👉 Toque e confira.", headline: "Veja a coleção nova" }),
    store({ id: "retail_offer", name: "Oferta relâmpago", why: "Prazo curto cria urgência e acelera a decisão.", budget: 40, days: 3, area: "Brasil ou sua cidade.",
      bestFor: "Datas como Black Friday, Dia das Mães ou queima de estoque.", how: ["O anúncio mostra o desconto e o prazo.", "A pessoa compra na loja antes de acabar.", "Depois do prazo a campanha para sozinha."],
      message: "⏰ Só até domingo: descontos especiais na loja. Corra que é por tempo limitado!", headline: "Oferta por tempo limitado" }),
    remarketing("retail_remarketing", "o produto"),
    lookalike("retail_lookalike", "compradores"),
  ]},
  { theme: "beauty", niches: ["estetica_clinica", "esteticista", "barbearia_salao", "barbeiro"], templates: [
    wa({ id: "beauty_booking", name: "Agendamento pelo WhatsApp", why: "A pessoa chama, o atendente tira a dúvida e já marca o horário.", budget: 25, days: 14, area: "Raio de 3 a 5 km em volta do salão ou clínica.",
      bestFor: "Corte, barba, unha, limpeza de pele e serviços do dia a dia.", how: ["O anúncio mostra o serviço e os horários livres.", "A pessoa chama no WhatsApp.", "O atendente marca o horário e manda a confirmação."],
      message: "Horários disponíveis esta semana. Chame no WhatsApp e agende o seu.", headline: "Agende seu horário" }),
    form({ id: "beauty_evaluation", name: "Avaliação gratuita", why: "Para procedimentos de valor maior: a avaliação grátis abre a porta.", budget: 30, days: 14, area: "Raio de 5 a 10 km em volta da clínica.", higherIntent: true,
      bestFor: "Harmonização, depilação a laser, tratamentos e pacotes.", how: ["O anúncio oferece a avaliação gratuita.", "A pessoa responde o objetivo e o melhor período.", "O cadastro chega no CRM e a equipe chama para marcar."],
      message: "Faça sua avaliação gratuita. Deixe seu contato e a gente retorna para combinar o melhor horário.", headline: "Quero minha avaliação",
      custom: [{ label: "Qual o seu objetivo?", options: [] }, { label: "Melhor período", options: ["Manhã", "Tarde", "Noite"] }] }),
    wa({ id: "beauty_package", name: "Pacote do mês", why: "Um pacote com preço fechado (ex.: 4 sessões) aumenta o valor de cada cliente.", budget: 25, days: 14, area: "Raio de 5 km.",
      bestFor: "Quem vende pacotes ou assinatura mensal.", how: ["O anúncio mostra o pacote e o preço.", "A pessoa chama para garantir.", "O atendente fecha e agenda a primeira sessão."],
      message: "Pacote especial do mês com preço fechado. Garanta o seu pelo WhatsApp! ✨", headline: "Garanta o pacote do mês" }),
    wa({ id: "beauty_return", name: "Volta de clientes antigos", why: "Lembra quem sumiu de voltar; custa bem menos que um cliente novo.", budget: 15, days: 14, area: "Público do CRM: clientes que não voltam há mais de 30 dias.",
      bestFor: "Quem tem clientes no CRM.", how: ["Você cria a lista do CRM na aba Públicos.", "Só essas pessoas veem o lembrete.", "Elas chamam e reagendam."],
      message: "Está na hora de se cuidar de novo! 💈 Agende pelo WhatsApp.", headline: "Agende sua volta",
      audienceHint: "Crie na aba Públicos a lista do CRM de clientes e use como público." }),
  ]},
  { theme: "health", niches: ["dentista", "clinica_odontologica", "nutricionista", "psicologo", "clinica_psicologia"], templates: [
    wa({ id: "health_booking", name: "Agendar consulta pelo WhatsApp", why: "Quem procura atendimento quer marcar logo; o WhatsApp resolve na hora.", budget: 25, days: 14, area: "Raio de 5 a 10 km em volta do consultório.",
      bestFor: "Consultas, avaliações e retornos.", how: ["O anúncio convida a marcar a consulta.", "A pessoa chama no WhatsApp.", "O atendente vê a agenda, marca e confirma."],
      message: "Agende sua consulta com facilidade. Chame no WhatsApp e escolha o melhor horário.", headline: "Agende sua consulta" }),
    form({ id: "health_evaluation", name: "Avaliação: cadastro de interessados", why: "Para tratamentos maiores: o formulário entende o caso antes do contato.", budget: 30, days: 14, area: "Raio de 10 km.", higherIntent: true,
      bestFor: "Implante, ortodontia, acompanhamento nutricional ou terapia.", how: ["O anúncio apresenta o tratamento.", "A pessoa responde o que procura e o melhor período.", "O cadastro chega no CRM e a equipe chama."],
      message: "Cuide da sua saúde com quem entende. Deixe seu contato e a gente retorna para marcar sua avaliação.", headline: "Quero agendar avaliação",
      custom: [{ label: "O que você procura?", options: [] }, { label: "Melhor período", options: ["Manhã", "Tarde", "Noite"] }] }),
    wa({ id: "health_online", name: "Atendimento online", why: "Alcança a cidade ou o estado inteiro, não só o bairro.", budget: 25, days: 14, area: "Seu estado ou o Brasil.",
      bestFor: "Psicólogos, nutricionistas e quem atende por vídeo.", how: ["O anúncio fala do atendimento online.", "A pessoa chama no WhatsApp.", "O atendente explica como funciona e agenda."],
      message: "Atendimento online, de onde você estiver. Chame no WhatsApp e agende sua primeira consulta.", headline: "Agende online" }),
  ]},
  { theme: "realestate", niches: ["imobiliaria", "corretor_imoveis"], templates: [
    form({ id: "realestate_form", name: "Cadastro de interessados em imóvel", why: "Filtra por renda, região e forma de pagamento antes do corretor ligar.", category: "HOUSING", budget: 50, days: 21, higherIntent: true,
      area: "Raio mínimo de 25 km (regra da Meta para anúncios de imóveis).", bestFor: "Lançamentos, imóveis à venda e aluguel.",
      how: ["O anúncio mostra o imóvel ou o empreendimento.", "A pessoa responde renda, forma de pagamento e região.", "O corretor recebe no CRM só quem tem perfil e chama no WhatsApp."],
      message: "Encontre o imóvel certo para você. Deixe seu contato e receba opções dentro do seu orçamento.", headline: "Receba opções de imóveis",
      custom: [{ label: "Faixa de renda familiar", options: ["Até R$ 3 mil", "R$ 3 a 6 mil", "R$ 6 a 10 mil", "Acima de R$ 10 mil"] }, { label: "Forma de pagamento", options: ["Financiamento", "À vista", "Consórcio", "Ainda não sei"] }, { label: "Região de interesse", options: [] }] }),
    wa({ id: "realestate_visit", name: "Agendar visita pelo WhatsApp", why: "Quem já gostou do imóvel fala direto com o corretor.", category: "HOUSING", budget: 40, days: 14,
      area: "Raio mínimo de 25 km (regra da Meta).", bestFor: "Imóvel específico com fotos boas.", how: ["O anúncio mostra o imóvel.", "A pessoa chama no WhatsApp.", "O corretor tira dúvidas e marca a visita."],
      message: "Gostou deste imóvel? Agende sua visita pelo WhatsApp, sem compromisso.", headline: "Agende sua visita" }),
    form({ id: "realestate_owner", name: "Captação de imóveis (proprietários)", why: "Traz proprietários que querem vender ou alugar, para aumentar a carteira.", category: "HOUSING", budget: 35, days: 21,
      area: "Raio mínimo de 25 km.", bestFor: "Imobiliárias que precisam de mais imóveis para oferecer.", afterAction: "team",
      how: ["O anúncio fala com quem quer vender ou alugar.", "O proprietário responde tipo de imóvel e bairro.", "O corretor liga para avaliar."],
      message: "Quer vender ou alugar seu imóvel? Avaliação gratuita e divulgação completa.", headline: "Avalie seu imóvel grátis",
      custom: [{ label: "Tipo de imóvel", options: ["Casa", "Apartamento", "Terreno", "Comercial"] }, { label: "Quer vender ou alugar?", options: ["Vender", "Alugar"] }, { label: "Bairro", options: [] }] }),
  ]},
  { theme: "professional", niches: ["advogado", "escritorio_advocacia", "contador", "escritorio_contabilidade", "arquiteto", "escritorio_arquitetura", "corretor_seguros", "corretora_seguros", "fotografo"], templates: [
    form({ id: "pro_consult", name: "Pedido de consulta ou orçamento", why: "Profissional vende confiança: o formulário qualifica antes da primeira conversa.", budget: 35, days: 21, higherIntent: true, area: "Sua cidade ou região.",
      bestFor: "Advocacia, contabilidade, arquitetura, seguros.", how: ["O anúncio apresenta o seu serviço.", "A pessoa conta do que precisa e a urgência.", "O cadastro chega no CRM e você retorna já sabendo o caso."],
      message: "Conte rapidamente o que você precisa e receba um retorno de um especialista.", headline: "Fale com um especialista",
      custom: [{ label: "Sobre o que é?", options: [] }, { label: "Para quando precisa?", options: ["Urgente", "Este mês", "Só pesquisando"] }] }),
    wa({ id: "pro_wa", name: "Conversa direta no WhatsApp", why: "Para dúvidas rápidas que viram atendimento.", budget: 25, days: 14, area: "Sua cidade ou região.",
      bestFor: "Quem resolve bem por conversa.", how: ["O anúncio convida a tirar uma dúvida.", "A pessoa chama no WhatsApp.", "O atendente entende o caso e marca a reunião."],
      message: "Tem uma dúvida? Fale com a gente pelo WhatsApp. Resposta rápida e sem compromisso.", headline: "Tire sua dúvida" }),
    form({ id: "pro_material", name: "Material gratuito (guia ou checklist)", why: "Oferece um guia útil em troca do contato; ótimo para quem ainda está pesquisando.", budget: 25, days: 21, area: "Seu estado ou o Brasil.", afterAction: "site",
      bestFor: "Quem quer construir uma lista de interessados para vender depois.", how: ["O anúncio oferece o material grátis.", "A pessoa deixa nome e contato.", "Recebe o link do material e entra no CRM para a equipe acompanhar."],
      message: "Baixe grátis o nosso guia com o passo a passo. Deixe seu contato e receba agora.", headline: "Baixar o guia grátis", questions: ["FULL_NAME", "PHONE", "EMAIL"] }),
  ]},
  { theme: "local", niches: ["eletricista", "encanador", "tecnico_ar_condicionado", "empresa_eletrica", "empresa_hidraulica", "empresa_climatizacao", "servicos_locais"], templates: [
    wa({ id: "local_quote", name: "Orçamento pelo WhatsApp na sua região", why: "Serviço local: só aparece perto de você e a pessoa manda foto do problema.", budget: 20, days: 14, area: "Só os bairros ou o raio que você atende.",
      bestFor: "Conserto, instalação e manutenção.", how: ["O anúncio aparece só na área que você atende.", "A pessoa chama e manda foto do problema.", "O atendente passa o orçamento e agenda a visita."],
      message: "Precisa de conserto ou instalação? Mande uma foto pelo WhatsApp e receba o orçamento.", headline: "Orçamento pelo WhatsApp" }),
    form({ id: "local_form", name: "Cadastro para orçamento", why: "Junta endereço e tipo de serviço antes do técnico ligar.", budget: 25, days: 14, questions: ["FULL_NAME", "PHONE", "CITY"], area: "Só a região que você atende.", afterAction: "team",
      bestFor: "Serviços maiores, que pedem visita técnica.", how: ["O anúncio oferece orçamento rápido.", "A pessoa diz o serviço e a cidade.", "O técnico recebe no CRM e liga no mesmo dia."],
      message: "Peça seu orçamento em 1 minuto. A gente retorna hoje.", headline: "Peça seu orçamento", custom: [{ label: "Qual serviço?", options: [] }] }),
    wa({ id: "local_season", name: "Manutenção de temporada", why: "Antes do calor ou da chuva, lembra a manutenção preventiva.", budget: 20, days: 14, area: "Raio que você atende.",
      bestFor: "Ar-condicionado, calhas, elétrica e hidráulica.", how: ["O anúncio roda antes da temporada.", "A pessoa chama para agendar.", "O atendente marca a visita."],
      message: "O calor está chegando! ❄️ Agende a limpeza do seu ar-condicionado pelo WhatsApp.", headline: "Agende a manutenção" }),
  ]},
  { theme: "vehicles", niches: ["revenda_veiculos", "oficina_mecanica", "mecanico"], templates: [
    form({ id: "car_form", name: "Interessados em veículo", why: "Filtra por forma de pagamento e troca antes do vendedor ligar.", budget: 50, days: 14, area: "Raio de 30 a 50 km da loja.", higherIntent: true,
      bestFor: "Revendas com estoque de seminovos.", how: ["O anúncio mostra o carro.", "A pessoa responde forma de pagamento e se tem troca.", "O vendedor chama no WhatsApp com a proposta."],
      message: "Seu próximo carro está aqui. Deixe seu contato e receba as condições.", headline: "Quero condições",
      custom: [{ label: "Forma de pagamento", options: ["Financiamento", "À vista", "Consórcio"] }, { label: "Tem carro na troca?", options: ["Sim", "Não"] }] }),
    wa({ id: "car_wa", name: "Fale com o vendedor", why: "Conversa direta sobre o veículo do anúncio.", budget: 40, area: "Raio de 30 a 50 km.", bestFor: "Carro específico em destaque.",
      how: ["O anúncio mostra o veículo.", "A pessoa chama no WhatsApp.", "O vendedor manda fotos, valor e agenda o test drive."],
      message: "Gostou? Fale com um vendedor pelo WhatsApp e agende o test drive.", headline: "Fale com o vendedor" }),
    wa({ id: "garage_review", name: "Revisão e manutenção na oficina", why: "Traz carros para revisão com preço claro.", budget: 20, days: 14, area: "Raio de 5 km da oficina.",
      bestFor: "Oficinas e mecânicos.", how: ["O anúncio oferece a revisão.", "A pessoa chama e diz o carro.", "O atendente passa o valor e agenda."],
      message: "Revisão completa com preço justo. Chame no WhatsApp e agende.", headline: "Agende sua revisão" }),
  ]},
  { theme: "education", niches: ["educacao_cursos", "professor_particular"], templates: [
    form({ id: "edu_enroll", name: "Pré-matrícula", why: "Interessado deixa o contato e o agente apresenta turmas e valores.", budget: 40, days: 21, area: "Sua cidade (presencial) ou o Brasil (online).",
      bestFor: "Cursos com turmas e datas de início.", how: ["O anúncio fala das turmas abertas.", "A pessoa escolhe o curso e o horário.", "O cadastro chega no CRM e o atendente envia valores e matrícula."],
      message: "Turmas abertas. Faça sua pré-matrícula e receba os detalhes do curso.", headline: "Faça sua pré-matrícula",
      custom: [{ label: "Qual curso te interessa?", options: [] }, { label: "Melhor horário de aula", options: ["Manhã", "Tarde", "Noite", "Online"] }] }),
    wa({ id: "edu_wa", name: "Tire dúvidas sobre o curso", why: "Quem pergunta pelo WhatsApp costuma estar perto de decidir.", area: "Sua cidade ou o Brasil.", bestFor: "Qualquer curso.",
      how: ["O anúncio convida a perguntar.", "A pessoa chama no WhatsApp.", "O atendente explica e envia o link de matrícula."],
      message: "Quer saber valores, horários e conteúdo? Fale com a gente no WhatsApp.", headline: "Saiba mais pelo WhatsApp" }),
    wa({ id: "edu_trial", name: "Aula experimental", why: "Experimentar tira o medo de começar.", budget: 25, days: 14, area: "Raio de 5 a 10 km (presencial).",
      bestFor: "Idiomas, música, reforço escolar e aulas particulares.", how: ["O anúncio oferece a aula experimental.", "A pessoa chama e marca.", "Depois da aula, o atendente apresenta os planos."],
      message: "Faça uma aula experimental grátis e conheça nosso método. Chame no WhatsApp!", headline: "Aula experimental grátis" }),
  ]},
  { theme: "b2b", niches: ["agencia_marketing", "empresa_software"], templates: [
    form({ id: "b2b_demo", name: "Pedido de demonstração", why: "Venda consultiva: o formulário qualifica empresa e porte.", budget: 50, days: 21, higherIntent: true, questions: ["FULL_NAME", "PHONE", "EMAIL"], area: "Brasil.",
      bestFor: "Software, agências e serviços para empresas.", how: ["O anúncio mostra o resultado que o produto entrega.", "A pessoa diz a empresa e o tamanho da equipe.", "O time comercial recebe no CRM e agenda a demonstração."],
      message: "Veja na prática como funciona. Agende uma demonstração gratuita com o nosso time.", headline: "Agende uma demonstração",
      custom: [{ label: "Nome da empresa", options: [] }, { label: "Tamanho da equipe", options: ["Só eu", "2 a 10", "11 a 50", "Mais de 50"] }] }),
    store({ id: "b2b_trial", name: "Teste grátis na página", why: "Leva para a página de cadastro; o Pixel aprende quem assina.", objective: "OUTCOME_LEADS", budget: 40, cta: "SIGN_UP", area: "Brasil.",
      bestFor: "Produtos com teste grátis.", how: ["O anúncio oferece o teste grátis.", "A pessoa se cadastra na página.", "O Pixel registra o cadastro e a Meta busca gente parecida."],
      message: "Comece grátis hoje. Sem cartão, sem compromisso.", headline: "Teste grátis" }),
    form({ id: "b2b_diagnosis", name: "Diagnóstico gratuito", why: "Oferece uma análise sem custo; quem aceita já mostrou que tem o problema.", budget: 40, days: 21, higherIntent: true, area: "Brasil.", afterAction: "team",
      bestFor: "Agências e consultorias.", how: ["O anúncio oferece o diagnóstico.", "A pessoa responde o desafio e o investimento atual.", "O especialista liga com a análise."],
      message: "Receba um diagnóstico gratuito do seu marketing. Vagas limitadas por semana.", headline: "Quero meu diagnóstico",
      custom: [{ label: "Qual o maior desafio hoje?", options: [] }, { label: "Investe em anúncios hoje?", options: ["Sim", "Não", "Já investi"] }] }),
  ]},
];
const general: CampaignTemplate[] = [
  wa({ id: "general_wa", name: "Conversas no WhatsApp", why: "O jeito mais simples de começar: a pessoa chama e o atendente responde.", area: "Sua cidade ou região.", bestFor: "Qualquer negócio que atende por WhatsApp.",
    how: ["O anúncio convida a conversar.", "A pessoa chama no WhatsApp.", "O atendente responde e leva para a venda."], message: "Fale com a gente pelo WhatsApp e tire suas dúvidas.", headline: "Fale com a gente" }),
  form({ id: "general_form", name: "Cadastro de interessados", why: "Junta contatos direto no CRM para o agente retornar.", area: "Sua cidade ou região.", bestFor: "Quem quer uma lista de contatos interessados.",
    how: ["O anúncio oferece mais informações.", "A pessoa deixa nome e telefone sem sair do Instagram ou Facebook.", "O cadastro chega no CRM."], message: "Deixe seu contato e receba as condições.", headline: "Quero saber mais" }),
  store({ id: "general_store", name: "Vendas na loja", why: "Leva para a sua loja ConnectyHub e mede compras pelo Pixel.", area: "Onde você entrega.", bestFor: "Quem tem produtos na loja.",
    how: ["O anúncio mostra o produto.", "A pessoa compra na loja.", "O Pixel ensina a Meta a achar mais compradores."], message: "Conheça nossos produtos e compre em poucos toques.", headline: "Compre agora" }),
];

/** Templates of this niche only (the general ones when the niche has none). */
export function templatesFor(activity: string | null | undefined) {
  const own = groups.find(g => activity && g.niches.includes(activity))?.templates;
  return own?.length ? own : general;
}
export function themeFor(activity: string | null | undefined): TemplateTheme {
  const g = groups.find(x => activity && x.niches.includes(activity));
  return themes[g?.theme ?? "general"];
}
export const allTemplateNiches = groups.flatMap(g => g.niches);

/** Plain-words explanation of the structure the template builds, shown before "Usar este modelo". */
export function describeTemplate(t: CampaignTemplate) {
  const cbo = t.budgetMode === "CAMPAIGN";
  const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const goal = t.destination === "WHATSAPP" ? "conversas no WhatsApp" : t.destination === "LEAD_FORM" ? "cadastros (leads) pelo formulário da Meta" : t.objective === "OUTCOME_LEADS" ? "cadastros na sua página" : "vendas na loja";
  return {
    structure: cbo ? `CBO (verba na campanha): ${money(t.budget)} por dia e a Meta distribui entre os públicos que rendem mais.` : `ABO (verba no público): ${money(t.budget)} por dia fixos neste público. Bom para começar e testar.`,
    goal: `A Meta vai buscar ${goal}.`,
    total: `${money(t.budget)} por dia × ${t.days} dias ≈ ${money(t.budget * t.days)} no total. Você ajusta antes de publicar.`,
    learning: `Deixe rodar pelo menos ${Math.min(7, t.days)} dias sem mexer: é o tempo de aprendizado da Meta. Mudar verba ou público antes disso recomeça o aprendizado.`,
    special: t.category === "HOUSING" ? "Categoria especial Imóveis: a Meta não deixa escolher idade, gênero nem região menor que 25 km." : null,
  };
}
