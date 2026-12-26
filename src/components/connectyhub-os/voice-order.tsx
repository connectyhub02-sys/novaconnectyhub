"use client";
import { useEffect, useState } from "react";
import { PhoneOutgoing } from "lucide-react";
import { DialogFrame } from "@/components/ui/dialog-frame";

type Post = <T>(body: object) => Promise<T>;
type Status = { call: string; state: "calling" | "in_progress" | "ended" | "not_made"; detail: string | null; summary?: string | null; summaryPending?: boolean };
const field = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900";

/** A sede manda a clone Eliane ligar para um número e diz sobre o que falar. O Max usa a mesma ação. */
export function VoiceOrder({ post, line, onDone }: { post: Post; line: string; onDone: () => void }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [phone, setPhone] = useState(""), [name, setName] = useState(""), [guidance, setGuidance] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const following = !!status && (["calling", "in_progress"].includes(status.state) || !!status.summaryPending);
  useEffect(() => {
    if (!open || !following || !status) return;
    const timer = setTimeout(() => void post<Status>({ action: "order-status", call: status.call }).then(next => { setStatus(next); if (next.state === "ended") onDone(); }).catch(() => setStatus(s => s && { ...s })), 4000);
    return () => clearTimeout(timer);
  }, [open, following, status, post, onDone]);
  async function send() {
    setBusy(true); setError("");
    try { setStatus(await post<Status>({ action: "order", line, phone, ...(name.trim() ? { name: name.trim() } : {}), guidance })); }
    catch (e) { setError(e instanceof Error ? e.message : "Não foi possível ligar agora."); }
    finally { setBusy(false); }
  }
  const text = !status ? "" : status.state === "calling" ? "Chamando…" : status.state === "in_progress" ? status.detail || "Em ligação" : status.detail || "Ligação encerrada";
  return <>
    <button type="button" onClick={() => { setStatus(null); setError(""); setOpen(true); }} data-tone="go" className="inline-flex h-10 items-center gap-2 justify-self-start rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white"><PhoneOutgoing size={16} /> Ligar com um recado</button>
    {open ? <DialogFrame onClose={() => setOpen(false)} aria-labelledby="voice-order-title" className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/70 px-4 py-6">
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 text-slate-900 shadow-2xl">
        <h2 id="voice-order-title" className="text-lg font-bold">Ligar com um recado</h2>
        <p className="mt-1 text-sm text-slate-600">A clone Eliane liga pelo WhatsApp e trata só do assunto que você escrever. A ligação gasta minutos de voz.</p>
        {status ? <div role="status" className="mt-4 rounded-xl bg-slate-100 p-4 text-sm"><strong>{text}</strong>{status.summary ? <p className="mt-2 whitespace-pre-wrap">{status.summary}</p> : status.summaryPending ? <p className="mt-2">Preparando o resumo da conversa…</p> : null}</div>
          : <form className="mt-4 grid gap-3" onSubmit={e => { e.preventDefault(); void send(); }}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">Telefone com DDD<input required inputMode="tel" className={field} value={phone} onChange={e => setPhone(e.target.value)} placeholder="(47) 99999-9999" /></label>
              <label className="text-sm font-medium">Nome<input className={field} value={name} onChange={e => setName(e.target.value)} placeholder="Opcional" /></label>
            </div>
            <label className="text-sm font-medium">O que ela deve falar<textarea required minLength={10} maxLength={1500} rows={5} className={field} value={guidance} onChange={e => setGuidance(e.target.value)} placeholder="Ex.: o Magno pediu para confirmar a reunião de amanhã às 14 horas e perguntar se pode ser por vídeo." /></label>
            {error ? <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
            <div className="flex gap-2"><button type="button" onClick={() => setOpen(false)} data-tone="gray" className="h-11 flex-1 rounded-xl bg-slate-600 text-sm font-semibold text-white">Cancelar</button>
              <button disabled={busy} data-tone="go" className="h-11 flex-1 rounded-xl bg-emerald-700 text-sm font-semibold text-white disabled:opacity-60">{busy ? "Chamando…" : "Ligar agora"}</button></div>
          </form>}
        {status ? <button type="button" onClick={() => setOpen(false)} data-tone="blue" className="mt-4 h-11 w-full rounded-xl bg-blue-700 text-sm font-semibold text-white">Fechar</button> : null}
      </div>
    </DialogFrame> : null}
  </>;
}
