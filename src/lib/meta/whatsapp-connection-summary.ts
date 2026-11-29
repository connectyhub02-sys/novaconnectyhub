export type OfficialConnectionSummary = {
  status: string;
  tone: "ok" | "attention" | "idle";
  account: string | null;
};

type Connection = {
  status: string;
  coexistence: boolean | null;
  webhook_subscribed: boolean;
  display_phone: string | null;
  verified_name: string | null;
};

export function summarizeOfficialConnections(rows: Connection[] | null): OfficialConnectionSummary {
  // A failed read must never be presented as a disconnected number.
  if (rows === null) return { status: "Consulta indisponível", tone: "attention", account: null };
  const connected = rows.filter(row => row.status === "connected");
  if (!connected.length) return { status: "Não conectada", tone: "idle", account: null };
  const pending = connected.some(row => !row.webhook_subscribed);
  const coexistence = connected.filter(row => row.coexistence === true).length;
  const mode = coexistence === connected.length ? "Coexistência" : coexistence === 0 ? "Cloud API" : "Coexistência e Cloud API";
  return {
    status: `${connected.length === 1 ? "Conectada" : `${connected.length} números conectados`} · ${mode}${pending ? " · Configuração pendente" : ""}`,
    tone: pending ? "attention" : "ok",
    account: connected.length === 1
      ? [connected[0].verified_name, connected[0].display_phone].filter(Boolean).join(" · ") || null
      : `${coexistence} em coexistência · ${connected.length - coexistence} na Cloud API`,
  };
}
