import { activityPresets, type AgentActivityId } from "@/lib/whatsapp/activity-presets";
import type { AgendaShift } from "@/lib/automations/agenda-shift";

// One place for the questions a company answers when it arrives. The wizard, the agent's
// instructions, the agenda setup, the admin panel and Max all read from here.

export type AnswerValue = string | number | string[] | AgendaShift[];
export type Answers = Record<string, AnswerValue | undefined>;
export type Question = {
  id: string;
  ask: string;
  help?: string;
  kind: "one" | "many" | "number" | "text" | "hours";
  options?: ReadonlyArray<readonly [value: string, label: string]>;
  min?: number; max?: number; unit?: string; placeholder?: string;
  /** Options that make no sense after the previous answers. */
  without?: (a: Answers) => readonly string[];
  /** Known from elsewhere, never shown as a question. */
  hidden?: boolean;
  /** Only asked when the previous answers make it relevant. */
  when?: (a: Answers, activity: AgentActivityId) => boolean;
  /** What the answer is for. "interno" never reaches the agent. */
  use: "atendimento" | "interno";
};

const yesNo = [["sim", "Sim"], ["nao", "Não"]] as const;
const is = (a: Answers, id: string, ...values: string[]) => typeof a[id] === "string" && values.includes(a[id] as string);
const has = (a: Answers, id: string, value: string) => Array.isArray(a[id]) && (a[id] as unknown[]).includes(value);
export const answerIs = is, answerHas = has;
const solo = (activity: AgentActivityId) => activityPresets[activity].kind === "professional";
/** The address is read from the company's locations, not answered twice. */
const noAddress = (a: Answers) => is(a, "fixed_place", "nao");
const here = (a: Answers) => is(a, "place", "own", "both");

/** Every situation that needs a calendar. */
export function needsAgenda(a: Answers) {
  return is(a, "tables", "sim") || needsServiceAgenda(a);
}
export function needsServiceAgenda(a: Answers) {
  return (here(a) && is(a, "arrival", "scheduled", "both")) || is(a, "visit", "time", "scheduled", "both") || is(a, "video", "sim")
    || (is(a, "accepts_calls", "sim") && is(a, "book_calls", "sim")) || is(a, "test_drive", "sim") || is(a, "demo", "sim")
    || is(a, "appointments", "sim") || is(a, "at_client", "scheduled") || is(a, "trial", "scheduled");
}

