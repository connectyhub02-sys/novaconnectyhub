'use client';
import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

/** Native picker works with local files on desktop and the phone's file/photo picker. */
export function SocialVideoFilePicker({ disabled, onSelect }: { disabled: boolean; onSelect: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false), [error, setError] = useState('');
  const depth = useRef(0);
  const select = (files: File[]) => {
    if (disabled) return;
    if (files.length !== 1) { setError('Envie um vídeo por vez.'); return; }
    if (!/\.mp4$/i.test(files[0].name)) { setError('Selecione um vídeo no formato MP4.'); return; }
    setError(''); onSelect(files[0]);
  };
  return <div onDragEnter={event => { event.preventDefault(); depth.current++; if (!disabled) setDragging(true); }}
    onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = disabled ? 'none' : 'copy'; }}
    onDragLeave={event => { event.preventDefault(); if (--depth.current <= 0) { depth.current = 0; setDragging(false); } }}
    onDrop={event => { event.preventDefault(); depth.current = 0; setDragging(false); select(Array.from(event.dataTransfer.files)); }}
    className={`rounded-xl border-2 border-dashed p-4 sm:p-5 ${dragging ? 'border-blue-600 bg-blue-100' : 'border-blue-200 bg-blue-50/60'}`}>
    <input ref={input} type="file" accept="video/mp4,.mp4" aria-label="Selecionar vídeo do dispositivo" hidden disabled={disabled}
      onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; if (files.length) select(files); }}/>
    <button type="button" disabled={disabled} onClick={() => input.current?.click()}
      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
      <Upload size={19} aria-hidden="true"/>Carregar vídeo
    </button>
    <p className="mt-3 text-sm text-slate-700">{dragging ? 'Solte o vídeo aqui para enviar.' : 'Arraste um vídeo MP4 para esta área ou escolha no computador ou celular.'}</p>
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    <p className="mt-1 text-xs leading-5 text-slate-600">O arquivo será salvo na biblioteca. A publicação nas redes só acontece depois da sua revisão e aprovação.</p>
  </div>;
}
