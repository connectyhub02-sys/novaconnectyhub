'use client';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Loader2, RefreshCw, Smartphone, X } from 'lucide-react';
import type { ContentReference } from '@/lib/social/content-groups-model';
import { phoneUploadPath, type PhoneUploadState } from '@/lib/social/phone-upload-model';
import type { SocialShell } from '@/lib/social/policy';
import { qrCode, qrPath } from '@/lib/ui/qr-code';
import { PhoneVideoSender } from './phone-video-sender';

const phoneQuery = '(pointer: coarse) and (max-width: 767px)';
const onPhone = () => window.matchMedia(phoneQuery).matches;
const watchPhone = (tell: () => void) => { const m = window.matchMedia(phoneQuery); m.addEventListener('change', tell); return () => m.removeEventListener('change', tell); };
const plain = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50';
type Code = { id: string; token: string; expiresAt: string };

/** On the computer, a QR Code for the phone. On the phone itself, straight to its gallery. */
export function PhoneUploadBox({ shell, companyId, origin, title, onReady, onClose }: { shell: SocialShell; companyId: string; origin: ContentReference[]; title: string; onReady: (mediaId: string) => void | Promise<void>; onClose: () => void }) {
  const phone = useSyncExternalStore(watchPhone, onPhone, () => false);
  const [code, setCode] = useState<Code | null>(null), [state, setState] = useState<PhoneUploadState>({ state: 'waiting' }), [error, setError] = useState(''), [left, setLeft] = useState('');
  const url = `/api/dashboard/social/phone-upload?shell=${shell}&companyId=${encodeURIComponent(companyId)}`;
  const latest = useRef({ onReady, origin, title }); useEffect(() => { latest.current = { onReady, origin, title }; });
  const create = useCallback(async () => {
    setError(''); setCode(null); setState({ state: 'waiting' });
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ origin: latest.current.origin, title: latest.current.title }) }), data = await r.json().catch(() => null);
      if (!r.ok || !data?.token) throw Error(data?.error ?? 'Não foi possível criar o código. Tente de novo.');
      setCode(data);
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível criar o código.'); }
  }, [url]);
  const started = useRef(false);
  useEffect(() => { if (!started.current) { started.current = true; void create(); } }, [create]);
  const over = ['ready', 'failed', 'expired'].includes(state.state);
  useEffect(() => {
    if (!code || over) return;
    let alive = true, timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      try {
        const r = await fetch(`${url}&id=${code.id}`, { cache: 'no-store', signal: AbortSignal.timeout(15000) }), data = await r.json();
        if (alive && r.ok) { setState(data); if (data.state === 'ready') { await latest.current.onReady(data.mediaId); return; } if (['failed', 'expired'].includes(data.state)) return; }
      } catch { /* the next look may answer */ }
      if (alive) timer = setTimeout(() => void look(), 2500);
    };
    timer = setTimeout(() => void look(), 1500);
    return () => { alive = false; clearTimeout(timer); };
  }, [code, over, url]);
  const waiting = state.state === 'waiting' || state.state === 'opened';
  useEffect(() => {
    if (!code || !waiting) return;
    const paint = () => { const s = Math.max(0, Math.round((Date.parse(code.expiresAt) - Date.now()) / 1000)); setLeft(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); };
    const first = setTimeout(paint, 0), timer = setInterval(paint, 1000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [code, waiting]);
  const matrix = code && !phone ? qrCode(`${window.location.origin}${phoneUploadPath}#${code.token}`) : null;
  const again = <button type="button" className={plain} onClick={() => void create()}><RefreshCw size={16}/>{phone ? 'Tentar de novo' : 'Gerar outro código'}</button>;
  return <section aria-label="Enviar pelo celular" className="relative rounded-xl border border-blue-200 bg-white p-4 text-slate-900">
    <button type="button" aria-label="Fechar envio pelo celular" className="absolute right-2 top-2 rounded-lg p-2 hover:bg-slate-100" onClick={onClose}><X size={18}/></button>
    <h4 className="flex items-center gap-2 pr-9 text-sm font-semibold"><Smartphone size={18}/>{phone ? 'Escolher o vídeo deste celular' : 'Enviar pelo celular'}</h4>
    {error ? <div className="mt-3 space-y-3"><p role="alert" className="text-sm text-red-800">{error}</p>{again}</div>
      : state.state === 'expired' ? <div className="mt-3 space-y-3 text-sm"><p>O código venceu sem receber um vídeo.</p>{again}</div>
      : state.state === 'failed' ? <div className="mt-3 space-y-3 text-sm"><p role="alert" className="text-red-800">{state.error}</p>{again}</div>
      : !code ? <p role="status" className="mt-3 flex items-center gap-2 text-sm"><Loader2 size={16} className="animate-spin"/>Preparando…</p>
      : state.state === 'checking' || state.state === 'ready' ? <p role="status" className="mt-3 flex items-center gap-2 text-sm font-medium"><Loader2 size={16} className="animate-spin"/>Vídeo recebido. Conferindo o arquivo…</p>
      : phone ? <div className="mt-3"><PhoneVideoSender code={code.token}/></div>
      : state.state === 'sending' ? <div role="status" className="mt-3 space-y-2 text-sm"><p className="font-medium">Recebendo o vídeo do celular · {state.percent ?? 0}%</p><div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.percent ?? 0} className="h-3 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-blue-600 transition-[width]" style={{ width: `${state.percent ?? 0}%` }}/></div></div>
      : <div className="mt-3 flex flex-wrap items-center gap-5"><svg role="img" aria-label="QR Code para enviar o vídeo" viewBox="-4 -4 49 49" className="h-48 w-48 shrink-0 rounded-lg border border-slate-200" style={{ background: '#FFFFFF' }} shapeRendering="crispEdges"><path d={qrPath(matrix!)} fill="#000000"/></svg>
        <div className="min-w-0 flex-1 basis-52 text-sm leading-6"><ol className="list-decimal space-y-1 pl-5"><li>Aponte a câmera do celular para o código.</li><li>Escolha o vídeo na galeria.</li><li>Ele aparece aqui sozinho.</li></ol>
          <p role="status" className="mt-3 font-medium">{state.state === 'opened' ? 'Celular conectado. Escolha o vídeo nele.' : 'Esperando o celular…'}</p><p className="text-xs text-slate-600">Este código serve só para esta publicação, uma vez, e vence em {left || '10:00'}.</p></div></div>}
  </section>;
}