const bank = {
  fixed_place: { id: "fixed_place", ask: "Tem endereço fixo?", kind: "one", options: yesNo, use: "atendimento", hidden: true },
  team: { id: "team", ask: "Quantas pessoas atendem os clientes?", kind: "number", min: 1, max: 40, unit: "pessoas", use: "atendimento", when: (_a, x) => !solo(x) },
  place: { id: "place", ask: "Onde você atende?", kind: "one", use: "atendimento",
    options: [["own", "No meu endereço"], ["client", "No endereço do cliente"], ["both", "Nos dois"], ["none", "Só a distância"]], without: a => noAddress(a) ? ["own", "both"] : [] },
  arrival: { id: "arrival", ask: "Para ser atendido no seu endereço, o cliente precisa marcar horário?", kind: "one", use: "atendimento", when: here,
    options: [["scheduled", "Só com hora marcada"], ["walkin", "Não, é só chegar"], ["both", "Das duas formas"]] },
  at_client: { id: "at_client", ask: "E para ir até o cliente, precisa marcar?", kind: "one", use: "atendimento", when: a => is(a, "place", "client", "both"),
    options: [["scheduled", "Sim, com hora marcada"], ["agree", "Combino na conversa"]] },
  video: { id: "video", ask: "Atende por chamada de vídeo?", help: "Depois você cadastra na Agenda o link da sua sala, e ele vai junto em cada horário marcado.", kind: "one", options: yesNo, use: "atendimento" },
  accepts_calls: { id: "accepts_calls", ask: "Quer que o agente atenda ligações?", help: "Quando o cliente ligar no WhatsApp, quem atende é o agente, falando por voz. Ele tira dúvidas como faz nas mensagens. Ligações consomem créditos, e você ativa a voz depois.", kind: "one", options: yesNo, use: "atendimento" },
  book_calls: { id: "book_calls", ask: "O cliente pode marcar um horário para uma ligação?", kind: "one", options: yesNo, use: "atendimento", when: a => is(a, "accepts_calls", "sim") },
  appointments: { id: "appointments", ask: "Seus clientes marcam horário com você?", help: "Por exemplo: prova, visita ou reunião. Se sim, a agenda é ligada e o agente marca sozinho.", kind: "one", use: "atendimento",
    options: [["sim", "Sim, com hora marcada"], ["nao", "Não uso agenda"]], when: (a, x) => x !== "generic_sales" || is(a, "offers", "product") },
  choose_person: { id: "choose_person", ask: "O cliente escolhe quem vai atender?", kind: "one", use: "atendimento",
    options: [["sim", "Sim, ele escolhe"], ["nao", "Não, quem estiver livre"]], when: (a, x) => !solo(x) && Number(a.team) > 1 && needsServiceAgenda(a) },
  hours: { id: "hours", ask: "Em quais dias e horários você atende?", kind: "hours", use: "atendimento" },
  duration: { id: "duration", ask: "Quanto tempo dura cada atendimento?", kind: "number", min: 5, max: 720, unit: "minutos", use: "atendimento", when: needsServiceAgenda },
  buffer: { id: "buffer", ask: "Precisa de intervalo entre um atendimento e outro?", help: "Use 0 se não precisar.", kind: "number", min: 0, max: 480, unit: "minutos", use: "atendimento", when: needsServiceAgenda },
  payments: { id: "payments", ask: "Como você recebe?", kind: "many", use: "atendimento",
    options: [["pix", "Pix"], ["card", "Cartão"], ["boleto", "Boleto"], ["on_site", "No local ou na entrega"]] },

  dine_in: { id: "dine_in", ask: "Atende no local?", kind: "one", options: yesNo, use: "atendimento", when: a => !noAddress(a) },
  tables: { id: "tables", ask: "Faz reserva de mesa?", kind: "one", options: yesNo, use: "atendimento", when: a => is(a, "dine_in", "sim") },
  tables_count: { id: "tables_count", ask: "Quantas mesas ficam para reserva?", kind: "number", min: 1, max: 200, unit: "mesas", use: "atendimento", when: a => is(a, "tables", "sim") },
  tables_seats: { id: "tables_seats", ask: "Quantos lugares tem cada mesa?", help: "Mesas de tamanhos diferentes podem ser ajustadas depois, na Agenda.", kind: "number", min: 1, max: 100, unit: "lugares", use: "atendimento", when: a => is(a, "tables", "sim") },
  tables_join: { id: "tables_join", ask: "Pode juntar mesas para grupos maiores?", kind: "one", options: yesNo, use: "atendimento", when: a => is(a, "tables", "sim") },
  tables_minutes: { id: "tables_minutes", ask: "Por quanto tempo a mesa fica reservada?", kind: "number", min: 30, max: 720, unit: "minutos", use: "atendimento", when: a => is(a, "tables", "sim") },
  tables_walkin: { id: "tables_walkin", ask: "Quem chega sem reserva também é atendido?", kind: "one", options: yesNo, use: "atendimento", when: a => is(a, "tables", "sim") },
  delivery: { id: "delivery", ask: "Faz entrega?", kind: "one", options: yesNo, use: "atendimento" },
  delivery_region: { id: "region", ask: "Para quais bairros ou cidades você entrega?", help: "Só para o agente saber. As taxas ficam para depois, no Catálogo.", kind: "text", max: 400, placeholder: "Ex.: Centro, Batel e Água Verde", use: "atendimento", when: a => is(a, "delivery", "sim") },
  pickup: { id: "pickup", ask: "O cliente pode retirar no local?", kind: "one", options: yesNo, use: "atendimento", when: a => !noAddress(a) },
  preorder: { id: "preorder", ask: "Aceita encomenda para outro dia?", kind: "one", options: yesNo, use: "atendimento" },

  areas: { id: "areas", ask: "Em quais áreas você atua?", kind: "text", max: 400, placeholder: "Ex.: família, trabalhista e contratos", use: "atendimento" },
  first_paid: { id: "first_paid", ask: "A primeira conversa é cobrada?", kind: "one", options: yesNo, use: "atendimento" },
  documents: { id: "documents", ask: "Recebe documentos pelo WhatsApp?", kind: "one", options: yesNo, use: "atendimento" },

  insurance: { id: "insurance", ask: "Atende particular ou convênio?", kind: "one", use: "atendimento", options: [["private", "Só particular"], ["plans", "Só convênio"], ["both", "Os dois"]] },
  insurance_names: { id: "insurance_names", ask: "Quais convênios?", kind: "text", max: 400, use: "atendimento", when: a => is(a, "insurance", "plans", "both") },
  follow_up: { id: "follow_up", ask: "O retorno é cobrado?", kind: "one", use: "atendimento", options: [["sim", "Sim"], ["nao", "Não"], ["none", "Não trabalho com retorno"]] },
  urgent: { id: "urgent", ask: "Atende urgência?", kind: "one", options: yesNo, use: "atendimento" },

  evaluation: { id: "evaluation", ask: "Precisa de avaliação antes do serviço?", kind: "one", use: "atendimento", options: [["sim", "Sim, sempre"], ["some", "Só em alguns serviços"], ["nao", "Não"]] },
  deposit: { id: "deposit", ask: "Cobra sinal para reservar?", kind: "one", options: yesNo, use: "atendimento" },

  class_type: { id: "class_type", ask: "Como são as aulas?", kind: "many", use: "atendimento", options: [["individual", "Individuais"], ["group", "Em turma"]] },
  class_size: { id: "class_size", ask: "Quantas vagas tem cada turma?", kind: "number", min: 2, max: 100, unit: "vagas", use: "atendimento", when: a => has(a, "class_type", "group") },
  trial: { id: "trial", ask: "Tem aula experimental?", kind: "one", use: "atendimento", options: [["scheduled", "Sim, com horário marcado"], ["walkin", "Sim, é só chegar"], ["nao", "Não"]] },
  plans: { id: "plans", ask: "Como o cliente paga as aulas?", kind: "many", use: "atendimento", options: [["monthly", "Mensalidade"], ["package", "Pacote"], ["single", "Aula avulsa"]] },

  deals: { id: "deals", ask: "Trabalha com venda, aluguel ou os dois?", kind: "many", use: "atendimento", options: [["sale", "Venda"], ["rent", "Aluguel"]] },
  region: { id: "region", ask: "Quais cidades ou bairros você atende?", kind: "text", max: 400, placeholder: "Ex.: Curitiba e São José dos Pinhais", use: "atendimento" },
  property_visit: { id: "visit", ask: "Como funciona a visita ao imóvel?", kind: "one", use: "atendimento",
    options: [["scheduled", "Só com horário marcado"], ["both", "Com ou sem horário"], ["agree", "Combino na conversa"]] },
  stock: { id: "stock", ask: "Vende veículos novos, usados ou os dois?", kind: "many", use: "atendimento", options: [["new", "Novos"], ["used", "Usados"]] },
  trade_in: { id: "trade_in", ask: "Aceita veículo na troca?", kind: "one", options: yesNo, use: "atendimento" },
  test_drive: { id: "test_drive", ask: "O cliente pode marcar test-drive?", kind: "one", options: yesNo, use: "atendimento" },

  tech_visit: { id: "visit", ask: "Como você combina a visita?", kind: "one", use: "atendimento",
    options: [["time", "Com hora marcada"], ["period", "Por período: manhã ou tarde"], ["agree", "Combino na conversa"]] },
  visit_fee: { id: "visit_fee", ask: "Cobra a visita?", kind: "one", use: "atendimento", options: [["sim", "Sim"], ["credit", "Sim, e abato no serviço"], ["nao", "Não"]] },
  photo_quote: { id: "photo_quote", ask: "Faz orçamento por foto ou vídeo?", kind: "one", options: yesNo, use: "atendimento" },
  emergency: { id: "emergency", ask: "Atende emergência fora do horário?", kind: "one", options: yesNo, use: "atendimento" },
  diagnosis_fee: { id: "diagnosis_fee", ask: "Cobra o diagnóstico?", kind: "one", options: yesNo, use: "atendimento" },
  towing: { id: "towing", ask: "Tem guincho ou busca o veículo?", kind: "one", options: yesNo, use: "atendimento" },

  sells_where: { id: "sells_where", ask: "Para onde você vende?", kind: "one", use: "atendimento",
    options: [["brazil", "Todo o Brasil"], ["region", "Só na minha região"], ["both", "Região e todo o Brasil"], ["store", "Só na loja física"]], without: a => noAddress(a) ? ["store"] : [] },
  sales_region: { id: "region", ask: "Qual é a sua região?", help: "Só para o agente saber. Os valores de entrega ficam para depois, no Catálogo.", kind: "text", max: 400, placeholder: "Ex.: Curitiba e São José dos Pinhais", use: "atendimento", when: a => is(a, "sells_where", "region", "both") },
  storefront: { id: "storefront", ask: "Tem loja física aberta ao público?", kind: "one", options: yesNo, use: "atendimento", when: a => !noAddress(a) && !is(a, "sells_where", "store") },
  returns: { id: "returns", ask: "Em quantos dias o cliente pode trocar?", kind: "number", min: 0, max: 365, unit: "dias", help: "Compras pela internet têm no mínimo 7 dias para desistência.", use: "atendimento" },
  wholesale: { id: "wholesale", ask: "Vende no atacado?", kind: "one", options: yesNo, use: "atendimento" },
  part_check: { id: "part_check", ask: "Como você confirma a peça certa?", kind: "many", use: "atendimento", options: [["model", "Modelo e ano"], ["plate", "Placa"], ["code", "Código da peça"], ["photo", "Foto"]] },
  prescription: { id: "prescription", ask: "Vende itens que exigem receita?", kind: "one", options: yesNo, use: "atendimento" },

  country: { id: "country", ask: "Atende clientes de todo o Brasil?", kind: "one", options: yesNo, use: "atendimento" },
  quote: { id: "quote", ask: "Quando você passa o orçamento?", kind: "one", use: "atendimento", options: [["now", "Na própria conversa"], ["after", "Depois da reunião ou visita"]] },
  software_focus: { id: "software_focus", ask: "O agente cuida de quê?", kind: "many", use: "atendimento", options: [["sales", "Vendas"], ["support", "Suporte"]] },
  demo: { id: "demo", ask: "O cliente pode marcar uma demonstração?", kind: "one", options: yesNo, use: "atendimento" },
  free_trial: { id: "free_trial", ask: "Tem teste grátis?", kind: "one", options: yesNo, use: "atendimento" },
  insurance_types: { id: "insurance_types", ask: "Quais seguros você oferece?", kind: "text", max: 400, placeholder: "Ex.: automóvel, vida e residencial", use: "atendimento" },
  claims: { id: "claims", ask: "Em caso de sinistro, o que o cliente deve fazer?", kind: "text", max: 400, placeholder: "Ex.: ligar para a seguradora e me avisar", use: "atendimento" },
  offers: { id: "offers", ask: "O que você oferece?", kind: "one", use: "atendimento", options: [["product", "Produtos"], ["service", "Serviços"], ["both", "Os dois"]] },

  source: { id: "source", ask: "Como você conheceu a ConnectyHub?", kind: "one", use: "interno",
    options: [["social", "Redes sociais"], ["search", "Pesquisa na internet"], ["friend", "Indicação"], ["ad", "Anúncio"], ["other", "Outro"]] },
  goal: { id: "goal", ask: "O que você mais quer resolver?", kind: "many", use: "interno",
    options: [["answer", "Responder mais rápido"], ["sell", "Vender mais"], ["schedule", "Organizar a agenda"], ["content", "Publicar nas redes"], ["ads", "Fazer anúncios"]] },
} satisfies Record<string, Question>;

