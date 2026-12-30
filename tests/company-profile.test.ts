import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { activityPresets, type AgentActivityId } from "@/lib/whatsapp/activity-presets";
import { activityIcons, answerMark, questionMarks } from "@/components/connectyhub-os/company-setup-icons";
import { activeAnswers, activityFamily, activityQuestions, allDay, needsAgenda, validAnswer, visibleQuestions, type Answers } from "@/lib/company-profile/questions";
import { companyFacts, factsBySubject, nothingLive, setupOnly, type LiveSetup } from "@/lib/company-profile/facts";
import { journeyCards, resumeCard, tourStops } from "@/lib/company-profile/journey";
import { planAgenda } from "@/lib/company-profile/agenda-plan";
import { validateResource } from "@/lib/automations/agenda";

const activities = Object.keys(activityPresets) as AgentActivityId[];
const week = [{ days: [1, 2, 3, 4, 5], start: "09:00", end: "18:00" }];
const live = (extra: Partial<LiveSetup> = {}): LiveSetup => ({ ...nothingLive, ...extra });
const text = (activity: AgentActivityId, a: Answers, state = nothingLive, channel: "whatsapp" | "other" = "whatsapp") => companyFacts(activity, a, state, channel).join("\n");

describe("company questions", () => {
  it("covers every activity and gives every answer an effect", () => {
    for (const activity of activities) {
      expect(activityFamily[activity], activity).toBeTruthy();
      const questions = activityQuestions(activity);
      expect(new Set(questions.map(q => q.id)).size, activity).toBe(questions.length);
      for (const question of questions) {
        if (question.use === "interno" || setupOnly.includes(question.id) || factsBySubject.includes(question.id)) continue;
        const values = question.kind === "one" ? question.options!.map(([id]) => id) : question.kind === "many" ? question.options!.map(([id]) => [id]) : ["texto da empresa"];
        for (const value of values) {
          const near: Answers = question.id === "region" ? { sells_where: "region", delivery: "sim" } : {};
          const only = companyFacts(activity, { ...near, offers: "both", insurance: "both", class_type: ["group"], [question.id]: value }, nothingLive);
          const without = companyFacts(activity, { ...near, offers: "both", insurance: "both", class_type: ["group"], [question.id]: undefined }, nothingLive);
          expect(only.join(), `${activity}.${question.id}=${value}`).not.toBe(without.join());
        }
      }
    }
  });

  it("silences what depended on a changed answer", () => {
    const saved: Answers = { dine_in: "nao", tables: "sim", tables_count: 30, tables_seats: 4, hours: week };
    expect(activeAnswers("pizzaria_delivery", saved)).toEqual({ dine_in: "nao", hours: week });
    expect(needsAgenda(activeAnswers("pizzaria_delivery", saved))).toBe(false);
    expect(visibleQuestions("pizzaria_delivery", saved).map(q => q.id)).not.toContain("tables");
  });

  it("does not ask about visits when there is no address", () => {
    const ids = (a: Answers) => visibleQuestions("moda_varejo", a).map(q => q.id);
    expect(ids({ fixed_place: "nao", sells_where: "brazil" })).not.toEqual(expect.arrayContaining(["storefront"]));
    expect(ids({ fixed_place: "nao", sells_where: "brazil" })).not.toContain("pickup");
    expect(ids({ fixed_place: "sim", sells_where: "brazil" })).toEqual(expect.arrayContaining(["storefront", "pickup"]));
    expect(ids({})).not.toContain("fixed_place");
    const where = visibleQuestions("moda_varejo", { fixed_place: "nao" }).find(q => q.id === "sells_where")!;
    expect(where.options!.map(([id]) => id)).toEqual(["brazil", "region", "both"]);
    expect(activeAnswers("moda_varejo", { fixed_place: "nao", sells_where: "store" }).sells_where).toBeUndefined();
    expect(visibleQuestions("advogado", { fixed_place: "nao" }).find(q => q.id === "place")!.options!.map(([id]) => id)).toEqual(["client", "none"]);
    expect(text("moda_varejo", { fixed_place: "nao", sells_where: "brazil" })).toContain("não convide o cliente para visitar");
  });

  it("asks the clothing store about the agenda and about its region, never about shipping prices", () => {
    const ids = visibleQuestions("moda_varejo", { sells_where: "both", appointments: "sim", accepts_calls: "sim" }).map(q => q.id);
    expect(ids).toEqual(expect.arrayContaining(["region", "appointments", "book_calls", "duration"]));
    expect(visibleQuestions("moda_varejo", { sells_where: "brazil", appointments: "nao" }).map(q => q.id)).not.toContain("duration");
    expect(planAgenda("moda_varejo", { appointments: "sim", duration: 30, hours: week }, null).resources).toMatchObject([{ service_name: "Atendimento com hora marcada", duration_minutes: 30 }]);
    expect(text("moda_varejo", { appointments: "sim" })).toContain("não ofereça horário nem prometa");
    expect(text("moda_varejo", { appointments: "nao" })).toContain("não ofereça agendamento");
    expect(journeyCards("moda_varejo", { sells_where: "brazil" }).map(card => card.key)).not.toContain("delivery-area");
    expect(resumeCard(journeyCards("moda_varejo", {}), "entrega", {})).toBe("agent");
  });

  it("understands a company that never closes", () => {
    expect(text("moda_varejo", { hours: allDay })).toContain("24 horas, todos os dias");
    for (const row of planAgenda("moda_varejo", { appointments: "sim", hours: allDay }, null).resources) expect(() => validateResource({ ...row })).not.toThrow();
  });

  it("has a symbol for every question and every answer", () => {
    for (const activity of activities) {
      expect(activityIcons[activity], activity).toBeTruthy();
      for (const q of activityQuestions(activity).filter(item => !item.hidden)) {
        expect(questionMarks[q.id], q.id).toBeTruthy();
        for (const [id] of q.options ?? []) expect(answerMark(q.id, id), `${q.id}.${id}`).toBeTruthy();
      }
    }
  });

  it("refuses invalid values", () => {
    const by = Object.fromEntries(activityQuestions("pizzaria_delivery").map(q => [q.id, q]));
    expect(validAnswer(by.dine_in, "talvez")).toBeNull();
    expect(validAnswer(by.tables_count, 500)).toBeNull();
    expect(validAnswer(by.payments, ["pix", "ouro"])).toBeNull();
    expect(validAnswer(by.hours, [{ days: [8], start: "09:00", end: "18:00" }])).toBeNull();
  });
});

