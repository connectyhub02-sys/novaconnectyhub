/** Automatic rules (Meta adrules_library), A/B tests (Meta ad studies) and attribution windows: pure parts. */
import type { ManagerLevel } from "./ads-manager-model";

export type RulePreset = "pause_no_result" | "notify_no_result" | "notify_spend_today" | "pause_frequency";
export const rulePresets: Record<RulePreset, { label: string; hint: string; unit: "money" | "number"; defaultValue: number; levels: ManagerLevel[]; action: "PAUSE" | "NOTIFICATION" }> = {
  pause_no_result: { label: "Pausar o que gastou sem trazer resultado", hint: "Nos últimos 7 dias gastou mais que o valor e não teve nenhum resultado.", unit: "money", defaultValue: 30, levels: ["ad", "adset"], action: "PAUSE" },
  notify_no_result: { label: "Avisar quando gastar sem resultado", hint: "Mesmo critério, mas só avisa (a Meta manda a notificação para quem conectou a conta).", unit: "money", defaultValue: 30, levels: ["ad", "adset", "campaign"], action: "NOTIFICATION" },
  notify_spend_today: { label: "Avisar quando o gasto do dia passar do valor", hint: "Conta o gasto de hoje.", unit: "money", defaultValue: 100, levels: ["campaign", "adset"], action: "NOTIFICATION" },
  pause_frequency: { label: "Pausar quando as pessoas virem demais", hint: "Frequência dos últimos 7 dias acima do número (o mesmo anúncio repetido cansa).", unit: "number", defaultValue: 4, levels: ["ad", "adset"], action: "PAUSE" },
};
export const entityType: Record<ManagerLevel, "CAMPAIGN" | "ADSET" | "AD"> = { campaign: "CAMPAIGN", adset: "ADSET", ad: "AD" };
export type RuleInput = { preset: RulePreset; level: ManagerLevel; value: number };