type Key = keyof typeof bank;
const meeting: Key[] = ["team", "place", "arrival", "at_client", "video", "accepts_calls", "book_calls"];
const slot: Key[] = ["hours", "duration", "buffer", "choose_person"];
const close: Key[] = ["payments", "source", "goal"];
const selling: Key[] = ["sells_where", "sales_region", "storefront", "pickup", "returns", "wholesale"];

export type FamilyId = "comida" | "escritorio" | "saude" | "beleza" | "ensino" | "imoveis" | "veiculos" | "tecnico" | "oficina" | "loja" | "projetos" | "software" | "seguros" | "outro";
const families: Record<FamilyId, Key[]> = {
  comida: ["dine_in", "tables", "tables_count", "tables_seats", "tables_join", "tables_minutes", "tables_walkin", "delivery", "delivery_region", "pickup", "preorder", "accepts_calls", "hours", ...close],
  escritorio: ["areas", ...meeting, "first_paid", "documents", ...slot, ...close],
  saude: [...meeting, "insurance", "insurance_names", "follow_up", "urgent", ...slot, ...close],
  beleza: ["team", "place", "arrival", "at_client", "evaluation", "deposit", "accepts_calls", "book_calls", ...slot, ...close],
  ensino: [...meeting, "class_type", "class_size", "trial", "plans", ...slot, ...close],
  imoveis: ["deals", "region", "property_visit", ...meeting, ...slot, ...close],
  veiculos: ["stock", "trade_in", "test_drive", ...meeting, ...slot, ...close],
  tecnico: ["team", "region", "tech_visit", "visit_fee", "photo_quote", "emergency", "accepts_calls", "book_calls", ...slot, ...close],
  oficina: ["team", "place", "arrival", "at_client", "diagnosis_fee", "towing", "photo_quote", "accepts_calls", "book_calls", ...slot, ...close],
  loja: [...selling, "appointments", "accepts_calls", "book_calls", "hours", "duration", "buffer", ...close],
  projetos: [...meeting, "country", "quote", "deposit", ...slot, ...close],
  software: ["software_focus", "demo", "free_trial", ...meeting, "country", ...slot, ...close],
  seguros: ["insurance_types", "country", ...meeting, "claims", ...slot, ...close],
  outro: ["offers", ...selling, "appointments", ...meeting, ...slot, ...close],
};

