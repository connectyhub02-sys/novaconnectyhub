"use client";

import { useEffect, useState } from "react";
import { Link2, Power, ShieldCheck, Webhook } from "lucide-react";

type Capability = { id: string; label: string; supported: boolean; available: boolean; status: string; reason: string | null; next_action: string | null; endpoint: string | null; missing_permissions?: string[] };
type State = {
  admin: boolean;
  capabilities: Capability[];
  controls: { families: string[]; disabled_families: string[]; ads_daily_budget_cap_brl: number | null; note: string | null; global_enabled: boolean };
  operations: { id: string; family: string; operation: string; status: string; is_write: boolean; created_at: string }[];
  usage: Record<string, number>;
  sessions: { id: string; kind: string; status: string; opened_at: string | null; completed_at: string | null; expires_at: string; created_at: string }[];
  webhooks: { id: string; url: string; status: string }[];
  deliveries: { id: string; event_type: string; status: string; attempt_count: number; created_at: string }[];
};

const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50";
const secondary = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";
const field = "w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900";
const statusText: Record<string, string> = {
  available: "Liberado", meta_review_pending: "Aguardando a Meta", meta_not_requested: "Ainda não pedido à Meta", authorization_missing: "Falta autorização",
  asset_missing: "Falta escolher a conta", project_disabled: "Projeto pausado", admin_disabled: "Desligado pela administração", coming_soon: "Em breve",
};
const sessionText: Record<string, string> = { pending: "Aguardando", opened: "Aberto", completed: "Concluído", expired: "Expirado", cancelled: "Cancelado" };

