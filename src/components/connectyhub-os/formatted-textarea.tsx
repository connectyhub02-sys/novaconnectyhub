'use client';
import { useId, useRef, useState, type KeyboardEvent, type TextareaHTMLAttributes } from 'react';
import { Bold, Code, Italic, List, Quote, Smile, Strikethrough } from 'lucide-react';
import { emojis, toggleLines, toggleMark, type Mark, type TextStyle } from '@/lib/social/text-format';

const key = 'inline-flex size-8 shrink-0 items-center justify-center rounded-md text-slate-700 hover:bg-slate-200 disabled:opacity-40';
type Tool = Mark | 'mono' | 'quote' | 'list';
const tools = [['bold', 'Negrito', Bold], ['italic', 'Itálico', Italic], ['strike', 'Riscado', Strikethrough], ['mono', 'Letra de máquina', Code], ['quote', 'Citação', Quote], ['list', 'Lista', List]] as const satisfies readonly (readonly [Tool, string, unknown])[];
/** A text box with the styles the chosen place really shows, and emojis. */
export function FormattedTextarea({ value, onChange, style, className = '', plain = false, ...box }: { value: string; onChange: (text: string) => void; style: TextStyle; /** Without its own border, inside a box that has one. */ plain?: boolean } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange' | 'style'>) {
  const own = useId(), id = box.id ?? own, field = useRef<HTMLTextAreaElement>(null), [open, setOpen] = useState(false), [group, setGroup] = useState(0);
  /** Swaps a piece as if it had been typed, so Ctrl+Z still works. */
  const put = (from: number, to: number, text: string, caret?: [number, number]) => {
    const el = field.current; if (!el) return;
    if (box.maxLength && value.length - (to - from) + text.length > box.maxLength) return;
    el.focus(); el.setSelectionRange(from, to);
    if (!document.execCommand(text ? 'insertText' : 'delete', false, text)) onChange(`${value.slice(0, from)}${text}${value.slice(to)}`);
    const [a, b] = caret ?? [from, from + text.length];
    requestAnimationFrame(() => field.current?.setSelectionRange(a, b));
  };
  const word = () => {
    const el = field.current!; let from = el.selectionStart, to = el.selectionEnd;
    if (from === to) { while (from > 0 && /\S/.test(value[from - 1])) from--; while (to < value.length && /\S/.test(value[to])) to++; }
    return [from, to] as const;
  };
  const mark = (m: Mark) => {
    let [from, to] = word(); if (from === to) return;
    // Selecting only the words of something already marked takes the signs along.
    const sign = style === 'letters' ? '' : toggleMark('a', m, style)[0];
    if (sign && value[from - 1] === sign && value[to] === sign) { from--; to++; }
    put(from, to, toggleMark(value.slice(from, to), m, style));
  };
  const lines = (kind: 'list' | 'quote') => {
    const el = field.current!, from = value.lastIndexOf('\n', el.selectionStart - 1) + 1, end = value.indexOf('\n', el.selectionEnd), to = end < 0 ? value.length : end, next = toggleLines(value.slice(from, to), kind, style);
    put(from, to, next, from === to ? [from + next.length, from + next.length] : undefined);
  };
  const mono = () => { const [from, to] = word(), text = value.slice(from, to); if (text) put(from, to, /^```[\s\S]+```$/.test(text) ? text.slice(3, -3) : `\`\`\`${text}\`\`\``); };
  // Glued to a sign, the emoji would stop it from working.
  const emoji = (e: string) => { const el = field.current!, from = el.selectionStart, to = el.selectionEnd, sign = (c?: string) => style !== 'letters' && /[*_~-]/.test(c ?? '') ? ' ' : '', text = `${sign(value[from - 1])}${e}${sign(value[to])}`, at = from + text.length; put(from, to, text, [at, at]); };
  const shortcut = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return; const m = ({ b: 'bold', i: 'italic' } as const)[e.key.toLowerCase() as 'b' | 'i']; if (m) { e.preventDefault(); mark(m); } };
  const run = (tool: Tool) => tool === 'mono' ? mono() : tool === 'list' || tool === 'quote' ? lines(tool) : mark(tool);
  return <div className={`overflow-hidden bg-white font-normal ${plain ? '' : 'rounded-lg border border-slate-300 focus-within:border-blue-600'}`}>
    <div role="toolbar" aria-label="Formatar o texto" aria-controls={id} className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 bg-slate-50 px-1 py-0.5">
      {/* The box keeps its selection: a button that took the focus would lose it. */}
      {tools.filter(([id]) => style === 'whatsapp' || id !== 'mono' && id !== 'quote').map(([id, name, Icon]) => <button key={id} type="button" aria-label={name} title={name} className={key} disabled={box.disabled} onMouseDown={e => e.preventDefault()} onClick={() => run(id)}><Icon size={16}/></button>)}
      <button type="button" aria-label="Emojis" title="Emojis" aria-expanded={open} className={`${key} ${open ? 'bg-blue-100' : ''}`} disabled={box.disabled} onMouseDown={e => e.preventDefault()} onClick={() => setOpen(v => !v)}><Smile size={17}/></button></div>
    {open && <div className="border-b border-slate-200 p-1.5"><div role="tablist" aria-label="Grupos de emojis" className="flex gap-1 overflow-x-auto">{emojis.map(([name, list], i) => <button key={name} type="button" role="tab" aria-selected={i === group} aria-label={name} title={name} className={`min-h-8 shrink-0 rounded-md px-2 text-xs font-medium ${i === group ? 'bg-blue-50 text-blue-800' : 'text-slate-600 hover:bg-slate-100'}`} onMouseDown={e => e.preventDefault()} onClick={() => setGroup(i)}><span className="sm:hidden">{list.split(' ')[i === 1 ? 0 : 2]}</span><span className="hidden sm:inline">{name}</span></button>)}</div>
      <div className="mt-1 flex max-h-28 flex-wrap overflow-y-auto">{emojis[group][1].split(' ').map(e => <button key={e} type="button" aria-label={`Colocar ${e}`} className="size-9 rounded-md text-xl leading-none hover:bg-slate-100" onMouseDown={x => x.preventDefault()} onClick={() => emoji(e)}>{e}</button>)}</div></div>}
    <textarea {...box} id={id} ref={field} value={value} onChange={e => onChange(e.target.value)} onKeyDown={shortcut} className={`block w-full resize-y border-0 bg-transparent px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none ${className}`}/></div>;
}
