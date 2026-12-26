'use client';
import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { PhoneVideoSender } from '@/components/connectyhub-os/phone-video-sender';

const kept = 'connectyhub.phone-upload';
/** Opened by the QR Code of the panel. The code comes after the #, which browsers never send to a server. */
export function PhoneUploadPage() {
  const [code, setCode] = useState(''), [title, setTitle] = useState(''), [state, setState] = useState<'opening' | 'ready' | 'error'>('opening'), [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    const given = window.location.hash.slice(1), token = given || sessionStorage.getItem(kept) || '';
    // The code leaves the address bar at once; a reload of this tab still finds it.
    if (given) { sessionStorage.setItem(kept, given); window.history.replaceState(null, '', window.location.pathname); }
    void fetch('/api/public/phone-upload', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-upload-code': token }, body: JSON.stringify({ action: 'open' }) })
      .then(async r => { const data = await r.json().catch(() => null); if (!r.ok) throw Error(data?.error ?? 'Não foi possível abrir este código.'); if (alive) { setCode(token); setTitle(data.title); setState('ready'); } })
      .catch(e => { if (alive) { setError(e instanceof TypeError ? 'Sem conexão. Confira a internet do celular e abra o código de novo.' : e instanceof Error ? e.message : 'Não foi possível abrir este código.'); setState('error'); } });
    return () => { alive = false; };
  }, []);
  return <main className="flex min-h-dvh flex-col items-center justify-center p-5" style={{ background: '#F3F5F9', color: '#101828' }}>
    <section className="w-full max-w-sm space-y-5 rounded-2xl bg-white p-6 shadow-sm"><header><p className="text-sm font-semibold text-blue-700">ConnectyHub</p><h1 className="mt-1 text-xl font-semibold">Enviar vídeo</h1></header>
      {state === 'opening' && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 size={18} className="animate-spin"/>Abrindo…</p>}
      {state === 'error' && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{error}</p>}
      {state === 'ready' && <><div className="text-sm"><p>Escolha o mesmo vídeo desta publicação:</p>{title && <p className="mt-2 line-clamp-3 rounded-lg bg-slate-50 p-3 font-medium">{title}</p>}</div>
        <PhoneVideoSender code={code} done={<><p className="text-lg font-semibold">Vídeo enviado</p><p className="text-sm text-slate-600">Volte para o computador. Ele aparece lá sozinho e nada é publicado sem a sua confirmação.</p></>}/></>}
    </section></main>;
}
