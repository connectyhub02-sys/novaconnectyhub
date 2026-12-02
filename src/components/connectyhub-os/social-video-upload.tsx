'use client';
import { MediaRetentionChoice } from './media-retention-choice';
import { useEffect, useRef, useState } from 'react';
import type { SocialShell } from '@/lib/social/policy';
import type { SocialUploadView } from '@/lib/social/upload-policy';
import { resumableVideoUpload } from '@/lib/social/resumable-upload-client';
import { SocialVideoFilePicker } from './social-video-file-picker';
const button = 'rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-50';
const mb = (n: number) => Math.round(n / 1024 / 1024);
const size = (n: number) => n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB` : `${mb(n)} MB`;
const labels: Record<string, string> = { initializing: 'Preparando', uploading: 'Aguardando envio ou retomada', processing: 'Validando integridade e formato', ready: 'Pronto na biblioteca', failed: 'Validação não concluída', cancelled: 'Removido' };
type State = { enabled: boolean; maxBytes: number; availableBytes: number; uploads: SocialUploadView[] };
export function SocialVideoUpload({ shell, companyId, canManage, onReady }: { shell: SocialShell; companyId: string; canManage: boolean; onReady: (id: string, name: string) => void | Promise<void> }) {
  const [keepFile,setKeepFile] = useState(false);
  const [state, setState] = useState<State | null>(null), [message, setMessage] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState<'upload' | 'cancel' | null>(null);
  const controller = useRef<AbortController | null>(null), selected = useRef<string | null>(null), ready = useRef(onReady), sequence = useRef(0);
  useEffect(() => { ready.current = onReady; }, [onReady]);
  const url = `/api/dashboard/social/uploads?shell=${shell}&companyId=${encodeURIComponent(companyId)}`;
  useEffect(() => {
    let alive = true;
    const abort = new AbortController();
    const refresh = async () => {
      try {
        const r = await fetch(url, { cache: 'no-store', signal: abort.signal }), data = await r.json();
        if (!r.ok) throw Error(data.error ?? 'Não foi possível consultar os envios.');
        if (!alive) return; setState(data);
        const targetId = selected.current;
        const file = targetId ? data.uploads.find((u: SocialUploadView) => u.id === targetId) : null;
        if (file?.status === 'ready') {
          try {
            await ready.current(file.id, file.name);
            if (alive && selected.current === targetId) {
              selected.current = null;
              setMessage('Vídeo validado e adicionado à biblioteca.');
            }
          } catch (e) {
            if (alive) setError(e instanceof Error ? e.message : 'Vídeo pronto, mas não foi possível atualizar a lista agora.');
          }
        } else if (file?.status === 'failed') {
          if (selected.current === targetId) selected.current = null;
          setMessage('');
          setError(file.error ?? 'Validação do vídeo não concluída.');
        }
      } catch (e) { if (alive && !abort.signal.aborted) setError(e instanceof Error ? e.message : 'Não foi possível consultar os envios.'); }
    };
    void refresh(); const timer = setInterval(() => { if (!document.hidden) void refresh(); }, 5000);
    return () => { alive = false; abort.abort(); clearInterval(timer); controller.current?.abort(); };
  }, [url]);
  const upload = async (file: File) => {
    setError(''); setMessage('');
    if (!state || file.size > state.maxBytes) { setError(`O limite deste plano é ${mb(state?.maxBytes ?? 0)} MB por vídeo.`); return; }
    const attempt = ++sequence.current;
    controller.current?.abort();
    setBusy('upload'); const abort = new AbortController(); controller.current = abort;
    try {
      const result = await resumableVideoUpload(file, url, abort.signal, text => { if (sequence.current === attempt) setMessage(text); }, keepFile);
      if (sequence.current !== attempt) return;
      selected.current = result.id;
      setState(s => s ? { ...s, uploads: [result, ...s.uploads.filter(u => u.id !== result.id)] } : s);
      if (result.status === 'ready') {
        try {
          await ready.current(result.id, result.name);
          if (sequence.current === attempt) {
            selected.current = null;
            setMessage('Vídeo validado e adicionado à biblioteca.');
          }
        } catch (e) {
          if (sequence.current === attempt) setError(e instanceof Error ? e.message : 'Vídeo pronto, mas não foi possível atualizar a biblioteca agora.');
        }
      } else if (result.status === 'failed') {
        selected.current = null;
        setMessage('');
        setError(result.error ?? 'Validação do vídeo não concluída.');
      } else {
        setMessage('Arquivo recebido. Validando integridade e formato no servidor…');
      }
    } catch (e) {
      if (sequence.current !== attempt) return;
      if (abort.signal.aborted) setMessage('Envio pausado. Selecione o mesmo arquivo para retomar.');
      else setError(e instanceof Error ? e.message : 'Conexão interrompida. Selecione o mesmo arquivo para retomar.');
    }
    finally { if (sequence.current === attempt) { setBusy(null); controller.current = null; } }
  };
  const cancel = async (id: string) => {
    setError(''); setBusy('cancel');
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'cancel', id }) }), data = await r.json();
      if (!r.ok) throw Error(data.error); setState(s => s ? { ...s, uploads: s.uploads.map(u => u.id === id ? data : u) } : s);
    } catch (e) { setError(e instanceof Error ? e.message : 'Remoção pendente.'); } finally { setBusy(null); }
  };
  return <div className="space-y-3">
    <SocialVideoFilePicker disabled={Boolean(busy) || !canManage || !state?.enabled} onSelect={file => void upload(file)}/>
    <p className="text-xs text-slate-600">MP4 · até {state ? mb(state.maxBytes) : '…'} MB · até 60 min</p>
    <MediaRetentionChoice keep={keepFile} disabled={!state?.enabled||Boolean(busy)||!canManage} onChange={setKeepFile}/>
    <details className="text-xs text-slate-600"><summary className="cursor-pointer py-1">Limites e retomada de envio</summary><p className="mt-2">O formato e os limites são conferidos para cada rede. Para retomar, selecione o mesmo arquivo. Envios incompletos expiram em 48 horas.</p></details>
    {!canManage && <p className="text-sm text-slate-600">Peça a um gestor desta empresa para carregar vídeos.</p>}
    {canManage && !state && !error && <p role="status" className="text-sm text-slate-600">Preparando o envio…</p>}
    {canManage && state && !state.enabled && <p className="text-sm text-amber-800">O envio de vídeos ainda não está disponível para esta empresa.</p>}
    {busy === 'upload' && <button type="button" className={button} onClick={() => controller.current?.abort()}>Pausar envio</button>}
    {message && <p role="status" className="text-sm text-blue-800">{message}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {!!state?.uploads.some(u => u.status !== 'cancelled') && <details open={state.uploads.some(u => !['ready','cancelled'].includes(u.status)) || undefined}><summary className="cursor-pointer py-2 text-sm font-medium">Envios recentes</summary><ul className="space-y-2">{state?.uploads.filter(u => u.status !== 'cancelled').slice(0, 6).map(u => <li key={u.id} className="rounded-xl border border-slate-200 p-3 text-sm">
      <p className="break-all font-medium">{u.name}</p><p>{labels[u.status] ?? u.status} · {size(u.received)} / {size(u.size)}</p>{u.error && <p className="text-red-700">{u.error}</p>}
      {u.status === 'ready' ? <button type="button" className={`${button} mt-2`} disabled={Boolean(busy) || !canManage} onClick={() => ready.current(u.id, u.name)}>Usar este vídeo</button> : <button type="button" className={`${button} mt-2`} disabled={Boolean(busy) || !canManage} onClick={() => void cancel(u.id)}>Remover envio</button>}
    </li>)}</ul></details>}
  </div>;
}
