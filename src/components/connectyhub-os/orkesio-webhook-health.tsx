import { RefreshCw } from "lucide-react";
import type { OrkesioWebhookHealthRow } from "@/lib/orkesio/webhook-health";
import { checkOrkesioWebhooksNow } from "@/lib/orkesio/webhook-health-actions";
import { StatusChip } from "./ui-kit";

const dateTime = (value: string | null) => value
  ? new Date(value).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })
  : "—";

const healthLabel: Record<string, { tone: "ok" | "warn" | "error" | "idle"; label: string }> = {
  ok: { tone: "ok", label: "Saudável" },
  slow: { tone: "warn", label: "Lento" },
  very_slow: { tone: "warn", label: "Muito lento" },
  failing: { tone: "error", label: "Falhando" },
  disabled: { tone: "error", label: "Desligado" },
  unknown: { tone: "idle", label: "Sem dados ainda" },
};

function inboxAlert(row: OrkesioWebhookHealthRow) {
  const reason = row.inboxStatus?.reason;
  if (reason === "banned") {
    return row.inboxStatus?.bannedUntil ? `Banido até ${dateTime(row.inboxStatus.bannedUntil)}` : "Banido pelo WhatsApp";
  }
  if (reason === "logged_out") return "Saiu do aparelho: precisa de QR code";
  if (reason === "plan_limit") return "Hibernado: limite do plano";
  return null;
}

/** Signed Orkesio webhook per number: health, last event and ban reason. */
export function OrkesioWebhookHealth({ rows }: { rows: OrkesioWebhookHealthRow[] }) {
  const covered = rows.filter((row) => row.connected && row.hasSignedWebhook).length;
  const connected = rows.filter((row) => row.connected).length;
  return (
    <section className="mx-auto mt-6 w-full max-w-7xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-labelledby="orkesio-webhook-health">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">Orkesio</p>
          <h2 id="orkesio-webhook-health" className="mt-1 text-lg font-bold text-slate-900">Webhook assinado dos números</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
            Segundo canal de eventos, com assinatura e novas tentativas. Se uma mensagem não chegar pelo webhook antigo,
            a ConnectyHub recupera a conversa sozinha. {covered} de {connected} números conectados já estão cobertos.
          </p>
        </div>
        <form action={checkOrkesioWebhooksNow}>
          <button type="submit" className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700">
            <RefreshCw size={16} aria-hidden="true" /> Verificar agora
          </button>
        </form>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="py-2 pr-3 font-semibold">Número</th>
              <th className="py-2 pr-3 font-semibold">Webhook</th>
              <th className="py-2 pr-3 font-semibold">Último evento</th>
              <th className="py-2 pr-3 font-semibold">Eventos</th>
              <th className="py-2 pr-3 font-semibold">Assinaturas recusadas</th>
              <th className="py-2 font-semibold">Situação do número</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => {
              const health = row.hasSignedWebhook ? healthLabel[row.healthStatus ?? "unknown"] ?? healthLabel.unknown : null;
              const alert = inboxAlert(row);
              return (
                <tr key={row.instanceId}>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-slate-900">{row.name}</p>
                    <p className="text-xs text-slate-500">{row.phone ?? "sem telefone"}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    {health ? <StatusChip tone={health.tone}>{health.label}</StatusChip> : <StatusChip tone="idle">{row.connected ? "Aguardando criação" : "Número desconectado"}</StatusChip>}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">{dateTime(row.lastEventAt)}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{row.eventsReceived.toLocaleString("pt-BR")}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{row.signatureFailures}</td>
                  <td className="py-2.5">{alert ? <StatusChip tone="error">{alert}</StatusChip> : <StatusChip tone={row.connected ? "ok" : "warn"}>{row.connected ? "Conectado" : "Desconectado"}</StatusChip>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