const fail = (m: string): never => { throw Error(m); };
export function parseRuleInput(b: Record<string, unknown>): RuleInput {
  const preset = (Object.keys(rulePresets) as RulePreset[]).find(p => p === b.preset) ?? fail("Escolha uma regra.");
  const spec = rulePresets[preset];
  const level = spec.levels.find(l => l === b.level) ?? fail("Nível não aceito por esta regra.");
  const value = Number(b.value);
  if (!Number.isFinite(value) || value <= 0 || (spec.unit === "money" ? value > 100000 || Math.abs(value * 100 - Math.round(value * 100)) > 1e-6 : value > 50))
    fail(spec.unit === "money" ? "Informe um valor em reais entre R$ 0,01 e R$ 100.000,00." : "Informe um número entre 1 e 50.");
  return { preset, level, value };
}
/** The rule exactly as Meta expects it. Money goes in cents of the account currency (BRL). */
export function ruleSpec(input: RuleInput) {
  const spec = rulePresets[input.preset];
  const money = Math.round(input.value * 100);
  const filter = (field: string, value: unknown, operator = "EQUAL") => ({ field, value, operator });
  const filters = [filter("entity_type", entityType[input.level])];
  if (input.preset === "notify_spend_today") filters.push(filter("time_preset", "TODAY"), filter("spent", money, "GREATER_THAN"));
  else if (input.preset === "pause_frequency") filters.push(filter("time_preset", "LAST_7D"), filter("frequency", input.value, "GREATER_THAN"));
  else filters.push(filter("time_preset", "LAST_7D"), filter("spent", money, "GREATER_THAN"), filter("results", 1, "LESS_THAN"));
  return {
    evaluation_spec: { evaluation_type: "SCHEDULE", filters },
    execution_spec: { execution_type: spec.action },
    schedule_spec: { schedule_type: input.preset === "notify_spend_today" ? "HOURLY" : "DAILY" },
  };
}
export function ruleName(input: RuleInput) {
  const spec = rulePresets[input.preset];
  const amount = spec.unit === "money" ? input.value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : String(input.value);
  const level = { campaign: "campanhas", adset: "conjuntos", ad: "anúncios" }[input.level];
  return `ConnectyHub · ${spec.label} (${level}, ${amount})`.slice(0, 200);
}
/** Plain description of a rule read back from Meta (any rule, also those made in the Ads Manager). */
export function describeRule(evaluation: unknown, execution: unknown) {
  const filters = Array.isArray((evaluation as { filters?: unknown })?.filters) ? (evaluation as { filters: { field?: string; value?: unknown; operator?: string }[] }).filters : [];
  const parts = filters.filter(f => f.field !== "entity_type" && f.field !== "time_preset").map(f => {
    const op = f.operator === "GREATER_THAN" ? ">" : f.operator === "LESS_THAN" ? "<" : f.operator === "EQUAL" ? "=" : f.operator ?? "";
    const value = f.field === "spent" || f.field === "cost_per" || f.field === "cpa" ? (Number(f.value) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : String(f.value);
    const label = ({ spent: "gasto", results: "resultados", frequency: "frequência", cost_per: "custo por resultado", cpa: "custo por ação", cpc: "CPC", ctr: "CTR" } as Record<string, string>)[f.field ?? ""] ?? f.field;
    return `${label} ${op} ${value}`;
  });
  const period = filters.find(f => f.field === "time_preset")?.value;
  const type = String((execution as { execution_type?: string })?.execution_type ?? "");
  const action = ({ PAUSE: "pausar", UNPAUSE: "reativar", NOTIFICATION: "avisar", CHANGE_BUDGET: "mudar a verba", CHANGE_CAMPAIGN_BUDGET: "mudar a verba da campanha", CHANGE_BID: "mudar o lance" } as Record<string, string>)[type] ?? type.toLowerCase();
  const when = ({ TODAY: "hoje", LAST_7D: "últimos 7 dias", LAST_7_DAYS: "últimos 7 dias", LAST_3D: "últimos 3 dias", LAST_14D: "últimos 14 dias", LIFETIME: "todo o período" } as Record<string, string>)[String(period)] ?? String(period ?? "");
  return `${action[0]?.toUpperCase() ?? ""}${action.slice(1)} quando ${parts.join(" e ") || "a condição bater"}${when ? ` (${when})` : ""}.`;
}

export type StudyInput = { level: "campaign" | "adset"; ids: string[]; name: string; days: number };
export function parseStudyInput(b: Record<string, unknown>): StudyInput {
  const level = b.level === "campaign" || b.level === "adset" ? b.level : fail("O teste A/B compara campanhas ou conjuntos.");
  const ids = Array.isArray(b.ids) ? [...new Set(b.ids.map(String))] : [];
  if (ids.length < 2 || ids.length > 5 || ids.some(id => !/^\d{5,30}$/.test(id))) fail("Escolha de 2 a 5 itens para comparar.");
  const name = typeof b.name === "string" ? b.name.trim().slice(0, 100) : "";
  if (name.length < 2) fail("Dê um nome ao teste.");
  const days = Number(b.days);
  if (!Number.isInteger(days) || days < 3 || days > 30) fail("O teste dura de 3 a 30 dias.");
  if (b.confirmed !== true) fail("Confirme o teste.");
  return { level, ids, name, days };
}
/** Cells with equal shares of the audience (Meta needs at least 10% each and at most 100% in total). */
export function studyCells(input: StudyInput) {
  const share = Math.floor(100 / input.ids.length);
  return input.ids.map((id, i) => ({ name: `Versão ${String.fromCharCode(65 + i)}`, treatment_percentage: share, [input.level === "campaign" ? "campaigns" : "adsets"]: [id] }));
}

/** Attribution windows Meta accepts for website conversions (purchases, sign-ups) optimized by the Pixel. */
export const attributionChoices = {
  "7c1v": { label: "7 dias após o clique ou 1 dia após ver (padrão da Meta)", spec: [{ event_type: "CLICK_THROUGH", window_days: 7 }, { event_type: "VIEW_THROUGH", window_days: 1 }] },
  "7c": { label: "7 dias após o clique", spec: [{ event_type: "CLICK_THROUGH", window_days: 7 }] },
  "1c1v": { label: "1 dia após o clique ou 1 dia após ver", spec: [{ event_type: "CLICK_THROUGH", window_days: 1 }, { event_type: "VIEW_THROUGH", window_days: 1 }] },
  "1c": { label: "1 dia após o clique", spec: [{ event_type: "CLICK_THROUGH", window_days: 1 }] },
} as const;
export type Attribution = keyof typeof attributionChoices;