export const activityFamily: Record<AgentActivityId, FamilyId> = {
  generic_sales: "outro",
  pizzaria_delivery: "comida", restaurante_lanchonete: "comida",
  advogado: "escritorio", escritorio_advocacia: "escritorio", contador: "escritorio", escritorio_contabilidade: "escritorio",
  dentista: "saude", clinica_odontologica: "saude", psicologo: "saude", clinica_psicologia: "saude", nutricionista: "saude",
  barbearia_salao: "beleza", barbeiro: "beleza", estetica_clinica: "beleza", esteticista: "beleza",
  academia_suplementos: "ensino", personal_trainer: "ensino", educacao_cursos: "ensino", professor_particular: "ensino",
  imobiliaria: "imoveis", corretor_imoveis: "imoveis", revenda_veiculos: "veiculos",
  servicos_locais: "tecnico", eletricista: "tecnico", encanador: "tecnico", tecnico_ar_condicionado: "tecnico",
  empresa_eletrica: "tecnico", empresa_hidraulica: "tecnico", empresa_climatizacao: "tecnico",
  oficina_mecanica: "oficina", mecanico: "oficina",
  ecommerce: "loja", moda_varejo: "loja", loja_suplementos: "loja", autopecas: "loja", farmacia: "loja",
  arquiteto: "projetos", escritorio_arquitetura: "projetos", fotografo: "projetos", agencia_marketing: "projetos", empresa_software: "software",
  corretor_seguros: "seguros", corretora_seguros: "seguros",
};

