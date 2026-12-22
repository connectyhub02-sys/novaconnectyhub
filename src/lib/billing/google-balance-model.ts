export const googleBalanceUrl = "https://aistudio.google.com/billing";
export type GoogleProbe = { status: "ok" | "depleted" | "unknown"; checkedAt: string };
export type GoogleBalance = {
  level: "ok" | "low" | "critical" | "depleted" | "not_informed";
  informedBrl: number | null; informedAt: string | null;
  spentBrl: number; remainingBrl: number | null; dailyBrl: number; daysLeft: number | null; probe: GoogleProbe | null;
};
export type GoogleSpend = { spent: number; last24h: number; last72h: number };

const brl = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Google has no documented balance endpoint: the balance is what the owner typed minus the recorded cost. */
export function estimateGoogleBalance(informed: { amount: number; at: string } | null, spend: GoogleSpend, probe: GoogleProbe | null): GoogleBalance {
  // The faster of the two paces, so a busy day is noticed on the same day.
  const dailyBrl = Math.max(spend.last24h, spend.last72h / 3, 0);
  const remainingBrl = informed ? Math.max(0, informed.amount - spend.spent) : null;
  const daysLeft = remainingBrl === null || dailyBrl < 0.01 ? null : remainingBrl / dailyBrl;
  const level = probe?.status === "depleted" ? "depleted"
    : remainingBrl === null ? "not_informed"
    : remainingBrl <= 0 || (daysLeft !== null && daysLeft < 1) ? "critical"
    : daysLeft !== null && daysLeft < 4 ? "low" : "ok";
  return { level, informedBrl: informed?.amount ?? null, informedAt: informed?.at ?? null, spentBrl: spend.spent, remainingBrl, dailyBrl, daysLeft, probe };
}

/** Only an explicit billing refusal counts as depleted; ordinary rate limits and outages do not. */
export function classifyGoogleProbe(status: number, body: string): GoogleProbe["status"] {
  if (status >= 200 && status < 300) return "ok";
  if ((status === 402 || status === 403 || status === 429) && /prepa(y|id|yment)|credits? (are|is) depleted|billing (account|is|has been).*(disabled|closed|inactive)/i.test(body)) return "depleted";
  return "unknown";
}

export function googleBalanceText(balance: GoogleBalance) {
  if (balance.level === "depleted") return "O Google recusou o uso da IA por falta de saldo. Atendimento com IA e criação de conteúdo podem estar parados.";
  if (balance.level === "not_informed") return "Informe o saldo que aparece no Google AI Studio para receber o aviso antes de acabar.";
  const left = `Saldo estimado: ${brl(balance.remainingBrl ?? 0)}.`;
  if (balance.level === "critical") return `${left} Pode acabar em menos de um dia no ritmo atual.`;
  if (balance.level === "low") return `${left} Dura cerca de ${Math.max(1, Math.floor(balance.daysLeft ?? 1))} dia(s) no ritmo atual.`;
  return left;
}
export function googleBalanceWhatsapp(balance: GoogleBalance, panelUrl: string) {
  return `⚠️ *Saldo do Google (IA) precisa de atenção*\n\n${googleBalanceText(balance)}\n\nConfira o saldo e o cartão no Google AI Studio:\n${googleBalanceUrl}\n\nDepois de recarregar, atualize o saldo no painel:\n${panelUrl}`;
}
