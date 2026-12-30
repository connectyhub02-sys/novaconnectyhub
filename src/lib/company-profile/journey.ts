import type { AgentActivityId } from "@/lib/whatsapp/activity-presets";
import { answerIs, activeAnswers, needsAgenda, visibleQuestions, type Answers, type Question } from "./questions";

// The order of the screens a new company sees. Kept apart from the page so it can be checked on its own.
export type JourneyStep = "empresa" | "atendimento" | "entrega" | "agente" | "canais" | "final";
export type JourneyCard = { key: string; step: JourneyStep; question?: Question };
export const journeySteps: ReadonlyArray<readonly [JourneyStep, string]> = [
  ["empresa", "Empresa"], ["atendimento", "Como atende"], ["agente", "Agente"], ["canais", "Canais"], ["final", "Pronto"],
];

export function delivers(a: Answers) {
  return answerIs(a, "delivery", "sim") || answerIs(a, "sells_where", "brazil", "region", "both");
}

export function journeyCards(activity: AgentActivityId | null, saved: Answers): JourneyCard[] {
  const cards: JourneyCard[] = [{ key: "activity", step: "empresa" }];
  if (!activity) return cards;
  const a = activeAnswers(activity, saved);
  cards.push({ key: "address", step: "empresa" }, ...visibleQuestions(activity, saved).map(question => ({ key: question.id, step: "atendimento" as const, question })));
  cards.push({ key: "agent", step: "agente" }, { key: "whatsapp", step: "canais" }, { key: "networks", step: "canais" });
  if (answerIs(a, "video", "sim")) cards.push({ key: "google", step: "canais" });
  return [...cards, { key: "final", step: "final" }];
}

/** Where to continue: the first screen of the saved step that still has no answer. */
export function resumeCard(cards: JourneyCard[], step: JourneyStep, saved: Answers): string {
  // "entrega" was a step of its own until 29/12/2026; who stopped there goes on to the agent.
  const inStep = cards.filter(card => card.step === (step === "entrega" ? "agente" : step));
  return (inStep.find(card => card.question && saved[card.question.id] === undefined) ?? (step === "atendimento" ? cards.find(card => card.step === "agente") : inStep[0]) ?? cards[0]).key;
}

export type TourStop = { href: string; title: string; body: string };
/** The guided tour shows only what this company uses. */
export function tourStops(activity: AgentActivityId | null, saved: Answers): TourStop[] {
  const a = activity ? activeAnswers(activity, saved) : {};
  const sells = delivers(a) || answerIs(a, "pickup", "sim") || answerIs(a, "sells_where", "store") || answerIs(a, "dine_in", "sim") || answerIs(a, "offers", "product", "both");
  return [
    { href: "/dashboard", title: "Início", body: "O resumo do dia: conversas, vendas e o que falta fazer." },
    { href: "/dashboard/whatsapp", title: "Agentes", body: "Ligue, desligue e ajuste o agente. É aqui também que você conecta o WhatsApp." },
    { href: "/dashboard/atendimento", title: "Atendimento", body: "Acompanhe as conversas e assuma quando quiser. O agente para enquanto você responde." },
    ...(answerIs(a, "accepts_calls", "sim") ? [{ href: "/dashboard/ligacoes", title: "Ligações", body: "As ligações que o agente atendeu ou fez, com o resumo de cada uma." }] : []),
    ...(needsAgenda(a) ? [{ href: "/dashboard/agenda", title: "Agenda", body: "Suas reservas e horários. O agente marca aqui e você pode bloquear dias." }] : []),
    ...(sells ? [{ href: "/dashboard/links", title: "Catálogo e pedidos", body: "Cadastre produtos, preços e o frete de cada região. O agente vende o que estiver aqui." }] : []),
    { href: "/dashboard/criativos", title: "Estúdio de criativos", body: "Crie imagens e vídeos para divulgar a empresa." },
    { href: "/dashboard/integracoes", title: "Contas conectadas", body: "Conecte Instagram, Facebook, Google e a forma de receber pagamentos." },
    { href: "/dashboard/creditos", title: "Saldo e consumo", body: "Quanto você tem, onde está usando e como recarregar." },
    { href: "/dashboard/empresa", title: "Empresa", body: "Dados da empresa. Em Como atendo, você muda as respostas a qualquer momento." },
  ];
}
