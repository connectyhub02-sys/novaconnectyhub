/**
 * Campaign and lead-form templates per kind of business. The panel shows only the templates of the company's own
 * niche (plus the general ones when it has none). Everything is a starting point: the person edits before creating.
 * Each template carries a full explanation (structure, budget, area, learning time, what happens after) so the owner
 * knows exactly what the "Usar este modelo" button builds.
 */
import { profileFor, type NicheProfile } from "./campaign-niches";
import { campaignIdeas } from "./campaign-ideas";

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
  /** "local": the panel starts with a pin at the company's address and this radius. */
  scope?: "local" | "country"; radiusKm?: number;
  /** The text carries an example offer: the owner must confirm the company really gives it. */
  offer?: boolean;
  /** Material that suits it best. */
  format?: "image" | "video" | "carousel";
  /** Filter of the list besides the destination: people who already know the company. */
  again?: boolean;
  /** Written for this kind of business only, not an idea that works for any company. */
  special?: boolean;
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
const remarketing = (id: string, what: string): CampaignTemplate => store({ id, name: "Lembrete para quem visitou a loja", why: `Volta a aparecer para quem já viu ${what} e saiu sem comprar. Como a pessoa já demonstrou interesse, a venda costuma sair mais barata.`,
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
    wa({ id: "food_order", name: "Pedido pelo WhatsApp", why: "Mostra o seu prato na hora em que a fome aperta. Quem gosta chama no WhatsApp e já faz o pedido com o atendente.", budget: 25, days: 7, ageMin: 18, area: "Raio de entrega em volta do seu endereço (ex.: 5 km).",
      bestFor: "Delivery e retirada no balcão.", how: ["O anúncio mostra o prato na hora do almoço ou do jantar.", "A pessoa toca em \"Enviar mensagem\" e cai no seu WhatsApp.", "O atendente mostra o cardápio, fecha o pedido e passa o tempo de entrega."],
      message: "🍕 Bateu a fome? Peça agora pelo WhatsApp e receba quentinho em casa.\n\n👉 Toque em \"Enviar mensagem\" e faça seu pedido.", headline: "Peça pelo WhatsApp" }),
    store({ id: "food_menu", name: "Cardápio na loja", why: "Leva a pessoa direto para o cardápio da sua loja, com fotos, preços e carrinho. Ela escolhe e paga sem precisar esperar resposta.", budget: 25, days: 7, area: "Raio de entrega em volta do seu endereço.",
      bestFor: "Quem já tem o cardápio cadastrado na loja.", how: ["O anúncio mostra o prato com o preço.", "A pessoa abre o cardápio, monta o pedido e paga.", "O pedido chega para você já pago."],
      message: "Nosso cardápio completo, com preço e entrega. Monte seu pedido em poucos toques.", headline: "Veja o cardápio" }),
    wa({ id: "food_promo_day", name: "Promoção do dia da semana", offer: true, why: "Leva movimento para os dias mais fracos, como segunda, terça e quarta, com uma oferta que só vale naquele dia.", budget: 20, days: 7, area: "Raio de entrega em volta do seu endereço.",
      bestFor: "Quem tem dias da semana com pouco movimento.", how: ["Você escolhe um dia fraco e uma oferta (ex.: segunda da pizza grande).", "O anúncio roda na véspera e no dia.", "Quem chama recebe a oferta e faz o pedido."],
      message: "🔥 Só hoje: oferta especial no nosso cardápio. Chame no WhatsApp e garanta a sua!", headline: "Oferta só hoje" }),
    form({ id: "food_events", name: "Encomendas e eventos", why: "Atrai pedidos grandes para festas e empresas. O formulário já traz a data e a quantidade, e você liga com o orçamento pronto.", budget: 25, days: 21, area: "Sua cidade.",
      bestFor: "Quem faz encomenda, salgados para festa ou marmita para empresa.", how: ["A pessoa vê o anúncio de encomendas.", "Responde data, quantidade de pessoas e tipo de evento.", "Você recebe o pedido completo no CRM e manda o orçamento."],
      message: "Vai fazer festa ou evento? Peça seu orçamento de encomenda em 1 minuto.", headline: "Orçamento de encomenda",
      custom: [{ label: "Data do evento", options: [] }, { label: "Quantas pessoas?", options: ["Até 20", "20 a 50", "50 a 100", "Mais de 100"] }] }),
    remarketing("food_remarketing", "o cardápio"),
  ]},
  { theme: "fitness", niches: ["academia_suplementos", "personal_trainer"], templates: [
    wa({ id: "gym_trial", name: "Aula experimental grátis", offer: true, why: "Convida quem mora perto para conhecer a academia sem compromisso. Depois da primeira aula, fica muito mais fácil fechar a matrícula.", budget: 30, days: 14, ageMin: 18, ageMax: 55,
      area: "Raio de 3 a 5 km em volta da academia (quem mora ou trabalha perto).", bestFor: "Academias, estúdios e boxes que querem matrícula nova.",
      how: ["O anúncio oferece uma aula experimental grátis.", "A pessoa chama no WhatsApp e escolhe dia e horário.", "O atendente agenda, manda o endereço e lembra na véspera.", "Na aula, a recepção apresenta os planos."],
      message: "💪 Venha treinar com a gente! Agende sua aula experimental GRÁTIS e conheça a estrutura.\n\n👉 Toque em \"Enviar mensagem\" e escolha o seu horário.", headline: "Aula experimental grátis" }),
    form({ id: "gym_lead", name: "Matrícula com desconto: cadastro de interessados", offer: true, why: "Reúne interessados em se matricular, com o objetivo e o horário que preferem. A recepção liga sabendo o que oferecer.", budget: 35, days: 14, ageMin: 18,
      area: "Raio de 3 a 5 km em volta da academia.", bestFor: "Campanhas de matrícula (início de ano, volta às aulas, pré-verão).", higherIntent: true,
      how: ["O anúncio mostra a oferta de matrícula.", "A pessoa responde objetivo, melhor horário e se já treina.", "O cadastro chega no CRM e o atendente chama no WhatsApp com o plano certo."],
      message: "Matrícula com condição especial este mês. Deixe seu contato e receba os planos e horários.", headline: "Quero a condição especial",
      custom: [{ label: "Qual o seu objetivo?", options: ["Emagrecer", "Ganhar massa", "Saúde e disposição", "Condicionamento"] }, { label: "Melhor horário para treinar", options: ["Manhã", "Tarde", "Noite"] }, { label: "Já treina hoje?", options: ["Sim", "Parei há pouco", "Nunca treinei"] }] }),
    wa({ id: "gym_challenge", name: "Desafio de 30 dias", offer: true, why: "Um desafio com data para começar e terminar anima quem vive adiando o treino. Também rende bons vídeos e depoimentos.", budget: 30, days: 10, ageMin: 18, ageMax: 50,
      area: "Raio de 5 km em volta da academia.", bestFor: "Turmas novas, funcional, cross e estúdios.",
      how: ["O anúncio convida para o desafio com data de início.", "A pessoa chama no WhatsApp e garante a vaga.", "O atendente explica as regras, o valor e fecha a inscrição."],
      message: "🏁 Desafio 30 dias: comece dia 1º com acompanhamento e turma motivada. Vagas limitadas!\n\n👉 Chame e garanta sua vaga.", headline: "Garanta sua vaga no desafio" }),
    wa({ id: "gym_comeback", name: "Volta de ex-alunos", offer: true, why: "Convida ex-alunos a voltar. Eles já conhecem o lugar e a equipe, por isso voltam com mais facilidade do que um aluno novo.", budget: 20, days: 14,
      area: "Público do CRM: ex-alunos e quem conversou e não fechou.", bestFor: "Quem tem lista de alunos antigos no CRM.",
      how: ["Você cria na aba Públicos a lista do CRM (ex-alunos).", "Só essas pessoas veem o anúncio de volta.", "Quem chama recebe uma condição de retorno."],
      message: "Sentimos sua falta! 💚 Volte a treinar com uma condição especial de retorno. Chame no WhatsApp.", headline: "Volte a treinar",
      audienceHint: "Crie na aba Públicos a lista do CRM com ex-alunos e quem não fechou, e use como público." }),
    store({ id: "gym_plans", name: "Venda de planos na loja", why: "Para quem já decidiu treinar: a pessoa compara os planos na sua página e paga na hora, sem precisar conversar antes.", budget: 40, days: 14, area: "Raio de 5 km em volta da academia.",
      bestFor: "Academias com planos cadastrados na loja ConnectyHub.", how: ["O anúncio mostra os planos e o preço.", "A pessoa escolhe o plano na loja e paga.", "A matrícula chega para você já paga."],
      message: "Escolha seu plano e comece hoje. Pagamento rápido e seguro. 👉 Toque e veja os planos.", headline: "Veja os planos" }),
    lookalike("gym_lookalike", "novos alunos"),
  ]},
  { theme: "retail", niches: ["moda_varejo", "ecommerce", "farmacia", "autopecas", "loja_suplementos"], templates: [
    store({ id: "retail_sales", name: "Vendas na loja", why: "Mostra os seus produtos para quem tem mais chance de comprar. O cliente escolhe, paga na sua loja e a venda aparece no painel.", budgetMode: "CAMPAIGN", area: "Brasil inteiro (se você entrega) ou sua cidade.",
      bestFor: "Lojas com produtos cadastrados e Pixel medindo.", how: ["O anúncio mostra o produto com preço.", "A pessoa toca, vê o produto na loja e compra pelo carrinho.", "O Pixel avisa a Meta de cada compra, e ela passa a mostrar para gente parecida."],
      message: "Novidades na loja, com preço e entrega na hora da compra. 👉 Toque e escolha o seu.", headline: "Compre agora" }),
    wa({ id: "retail_wa", name: "Atendimento no WhatsApp", why: "Para produtos que geram dúvida de tamanho, modelo ou compatibilidade. A pessoa pergunta no WhatsApp e compra com segurança.", area: "Sua cidade ou o Brasil, conforme a entrega.",
      bestFor: "Produtos que geram dúvida (numeração, compatibilidade, receita).", how: ["O anúncio convida a tirar a dúvida.", "A pessoa chama no WhatsApp.", "O atendente responde e manda o link do produto para finalizar."],
      message: "Tem dúvida de tamanho, modelo ou preço? Fale com a gente no WhatsApp e compre com segurança.", headline: "Tire sua dúvida" }),
    store({ id: "retail_launch", name: "Lançamento ou coleção nova", why: "Apresenta a novidade primeiro para quem já segue você e para pessoas parecidas. Ajuda a vender logo nos primeiros dias.", budget: 40, days: 10, area: "Brasil ou sua cidade.",
      bestFor: "Coleção nova, produto novo ou reposição de estoque.", how: ["O anúncio apresenta a novidade.", "A pessoa vê a coleção na loja.", "Compra direto ou chama no WhatsApp."],
      message: "Chegou! ✨ Coleção nova disponível agora, em quantidade limitada. 👉 Toque e confira.", headline: "Veja a coleção nova" }),
    store({ id: "retail_offer", name: "Oferta relâmpago", offer: true, why: "Uma oferta com data certa para acabar ajuda quem estava em dúvida a decidir. Boa para girar o estoque em poucos dias.", budget: 40, days: 3, area: "Brasil ou sua cidade.",
      bestFor: "Datas como Black Friday, Dia das Mães ou queima de estoque.", how: ["O anúncio mostra o desconto e o prazo.", "A pessoa compra na loja antes de acabar.", "Depois do prazo a campanha para sozinha."],
      message: "⏰ Só até domingo: descontos especiais na loja. Corra que é por tempo limitado!", headline: "Oferta por tempo limitado" }),
    remarketing("retail_remarketing", "o produto"),
    lookalike("retail_lookalike", "compradores"),
  ]},
  { theme: "beauty", niches: ["estetica_clinica", "esteticista", "barbearia_salao", "barbeiro"], templates: [
    wa({ id: "beauty_booking", name: "Agendamento pelo WhatsApp", why: "Leva a pessoa para o WhatsApp, onde o atendente tira as dúvidas e já marca o horário. Ideal para manter a agenda cheia.", budget: 25, days: 14, area: "Raio de 3 a 5 km em volta do salão ou clínica.",
      bestFor: "Corte, barba, unha, limpeza de pele e serviços do dia a dia.", how: ["O anúncio mostra o serviço e os horários livres.", "A pessoa chama no WhatsApp.", "O atendente marca o horário e manda a confirmação."],
      message: "Horários disponíveis esta semana. Chame no WhatsApp e agende o seu.", headline: "Agende seu horário" }),
    form({ id: "beauty_evaluation", name: "Avaliação gratuita", offer: true, why: "Para serviços de valor maior: a pessoa conhece o espaço e a profissional em uma avaliação antes de decidir pelo tratamento.", budget: 30, days: 14, area: "Raio de 5 a 10 km em volta da clínica.", higherIntent: true,
      bestFor: "Harmonização, depilação a laser, tratamentos e pacotes.", how: ["O anúncio oferece a avaliação gratuita.", "A pessoa responde o objetivo e o melhor período.", "O cadastro chega no CRM e a equipe chama para marcar."],
      message: "Faça sua avaliação gratuita. Deixe seu contato e a gente retorna para combinar o melhor horário.", headline: "Quero minha avaliação",
      custom: [{ label: "Qual o seu objetivo?", options: [] }, { label: "Melhor período", options: ["Manhã", "Tarde", "Noite"] }] }),
    wa({ id: "beauty_package", name: "Pacote do mês", offer: true, why: "Reúne algumas sessões em um preço fechado. Você garante a volta do cliente e aumenta o valor de cada venda.", budget: 25, days: 14, area: "Raio de 5 km.",
      bestFor: "Quem vende pacotes ou assinatura mensal.", how: ["O anúncio mostra o pacote e o preço.", "A pessoa chama para garantir.", "O atendente fecha e agenda a primeira sessão."],
      message: "Pacote especial do mês com preço fechado. Garanta o seu pelo WhatsApp! ✨", headline: "Garanta o pacote do mês" }),
    wa({ id: "beauty_return", name: "Volta de clientes antigos", why: "Lembra quem não aparece há algum tempo que está na hora de voltar. Costuma custar menos do que trazer alguém novo.", budget: 15, days: 14, area: "Público do CRM: clientes que não voltam há mais de 30 dias.",
      bestFor: "Quem tem clientes no CRM.", how: ["Você cria a lista do CRM na aba Públicos.", "Só essas pessoas veem o lembrete.", "Elas chamam e reagendam."],
      message: "Está na hora de se cuidar de novo! 💈 Agende pelo WhatsApp.", headline: "Agende sua volta",
      audienceHint: "Crie na aba Públicos a lista do CRM de clientes e use como público." }),
  ]},
  { theme: "health", niches: ["dentista", "clinica_odontologica", "nutricionista", "psicologo", "clinica_psicologia"], templates: [
    wa({ id: "health_booking", name: "Agendar consulta pelo WhatsApp", why: "Quem procura atendimento quer marcar logo. A pessoa chama no WhatsApp, tira as dúvidas e escolhe o horário.", budget: 25, days: 14, area: "Raio de 5 a 10 km em volta do consultório.",
      bestFor: "Consultas, avaliações e retornos.", how: ["O anúncio convida a marcar a consulta.", "A pessoa chama no WhatsApp.", "O atendente vê a agenda, marca e confirma."],
      message: "Agende sua consulta com facilidade. Chame no WhatsApp e escolha o melhor horário.", headline: "Agende sua consulta" }),
    form({ id: "health_evaluation", name: "Avaliação: cadastro de interessados", why: "Para tratamentos que pedem avaliação: a pessoa conta o que procura e a equipe retorna já preparada para orientar.", budget: 30, days: 14, area: "Raio de 10 km.", higherIntent: true,
      bestFor: "Implante, ortodontia, acompanhamento nutricional ou terapia.", how: ["O anúncio apresenta o tratamento.", "A pessoa responde o que procura e o melhor período.", "O cadastro chega no CRM e a equipe chama."],
      message: "Cuide da sua saúde com quem entende. Deixe seu contato e a gente retorna para marcar sua avaliação.", headline: "Quero agendar avaliação",
      custom: [{ label: "O que você procura?", options: [] }, { label: "Melhor período", options: ["Manhã", "Tarde", "Noite"] }] }),
    wa({ id: "health_online", name: "Atendimento online", why: "Leva o seu atendimento para pessoas de outras cidades, por videochamada. Bom para preencher horários vagos.", budget: 25, days: 14, area: "Seu estado ou o Brasil.",
      bestFor: "Psicólogos, nutricionistas e quem atende por vídeo.", how: ["O anúncio fala do atendimento online.", "A pessoa chama no WhatsApp.", "O atendente explica como funciona e agenda."],
      message: "Atendimento online, de onde você estiver. Chame no WhatsApp e agende sua primeira consulta.", headline: "Agende online" }),
  ]},
  { theme: "realestate", niches: ["imobiliaria", "corretor_imoveis"], templates: [
    form({ id: "realestate_form", name: "Cadastro de interessados em imóvel", why: "Reúne interessados com faixa de renda, região e forma de pagamento. O corretor liga primeiro para quem está pronto para comprar.", category: "HOUSING", budget: 50, days: 21, higherIntent: true,
      area: "Raio mínimo de 25 km (regra da Meta para anúncios de imóveis).", bestFor: "Lançamentos, imóveis à venda e aluguel.",
      how: ["O anúncio mostra o imóvel ou o empreendimento.", "A pessoa responde renda, forma de pagamento e região.", "O corretor recebe no CRM só quem tem perfil e chama no WhatsApp."],
      message: "Encontre o imóvel certo para você. Deixe seu contato e receba opções dentro do seu orçamento.", headline: "Receba opções de imóveis",
      custom: [{ label: "Faixa de renda familiar", options: ["Até R$ 3 mil", "R$ 3 a 6 mil", "R$ 6 a 10 mil", "Acima de R$ 10 mil"] }, { label: "Forma de pagamento", options: ["Financiamento", "À vista", "Consórcio", "Ainda não sei"] }, { label: "Região de interesse", options: [] }] }),
    wa({ id: "realestate_visit", name: "Agendar visita pelo WhatsApp", why: "Quem gostou do imóvel fala direto com o corretor e já combina o dia da visita. Funciona melhor com um imóvel por anúncio.", category: "HOUSING", budget: 40, days: 14,
      area: "Raio mínimo de 25 km (regra da Meta).", bestFor: "Imóvel específico com fotos boas.", how: ["O anúncio mostra o imóvel.", "A pessoa chama no WhatsApp.", "O corretor tira dúvidas e marca a visita."],
      message: "Gostou deste imóvel? Agende sua visita pelo WhatsApp, sem compromisso.", headline: "Agende sua visita" }),
    form({ id: "realestate_owner", name: "Captação de imóveis (proprietários)", offer: true, why: "Encontra proprietários que querem vender ou alugar. Assim a sua carteira cresce com imóveis novos na região.", category: "HOUSING", budget: 35, days: 21,
      area: "Raio mínimo de 25 km.", bestFor: "Imobiliárias que precisam de mais imóveis para oferecer.", afterAction: "team",
      how: ["O anúncio fala com quem quer vender ou alugar.", "O proprietário responde tipo de imóvel e bairro.", "O corretor liga para avaliar."],
      message: "Quer vender ou alugar seu imóvel? Avaliação gratuita e divulgação completa.", headline: "Avalie seu imóvel grátis",
      custom: [{ label: "Tipo de imóvel", options: ["Casa", "Apartamento", "Terreno", "Comercial"] }, { label: "Quer vender ou alugar?", options: ["Vender", "Alugar"] }, { label: "Bairro", options: [] }] }),
  ]},
  { theme: "professional", niches: ["advogado", "escritorio_advocacia", "contador", "escritorio_contabilidade", "arquiteto", "escritorio_arquitetura", "corretor_seguros", "corretora_seguros", "fotografo"], templates: [
    form({ id: "pro_consult", name: "Pedido de consulta ou orçamento", why: "A pessoa conta o assunto e deixa o contato antes da primeira conversa. Você retorna preparado e usa melhor o seu tempo.", budget: 35, days: 21, higherIntent: true, area: "Sua cidade ou região.",
      bestFor: "Advocacia, contabilidade, arquitetura, seguros.", how: ["O anúncio apresenta o seu serviço.", "A pessoa conta do que precisa e a urgência.", "O cadastro chega no CRM e você retorna já sabendo o caso."],
      message: "Conte rapidamente o que você precisa e receba um retorno de um especialista.", headline: "Fale com um especialista",
      custom: [{ label: "Sobre o que é?", options: [] }, { label: "Para quando precisa?", options: ["Urgente", "Este mês", "Só pesquisando"] }] }),
    wa({ id: "pro_wa", name: "Conversa direta no WhatsApp", why: "Para dúvidas rápidas que costumam virar atendimento. A pessoa chama no WhatsApp e a equipe orienta o próximo passo.", budget: 25, days: 14, area: "Sua cidade ou região.",
      bestFor: "Quem resolve bem por conversa.", how: ["O anúncio convida a tirar uma dúvida.", "A pessoa chama no WhatsApp.", "O atendente entende o caso e marca a reunião."],
      message: "Tem uma dúvida? Fale com a gente pelo WhatsApp. Resposta rápida e sem compromisso.", headline: "Tire sua dúvida" }),
    form({ id: "pro_material", name: "Material gratuito (guia ou checklist)", offer: true, why: "Oferece um guia útil em troca do contato. Bom para alcançar quem ainda está pesquisando e vai precisar de você depois.", budget: 25, days: 21, area: "Seu estado ou o Brasil.", afterAction: "site",
      bestFor: "Quem quer construir uma lista de interessados para vender depois.", how: ["O anúncio oferece o material grátis.", "A pessoa deixa nome e contato.", "Recebe o link do material e entra no CRM para a equipe acompanhar."],
      message: "Baixe grátis o nosso guia com o passo a passo. Deixe seu contato e receba agora.", headline: "Baixar o guia grátis", questions: ["FULL_NAME", "PHONE", "EMAIL"] }),
  ]},
  { theme: "local", niches: ["eletricista", "encanador", "tecnico_ar_condicionado", "empresa_eletrica", "empresa_hidraulica", "empresa_climatizacao", "servicos_locais"], templates: [
    wa({ id: "local_quote", name: "Orçamento pelo WhatsApp na sua região", why: "Aparece só para quem está na sua região. A pessoa manda uma foto do problema e recebe o orçamento pelo WhatsApp.", budget: 20, days: 14, area: "Só os bairros ou o raio que você atende.",
      bestFor: "Conserto, instalação e manutenção.", how: ["O anúncio aparece só na área que você atende.", "A pessoa chama e manda foto do problema.", "O atendente passa o orçamento e agenda a visita."],
      message: "Precisa de conserto ou instalação? Mande uma foto pelo WhatsApp e receba o orçamento.", headline: "Orçamento pelo WhatsApp" }),
    form({ id: "local_form", name: "Cadastro para orçamento", why: "O cadastro já chega com o endereço e o tipo de serviço. O técnico liga sabendo o que levar e quanto cobrar.", budget: 25, days: 14, questions: ["FULL_NAME", "PHONE", "CITY"], area: "Só a região que você atende.", afterAction: "team",
      bestFor: "Serviços maiores, que pedem visita técnica.", how: ["O anúncio oferece orçamento rápido.", "A pessoa diz o serviço e a cidade.", "O técnico recebe no CRM e liga no mesmo dia."],
      message: "Peça seu orçamento em 1 minuto. A gente retorna hoje.", headline: "Peça seu orçamento", custom: [{ label: "Qual serviço?", options: [] }] }),
    wa({ id: "local_season", name: "Manutenção de temporada", why: "Lembra as pessoas de fazer a manutenção antes do calor ou das chuvas, quando a procura aumenta e a agenda enche.", budget: 20, days: 14, area: "Raio que você atende.",
      bestFor: "Ar-condicionado, calhas, elétrica e hidráulica.", how: ["O anúncio roda antes da temporada.", "A pessoa chama para agendar.", "O atendente marca a visita."],
      message: "O calor está chegando! ❄️ Agende a limpeza do seu ar-condicionado pelo WhatsApp.", headline: "Agende a manutenção" }),
  ]},
  { theme: "vehicles", niches: ["revenda_veiculos", "oficina_mecanica", "mecanico"], templates: [
    form({ id: "car_form", name: "Interessados em veículo", why: "Reúne interessados com a forma de pagamento e o carro que têm para trocar. O vendedor começa pelos mais prontos para comprar.", budget: 50, days: 14, area: "Raio de 30 a 50 km da loja.", higherIntent: true,
      bestFor: "Revendas com estoque de seminovos.", how: ["O anúncio mostra o carro.", "A pessoa responde forma de pagamento e se tem troca.", "O vendedor chama no WhatsApp com a proposta."],
      message: "Seu próximo carro está aqui. Deixe seu contato e receba as condições.", headline: "Quero condições",
      custom: [{ label: "Forma de pagamento", options: ["Financiamento", "À vista", "Consórcio"] }, { label: "Tem carro na troca?", options: ["Sim", "Não"] }] }),
    wa({ id: "car_wa", name: "Fale com o vendedor", why: "Mostra um veículo e abre a conversa com o vendedor. Bom para carros com preço atraente ou muito procurados.", budget: 40, area: "Raio de 30 a 50 km.", bestFor: "Carro específico em destaque.",
      how: ["O anúncio mostra o veículo.", "A pessoa chama no WhatsApp.", "O vendedor manda fotos, valor e agenda o test drive."],
      message: "Gostou? Fale com um vendedor pelo WhatsApp e agende o test drive.", headline: "Fale com o vendedor" }),
    wa({ id: "garage_review", name: "Revisão e manutenção na oficina", why: "Traz motoristas da região para a revisão, com o serviço bem explicado. Ajuda a manter a oficina cheia durante a semana.", budget: 20, days: 14, area: "Raio de 5 km da oficina.",
      bestFor: "Oficinas e mecânicos.", how: ["O anúncio oferece a revisão.", "A pessoa chama e diz o carro.", "O atendente passa o valor e agenda."],
      message: "Revisão completa com preço justo. Chame no WhatsApp e agende.", headline: "Agende sua revisão" }),
  ]},
  { theme: "education", niches: ["educacao_cursos", "professor_particular"], templates: [
    form({ id: "edu_enroll", name: "Pré-matrícula", why: "O interessado deixa o contato e o curso que quer. A equipe retorna com turmas, horários e valores para fechar a matrícula.", budget: 40, days: 21, area: "Sua cidade (presencial) ou o Brasil (online).",
      bestFor: "Cursos com turmas e datas de início.", how: ["O anúncio fala das turmas abertas.", "A pessoa escolhe o curso e o horário.", "O cadastro chega no CRM e o atendente envia valores e matrícula."],
      message: "Turmas abertas. Faça sua pré-matrícula e receba os detalhes do curso.", headline: "Faça sua pré-matrícula",
      custom: [{ label: "Qual curso te interessa?", options: [] }, { label: "Melhor horário de aula", options: ["Manhã", "Tarde", "Noite", "Online"] }] }),
    wa({ id: "edu_wa", name: "Tire dúvidas sobre o curso", why: "Quem pergunta sobre o curso costuma estar perto de decidir. O atendente responde na hora e já orienta a matrícula.", area: "Sua cidade ou o Brasil.", bestFor: "Qualquer curso.",
      how: ["O anúncio convida a perguntar.", "A pessoa chama no WhatsApp.", "O atendente explica e envia o link de matrícula."],
      message: "Quer saber valores, horários e conteúdo? Fale com a gente no WhatsApp.", headline: "Saiba mais pelo WhatsApp" }),
    wa({ id: "edu_trial", name: "Aula experimental", offer: true, why: "Deixa a pessoa experimentar uma aula antes de se matricular. Quem conhece o professor e a turma decide com mais segurança.", budget: 25, days: 14, area: "Raio de 5 a 10 km (presencial).",
      bestFor: "Idiomas, música, reforço escolar e aulas particulares.", how: ["O anúncio oferece a aula experimental.", "A pessoa chama e marca.", "Depois da aula, o atendente apresenta os planos."],
      message: "Faça uma aula experimental grátis e conheça nosso método. Chame no WhatsApp!", headline: "Aula experimental grátis" }),
  ]},
  { theme: "b2b", niches: ["agencia_marketing", "empresa_software"], templates: [
    form({ id: "b2b_demo", name: "Pedido de demonstração", why: "Traz empresas que querem conhecer o sistema. O cadastro já chega com o nome da empresa e o tamanho da equipe, para o vendedor saber com quem está falando.", budget: 50, days: 21, higherIntent: true, questions: ["FULL_NAME", "PHONE", "EMAIL"], area: "Brasil.",
      bestFor: "Software, agências e serviços para empresas.", how: ["O anúncio mostra o resultado que o produto entrega.", "A pessoa diz a empresa e o tamanho da equipe.", "O time comercial recebe no CRM e agenda a demonstração."],
      message: "Veja na prática como funciona. Agende uma demonstração gratuita com o nosso time.", headline: "Agende uma demonstração",
      custom: [{ label: "Nome da empresa", options: [] }, { label: "Tamanho da equipe", options: ["Só eu", "2 a 10", "11 a 50", "Mais de 50"] }] }),
    store({ id: "b2b_trial", name: "Teste grátis na página", offer: true, why: "Leva a empresa para a sua página, onde ela cria a conta e testa o sistema. Os anúncios passam a buscar gente parecida com quem assina.", objective: "OUTCOME_LEADS", budget: 40, cta: "SIGN_UP", area: "Brasil.",
      bestFor: "Produtos com teste grátis.", how: ["O anúncio oferece o teste grátis.", "A pessoa se cadastra na página.", "O Pixel registra o cadastro e a Meta busca gente parecida."],
      message: "Comece grátis hoje. Sem cartão, sem compromisso.", headline: "Teste grátis" }),
    form({ id: "b2b_diagnosis", name: "Diagnóstico gratuito", offer: true, why: "Oferece uma análise da situação da empresa antes de vender. Quem aceita já mostrou que tem o problema que você resolve.", budget: 40, days: 21, higherIntent: true, area: "Brasil.", afterAction: "team",
      bestFor: "Agências e consultorias.", how: ["O anúncio oferece o diagnóstico.", "A pessoa responde o desafio e o investimento atual.", "O especialista liga com a análise."],
      message: "Receba um diagnóstico gratuito do seu marketing. Vagas limitadas por semana.", headline: "Quero meu diagnóstico",
      custom: [{ label: "Qual o maior desafio hoje?", options: [] }, { label: "Investe em anúncios hoje?", options: ["Sim", "Não", "Já investi"] }] }),
  ]},
];
const general: CampaignTemplate[] = [
  wa({ id: "general_wa", name: "Conversas no WhatsApp", why: "O jeito mais simples de começar: a pessoa vê o anúncio, chama no WhatsApp e o atendente continua a conversa.", area: "Sua cidade ou região.", bestFor: "Qualquer negócio que atende por WhatsApp.",
    how: ["O anúncio convida a conversar.", "A pessoa chama no WhatsApp.", "O atendente responde e leva para a venda."], message: "Fale com a gente pelo WhatsApp e tire suas dúvidas.", headline: "Fale com a gente" }),
  form({ id: "general_form", name: "Cadastro de interessados", why: "Reúne nome e telefone de quem se interessou. Os contatos chegam no CRM para a sua equipe retornar.", area: "Sua cidade ou região.", bestFor: "Quem quer uma lista de contatos interessados.",
    how: ["O anúncio oferece mais informações.", "A pessoa deixa nome e telefone sem sair do Instagram ou Facebook.", "O cadastro chega no CRM."], message: "Deixe seu contato e receba as condições.", headline: "Quero saber mais" }),
  store({ id: "general_store", name: "Vendas na loja", why: "Leva a pessoa para a sua loja ConnectyHub, onde ela escolhe e paga. As vendas aparecem no painel da campanha.", area: "Onde você entrega.", bestFor: "Quem tem produtos na loja.",
    how: ["O anúncio mostra o produto.", "A pessoa compra na loja.", "O Pixel ensina a Meta a achar mais compradores."], message: "Conheça nossos produtos e compre em poucos toques.", headline: "Compre agora" }),
];

