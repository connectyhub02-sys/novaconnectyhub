'use client';
import { useRef } from 'react';
import { Upload } from 'lucide-react';

/** Native picker works with local files on desktop and the phone's file/photo picker. */
export function SocialVideoFilePicker({ disabled, onSelect }: { disabled: boolean; onSelect: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return <div className="rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/60 p-4 sm:p-5">
    <input ref={input} type="file" accept="video/mp4,.mp4" aria-label="Selecionar vídeo do dispositivo" hidden disabled={disabled}
      onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onSelect(file); }}/>
    <button type="button" disabled={disabled} onClick={() => input.current?.click()}
      className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
      <Upload size={19} aria-hidden="true"/>Carregar vídeo
    </button>
    <p className="mt-3 text-sm text-slate-700">Escolha um vídeo do computador ou celular.</p>
    <p className="mt-1 text-xs leading-5 text-slate-600">O arquivo será salvo na biblioteca. A publicação nas redes só acontece depois da sua revisão e aprovação.</p>
  </div>;
}