describe("what the agent understands", () => {
  it("speaks of the pizzeria exactly as it works", () => {
    expect(text("pizzaria_delivery", { dine_in: "sim", tables: "nao" })).toContain("é só chegar");
    expect(text("pizzaria_delivery", { dine_in: "sim", tables: "sim", tables_walkin: "nao" }, live({ tables: true }))).toContain("Só atende no local com reserva");
    expect(text("pizzaria_delivery", { dine_in: "sim", tables: "sim" })).toContain("não ofereça nem prometa");
    const only = text("pizzaria_delivery", { dine_in: "nao", delivery: "sim" });
    expect(only).toContain("Não há atendimento no local");
    expect(only).not.toContain("é só chegar");
  });

  it("follows what is really switched on, not the old answer", () => {
    expect(text("pizzaria_delivery", { dine_in: "sim", tables: "nao" }, live({ tables: true }))).toContain("reserva mesa pela agenda");
    expect(text("ecommerce", { sells_where: "store" }, live({ delivery: { local: true, national: false, pickup: false } }))).not.toContain("Não faz entrega");
  });

  it("covers the lawyer and the broker", () => {
    const lawyer = text("advogado", { place: "own", arrival: "scheduled", video: "sim" }, live({ services: ["Reunião por vídeo"], meet: true }));
    expect(lawyer).toContain("não diga para o cliente ir sem marcar"); expect(lawyer).toContain("o link da sala chega pelo sistema");
    expect(text("advogado", { place: "own", arrival: "scheduled", video: "nao" })).toContain("Não atende por chamada de vídeo");
    expect(text("corretor_imoveis", { visit: "scheduled" }, live({ services: ["Visita ao imóvel"] }))).toContain("só com horário marcado");
  });

  it("says nothing without answers and never leaks internal ones", () => {
    expect(companyFacts("advogado", {}, nothingLive)).toEqual([]);
    expect(companyFacts("advogado", { source: "friend", goal: ["sell"] }, nothingLive)).toEqual([]);
  });

  it("does not book outside WhatsApp", () => {
    expect(text("pizzaria_delivery", { dine_in: "sim", tables: "sim" }, live({ tables: true }), "other")).toContain("Neste canal você não reserva");
  });

  it("never gives opposite orders in any combination", () => {
    const states = [nothingLive, live({ tables: true }), live({ services: ["Atendimento"] }), live({ tables: true, services: ["Atendimento"], meet: true, delivery: { local: true, national: true, pickup: true } })];
    let checked = 0, seed = 7;
    const pick = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    for (const activity of activities) for (let round = 0; round < 150; round++) {
      const a: Answers = {};
      for (const q of activityQuestions(activity)) {
        if (q.kind === "one") { const n = pick(q.options!.length + 1); if (n) a[q.id] = q.options![n - 1][0]; }
        else if (q.kind === "many") { const n = pick(q.options!.length + 1); if (n) a[q.id] = q.options!.slice(0, n).map(([id]) => id); }
        else if (q.kind === "number") a[q.id] = Math.max(q.min ?? 0, 5 > (q.max ?? 9) ? q.min! : 5);
      }
      for (const state of states) {
        const t = text(activity, a, state); checked++;
        const both = (x: string, y: string) => expect(t.includes(x) && t.includes(y), `${activity}: ${x} / ${y}\n${t}`).toBe(false);
        both("Não há atendimento no local", "reserva mesa pela agenda");
        both("Atende só a distância", "No endereço da empresa");
        both("Não faz entrega: não ofereça", "Confira área, taxa");
        both("Não atende por chamada de vídeo", "Atende por chamada de vídeo.");
        both("Não atende por ligação", "Aceita ligação");
        both("Não tem endereço aberto", "O cliente pode retirar");
        both("Não tem endereço aberto", "Tem loja física aberta");
        both("Não tem endereço aberto", "No endereço da empresa");
        both("Não trabalha com atendimento de hora marcada", "O cliente pode marcar horário com");
        both("Não tem loja física", "A venda é na loja física");
        if (state.services.length) expect(t).not.toContain("não ofereça horário nem prometa");
      }
    }
    expect(checked).toBeGreaterThan(20000);
  }, 30000);
});