const usage = { image: "Troque a imagem por uma foto real da sua empresa.", video: "Grave de 15 a 30 segundos na vertical, com boa luz.", carousel: "Escolha de 3 a 6 fotos, uma por cartão." };
/** Ideas that only make sense for this kind of business. */
function ideasOf(p: NicheProfile): CampaignTemplate[] {
  return (campaignIdeas[p.niches[0]] ?? []).map(([kind, name, why, text, headline, format = kind === "s" || kind === "s!" ? "carousel" : "image"], i) => {
    const offer = kind.endsWith("!"), k = kind[0];
    const base = { id: `${p.niches[0].slice(0, 22)}_x${i + 1}`, name, why, headline, format, offer, budget: k === "f" ? p.budget + 10 : p.budget, days: offer ? 7 : 14, ageMin: p.ageMin, ageMax: p.ageMax, special: true };
    const t = k === "f" ? form({ ...base, custom: p.questions, higherIntent: true, afterAction: "team", message: `${text}\n\n👉 Toque no botão e responda em 1 minuto.`,
        how: ["A pessoa toca no anúncio e o formulário abre na hora.", "Responde as perguntas e confirma o telefone.", "O cadastro cai no CRM e a equipe retorna."] })
      : k === "s" ? store({ ...base, message: `${text}\n\n👉 Toque e veja na loja.`, how: [usage[format], "A pessoa toca e abre a sua loja.", "Escolhe, paga e a venda aparece no painel."] })
      : k === "t" ? store({ ...base, objective: "OUTCOME_TRAFFIC", cta: "LEARN_MORE", message: `${text}\n\n👉 Toque e conheça.`, how: [usage[format], "A pessoa toca e abre a sua página.", "O Pixel guarda a visita para a campanha de lembrete."] })
      : wa({ ...base, message: `${text}\n\n👉 Toque em "Enviar mensagem" e fale com a gente.`, how: [usage[format], "A pessoa vê o anúncio e toca em Enviar mensagem.", "O atendente responde no WhatsApp e leva para o próximo passo."] });
    return p.category ? { ...t, category: p.category, ageMin: undefined, ageMax: undefined } : t;
  });
}

