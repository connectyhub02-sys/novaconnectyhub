'use client';
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Film, Loader2 } from 'lucide-react';
import { resumableVideoUpload } from '@/lib/social/resumable-upload-client';

/** Sends one video of the phone's gallery with a code of the panel. A lost connection continues where it stopped. */
export function PhoneVideoSender({ code, done }: { code: string; done?: React.ReactNode }) {
  const input = useRef<HTMLInputElement>(null), leave = useRef<AbortController | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle'), [text, setText] = useState(''), [percent, setPercent] = useState(0), [error, setError] = useState(''), [last, setLast] = useState<File | null>(null);
  useEffect(() => () => leave.current?.abort(), []);
  async function send(file: File) {
    setError(''); setLast(null);
    if (!/\.mp4$/i.test(file.name) && file.type !== 'video/mp4') { setError('Este vídeo não está em MP4. Os vídeos baixados do Instagram e do TikTok já vêm em MP4: escolha um deles.'); return; }
    const stop = new AbortController(); leave.current = stop; setState('busy'); setPercent(0); setText('Preparando o vídeo');
    try {
      const named = /\.mp4$/i.test(file.name) ? file : new File([file], `${file.name.replace(/\.\w+$/, '') || 'video'}.mp4`, { type: 'video/mp4' });
      await resumableVideoUpload(named, '/api/public/phone-upload?v=1', stop.signal, () => {}, false, p => { setPercent(p.percent); setText(p.phase === 'hashing' ? 'Preparando o vídeo' : 'Enviando o vídeo'); }, { 'x-upload-code': code });
      setState('sent');
    } catch (e) { if (!stop.signal.aborted) { setState('idle'); setLast(file); setError(e instanceof TypeError ? 'A conexão caiu. Toque em Continuar o envio.' : e instanceof Error ? e.message : 'O envio parou. Tente de novo.'); } }
  }
  if (state === 'sent') return <div role="status" className="space-y-2 text-center"><CheckCircle2 size={44} className="mx-auto text-emerald-600"/>{done ?? <p className="text-sm">Vídeo recebido. Conferindo o arquivo…</p>}</div>;
  return <div className="space-y-3">
    <input ref={input} type="file" accept="video/*" hidden aria-label="Vídeo do celular" onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void send(file); }}/>
    {state === 'busy' ? <div role="status" className="space-y-2 text-sm"><p className="flex items-center gap-2 font-medium"><Loader2 size={18} className="animate-spin"/>{text} · {percent}%</p><div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-3 overflow-hidden rounded-full bg-slate-200"><div className="h-full rounded-full bg-blue-600 transition-[width]" style={{ width: `${percent}%` }}/></div><p className="text-slate-600">Deixe esta tela aberta até terminar.</p></div>
      : <button type="button" onClick={() => last ? void send(last) : input.current?.click()} className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-base font-semibold hover:bg-blue-700" style={{ color: '#FFFFFF' }}><Film size={20}/>{last && !error.includes('MP4') ? 'Continuar o envio' : 'Escolher o vídeo na galeria'}</button>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {last && state === 'idle' && <button type="button" className="min-h-11 w-full text-sm font-medium text-blue-700 underline" onClick={() => input.current?.click()}>Escolher outro vídeo</button>}
  </div>;
}