describe("agenda from the answers", () => {
  it("creates the tables of the pizzeria", () => {
    const plan = planAgenda("pizzaria_delivery", { dine_in: "sim", tables: "sim", tables_count: 30, tables_seats: 4, tables_join: "sim", tables_minutes: 90, hours: week }, "Rua A, 1");
    expect(plan.resources).toHaveLength(30); expect(plan.joinTables).toBe(true); expect(plan.missing).toEqual([]);
    for (const row of plan.resources) expect(() => validateResource({ ...row })).not.toThrow();
  });
  it("waits for the hours instead of promising", () => {
    const plan = planAgenda("advogado", { place: "own", arrival: "scheduled" }, null);
    expect(plan).toMatchObject({ wanted: true, resources: [], missing: ["dias e horários de atendimento"] });
  });
  it("keeps one name for one person in every service", () => {
    const plan = planAgenda("advogado", { place: "both", arrival: "scheduled", at_client: "scheduled", video: "sim", accepts_calls: "sim", book_calls: "sim", duration: 45, buffer: 15, hours: week }, "Rua A, 1");
    expect(plan.resources.map(r => r.service_name)).toEqual(["Reunião presencial", "Atendimento no endereço do cliente", "Reunião por vídeo", "Ligação pelo WhatsApp"]);
    expect(new Set(plan.resources.map(r => r.name)).size).toBe(1);
    expect(plan.resources[2].location_address).toBeNull();
  });
  it("plans valid calendars for a team and never above the limit", () => {
    const plan = planAgenda("academia_suplementos", { team: 40, place: "both", arrival: "both", at_client: "scheduled", video: "sim", accepts_calls: "sim", book_calls: "sim", class_type: ["individual", "group"], class_size: 12, trial: "scheduled", duration: 60, hours: week }, null);
    expect(plan.resources.length).toBeLessThanOrEqual(200);
    expect(plan.resources.find(r => r.service_name === "Aula em turma")?.capacity).toBe(12);
    for (const row of plan.resources) expect(() => validateResource({ ...row })).not.toThrow();
  });
});

describe("the screens", () => {
  it("every activity reaches the end, whatever is answered, and can be resumed", () => {
    for (const activity of activities) for (const last of [false, true]) {
      const answers: Answers = {};
      let key = "activity", steps = 0;
      while (key !== "final") {
        expect(++steps, activity).toBeLessThan(60);
        const card = journeyCards(activity, answers).find(item => item.key === key)!, q = card.question;
        if (q) answers[q.id] = q.kind === "one" ? q.options!.at(last ? -1 : 0)![0] : q.kind === "many" ? [q.options![0][0]] : q.kind === "number" ? q.min! : q.kind === "text" ? "texto" : week;
        const cards = journeyCards(activity, answers), at = cards.findIndex(item => item.key === key);
        expect(at, `${activity}.${key}`).toBeGreaterThanOrEqual(0);
        expect(cards.some(item => item.key === resumeCard(cards, card.step, answers))).toBe(true);
        key = cards[at + 1].key;
      }
    }
  });
  it("the tour shows only what the company uses", () => {
    const stops = (activity: AgentActivityId, a: Answers) => tourStops(activity, a).map(stop => stop.href);
    expect(stops("pizzaria_delivery", { dine_in: "sim", tables: "nao" })).not.toContain("/dashboard/agenda");
    expect(stops("advogado", { place: "own", arrival: "scheduled" })).toContain("/dashboard/agenda");
    expect(stops("advogado", { place: "own", arrival: "scheduled" })).not.toContain("/dashboard/links");
  });
  it("puts the answers in the instructions of the three channels", () => {
    for (const file of ["src/lib/whatsapp/agent-runtime.ts", "src/lib/commerce-agent/server.ts", "src/lib/meta/social-agent-generation.ts"]) expect(readFileSync(file, "utf8")).toMatch(/loadCompanyFacts\([\s\S]*?\.catch\(\(\) => \[\] as string\[\]\)/);
  });
});
