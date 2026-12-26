"use client";

import { useEffect, useState } from "react";
import { Ban, CheckCircle2, Loader2 } from "lucide-react";
import { DialogFrame } from "@/components/ui/dialog-frame";

/** Blocks or releases the contact open in Atendimento. What WhatsApp says now decides which of the two is offered. */
export function BlockLeadDialog({ leadId, name, onClose, onChanged }: { leadId: string; name: string; onClose: () => void; onChanged: (blocked: boolean) => void }) {
  const [blocked, setBlocked] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/dashboard/whatsapp-business?leadId=${encodeURIComponent(leadId)}`, { cache: "no-store", signal: controller.signal })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error); setBlocked(data.blocked); })
      .catch(reason => { if (!controller.signal.aborted) setError(reason instanceof Error && reason.message ? reason.message : "Não foi possível consultar o WhatsApp agora."); });
    return () => controller.abort();
  }, [leadId]);

  async function confirm() {
    setBusy(true); setError(null);
    try {
      const response = await fetch("/api/dashboard/whatsapp-business", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: blocked ? "unblock" : "block", leadId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setBlocked(data.blocked); setDone(true); onChanged(data.blocked);
    } catch (reason) { setError(reason instanceof Error && reason.message ? reason.message : "Não foi possível concluir agora."); }
    finally { setBusy(false); }
  }

  const release = done ? !blocked : blocked === true;
  return (
    <DialogFrame onClose={busy ? () => {} : onClose} className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 px-4 py-6 backdrop-blur-sm" aria-labelledby="block-lead-title">
      <button className="absolute inset-0 cursor-default" type="button" aria-label="Fechar" onClick={busy ? undefined : onClose} />
      <div className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl shadow-black/30">
        <span className={`mx-auto grid size-14 place-items-center rounded-full ${release ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-600"}`}>
          {release ? <CheckCircle2 size={26} aria-hidden="true" /> : <Ban size={26} aria-hidden="true" />}
        </span>
        <h2 id="block-lead-title" className="mt-4 text-lg font-bold text-slate-900">
          {done ? (blocked ? "Contato bloqueado" : "Contato desbloqueado") : release ? `Desbloquear ${name}?` : `Bloquear ${name} no WhatsApp?`}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {release
            ? done ? "Ele já pode mandar mensagens e ligar de novo para este número." : "O contato volta a poder mandar mensagens e ligar para este número."
            : done ? "Ele não consegue mais mandar mensagens nem ligar para este número. O histórico da conversa continua aqui."
              : "Use para golpe, spam ou abuso. O contato não consegue mais mandar mensagens nem ligar para este número. Para desfazer, use este mesmo botão."}
        </p>
        {error ? <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
        <div className="mt-5 flex gap-2">
          {done ? (
            <button type="button" onClick={onClose} className="h-11 flex-1 rounded-xl bg-blue-700 text-sm font-semibold text-white">Fechar</button>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={onClose} className="h-11 flex-1 rounded-xl bg-slate-600 text-sm font-semibold text-white">Cancelar</button>
              <button type="button" disabled={busy || blocked === null} onClick={() => void confirm()} className={`inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60 ${release ? "bg-emerald-700" : "bg-rose-600"}`}>
                {busy || (blocked === null && !error) ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{release ? "Desbloquear" : "Bloquear"}
              </button>
            </>
          )}
        </div>
      </div>
    </DialogFrame>
  );
}
