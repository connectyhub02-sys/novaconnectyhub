'use client';
import type { PostCommentsAutomation } from '@/lib/social/post-comments-model';

const input = 'mt-1 h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal', label = 'block text-[13px] font-medium', check = 'flex items-start gap-2 text-[13px]', box = 'mt-0.5 size-4 shrink-0';

/** "Comente QUERO que eu te mando no direct": what was asked, what the person gets, what goes to the private inbox and what is said in public. */
export function CommentAutomationFields({ value: v, onChange, agents, anyComment }: { value: PostCommentsAutomation; onChange: (patch: Partial<PostCommentsAutomation>) => void; agents: { id: string; name: string }[]; anyComment?: { on: boolean; onChange: (on: boolean) => void } }) {
  return <div className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={label}>O que você pediu para comentarem<input className={`${input} disabled:bg-slate-100 disabled:text-slate-400`} disabled={anyComment?.on} value={anyComment?.on ? 'Qualquer comentário' : v.keywords.join(',')} maxLength={400} onChange={e => onChange({ keywords: e.target.value.split(',') })} placeholder="quero, eu quero"/></label>
      <label className={label}>Agente que atende<select className={input} value={v.agentId} onChange={e => onChange({ agentId: e.target.value })}>{!agents.some(a => a.id === v.agentId) && <option value={v.agentId}>{v.agentId ? 'Agente pausado: escolha outro' : 'Escolha'}</option>}{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
    </div>
    {!anyComment?.on && <><label className={label}>O que a pessoa vai receber<input className={input} maxLength={300} value={v.offer} onChange={e => onChange({ offer: e.target.value })} placeholder="Ex.: o catálogo de verão com os preços"/></label>
      <p className="rounded-lg bg-blue-50 p-2.5 text-[13px] text-blue-950">O agente entende o pedido escrito de outro jeito, como “manda pra mim” ou “como faço?”, e não envia para quem disse “não quero”. Se ficar em dúvida, o comentário espera você na Caixa de entrada. Cada leitura usa créditos.</p></>}
    {anyComment && <label className={check}><input type="checkbox" className={box} checked={anyComment.on} onChange={e => anyComment.onChange(e.target.checked)}/>Enviar para qualquer comentário, mesmo sem pedir</label>}
    <label className={label}>Mensagem no direct<textarea rows={3} maxLength={v.buttonUrl ? 640 : 1000} className={`${input} h-auto py-2`} value={v.text} onChange={e => onChange({ text: e.target.value })} placeholder="Oi! Aqui está o que você pediu."/></label>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={label}>Botão (opcional)<input className={input} maxLength={20} value={v.buttonTitle} onChange={e => onChange({ buttonTitle: e.target.value })} placeholder="Ver o catálogo"/></label>
      <label className={label}>Link do botão<input className={input} type="url" inputMode="url" value={v.buttonUrl} onChange={e => onChange({ buttonUrl: e.target.value })} placeholder="https://"/></label>
    </div>
    <label className={check}><input type="checkbox" className={box} checked={v.publicReply} onChange={e => onChange({ publicReply: e.target.checked })}/><span>Responder também no comentário, avisando que enviei no direct</span></label>
    {v.publicReply && <label className={label}>Orientação para essa resposta (opcional)<input className={input} maxLength={500} value={v.publicText} onChange={e => onChange({ publicText: e.target.value })} placeholder="Ex.: convide para seguir o perfil"/></label>}
    <label className={check}><input type="checkbox" className={box} checked={v.continueWithAgent} onChange={e => onChange({ continueWithAgent: e.target.checked })}/>Continuar a conversa no direct quando a pessoa responder</label>
    <label className={check}><input type="checkbox" className={box} checked={v.requireApproval} onChange={e => onChange({ requireApproval: e.target.checked })}/>Quero conferir antes de enviar</label>
  </div>;
}
