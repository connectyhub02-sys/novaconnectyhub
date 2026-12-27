import { Check } from 'lucide-react';

/** A whole block that is the choice: the box of the browser stays only for keyboard and screen readers. */
export const pickInput = 'sr-only';
export const pickBlock = (on: boolean) => `relative cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-400 ${on ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50'}`;
/** The space is always there, so nothing moves when the block is picked. */
export function PickMark({ on }: { on: boolean }) {
  return <span aria-hidden className={`ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${on ? '' : 'invisible'}`} style={{ backgroundColor: '#2563EB', color: '#FFFFFF' }}><Check size={13} strokeWidth={3}/></span>;
}