const extras: Partial<Record<AgentActivityId, Key[]>> = { autopecas: ["part_check"], farmacia: ["prescription"] };

/** All questions of the activity, still without looking at the answers. */
export function activityQuestions(activity: AgentActivityId): Question[] {
  return ["fixed_place" as const, ...(extras[activity] ?? []), ...families[activityFamily[activity]]].map(key => bank[key] as Question);
}

function relevant(question: Question, a: Answers, activity: AgentActivityId) {
  if (activity === "generic_sales") {
    if (selling.includes(question.id as Key) && !is(a, "offers", "product", "both")) return false;
    if (([...meeting, "choose_person"] as string[]).includes(question.id) && !["accepts_calls", "book_calls"].includes(question.id) && !is(a, "offers", "service", "both")) return false;
  }
  return !question.when || question.when(a, activity);
}

/** The question as it stands after the previous answers. */
function fitted(question: Question, a: Answers): Question {
  const out = question.without?.(a) ?? [];
  return out.length ? { ...question, options: question.options?.filter(([id]) => !out.includes(id)) } : question;
}

/** Answers that still count: a changed answer silences the questions that depended on it. */
export function activeAnswers(activity: AgentActivityId, saved: Answers): Answers {
  const kept: Answers = {};
  for (const question of activityQuestions(activity)) {
    if (relevant(question, kept, activity) && saved[question.id] !== undefined && validAnswer(fitted(question, kept), saved[question.id]) !== null) kept[question.id] = saved[question.id];
  }
  return kept;
}