/** Campaign ideas that work for any business, written with the words of the company's own kind of business. */
function plays(p: NicheProfile): CampaignTemplate[] {
  const id = (k: string) => `${p.niches[0].slice(0, 22)}_${k}`, local = p.scope === "local", low = Math.max(15, p.budget - 5), more = p.budget + 10;
  const chat = 'Toque em "Enviar mensagem" e fale com a gente.', visitors = "Quem abre a sua página ou loja.";
  const list: (CampaignTemplate | false | undefined)[] = [
    wa({ id: id("near"), name: local ? "Aparecer para quem está perto" : "Conversar com quem procura o que você faz", why: local ? "Mostra o anúncio só para quem mora ou passa perto da empresa e abre a conversa no WhatsApp. É a melhor campanha para começar." : "Abre conversas no WhatsApp com gente de todo o país interessada no que você oferece. É a melhor campanha para começar.", budget: p.budget, days: 14,
      bestFor: "Quem está começando a anunciar.", how: ["A pessoa vê o anúncio no Instagram ou no Facebook.", "Toca em Enviar mensagem e cai no seu WhatsApp.", "O atendente responde e leva para o próximo passo."], message: `${p.solve}\n\n✅ ${p.why.join("\n✅ ")}\n\n👉 ${chat}`, headline: p.act }),
    wa({ id: id("now"), name: "Falar com quem precisa agora", why: "Abre com a pergunta que o seu cliente já está se fazendo. Quem se reconhece para de rolar a tela e chama.", budget: p.budget, days: 7,
      bestFor: "Atrair quem quer resolver logo.", how: ["A primeira frase faz a pessoa se reconhecer.", "O texto mostra que você resolve.", "Ela chama no WhatsApp e o atendente continua."], message: `${p.hook}\n\n${p.solve}\n\n👉 ${chat}`, headline: p.act }),
    wa({ id: id("why"), name: "3 motivos para escolher você", why: "Carrossel com um motivo por cartão. Ajuda quem está em dúvida entre você e outra empresa.", budget: p.budget, days: 14, format: "carousel",
      bestFor: "Quem tem concorrente forte por perto.", how: ["Cada cartão mostra um motivo com uma foto sua.", "A pessoa desliza e entende a diferença.", "No fim, chama no WhatsApp."], message: `Por que tanta gente escolhe a gente?\n\n1️⃣ ${p.why[0]}\n2️⃣ ${p.why[1]}\n3️⃣ ${p.why[2]}\n\n👉 ${chat}`, headline: "Conheça a diferença" }),
    wa({ id: id("star"), name: `Destaque: ${p.star.toLowerCase()}`, why: "Coloca toda a verba no que mais vende. Um assunto só por anúncio costuma trazer mais resultado do que mostrar tudo.", budget: p.budget, days: 10,
      bestFor: "Quem já sabe o que o cliente mais procura.", how: ["Escolha a melhor foto do seu destaque.", "A pessoa vê, gosta e chama.", "O atendente tira a dúvida e fecha."], message: `${p.star}: o que mais procuram por aqui.\n\n${p.solve}\n\n👉 ${chat}`, headline: p.act }),
    wa({ id: id("behind"), name: "Bastidores em vídeo", why: "Um vídeo simples, gravado no celular, mostra como você trabalha. Quem vê por dentro confia mais e chama.", budget: p.budget, days: 14, format: "video",
      bestFor: "Quem pode gravar um vídeo de 15 a 30 segundos.", how: ["Grave o dia a dia na vertical, com boa luz.", "O vídeo aparece nos Reels, Stories e feed.", "Quem se interessa chama no WhatsApp."], message: `🎥 ${p.behind}\n\nGostou? 👉 ${chat}`, headline: "Veja como a gente faz" }),
    wa({ id: id("faq"), name: "Responder a dúvida que trava a venda", why: `Responde no próprio anúncio a pergunta que mais aparece: "${p.faq[0]}". Quem chama já vem mais decidido.`, budget: p.budget, days: 14,
      bestFor: "Quem recebe sempre a mesma pergunta.", how: ["O anúncio traz a pergunta e a resposta.", "A pessoa perde o receio.", "Chama no WhatsApp para dar o próximo passo."], message: `❓ ${p.faq[0]}\n\n${p.faq[1]}`, headline: "Tire a sua dúvida" }),
    form({ id: id("big"), name: p.big.name, why: "Junta interessados com nome, telefone e as respostas que você precisa antes de ligar. O formulário abre dentro do Instagram e do Facebook, já preenchido com os dados da pessoa.", budget: more, days: 21, higherIntent: true, custom: p.questions,
      bestFor: "Venda maior, que pede uma conversa antes.", how: ["A pessoa toca no anúncio e o formulário abre na hora.", "Responde as perguntas e confirma.", "O cadastro cai no CRM com as respostas.", "A equipe chama já sabendo o que ela quer."], message: `${p.big.ask}\n\n👉 Toque no botão e responda em 1 minuto.`, headline: p.big.name.slice(0, 40) }),
    form({ id: id("quick"), name: "Pedir retorno em 1 minuto", why: "O cadastro mais curto: só nome, telefone e o melhor horário. Traz mais contatos, para a sua equipe chamar.", budget: p.budget, days: 14, custom: [{ label: "Melhor período para falar", options: ["Manhã", "Tarde", "Noite"] }], afterAction: "team",
      bestFor: "Quem tem equipe para retornar no mesmo dia.", how: ["A pessoa deixa o contato em poucos toques.", "O cadastro chega no CRM na hora.", "A equipe retorna no período escolhido."], message: `${p.hook}\n\nDeixe o seu contato e a gente chama você.`, headline: "Quero que me chamem" }),
    wa({ id: id("season"), name: p.season.name, why: "Aproveita um momento em que as pessoas já estão pensando no assunto. Troque a data ou o tema conforme a época.", budget: more, days: 10,
      bestFor: "Datas e épocas de mais procura.", how: ["Comece a anunciar de 7 a 10 dias antes.", "O anúncio lembra a data e mostra a solução.", "A pessoa chama e garante o atendimento."], message: `📅 ${p.season.text}\n\n👉 ${chat}`, headline: p.act }),
    wa({ id: id("agenda"), name: "Movimentar esta semana", why: "Mostra que há atendimento agora e convida a combinar. Campanha curta para dar movimento rápido.", budget: p.budget, days: 5,
      bestFor: "Semanas mais calmas.", how: ["O anúncio roda por poucos dias.", "A pessoa vê que dá para resolver esta semana.", "Chama no WhatsApp e combina."], message: `🗓️ ${p.agenda}\n\n👉 ${chat}`, headline: "Combine para esta semana" }),
    // Health and law councils restrict testimonials.
    !p.calm && wa({ id: id("proof"), name: "Clientes que recomendam", why: "Use a foto ou o vídeo de um cliente real, com autorização dele. A opinião de quem já comprou vale mais do que qualquer texto.", budget: p.budget, days: 14, format: "video",
      bestFor: "Quem já tem clientes satisfeitos.", how: ["Peça a um cliente um depoimento curto.", "Troque o texto pela frase dele.", "Quem se identifica chama no WhatsApp."], message: `Quem já conhece o nosso trabalho conta como foi. 💬\n\n👉 ${chat}`, headline: "Veja quem já é cliente" }),
    wa({ id: id("steps"), name: "Como funciona em 3 passos", why: "Mostra que falar com você é simples. Bom para quem tem interesse, mas acha que vai dar trabalho.", budget: p.budget, days: 14, format: "carousel",
      bestFor: "Serviço ou compra que gera dúvida.", how: ["Cada cartão mostra um passo.", "A pessoa entende que é simples.", "Chama no WhatsApp para começar."], message: `1️⃣ Você chama no WhatsApp\n2️⃣ Conta o que precisa\n3️⃣ A gente cuida do resto\n\n👉 ${chat}`, headline: "É simples assim" }),
    wa({ id: id("owner"), name: "Recado de quem comanda", why: "O dono ou a responsável fala direto com a câmera. Aproxima e mostra que existe gente por trás da marca.", budget: p.budget, days: 14, format: "video",
      bestFor: "Empresas em que o dono atende ou acompanha tudo.", how: ["Grave um vídeo curto se apresentando.", "Diga o que a empresa faz e para quem.", "Convide a pessoa a chamar no WhatsApp."], message: `👋 Deixa eu me apresentar: sou eu quem cuida de tudo por aqui.\n\n${p.solve}\n\n👉 ${chat}`, headline: "Prazer em conhecer você" }),
    wa({ id: id("audio"), name: "Pode mandar áudio", why: "Convida quem não gosta de digitar ou está na correria. Deixa a primeira mensagem muito mais fácil.", budget: p.budget, days: 14,
      bestFor: "Público que prefere falar a escrever.", how: ["O anúncio avisa que pode mandar áudio.", "A pessoa toca, grava e envia.", "O atendente responde e continua a conversa."], message: `🎙️ Sem tempo de digitar? Mande um áudio e conte o que você precisa.\n\n${p.solve}\n\n👉 ${chat}`, headline: "Mande um áudio" }),
    wa({ id: id("ask"), name: "3 perguntas antes de escolher", why: "Ensina o que observar antes de decidir. Quem ensina passa confiança e fica na lembrança.", budget: p.budget, days: 14, format: "carousel",
      bestFor: "Mercado com muita opção parecida.", how: ["Cada cartão traz uma pergunta importante.", "A pessoa compara com mais segurança.", "Chama você para ouvir as respostas."], message: `Antes de escolher, pergunte:\n\n❓ Quem vai me atender?\n❓ O que está incluído?\n❓ E se eu precisar de ajuda depois?\n\n👉 ${chat}`, headline: "Pergunte para a gente" }),
    wa({ id: id("options"), name: "Receber as opções no WhatsApp", why: "Promete uma coisa só e fácil de aceitar: receber fotos, opções e detalhes na conversa.", budget: p.budget, days: 10, format: "carousel",
      bestFor: "Quem tem várias opções para mostrar.", how: ["O anúncio mostra algumas opções.", "A pessoa pede para receber o resto.", "O atendente envia e ajuda na escolha."], message: `📲 Quer ver todas as opções? A gente envia tudo no seu WhatsApp, com fotos e detalhes.\n\n👉 ${chat}`, headline: "Receber as opções" }),
    local && wa({ id: id("newhere"), name: "Boas-vindas a quem mudou para cá", why: "Quem acabou de mudar ainda não tem os seus lugares de confiança. Chegue antes dos outros.", budget: low, days: 21,
      bestFor: "Bairros com prédios novos ou muita mudança.", how: ["O anúncio dá boas-vindas ao bairro.", "Mostra que você está por perto.", "A pessoa salva o contato ou já chama."], message: `🏡 Chegou há pouco na região? Seja bem-vindo!\n\n${p.solve}\n\n👉 ${chat}`, headline: "Bem-vindo à vizinhança" }),
    local && wa({ id: id("weekend"), name: "Convite para o fim de semana", why: "Roda de quinta a sábado, quando as pessoas decidem o que vão fazer. Informe os horários em que você atende.", budget: p.budget, days: 3,
      bestFor: "Quem atende no sábado ou no domingo.", how: ["Comece na quinta à noite.", "O anúncio lembra que você está atendendo.", "A pessoa chama e combina."], message: `🙌 Sábado livre? Aproveite para resolver com a gente.\n\n${p.solve}\n\n👉 ${chat}`, headline: "Vamos combinar?" }),
    form({ id: id("waitlist"), name: "Lista de avisos", why: "Junta quem tem interesse, mas ainda não é a hora. Você avisa quando abrir vaga, chegar novidade ou mudar o preço.", budget: low, days: 21, afterAction: "team", custom: [{ label: "Sobre o que quer ser avisado?", options: [] }],
      bestFor: "Agenda cheia ou produto que ainda vai chegar.", how: ["A pessoa deixa o contato.", "Conta sobre o que quer ser avisada.", "A equipe avisa quando chegar a hora."], message: `🔔 Quer ser avisado antes de todo mundo? Deixe o seu contato.\n\n👉 Toque no botão e responda em 1 minuto.`, headline: "Quero ser avisado" }),
    wa({ id: id("thanks"), name: "Obrigado por ser cliente", why: "Aparece só para quem já comprou, sem pedir nada. Mantém a lembrança e costuma puxar uma nova conversa.", budget: low, days: 7, again: true,
      bestFor: "Fim de ano, aniversário da empresa ou uma marca alcançada.", how: ["Crie na aba Públicos a lista de clientes do CRM.", "Grave um agradecimento simples.", "Quem sentir saudade chama no WhatsApp."], message: `💙 Obrigado por fazer parte da nossa história. Se precisar de qualquer coisa, estamos aqui.\n\n👉 ${chat}`, headline: "Obrigado pela confiança", format: "video",
      audienceHint: "Na aba Públicos, crie a lista do CRM com os seus clientes e inclua no público." }),
    wa({ id: id("abtest"), name: "Testar 3 anúncios com uma verba só", why: "Você coloca três fotos ou textos diferentes e a Meta passa a verba para o que trouxer mais conversas. Em CBO, a verba fica na campanha.", budgetMode: "CAMPAIGN", budget: more, days: 14,
      bestFor: "Descobrir qual foto e qual texto funcionam melhor.", how: ["Crie o primeiro anúncio e use Novo anúncio para fazer mais dois.", "Mude só uma coisa em cada um: a foto ou a primeira frase.", "Depois de 7 dias, fique com o que trouxe mais conversas."], message: `${p.why[0]}. ${p.solve}\n\n👉 ${chat}`, headline: p.act }),
    wa({ id: id("areas"), name: local ? "Dois bairros disputando a verba" : "Duas regiões disputando a verba", why: "Cada região fica em um conjunto e a Meta investe mais onde as pessoas respondem melhor. Em CBO, a verba fica na campanha.", budgetMode: "CAMPAIGN", budget: more, days: 14,
      bestFor: "Quem atende mais de uma região e não sabe onde investir.", how: ["Monte o primeiro conjunto com uma região.", "Use Novo conjunto e troque só o lugar no mapa.", "A Meta divide a verba conforme o resultado de cada um."], message: `📍 Atendemos na sua região!\n\n${p.solve}\n\n👉 ${chat}`, headline: "Atendemos na sua região" }),
    wa({ id: id("scale"), name: "Aumentar o que já deu certo", why: "Repete o anúncio que mais trouxe conversas, agora com mais verba e mais públicos. Em CBO, a Meta distribui o valor entre eles.", budgetMode: "CAMPAIGN", budget: p.budget * 2, days: 21,
      bestFor: "Quem já tem um anúncio com bom resultado.", how: ["Escolha o anúncio com o menor custo por conversa.", "Repita a foto e o texto dele nesta campanha.", "Aumente a verba aos poucos, a cada 3 ou 4 dias."], message: `${p.hook}\n\n✅ ${p.why[0]}\n✅ ${p.why[2]}\n\n👉 ${chat}`, headline: p.act }),
    wa({ id: id("engaged"), name: "Quem curtiu, comentou ou salvou", why: "Fala com quem já interagiu com o seu Instagram ou Facebook. Público morno, que conversa com mais facilidade.", budget: low, days: 14, again: true,
      bestFor: "Quem publica com frequência.", how: ["Crie na aba Públicos a lista de quem interagiu com o perfil.", "Só essas pessoas veem o convite.", "Elas chamam no WhatsApp."], message: `👀 Você já passou pelo nosso perfil. Que tal a gente conversar?\n\n${p.solve}\n\n👉 ${chat}`, headline: "Vamos conversar?",
      audienceHint: "Na aba Públicos, crie a lista de quem interagiu com o Instagram ou a Página e inclua no público." }),
    wa({ id: id("news"), name: "Apresentar uma novidade", why: "Avisa primeiro quem tem mais chance de se interessar por algo novo. Bom para dar o primeiro empurrão.", budget: more, days: 10,
      bestFor: "Lançamento, serviço novo ou reposição.", how: ["Mostre a novidade em uma foto ou vídeo.", "A pessoa fica curiosa e chama.", "O atendente explica e fecha."], message: `✨ ${p.news}\n\n👉 ${chat}`, headline: "Conheça a novidade" }),
    store({ id: id("visits"), name: "Levar visitas para a sua página", why: "Traz gente para conhecer a sua página ou loja. Serve para formar o público que você vai lembrar depois.", objective: "OUTCOME_TRAFFIC", cta: "LEARN_MORE", budget: p.budget, days: 14, format: "carousel",
      bestFor: "Quem ainda tem poucas visitas.", how: ["O anúncio mostra fotos do que você oferece.", "A pessoa toca e abre a página.", "O Pixel guarda a visita para a campanha de lembrete."], message: `${p.solve}\n\n👉 Toque e conheça.`, headline: "Conheça agora" }),
    store({ id: id("known"), name: local ? "Ficar conhecido na região" : "Ficar conhecido no mercado", why: "Mostra a sua marca para o maior número de pessoas pelo menor custo. Não busca venda na hora: faz lembrarem de você quando precisarem.", objective: "OUTCOME_AWARENESS", cta: "LEARN_MORE", budget: low, days: 21, format: "video",
      bestFor: "Empresa nova ou pouco conhecida.", how: ["A Meta mostra o anúncio para muita gente diferente.", "As pessoas passam a reconhecer o seu nome.", "As outras campanhas ficam mais baratas."], message: `${p.why.join(". ")}.\n\nGuarde o nosso nome para quando precisar.`, headline: "Prazer, somos nós" }),
    { ...remarketing(id("remarketing"), "o que você oferece"), name: "Lembrar quem visitou a sua página", message: `Ainda pensando? ${p.solve}\n\n👉 Toque e continue de onde parou.`, headline: "Continue de onde parou", bestFor: visitors, again: true },
    wa({ id: id("talked"), name: "Reconquistar quem chamou e não fechou", why: "Volta a aparecer para quem já conversou com você e sumiu. Público pequeno, custo baixo e boa chance de fechar.", budget: low, days: 14, again: true,
      bestFor: "Quem já recebe conversas no WhatsApp.", how: ["Crie na aba Públicos a lista de quem conversou e não comprou.", "Só essas pessoas veem o anúncio.", "A conversa recomeça no WhatsApp."], message: `Ficou alguma dúvida? A gente continua de onde paramos.\n\n${p.solve}\n\n👉 ${chat}`, headline: "Vamos continuar a conversa?",
      audienceHint: 'Na aba Públicos, crie a lista do CRM com quem conversou e não fechou e inclua no público.' }),
    wa({ id: id("back"), name: "Trazer clientes de volta", why: "Fala só com quem já comprou de você. Quem já confia volta com menos esforço do que um cliente novo.", budget: low, days: 14, again: true,
      bestFor: "Quem tem clientes no CRM.", how: ["Crie na aba Públicos a lista de clientes do CRM.", "Eles veem um convite para voltar.", "Chamam no WhatsApp e fecham de novo."], message: `💙 ${p.back}\n\n👉 ${chat}`, headline: "Que bom ver você de novo",
      audienceHint: "Na aba Públicos, crie a lista do CRM com os seus clientes e inclua no público." }),
    wa({ id: id("similar"), name: "Achar gente parecida com os seus clientes", why: "A Meta estuda os seus melhores clientes e procura pessoas com o mesmo perfil. Bom para crescer sem perder qualidade.", budgetMode: "CAMPAIGN", budget: more, days: 21,
      bestFor: "Quem já tem pelo menos 100 clientes.", how: ["Crie na aba Públicos um semelhante de 1% dos clientes.", "A Meta mostra o anúncio para gente parecida.", "Quem se interessa chama no WhatsApp."], message: `${p.solve}\n\n✅ ${p.why[0]}\n✅ ${p.why[1]}\n\n👉 ${chat}`, headline: p.act,
      audienceHint: 'Na aba Públicos, crie um "Semelhante 1%" a partir dos clientes e inclua no público.' }),
    !p.calm && Boolean(p.first) && wa({ id: id("first"), name: "Primeira vez com vantagem", why: "Dá um motivo para quem nunca comprou experimentar você. Troque o benefício pelo que fizer sentido para a sua margem.", budget: p.budget, days: 10,
      bestFor: "Conseguir clientes novos.", how: ["O anúncio mostra a vantagem da primeira vez.", "A pessoa chama para aproveitar.", "O atendente confirma a regra e fecha."], message: `🎁 ${p.first}\n\n👉 ${chat}`, headline: "Vantagem na primeira vez" }),
    !p.calm && p.combo !== undefined && wa({ id: id("combo"), name: p.combo.name, why: "Junta o que o cliente já levaria separado. Aumenta o valor de cada venda com uma escolha fácil.", budget: p.budget, days: 10,
      bestFor: "Vender mais para cada cliente.", how: ["Monte o combo e defina o preço.", "O anúncio mostra tudo que vem junto.", "A pessoa chama e fecha."], message: `${p.combo.text}\n\n👉 ${chat}`, headline: p.combo.name.slice(0, 40) }),
    !p.calm && wa({ id: id("last"), name: "Últimos dias da oferta", why: "Prazo curto e claro ajuda quem estava adiando. Use só com uma oferta e uma data de verdade.", budget: more, days: 3,
      bestFor: "Fechar o mês ou encerrar uma promoção.", how: ["Defina a data final e escreva no anúncio.", "A campanha roda nos últimos 3 dias.", "Quem estava em dúvida chama."], message: `⏰ Últimos dias da nossa oferta. Depois do prazo, volta ao preço normal.\n\n👉 ${chat}`, headline: "Aproveite antes que acabe" }),
    !p.calm && Boolean(p.quiet) && wa({ id: id("quiet"), name: "Encher os dias parados", why: "Leva movimento para os dias de menos procura, com uma condição que só vale neles.", budget: low, days: 14,
      bestFor: "Quem tem dias com pouco movimento.", how: ["Escolha os dias fracos e a condição.", "O anúncio avisa quando vale.", "A pessoa chama e marca nesses dias."], message: `${p.quiet}\n\n👉 ${chat}`, headline: "Condição só nestes dias" }),
    !p.calm && wa({ id: id("friend"), name: "Convide um amigo", why: "Transforma cliente em divulgador: quem indica e quem chega ganham juntos.", budget: low, days: 14, again: true,
      bestFor: "Quem já tem clientes que gostam da empresa.", how: ["Defina o que os dois ganham.", "Seus clientes veem o convite.", "O amigo chama no WhatsApp e diz quem indicou."], message: `🤝 Traga um amigo e os dois ganham. Chame no WhatsApp e veja como funciona.`, headline: "Indique e ganhe",
      audienceHint: "Na aba Públicos, crie a lista do CRM com os seus clientes e inclua no público." }),
  ];
  return list.filter((t): t is CampaignTemplate => Boolean(t)).map(t => p.category ? { ...t, category: p.category, ageMin: undefined, ageMax: undefined } : { ...t, ageMin: p.ageMin, ageMax: p.ageMax });
}
/** Fills objective, button and explanation of a template from where it takes people. Used by the company's own templates. */
export function templateOf(destination: TemplateDestination, over: Base): CampaignTemplate {
  return destination === "WHATSAPP" ? wa(over) : destination === "LEAD_FORM" ? form(over) : store(over);
}
/** Where the campaign shows, in plain words, according to how this kind of business serves its customers. */
export function areaText(scope: "local" | "country", radiusKm: number) {
  return scope === "local" ? `Até ${radiusKm} km do seu endereço. Você muda o raio, a cidade ou os bairros no mapa.` : "Brasil inteiro. Você pode escolher estados, cidades ou CEPs no mapa.";
}

