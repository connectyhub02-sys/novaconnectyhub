'use client';
export function MediaRetentionChoice({ keep, disabled, onChange, title = 'Armazenamento do próximo arquivo enviado' }: { keep: boolean; disabled?: boolean; onChange: (keep: boolean) => void; title?: string }) {
  return <div className="my-3 rounded-xl border border-slate-200 bg-white p-3 text-sm">
    <p className={title === "Armazenamento do próximo arquivo enviado" ? "hidden font-semibold sm:block" : "break-words text-xs font-semibold"}>{title}</p>
    <label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" checked={keep} disabled={disabled} onChange={event => onChange(event.target.checked)}/>Manter este arquivo na biblioteca após publicar</label>
    <p className="mt-1 text-xs text-slate-600">{keep ? 'O arquivo permanece na biblioteca e ocupa espaço do plano.' : 'Excluir o arquivo 24h após publicar em todas as redes. Os posts e as métricas permanecem.'}</p>
    <details className="mt-2 text-xs text-slate-600"><summary className="cursor-pointer py-1">Como funciona o armazenamento</summary><p className="mt-2">O espaço conta desde o envio e é liberado após a exclusão confirmada. Rascunhos, agendamentos e envios pendentes preservam o arquivo. A limpeza verifica arquivos elegíveis a cada cinco minutos.</p></details>
  </div>;
}
