'use client';
import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import type { AgentChannelAvailability } from '@/lib/agents/channel-availability';
import type { AgentChannelConfig } from '@/lib/agents/multichannel';
import type { SocialFollowUp } from '@/lib/meta/comment-automations';
import { SocialBrandMark } from './social-brand-marks';

const input = 'mt-1 h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal', label = 'block text-[13px] font-medium', check = 'flex items-start gap-2 text-[13px]', box = 'mt-0.5 size-4 shrink-0';
const places = [['both', 'Os dois'], ['instagram', 'Instagram'], ['facebook', 'Messenger']] as const;
type Loaded = { agentId: string; followUp: SocialFollowUp; availability: AgentChannelAvailability; channels: AgentChannelConfig };

/** One message to who stopped answering in the Direct or in Messenger, inside the time the network allows. */
export function DirectFollowUp({ companyId, agents, canManage }: { companyId: string; agents: { id: string; name: string }[]; canManage: boolean }) {
  const [agentId, setAgentId] = useState(agents[0]?.id ?? ''), [data, setData] = useState<Loaded | null>(null), [draft, setDraft] = useState<SocialFollowUp | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState(false);
  const endpoint = `/api/dashboard/social-automations?companyId=${encodeURIComponent(companyId)}&agentId=${encodeURIComponent(agentId)}`;
  useEffect(() => {
    if (!agentId) return;
    const c = new AbortController();
    fetch(endpoint, { cache: 'no-store', signal: c.signal }).then(async r => { const b = await r.json(); if (!r.ok) throw Error(b.error); setData({ agentId, followUp: b.config.followUp, availability: b.availability, channels: b.channelConfig }); setDraft(b.config.followUp); setError(''); })
      .catch(e => { if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Não foi possível abrir o Direct.'); });
    return () => c.abort();
  }, [agentId, endpoint]);
  if (!agents.length) return <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">Ative um agente em Agentes para usar o Direct.</p>;
  const ready = data?.agentId === agentId && draft ? draft : null, change = (patch: Partial<SocialFollowUp>) => { setDraft(v => v && { ...v, ...patch }); setSaved(false); };
  const missing = ready && data ? (['instagram_direct', 'facebook_messenger'] as const).filter(ch => (ready.platform === 'both' || ch.startsWith(ready.platform)) && (!data.availability[ch].available || !data.channels.channels[ch].enabled)) : [];
  const save = async () => {
    setBusy(true); setError('');
    try { const r = await fetch(endpoint, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ followUp: draft }) }), b = await r.json(); if (!r.ok) throw Error(b.error); setData(v => v && { ...v, followUp: b.config.followUp }); setDraft(b.config.followUp); setSaved(true); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível salvar.'); } finally { setBusy(false); }
  };
  return <div className="space-y-3">
    <p className="text-[13px] text-slate-600">Se a pessoa parar de responder no Direct ou no Messenger, o agente retoma a conversa uma vez.</p>
    {error && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{error}</p>}
    {!ready ? !error && <p role="status" className="py-6 text-center text-sm text-slate-500">Abrindo…</p> : <fieldset disabled={!canManage || busy} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
      <label className="flex items-center justify-between gap-3 font-medium"><span className="flex items-center gap-2"><SocialBrandMark brand="instagram" size={20}/><SocialBrandMark brand="facebook" size={20}/>Retomar conversas paradas</span><input type="checkbox" role="switch" className="size-5" checked={ready.enabled} disabled={!ready.enabled && missing.length > 0} onChange={e => change({ enabled: e.target.checked })}/></label>
      {missing.length > 0 && <p className="rounded-lg bg-amber-50 p-2.5 text-[13px] text-amber-900">Para ligar, escolha {missing.map(m => m === 'instagram_direct' ? 'o Direct do Instagram' : 'o Messenger').join(' e ')} nos canais deste agente, em Agentes.</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        {agents.length > 1 && <label className={label}>Agente<select className={input} value={agentId} onChange={e => { setAgentId(e.target.value); setSaved(false); }}>{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}
        <label className={label}>Onde<select className={input} value={ready.platform} onChange={e => change({ platform: e.target.value as SocialFollowUp['platform'], enabled: false })}>{places.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label className={label}>Depois de quantos minutos<input type="number" min={15} max={1200} className={input} value={ready.delayMinutes} onChange={e => change({ delayMinutes: Number(e.target.value) })}/></label>
      </div>
      <label className={label}>Orientação para o agente<textarea rows={2} maxLength={800} className={`${input} h-auto py-2`} value={ready.instruction} onChange={e => change({ instruction: e.target.value })}/></label>
      <label className={check}><input type="checkbox" className={box} checked={ready.requireApproval} onChange={e => change({ requireApproval: e.target.checked })}/>Quero conferir antes de enviar</label>
      <p className="text-xs text-slate-500">Só vale para quem escreveu primeiro, até 23 horas depois da última mensagem da pessoa. Se ela responder ou alguém da equipe assumir, a retomada é cancelada.</p>
      {canManage && <div className="flex items-center gap-2"><button type="button" onClick={() => void save()} disabled={JSON.stringify(draft) === JSON.stringify(data?.followUp)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[13px] font-medium text-white hover:bg-blue-700 disabled:opacity-50">{busy ? <Loader2 size={14} className="animate-spin"/> : <Check size={15}/>}Salvar</button>{saved && <span role="status" className="text-[13px] text-emerald-700">Salvo.</span>}</div>}
    </fieldset>}
  </div>;
}
