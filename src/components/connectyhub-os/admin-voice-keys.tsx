'use client';
import {useState} from 'react';
import Link from 'next/link';
import {KeyRound,Plus} from 'lucide-react';
import {VoiceDeveloperTools} from './voice-developer-tools';
type Project = { id: string; name: string; status: string; monthly_credit_limit: number | null; mcp_enabled:boolean; webhook_url?: string | null; voice_api_keys: { id: string; name: string; key_prefix: string; status: string }[] };
const statusLabels: Record<string, string> = { completed: "Concluído", failed: "Não concluído", reserved: "Em andamento", processing: "Em andamento", uncertain: "Em conferência", ready: "Pronta", active: "Ativo", paused: "Pausado" };
const number = (value: unknown, digits = 2) => Number(value ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: digits });
const field = "min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:outline-2 focus:outline-slate-900";
const primary = "ch-action inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-40";
const secondary = "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40";
const card = "min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

async function read(response: Response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error?.message ?? "Não foi possível concluir.");
  return data;
}

export function AdminVoiceKeys({ projects, onChanged, endpoint }: { endpoint:string; projects: Project[]; onChanged: () => Promise<void> }) {
  const [name, setName] = useState("");
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function manage(body: Record<string, unknown>) {
    setBusy(true); setMessage("");
    try {
      const result = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(read);
      if (result.secret) setSecret(result.secret);
      await onChanged();
    } catch (error) { setMessage((error as Error).message); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-5">
      <section className={card}>
        <h2 className="text-base font-bold">Comece em um minuto</h2>
        <ol className="mt-3 space-y-1 text-sm text-slate-600"><li>1. Crie uma chave no projeto abaixo (ela aparece uma única vez).</li><li>2. Liste as vozes e gere o áudio com a chave.</li><li>3. O consumo sai dos mesmos créditos da sua conta.</li></ol>
        <pre className="mt-4 overflow-x-auto rounded-xl bg-slate-900 p-4 text-xs leading-6 text-slate-100">{'curl https://www.connectyhub.com.br/api/v1/voice/voices \\\n  -H "Authorization: Bearer $CONNECTYHUB_VOICE_KEY"'}</pre>
        <Link href="/admin/documentacao#voz" className="mt-3 inline-block text-sm font-medium text-slate-900 underline">Documentação completa, com exemplos →</Link>
      </section>
      {secret && <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4"><p className="text-sm font-medium">Guarde esta chave. Ela não será exibida novamente.</p><code className="mt-2 block break-all text-sm">{secret}</code><div className="mt-3 flex gap-2"><button type="button" className={secondary} onClick={() => void navigator.clipboard.writeText(secret)}>Copiar</button><button type="button" className={secondary} onClick={() => setSecret("")}>Ocultar</button></div></div>}
      {message && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{message}</p>}
      {projects.map(project => (
        <article key={project.id} className={card}>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="mr-auto min-w-0 break-words text-base font-bold">{project.name}</h3>
            <button type="button" aria-pressed={project.mcp_enabled} className={secondary} disabled={busy} onClick={()=>{if(window.confirm((project.mcp_enabled?'Desativar':'Ativar')+' o MCP de Voz em '+project.name+'? A API REST continuará disponível.')) void manage({action:'set_mcp',project_id:project.id,enabled:!project.mcp_enabled});}}>MCP de Voz · {project.mcp_enabled?'Ativo':'Desativado'}</button>
            <span className="text-xs text-slate-500">{statusLabels[project.status] ?? project.status} · {project.monthly_credit_limit ? `limite ${number(project.monthly_credit_limit, 0)} créditos/mês` : "sem limite próprio"}</span>
            <button type="button" className={secondary} disabled={busy} onClick={() => void manage({ action: "create_key", project_id: project.id, name: "Chave de Voz" })}><KeyRound size={13} />Nova chave</button>
            <button type="button" className={secondary} disabled={busy} onClick={() => { const raw = window.prompt("Limite mensal em créditos (vazio = sem limite)", project.monthly_credit_limit?.toString() ?? ""); if (raw !== null) void manage({ action: "update_project", project_id: project.id, status: project.status, monthly_credit_limit: raw.trim() ? Number(raw) : null }); }}>Definir limite</button>
            <button type="button" className={secondary} disabled={busy} onClick={() => void manage({ action: "update_project", project_id: project.id, status: project.status === "active" ? "paused" : "active", monthly_credit_limit: project.monthly_credit_limit })}>{project.status === "active" ? "Pausar" : "Ativar"}</button>
          </div>
          <code className="mt-1 block break-all text-xs text-slate-400">{project.id}</code>
          {project.voice_api_keys.map(key => (
            <div key={key.id} className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3 text-sm">
              <span>{key.name}</span><code>{key.key_prefix}…</code><span className="text-slate-500">{key.status === "active" ? "Ativa" : "Revogada"}</span>
              {key.status === "active" && <button type="button" className="ml-auto text-sm font-semibold text-rose-700" disabled={busy} onClick={() => { if (window.confirm("Revogar esta chave?")) void manage({ action: "revoke_key", project_id: project.id, key_id: key.id }); }}>Revogar</button>}
            </div>
          ))}
          <VoiceDeveloperTools endpoint={endpoint} project={project} onChanged={() => { void onChanged(); }} />
        </article>
      ))}
      <section className={card}>
        <h2 className="text-base font-bold">Novo projeto</h2>
        <p className="mt-1 text-sm text-slate-500">Use projetos para separar aplicativos: cada um tem suas chaves, vozes clonadas e recibos.</p>
        <div className="mt-3 flex flex-wrap gap-2"><input aria-label="Nome do novo projeto" maxLength={100} className={`${field} flex-1`} placeholder="Nome do projeto" value={name} onChange={event => setName(event.target.value)} /><button type="button" className={primary} disabled={busy || !name.trim()} onClick={() => { void manage({ action: "create_project", name }); setName(""); }}><Plus size={16} />Criar projeto</button></div>
      </section>
    </div>
  );
}
