'use client';
export function MediaRetentionChoice({ keep, disabled, onChange, title = 'Armazenamento do próximo arquivo enviado' }: { keep: boolean; disabled?: boolean; onChange: (keep: boolean) => void; title?: string }) {
  return <div className="my-3 rounded-xl border border-slate-200 bg-white p-3 text-sm">
    <p className="font-semibold">{title}</p>
    <label className="flex min-h-11 items-center gap-3 font-medium"><input type="checkbox" checked={keep} disabled={disabled} onChange={event => onChange(event.target.checked)}/>Manter este arquivo na biblioteca após publicar</label>
    <p className="mt-1 text-slate-600">{keep ? 'O arquivo continuará disponível e ocupando o armazenamento do seu plano.' : 'O arquivo será excluído do armazenamento 24 horas após todas as redes confirmarem a publicação. As publicações nas redes, o histórico e as métricas permanecem.'}</p>
    <p className="mt-1 text-xs text-slate-600">O espaço é contabilizado desde o envio e liberado após a exclusão confirmada. Rascunhos, agendamentos e envios pendentes preservam o arquivo.</p>
  </div>;
}