export function MetaApiPanel({ admin, clientId }: { admin: boolean; clientId: string }) {
  const [state, setState] = useState<State | null>(null), [error, setError] = useState(""), [busy, setBusy] = useState(false), [version, setVersion] = useState(0);
  const [disabled, setDisabled] = useState<string[]>([]), [cap, setCap] = useState(""), [note, setNote] = useState(""), [url, setUrl] = useState(""), [secret, setSecret] = useState("");
  const endpoint = `/api/dashboard/official-api/meta?client_id=${encodeURIComponent(clientId)}${admin ? "&admin=1" : ""}`;

  useEffect(() => {
    let alive = true;
    fetch(endpoint).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (!alive) return;
      setState(data); setError("");
      setDisabled(data.controls.disabled_families); setCap(data.controls.ads_daily_budget_cap_brl === null ? "" : String(data.controls.ads_daily_budget_cap_brl)); setNote(data.controls.note ?? "");
    }).catch((e: Error) => { if (alive) setError(e.message); });
    return () => { alive = false; };
  }, [endpoint, version]);

  async function act(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true); setError("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (data.secret) setSecret(data.secret);
      if (data.warning) setError(data.warning);
      setVersion((value) => value + 1);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  if (!state) return <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">{error ? <p role="alert" className="text-red-700">{error}</p> : "Carregando recursos Meta…"}</section>;
  const labels = new Map(state.capabilities.map((item) => [item.id, item.label]));

  return (
    <div className="space-y-5">
      {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {!state.controls.global_enabled && <p role="status" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">A API Meta está desligada para todos os clientes no momento.</p>}

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck size={18} className="text-blue-600" />O que este projeto pode usar da Meta</h2>
        <p className="text-sm text-slate-600">Cada área mostra se já funciona pela API e, quando não, o próximo passo. Consulte o mesmo mapa em GET /api/v1/meta/capabilities.</p>
        <ul className="divide-y divide-slate-100">
          {state.capabilities.map((item) => (
            <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-slate-900">{item.label}</p>
                {item.endpoint && <code className="text-xs text-slate-500">{item.endpoint}</code>}
                {!item.available && (item.reason || item.next_action) && <p className="mt-1 text-xs text-slate-600">{[item.reason, item.next_action].filter(Boolean).join(" ")}{item.missing_permissions?.length ? ` (${item.missing_permissions.join(", ")})` : ""}</p>}
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${item.available ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600"}`}>{statusText[item.status] ?? item.status}{state.usage[item.id] ? ` · ${state.usage[item.id]} op.` : ""}</span>
            </li>
          ))}
        </ul>
      </section>

      {admin && (
        <section className="space-y-4 rounded-2xl border border-blue-200 bg-white p-5">
          <h2 className="flex items-center gap-2 font-semibold"><Power size={18} className="text-blue-600" />Controle da administração</h2>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span>Chave geral da API Meta (todos os clientes):</span>
            <button disabled={busy} className={state.controls.global_enabled ? secondary : button} onClick={() => { if (!state.controls.global_enabled || window.confirm("Desligar a API Meta para todos os clientes?")) void act("global", { enabled: !state.controls.global_enabled }); }}>{state.controls.global_enabled ? "Desligar para todos" : "Religar para todos"}</button>
          </div>
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-semibold">Áreas liberadas para este projeto</legend>
            {state.controls.families.map((family) => (
              <label key={family} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!disabled.includes(family)} onChange={(e) => setDisabled((list) => e.target.checked ? list.filter((item) => item !== family) : [...list, family])} />
                {labels.get(family) ?? family}
              </label>
            ))}
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Teto de orçamento diário de anúncios (R$)
              <input className={`${field} mt-1`} inputMode="decimal" placeholder="Vazio: não pode ativar nem mudar orçamento" value={cap} onChange={(e) => setCap(e.target.value)} />
            </label>
            <label className="text-sm">Observação interna
              <input className={`${field} mt-1`} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
          </div>
          <button disabled={busy} className={button} onClick={() => void act("configure", { disabled_families: disabled, ads_daily_budget_cap_brl: cap.trim() ? Number(cap.replace(",", ".")) : null, note })}>Salvar controle</button>
        </section>
      )}

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-2 font-semibold"><Webhook size={18} className="text-blue-600" />Eventos da Meta no seu sistema</h2>
        <p className="text-sm text-slate-600">Receba mensagens do Messenger e do Instagram, comentários, leads de anúncios e o resultado das publicações: meta.message.received, meta.comment.received, meta.lead.received, meta.publish.published e meta.publish.failed.</p>
        {state.webhooks.map((hook) => <p key={hook.id} className="break-all text-sm"><span className="font-medium">{hook.status === "active" ? "Ativo" : hook.status}</span> · {hook.url}</p>)}
        <div className="flex flex-wrap gap-2">
          <input className={`${field} min-w-0 flex-1`} placeholder="https://seu-sistema.com/webhooks/meta" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button disabled={busy || !url.startsWith("https://")} className={button} onClick={() => void act("create_webhook", { url })}>Cadastrar webhook</button>
        </div>
        {secret && <p role="status" className="break-all rounded-xl bg-blue-50 p-3 text-sm text-blue-900">Segredo de assinatura (aparece só agora): <code>{secret}</code></p>}
        {state.deliveries.length > 0 && <p className="text-xs text-slate-500">Últimos eventos: {state.deliveries.slice(0, 5).map((row) => `${row.event_type} · ${row.status === "delivered" ? "entregue" : row.status === "failed" ? "falhou" : "na fila"}`).join(" · ")}</p>}
      </section>

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="flex items-center gap-2 font-semibold"><Link2 size={18} className="text-blue-600" />Links de conexão</h2>
        <p className="text-sm text-slate-600">Criados pela API (POST /api/v1/meta/onboarding-sessions). A empresa abre o link, entra na conta e conecta o Facebook, o Instagram, os anúncios ou o número do WhatsApp.</p>
        {state.sessions.length === 0 ? <p className="text-sm text-slate-500">Nenhum link criado.</p> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {state.sessions.map((session) => (
              <li key={session.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{session.kind === "whatsapp" ? "WhatsApp" : "Facebook, Instagram e anúncios"} · {new Date(session.created_at).toLocaleString("pt-BR")}</span>
                <span className="flex items-center gap-2">
                  <span className={session.status === "completed" ? "text-green-700" : "text-slate-600"}>{sessionText[session.status] ?? session.status}</span>
                  {["pending", "opened"].includes(session.status) && <button disabled={busy} className="text-xs text-blue-700 underline" onClick={() => void act("cancel_session", { session_id: session.id })}>Cancelar</button>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Últimas operações Meta</h2>
        {state.operations.length === 0 ? <p className="text-sm text-slate-500">Nenhuma operação ainda.</p> : (
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-slate-500"><tr><th className="py-1">Operação</th><th>Tipo</th><th>Situação</th><th>Quando</th></tr></thead>
            <tbody>{state.operations.slice(0, 50).map((row) => (
              <tr key={row.id} className="border-t border-slate-100">
                <td className="py-2"><code className="text-xs">{row.operation}</code></td>
                <td>{row.is_write ? "Escrita" : "Leitura"}</td>
                <td className={row.status === "succeeded" ? "text-green-700" : row.status === "failed" ? "text-red-700" : "text-slate-600"}>{row.status === "succeeded" ? "Concluída" : row.status === "failed" ? "Falhou" : row.status === "uncertain" ? "Incerta" : "Em andamento"}</td>
                <td className="text-slate-500">{new Date(row.created_at).toLocaleString("pt-BR")}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </div>
  );
}