/** At least 20 templates of this niche only: the ones written for it first, then the ideas with its words. */
export function templatesFor(activity: string | null | undefined): CampaignTemplate[] {
  const own = groups.find(g => activity && g.niches.includes(activity))?.templates, base = own?.length ? own : general, p = profileFor(activity);
  const has = (k: string) => base.some(t => t.id.endsWith(k));
  return [...base.map(t => own?.length ? { ...t, special: true } : t), ...ideasOf(p), ...plays(p).filter(t => !(t.id.endsWith("_remarketing") && has("_remarketing")))].map(t => {
    const online = /_online$|^pro_material$/.test(t.id), scope = t.scope ?? (online ? "country" : p.scope), radiusKm = t.radiusKm ?? p.radiusKm;
    const known = Boolean(t.audienceHint) && !/semelhante/i.test(t.audienceHint!);
    return { ...t, offer: t.offer ?? /_(first|combo|last|quiet|friend)$/.test(t.id), scope: known ? "country" as const : scope, radiusKm, again: t.again ?? known, area: known ? "Só quem já conhece a sua empresa, onde estiver." : areaText(scope, radiusKm),
      format: t.format ?? (t.destination === "STORE" ? "carousel" as const : "image" as const) };
  });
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
  const goal = t.destination === "WHATSAPP" ? "conversas no WhatsApp" : t.destination === "LEAD_FORM" ? "cadastros (leads) pelo formulário da Meta" : ({ OUTCOME_LEADS: "cadastros na sua página", OUTCOME_TRAFFIC: "visitas na sua página", OUTCOME_AWARENESS: "o maior número de pessoas que podem lembrar da sua marca" } as Record<string, string>)[t.objective] ?? "vendas na loja";
  return {
    structure: cbo ? `CBO (verba na campanha): ${money(t.budget)} por dia e a Meta distribui entre os públicos que rendem mais.` : `ABO (verba no público): ${money(t.budget)} por dia fixos neste público. Bom para começar e testar.`,
    goal: `A Meta vai buscar ${goal}.`,
    total: `${money(t.budget)} por dia × ${t.days} dias ≈ ${money(t.budget * t.days)} no total. Você ajusta antes de publicar.`,
    learning: `Deixe rodar pelo menos ${Math.min(7, t.days)} dias sem mexer: é o tempo de aprendizado da Meta. Mudar verba ou público antes disso recomeça o aprendizado.`,
    special: t.category === "HOUSING" ? "Categoria especial Imóveis: a Meta não deixa escolher idade, gênero nem região menor que 25 km." : null,
  };
}
