'use client';
import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

/** Native picker works with local files on desktop and the phone's file/photo picker. */
export function SocialVideoFilePicker({
  disabled,
  onSelect,
  variant = 'default',
  maxLabel,
}: {
  disabled: boolean;
  onSelect: (file: File) => void;
  variant?: 'default' | 'hero';
  maxLabel?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false), [error, setError] = useState('');
  const depth = useRef(0);
  const select = (files: File[]) => {
    if (disabled) return;
    if (files.length !== 1) { setError('Envie um vídeo por vez.'); return; }
    if (!/\.mp4$/i.test(files[0].name)) { setError('Selecione um vídeo no formato MP4.'); return; }
    setError(''); onSelect(files[0]);
  };
  const isHero = variant === 'hero';
  return <div onDragEnter={event => { event.preventDefault(); depth.current++; if (!disabled) setDragging(true); }}
    onDragOver={event => { event.preventDefault(); event.dataTransfer.dropEffect = disabled ? 'none' : 'copy'; }}
    onDragLeave={event => { event.preventDefault(); if (--depth.current <= 0) { depth.current = 0; setDragging(false); } }}
    onDrop={event => { event.preventDefault(); depth.current = 0; setDragging(false); select(Array.from(event.dataTransfer.files)); }}
    className={isHero
      ? `flex min-h-[260px] flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors sm:min-h-[300px] ${dragging ? 'border-[#2F5BEA] bg-[#2F5BEA]/10' : 'border-slate-300 bg-[#F3F5F9]/80 hover:border-[#2F5BEA]/60 hover:bg-[#F3F5F9]'}`
      : `rounded-xl border-2 border-dashed p-4 sm:p-5 ${dragging ? 'border-blue-600 bg-blue-100' : 'border-blue-200 bg-blue-50/60'}`}>
    <input ref={input} type="file" accept="video/mp4,.mp4" aria-label="Selecionar vídeo do dispositivo" hidden disabled={disabled}
      onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ''; if (files.length) select(files); }}/>
    {isHero && (
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#2F5BEA] shadow-sm ring-1 ring-slate-200/80">
        <Upload size={26} aria-hidden="true"/>
      </div>
    )}
    {isHero && (
      <h2 className="text-lg font-semibold text-[#101828]">
        {dragging ? 'Solte o vídeo aqui para começar' : 'Selecione o vídeo para publicar'}
      </h2>
    )}
    {isHero && (
      <p className="mt-1.5 text-sm text-slate-600">
        <span className="sm:hidden">Escolha um vídeo MP4 da galeria ou arquivos do celular</span>
        <span className="hidden sm:inline">Ou arraste e solte um arquivo MP4 nesta área</span>
      </p>
    )}
    <button type="button" disabled={disabled} onClick={() => input.current?.click()}
      className={isHero
        ? 'mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#2F5BEA] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#234AD4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5BEA] disabled:cursor-not-allowed disabled:opacity-50'
        : 'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto'}>
      <Upload size={18} aria-hidden="true"/>{isHero ? 'Selecionar vídeo' : 'Carregar vídeo'}
    </button>
    {!isHero && (
      <p className="mt-2 text-xs text-slate-700">{dragging ? 'Solte o vídeo aqui para enviar.' : <><span className="sm:hidden">Escolha um MP4 do celular.</span><span className="hidden sm:inline">Ou arraste um vídeo MP4 para esta área.</span></>}</p>
    )}
    {isHero && maxLabel && <p className="mt-3 text-xs text-slate-500">{maxLabel}</p>}
    {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    {!isHero && <p className="mt-1 text-xs text-slate-600">Publicação somente após sua aprovação.</p>}
  </div>;
}
