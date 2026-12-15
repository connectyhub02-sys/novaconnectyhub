"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { McpAdminState } from "@/lib/connectyhub-api/mcp-control";
import { DataTable, Panel, StatusBadge } from "./panel-primitives";
import { uiPrimaryButton, uiSecondaryButton } from "./ui-kit";

const toolLabels: Record<string, string> = {
  list_instances: "Listar números",
  list_chats: "Listar conversas",
  list_messages: "Ler mensagens",
  list_contacts: "Listar contatos",
  list_products: "Listar produtos",
  check_number_limits: "Conferir limites",
  send_text: "Enviar texto",
};

function when(value: string | null) {
  if (!value) return "Nunca";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

/** Admin control of the ConnectyHub MCP (WhatsApp): switch, per-client block and every call. */
export function McpAdminPanel({ mcp }: { mcp: McpAdminState | null }) {
  const router = useRouter();
  const [running, setRunning] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string } | null>(null);
  const [filter, setFilter] = useState("");
  const clients = useMemo(() => {
    const term = filter.trim().toLowerCase();
    return (mcp?.clients ?? []).filter((item) => !term || item.name.toLowerCase().includes(term));
  }, [mcp, filter]);

  async function run(key: string, payload: Record<string, unknown>, done: string) {
    setRunning(key);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/connectyhub-api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json().catch(() => null) as { ok?: boolean; error?: { message?: string } } | null;
      if (!response.ok || !data?.ok) throw new Error(data?.error?.message ?? "Ação não concluída.");
      setMessage({ tone: "success", text: done });
      router.refresh();
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Erro inesperado." });
    } finally {
      setRunning(null);
    }
  }

  if (!mcp) {
    return <Panel title="MCP do WhatsApp"><p className="text-sm text-slate-500">Não foi possível carregar o MCP agora. Atualize a página.</p></Panel>;
  }

  return (
    <div className="grid gap-5">
      <Panel title="MCP do WhatsApp" eyebrow="IA conectada aos números">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge status={mcp.enabled ? "online" : "warning"} label={mcp.enabled ? "Ligado para todos" : "Desligado para todos"} />
              {!mcp.available && <span className="text-xs text-amber-600">Registro de uso ainda não disponível no servidor.</span>}
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Clientes conectam o Claude, o Cursor e outras IAs em <code>/api/mcp</code> com a chave da API. O que a IA pode fazer
              segue o nível da chave. Desligar aqui bloqueia o MCP sem mexer na API.
            </p>
          </div>
          <button type="button" className={mcp.enabled ? uiSecondaryButton : uiPrimaryButton} disabled={running !== null}
            onClick={() => run("global", { action: "mcp_set_enabled", enabled: !mcp.enabled }, mcp.enabled ? "MCP desligado para todos." : "MCP ligado para todos.")}>
            {running === "global" ? "Salvando..." : mcp.enabled ? "Desligar para todos" : "Ligar para todos"}
          </button>
        </div>
        {message && <p className={message.tone === "error" ? "mt-3 text-sm text-rose-600" : "mt-3 text-sm text-emerald-600"}>{message.text}</p>}
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          {[
            ["Chamadas em 24 h", mcp.totals.calls24h],
            ["Chamadas em 30 dias", mcp.totals.calls30d],
            ["Com erro em 30 dias", mcp.totals.errors30d],
            ["Clientes usando", mcp.totals.clients30d],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl p-3" style={{ background: "var(--ch-surface-2)", border: "1px solid var(--ch-border)" }}>
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-1 text-2xl font-bold text-slate-800">{value}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Clientes" eyebrow="uso nos últimos 30 dias">
        <input className="mb-3 h-9 w-full max-w-sm rounded-xl border border-slate-300 bg-transparent px-3 text-sm outline-none focus:border-blue-500"
          placeholder="Buscar cliente" value={filter} onChange={(event) => setFilter(event.target.value)} />
        {clients.length ? (
          <DataTable
            columns={["Cliente", "Chamadas", "Envios", "Erros", "Último uso", "MCP"]}
            rows={clients.map((item) => [
              <span key="name" className="font-medium">{item.name}</span>,
              <span key="calls">{item.calls30d}</span>,
              <span key="sends">{item.sends30d}</span>,
              <span key="errors">{item.errors30d}</span>,
              <span key="last">{when(item.lastAt)}</span>,
              <button key="toggle" type="button" disabled={running !== null} className={item.disabled ? uiPrimaryButton : uiSecondaryButton}
                onClick={() => run(item.clientId, { action: "mcp_set_client", clientId: item.clientId, enabled: item.disabled }, item.disabled ? `MCP liberado para ${item.name}.` : `MCP bloqueado para ${item.name}.`)}>
                {running === item.clientId ? "Salvando..." : item.disabled ? "Liberar" : "Bloquear"}
              </button>,
            ])}
          />
        ) : (
          <p className="text-sm text-slate-500">Nenhum cliente usou o MCP nos últimos 30 dias. Quem usar aparece aqui, com a opção de bloquear.</p>
        )}
      </Panel>

      <Panel title="Últimas chamadas" eyebrow="o que entrou pelo MCP">
        {mcp.recent.length ? (
          <DataTable
            columns={["Quando", "Cliente", "Ação", "Resultado", "Tempo"]}
            rows={mcp.recent.map((call) => [
              <span key="at">{when(call.createdAt)}</span>,
              <span key="client">{call.clientName}</span>,
              <span key="tool">{call.tool ? toolLabels[call.tool] ?? call.tool : call.method === "initialize" ? "Conectou" : "Listou ferramentas"}</span>,
              call.ok
                ? <StatusBadge key="ok" status="online" label="Certo" />
                : <span key="err" className="text-sm text-rose-600" title={call.error ?? ""}>{(call.error ?? "Erro").slice(0, 80)}</span>,
              <span key="ms">{call.durationMs !== null ? `${call.durationMs} ms` : "-"}</span>,
            ])}
          />
        ) : (
          <p className="text-sm text-slate-500">Nenhuma chamada registrada ainda.</p>
        )}
      </Panel>
    </div>
  );
}
