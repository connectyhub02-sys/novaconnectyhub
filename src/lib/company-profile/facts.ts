import type { AgendaShift } from "@/lib/automations/agenda-shift";
import type { AgentActivityId } from "@/lib/whatsapp/activity-presets";
import { activeAnswers, activityFamily, activityQuestions, answerHas, answerIs, describeAnswer, describeHours, type Answers } from "./questions";

/** What is really switched on right now. It always wins over what was answered. */
export type LiveSetup = {
  /** Agenda on, with hours, and attended by this agent. */
  tables: boolean;
  services: string[];
  meet: boolean;
  delivery: { local: boolean; national: boolean; pickup: boolean } | null;
};
export const nothingLive: LiveSetup = { tables: false, services: [], meet: false, delivery: null };

export const companyFactsHeading = "COMO A EMPRESA ATENDE (instruções escritas pela própria empresa):";

/**
 * The company's answers in the words the agent needs. Each subject is decided once, so two
 * answers never give opposite orders, and an unanswered question says nothing.
 */
export function companyFacts(activity: AgentActivityId, saved: Answers, live: LiveSetup, channel: "whatsapp" | "other" = "whatsapp"): string[] {
  const a = activeAnswers(activity, saved), lines: string[] = [];
  const add = (line: string | false | undefined) => { if (line) lines.push(`- ${line}`); };
  const is = (id: string, ...values: string[]) => answerIs(a, id, ...values);
  const family = activityFamily[activity];
  const bookable = live.services.length > 0;
  const noBooking = "A marcação por esta conversa não está disponível agora: não ofereça horário nem prometa reservar; se o cliente quiser marcar, chame o responsável.";

  // Food: seats
  if (is("dine_in", "nao")) add("Não há atendimento no local. Não convide o cliente para comer lá nem ofereça mesa.");
  if (is("dine_in", "sim")) {
    if (live.tables) add(`Atende no local e reserva mesa pela agenda.${is("tables", "nao") || is("tables_walkin", "sim") ? " A reserva não é obrigatória: quem chega sem reserva é atendido conforme a lotação." : is("tables_walkin", "nao") ? " Só atende no local com reserva: não diga que é só chegar." : ""}`);
    else if (is("tables", "nao")) add("Atende no local e não trabalha com reserva de mesa: é só chegar, dentro do horário de atendimento. Nunca garanta que haverá mesa livre.");
    else if (is("tables", "sim")) add(`Atende no local. A reserva de mesa não está disponível por esta conversa agora: não ofereça nem prometa; se o cliente quiser reservar, chame o responsável.${is("tables_walkin", "sim") ? " Quem chega sem reserva é atendido conforme a lotação." : ""}`);
    else add("Atende no local.");
  }

  // Presence at the company's address
  if (is("fixed_place", "nao")) add("Não tem endereço aberto ao público: não convide o cliente para visitar nem ofereça retirada no local.");
  if (is("place", "none")) add("Atende só a distância: não há atendimento presencial.");
  if (is("place", "client")) add("Atende no endereço do cliente. Não há atendimento no endereço da empresa.");
  if (is("place", "own")) add("O atendimento presencial é no endereço da empresa. Não vai até o cliente.");
  if (is("place", "both")) add("Atende no endereço da empresa e também no do cliente.");
  if (is("arrival", "walkin")) add(`No endereço da empresa é por ordem de chegada: é só chegar, dentro do horário. Não precisa marcar e não garanta que não haverá espera.`);
  if (is("arrival", "scheduled")) add(`No endereço da empresa só atende com hora marcada: não diga para o cliente ir sem marcar.${bookable ? "" : ` ${noBooking}`}`);
  if (is("arrival", "both")) add(`No endereço da empresa atende com hora marcada ou por ordem de chegada. Quem marca tem o horário garantido.${bookable ? "" : ` ${noBooking}`}`);
  if (is("appointments", "sim")) add(`O cliente pode marcar horário com a empresa.${bookable ? "" : ` ${noBooking}`}`);
  if (is("appointments", "nao")) add(`Não trabalha com atendimento de hora marcada: não ofereça agendamento${is("book_calls", "sim") ? ", a não ser para ligação" : ""}.`);
  if (is("at_client", "scheduled")) add(`A ida até o cliente é com hora marcada.${bookable ? "" : ` ${noBooking}`}`);
  if (is("at_client", "agree")) add("A ida até o cliente é combinada na conversa: anote endereço e preferência e chame o responsável para confirmar. Não prometa horário.");

  // Property and technical visits
  const visit = family === "imoveis" ? "A visita ao imóvel" : "A visita técnica";
  if (is("visit", "scheduled", "time")) add(`${visit} é só com horário marcado.${bookable ? "" : ` ${noBooking}`}`);
  if (is("visit", "both")) add(`${visit} pode ser com ou sem horário marcado; marcada tem o horário garantido.${bookable ? "" : ` ${noBooking}`}`);
  if (is("visit", "period")) add(`${visit} é combinada por período, manhã ou tarde. Anote dia, período e endereço e chame o responsável para confirmar. Não prometa hora exata.`);
  if (is("visit", "agree")) add(`${visit} é combinada na conversa: anote dia e endereço e chame o responsável para confirmar. Não prometa horário.`);
  if (is("test_drive", "sim")) add(`Faz test-drive com horário marcado.${bookable ? "" : ` ${noBooking}`}`);
  if (is("test_drive", "nao")) add("Não marca test-drive por aqui: não ofereça.");
  if (is("demo", "sim")) add(`Faz demonstração com horário marcado.${bookable ? "" : ` ${noBooking}`}`);
  if (is("demo", "nao")) add("Não marca demonstração: explique o produto na conversa.");

  // Remote
  if (is("video", "sim")) add(`Atende por chamada de vídeo.${!bookable ? ` ${noBooking}` : live.meet ? " Depois da reserva, o link do Google Meet chega pelo sistema: não invente link." : " Depois da reserva, o link é enviado pela equipe: não invente link nem diga que já foi enviado."}`);
  if (is("video", "nao")) add("Não atende por chamada de vídeo: não ofereça.");
  if (is("accepts_calls", "sim")) add(`Aceita ligação pelo WhatsApp. Só diga que vai ligar agora se a ferramenta de ligação estiver disponível.${is("book_calls", "nao") ? " Não marque horário para ligação." : is("book_calls", "sim") ? (bookable ? " O cliente pode marcar um horário para a ligação." : ` ${noBooking}`) : ""}`);
  if (is("accepts_calls", "nao")) add("Não atende por ligação: conduza por mensagem e não ofereça ligar.");
  if (is("choose_person", "sim")) add("O cliente pode escolher quem vai atender. Se não tiver preferência, consulte quem está livre.");
  if (is("choose_person", "nao")) add("Quem atende é quem estiver livre no horário: não pergunte qual profissional o cliente prefere.");

  // Selling and delivery. Areas, fees and deadlines come from the delivery tools, never from here.
  const wants = is("delivery", "sim") || is("sells_where", "region", "both", "brazil");
  const delivers = live.delivery ? live.delivery.local || live.delivery.national : false;
  if (is("sells_where", "brazil")) add("Vende para todo o Brasil.");
  if (is("sells_where", "region")) add("Vende só na sua região: não prometa envio para outras cidades.");
  if (is("sells_where", "both")) add("Entrega na sua região e envia para todo o Brasil.");
  if (wants) add(delivers ? "Confira área, taxa e prazo de entrega com o endereço ou CEP do cliente antes de informar." : "A área e a taxa de entrega ainda não estão cadastradas: anote o endereço e chame o responsável antes de prometer entrega.");
  if (is("delivery", "nao") || is("sells_where", "store")) add(delivers ? "Só ofereça entrega quando a consulta de entrega aceitar o endereço." : "Não faz entrega: não ofereça.");
  if (is("sells_where", "store")) add("A venda é na loja física, aberta ao público.");
  if (is("storefront", "sim")) add("Tem loja física aberta ao público.");
  if (is("storefront", "nao")) add("Não tem loja física aberta ao público: não convide o cliente para visitar.");
  if (is("pickup", "sim")) add("O cliente pode retirar no local.");
  if (is("pickup", "nao")) add("Não trabalha com retirada no local.");
  if (is("preorder", "sim")) add("Aceita encomenda para outro dia: anote data e horário no pedido e chame o responsável para confirmar.");
  if (is("preorder", "nao")) add("Não aceita encomenda para outro dia.");

  // Simple facts of the activity
  const say: Record<string, Record<string, string>> = {
    first_paid: { sim: "A primeira conversa é cobrada. Informe o valor somente se estiver cadastrado.", nao: "A primeira conversa não é cobrada." },
    documents: { sim: "Pode receber documentos do cliente pelo WhatsApp.", nao: "Não recebe documentos pelo WhatsApp: não peça para enviar." },
    insurance: { private: "Atende somente particular, sem convênio.", plans: "Atende somente por convênio.", both: "Atende particular e convênio." },
    follow_up: { sim: "O retorno é cobrado.", nao: "O retorno não é cobrado, dentro do prazo da empresa.", none: "Não trabalha com retorno." },
    urgent: { sim: "Atende urgência: chame o responsável na hora. Em risco à vida, oriente ligar para o SAMU, 192.", nao: "Não atende urgência: oriente procurar um pronto atendimento e, em risco à vida, ligar para o SAMU, 192." },
    evaluation: { sim: "Todo serviço começa por uma avaliação.", some: "Alguns serviços precisam de avaliação antes; confirme com o responsável quando não estiver no cadastro.", nao: "Não exige avaliação antes do serviço." },
    deposit: { sim: "Cobra sinal para reservar. Informe o valor somente se estiver cadastrado.", nao: "Não cobra sinal para reservar." },
    trial: { scheduled: `Tem aula experimental com horário marcado.${bookable ? "" : ` ${noBooking}`}`, walkin: "Tem aula experimental sem marcar: é só chegar, dentro do horário.", nao: "Não tem aula experimental: não ofereça." },
    trade_in: { sim: "Aceita veículo na troca; o valor depende de avaliação.", nao: "Não aceita veículo na troca." },
    visit_fee: { sim: "A visita é cobrada. Informe o valor somente se estiver cadastrado.", credit: "A visita é cobrada e o valor é abatido se o serviço for feito.", nao: "A visita não é cobrada." },
    photo_quote: { sim: "Faz orçamento por foto ou vídeo: peça as imagens e encaminhe ao responsável.", nao: "Não faz orçamento por foto ou vídeo." },
    emergency: { sim: "Atende emergência fora do horário: chame o responsável na hora.", nao: "Não atende emergência fora do horário." },
    diagnosis_fee: { sim: "O diagnóstico é cobrado. Informe o valor somente se estiver cadastrado.", nao: "O diagnóstico não é cobrado." },
    towing: { sim: "Pode buscar o veículo: anote o endereço e chame o responsável.", nao: "Não busca o veículo nem tem guincho." },
    wholesale: { sim: "Também vende no atacado; condições especiais ficam com o responsável.", nao: "Não vende no atacado." },
    prescription: { sim: "Itens com receita ficam com o responsável, que confere a receita. Não oriente uso nem dose.", nao: "Não vende itens que exigem receita." },
    country: { sim: "Atende clientes de todo o Brasil.", nao: "Não atende todo o Brasil: confirme a cidade do cliente." },
    quote: { now: "O orçamento pode ser passado na conversa, só com valores cadastrados.", after: "O orçamento só sai depois da reunião ou visita: não antecipe valor." },
    free_trial: { sim: "Tem teste grátis.", nao: "Não tem teste grátis: não ofereça." },
    offers: { product: "Vende produtos.", service: "Presta serviços.", both: "Vende produtos e presta serviços." },
  };
  for (const [id, words] of Object.entries(say)) if (typeof a[id] === "string") add(words[a[id] as string]);

  const listed: Record<string, string> = {
    areas: "Áreas de atuação", insurance_names: "Convênios aceitos", class_type: "Aulas", plans: "Formas de contratar as aulas", deals: "Negócios",
    region: "Cidades ou bairros atendidos", stock: "Veículos", part_check: "Para confirmar a peça, peça ao cliente", software_focus: "Assuntos deste atendimento",
    insurance_types: "Seguros oferecidos", claims: "Em caso de sinistro",
  };
  const byId = new Map(activityQuestions(activity).map(question => [question.id, question]));
  for (const [id, label] of Object.entries(listed)) if (a[id] !== undefined) add(`${label}: ${describeAnswer(byId.get(id)!, a[id]!)}.`);
  if (typeof a.class_size === "number") add(`Cada turma tem até ${a.class_size} vagas.`);
  if (typeof a.returns === "number") add(a.returns >= 7 ? `Prazo de troca: ${a.returns} dias.` : `Troca: ${a.returns ? `${a.returns} dias` : "a empresa não oferece prazo próprio"}. Em compra a distância o cliente pode desistir em até 7 dias.`);
  if (typeof a.team === "number" && a.team > 1) add(`${a.team} pessoas atendem os clientes. Não invente nomes.`);
  if (Array.isArray(a.hours)) add(`Horário de atendimento: ${describeHours(a.hours as AgendaShift[])}.`);
  if (Array.isArray(a.payments)) add(`Formas de recebimento: ${describeAnswer(byId.get("payments")!, a.payments)}. No pedido desta conversa valem somente as que o sistema oferecer.`);
  if (answerHas(a, "payments", "on_site") && !answerHas(a, "payments", "pix") && !answerHas(a, "payments", "card")) add("Não peça pagamento antecipado.");

  if (channel === "other" && (live.tables || bookable)) add("Neste canal você não reserva nem confirma horário: oriente marcar pelo WhatsApp da empresa ou pela página de agendamento.");

  return lines.length ? [companyFactsHeading, ...lines] : [];
}

/** Answers whose text is written above by subject; the tests check that no question is forgotten. */
export const factsBySubject = ["fixed_place", "appointments", "dine_in", "tables", "tables_walkin", "place", "arrival", "at_client", "visit", "test_drive", "demo", "video", "accepts_calls", "book_calls", "choose_person", "delivery", "sells_where", "storefront", "pickup", "preorder", "class_size", "returns", "team", "hours", "payments"];
/** Answers that only configure the agenda; the agent reads them from the agenda itself. */
export const setupOnly = ["tables_count", "tables_seats", "tables_join", "tables_minutes", "duration", "buffer"];
