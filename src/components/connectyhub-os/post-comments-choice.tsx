'use client';
import { useEffect, useRef, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { commentNetworkNames } from '@/lib/social/comments-model';
import { automationPlaces, commentPlaces, newPostAutomation, type PostComments } from '@/lib/social/post-comments-model';
import type { SocialShell } from '@/lib/social/policy';
import { CommentAutomationFields } from './comment-automation-fields';

const names = (list: readonly (keyof typeof commentNetworkNames)[]) => list.map(n => commentNetworkNames[n]).join(' e ');
/** When publishing: what happens with the comments of this post. */
export function PostCommentsChoice({ shell, companyId, targets, value, onChange }: { shell: SocialShell; companyId: string; targets: readonly string[]; value?: PostComments; onChange: (v: PostComments | undefined) => void }) {
  const places = commentPlaces(targets), direct = automationPlaces(targets), automation = value?.mode === 'automation' ? value : null;
  const [agents, setAgents] = useState<{ id: string; name: string }[] | null>(null), [error, setError] = useState(''), kept = useRef(automation ?? { mode: 'automation' as const, ...newPostAutomation() });
  const open = Boolean(automation), needsAgent = automation && !automation.agentId;
  useEffect(() => {
    if (!open || agents) return;
    const c = new AbortController();
    fetch(`/api/dashboard/social/comments?view=agents&shell=${shell}&companyId=${encodeURIComponent(companyId)}`, { cache: 'no-store', signal: c.signal }).then(async r => { const b = await r.json(); if (!r.ok) throw Error(b.error); setAgents(b.agents); setError(b.agents.length ? '' : 'Ative um agente em Agentes para usar esta opção.'); })
      .catch(e => { if (!c.signal.aborted) setError(e instanceof Error ? e.message : 'Não foi possível consultar os agentes.'); });
    return () => c.abort();
  }, [open, agents, shell, companyId]);
  useEffect(() => { if (needsAgent && agents?.[0]) onChange({ ...automation, agentId: agents[0].id }); }, [needsAgent, agents, automation, onChange]);
  if (!places.length) return null;
  const mode = value?.mode === 'automation' && !direct.length ? 'normal' : value?.mode ?? 'normal';
  const pick = (m: 'normal' | 'automation' | 'off') => { if (automation) kept.current = automation; onChange(m === 'normal' ? undefined : m === 'off' ? { mode: 'off' } : kept.current); };
  const rest = places.filter(n => !direct.some(d => d === n));
  return <section aria-label="Comentários desta publicação" className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 text-slate-900 shadow-xs">
    <h3 className="flex items-center gap-2 text-sm font-semibold"><MessageCircle size={18} className="text-cyan-600"/>Comentários desta publicação</h3>
    <div role="radiogroup" aria-label="Comentários" className="grid grid-cols-3 gap-1.5">{([['normal', 'Normal'], ['automation', 'Com automação'], ['off', 'Desligado']] as const).filter(([m]) => m !== 'automation' || direct.length).map(([m, name]) => <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => pick(m)} className={`min-h-9 rounded-lg border px-1.5 text-[13px] font-medium ${mode === m ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-600'}`}>{name}</button>)}</div>
    <p className="text-xs text-slate-500">{mode === 'normal' ? 'Segue a resposta automática que você escolheu em cada rede.' : mode === 'off' ? 'O agente não responde os comentários desta publicação.' : `Quem pedir nos comentários recebe a mensagem no direct (${names(direct)}). Os outros comentários seguem a resposta da rede.${rest.length ? ` ${names(rest)} não ${rest.length > 1 ? 'têm' : 'tem'} mensagem privada: ali vale a resposta normal.` : ''}`}</p>
    {mode === 'automation' && automation && <>{error && <p role="alert" className="text-[13px] text-amber-800">{error}</p>}<CommentAutomationFields value={automation} agents={agents ?? []} onChange={patch => onChange({ ...automation, ...patch })}/></>}
  </section>;
}
