"use client";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import type { CommentAutomation, SocialAutomationsConfig } from "@/lib/meta/comment-automations";

/**
 * Automatic reply to comments on one ad. It is a normal comment automation of the chosen agent, limited to the
 * publication of this ad (the same rules the Instagram and Facebook automations use), so the agent's other rules stay.
 */
type Agent = { id: string; companyId: string; name: string };
const ruleId = (postId: string) => `ad-${postId.replace(/[^0-9_]/g, "").slice(0, 70)}`;

export function AdAutoReply({ companyId, postId, network, adName }: { companyId?: string; postId: string; network: "facebook" | "instagram"; adName: string }) {
  const [agents, setAgents] = useState<Agent[] | null>(null), [agentId, setAgentId] = useState("");
  const [config, setConfig] = useState<SocialAutomationsConfig | null>(null), [rule, setRule] = useState<CommentAutomation | null>(null);
  const [error, setError] = useState(""), [notice, setNotice] = useState(""), [busy, setBusy] = useState(false);
  const q = (agent: string) => `/api/dashboard/social-automations?${new URLSearchParams({ agentId: agent, ...(companyId ? { companyId } : {}) })}`;
  useEffect(() => {
    fetch("/api/dashboard/agents", { cache: "no-store" }).then(r => r.json()).then(d => {
      const list = ((d.agents ?? []) as Agent[]).filter(a => !companyId || a.companyId === companyId);
      setAgents(list); if (list[0]) setAgentId(list[0].id);
    }).catch(() => setError("Não foi possível listar os agentes."));
  }, [companyId]);
  useEffect(() => {
    if (!agentId) return;
    let live = true;
    fetch(q(agentId), { cache: "no-store" }).then(async r => { const d = await r.json(); if (!r.ok) throw Error(d.error); return d; }).then(d => {
      if (!live) return;
      const cfg = d.config as SocialAutomationsConfig; setConfig(cfg);
      setRule(cfg.rules.find(x => x.postIds.includes(postId)) ?? { id: ruleId(postId), name: `Anúncio: ${adName}`.slice(0, 80), enabled: true, platform: network, trigger: "any_comment", keywords: [], offer: "", postIds: [postId],
        action: "private_message", text: "Oi! Vi seu comentário no nosso anúncio. Te mandei os detalhes por aqui 😊", buttonTitle: "", buttonUrl: "", continueWithAgent: true, requireApproval: false, publicReply: false, publicText: "" });
      setError("");
    }).catch(e => { if (live) setError(e instanceof Error ? e.message : "Falha ao carregar."); });
    return () => { live = false; };
    // q depends only on agentId and companyId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId, postId, network, adName, companyId]);
  async function save(next: CommentAutomation) {
    if (!config) return;
    setBusy(true); setNotice(""); setError("");
    try {
      const rules = config.rules.some(x => x.id === next.id) ? config.rules.map(x => x.id === next.id ? next : x) : [...config.rules, next];
      const r = await fetch(q(agentId), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ config: { ...config, rules } }) });
      const d = await r.json(); if (!r.ok) throw Error(d.error);
      setConfig(d.config); setRule(next); setNotice(next.enabled ? "Resposta automática ligada para este anúncio." : "Resposta automática desligada. A regra fica guardada.");
    } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); } finally { setBusy(false); }
  }
  if (agents && !agents.length) return <p className="p-4 text-sm text-slate-600">Crie um agente em Agentes para responder os comentários automaticamente.</p>;
  const field = "w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm";
  return <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
    <p className="text-xs text-slate-500">Quando alguém comentar na publicação deste anúncio no {network === "instagram" ? "Instagram" : "Facebook"}, o agente responde sozinho. É a mesma automação de comentários do agente, só que valendo apenas para este anúncio.</p>
    {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-rose-700">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">{notice}</p>}
    {!agents || (!rule && !error) ? <p className="flex items-center gap-2 text-slate-500"><Loader2 size={14} className="animate-spin"/>Carregando…</p> : rule && <>
      <label className="block"><span className="mb-1 block text-xs font-medium text-slate-700">Agente que responde</span>
        <select value={agentId} onChange={e => setAgentId(e.target.value)} className={field}>{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      <fieldset><legend className="mb-1 text-xs font-medium text-slate-700">Responder quando</legend>
        <div className="flex gap-2">{([["any_comment", "Qualquer comentário"], ["keyword", "Pedir algo"]] as const).map(([v, l]) =>
          <button key={v} type="button" onClick={() => setRule({ ...rule, trigger: v })} className={`rounded-lg border px-3 py-1.5 text-xs ${rule.trigger === v ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-300 text-slate-700"}`}>{l}</button>)}</div>
        {rule.trigger === "keyword" && <input value={rule.keywords.join(", ")} onChange={e => setRule({ ...rule, keywords: e.target.value.split(",").map(x => x.trim()).filter(Boolean).slice(0, 20) })} placeholder="preço, valor, quero, info" className={`${field} mt-2`}/>}
        {rule.trigger === "keyword" && <p className="mt-1 text-xs text-slate-500">Escreva exemplos do pedido. O agente entende o mesmo pedido com outras palavras, e cada leitura usa créditos.</p>}
      </fieldset>
      <fieldset><legend className="mb-1 text-xs font-medium text-slate-700">Como responder</legend>
        <div className="flex gap-2">{([["private_message", "Mensagem no privado"], ["public_ai", "Resposta pública com IA"]] as const).map(([v, l]) =>
          <button key={v} type="button" onClick={() => setRule({ ...rule, action: v })} className={`rounded-lg border px-3 py-1.5 text-xs ${rule.action === v ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-300 text-slate-700"}`}>{l}</button>)}</div></fieldset>
      <label className="block"><span className="mb-1 block text-xs font-medium text-slate-700">{rule.action === "private_message" ? "Mensagem enviada no privado" : "Orientação para a resposta pública"}</span>
        <textarea rows={3} maxLength={1000} value={rule.text} onChange={e => setRule({ ...rule, text: e.target.value })} className={field}/></label>
      {rule.action === "private_message" && <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={rule.continueWithAgent} onChange={e => setRule({ ...rule, continueWithAgent: e.target.checked })}/>O agente continua a conversa no privado</label>}
      <label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={rule.requireApproval} onChange={e => setRule({ ...rule, requireApproval: e.target.checked })}/>Eu aprovo cada resposta antes de enviar</label>
      <div className="flex gap-2 pt-1">
        <button type="button" disabled={busy || rule.text.trim().length < 3} onClick={() => void save({ ...rule, enabled: true })} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">{busy && <Loader2 size={13} className="animate-spin"/>}{config?.rules.some(x => x.id === rule.id && x.enabled) ? "Salvar alterações" : "Ligar resposta automática"}</button>
        {config?.rules.some(x => x.id === rule.id && x.enabled) && <button type="button" disabled={busy} onClick={() => void save({ ...rule, enabled: false })} className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-700">Desligar</button>}
      </div>
      <p className="text-[11px] text-slate-500">Precisa da conta do {network === "instagram" ? "Instagram" : "Facebook"} conectada com permissão de comentários. A Meta pode atrasar alguns minutos para avisar de comentários em anúncios.</p>
    </>}
  </div>;
}