export function visibleQuestions(activity: AgentActivityId, saved: Answers): Question[] {
  const kept = activeAnswers(activity, saved);
  return activityQuestions(activity).filter(question => !question.hidden && relevant(question, kept, activity)).map(question => fitted(question, kept));
}

const time = /^([01]\d|2[0-3]):[0-5]\d$/;
/** The clean value, or null when it does not answer the question. */
export function validAnswer(question: Question, value: unknown): AnswerValue | null {
  if (question.kind === "one") return question.options?.some(([id]) => id === value) ? value as string : null;
  if (question.kind === "many") {
    if (!Array.isArray(value)) return null;
    const picked = (question.options ?? []).map(([id]) => id).filter(id => value.includes(id));
    return picked.length && picked.length === new Set(value).size ? picked : null;
  }
  if (question.kind === "number") return typeof value === "number" && Number.isInteger(value) && value >= (question.min ?? 0) && value <= (question.max ?? 9999) ? value : null;
  if (question.kind === "text") {
    const text = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
    return text && text.length <= (question.max ?? 400) ? text : null;
  }
  if (!Array.isArray(value) || !value.length || value.length > 14) return null;
  const shifts: AgendaShift[] = [];
  for (const row of value as Array<Record<string, unknown>>) {
    const days = Array.isArray(row?.days) ? [...new Set(row.days as unknown[])] : [];
    if (!days.length || days.some(day => !Number.isInteger(day) || Number(day) < 1 || Number(day) > 7)) return null;
    if (typeof row.start !== "string" || typeof row.end !== "string" || !time.test(row.start) || !time.test(row.end) || row.start === row.end) return null;
    shifts.push({ days: (days as number[]).sort(), start: row.start, end: row.end });
  }
  return shifts;
}

/** Open all day, every day, the way WhatsApp calls it. */
export const allDay: AgendaShift[] = [{ days: [1, 2, 3, 4, 5, 6, 7], start: "00:00", end: "23:59" }];
export const isAllDay = (shifts: readonly AgendaShift[]) => shifts.length === 1 && shifts[0].days.length === 7 && shifts[0].start === "00:00" && shifts[0].end === "23:59";

const dayNames = ["", "seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
export function describeHours(shifts: readonly AgendaShift[]) {
  if (isAllDay(shifts)) return "24 horas, todos os dias";
  return shifts.map(shift => {
    const days = [...shift.days].sort((x, y) => x - y);
    const run = days.length > 2 && days.every((day, i) => !i || day === days[i - 1] + 1);
    return `${run ? `${dayNames[days[0]]} a ${dayNames[days.at(-1)!]}` : days.map(day => dayNames[day]).join(", ")}, das ${shift.start} às ${shift.end}`;
  }).join("; ");
}

/** The answer as the person reads it, in the admin panel and in the summary. */
export function describeAnswer(question: Question, value: AnswerValue): string {
  if (question.kind === "hours") return describeHours(value as AgendaShift[]);
  const label = (id: string) => question.options?.find(([key]) => key === id)?.[1] ?? id;
  if (Array.isArray(value)) return (value as string[]).map(label).join(", ");
  return question.kind === "number" ? `${value} ${question.unit ?? ""}`.trim() : label(String(value));
}
