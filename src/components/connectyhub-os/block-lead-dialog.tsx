"use client";

import { useState } from "react";
import { Ban, Loader2 } from "lucide-react";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { blockLeadOnWhatsapp } from "@/lib/orkesio/lead-block-action";

/** Confirms "Bloquear no WhatsApp" for the contact open in Atendimento. */
export function BlockLeadDialog({ leadId, name, onClose, onBlocked }: {
  leadId: string; name: string; onClose: () => void; onBlocked: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function confirm() {
    setBusy(true);
    setError(null);
    const result = await blockLeadOnWhatsapp(leadId).catch(() => ({ ok: false as const, error: "Não foi possível bloquear agora." }));
    setBusy(false);
    if (result.ok) {
      setDone(true);
      onBlocked();
    } else {
      setError(result.error);
    }
  }

  return (
    <DialogFrame onClose={busy ? () => {} : onClose} className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 px-4 py-6 backdrop-blur-sm" aria-labelledby="block-lead-title">
      <button className="absolute inset-0 cursor-default" type="button" aria-label="Fechar" onClick={busy ? undefined : onClose} />
      <div className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl shadow-black/30">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-rose-100 text-rose-600 ring-8 ring-rose-50">
          <Ban size={26} aria-hidden="true" />
        </span>
        <h2 id="block-lead-title" className="mt-4 text-lg font-bold text-slate-900">
          {done ? "Contato bloqueado" : `Bloquear ${name} no WhatsApp?`}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {done
            ? "Ele não consegue mais mandar mensagens nem ligar para este número. O histórico da conversa continua aqui."
            : "Use para golpe, spam ou abuso. O contato não consegue mais mandar mensagens nem ligar para este número. Para desfazer, vá em WhatsApp Business › Bloqueados."}
        </p>
        {error ? <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
        <div className="mt-5 flex gap-2">
          {done ? (
            <button type="button" onClick={onClose} className="h-11 flex-1 rounded-xl bg-blue-600 text-sm font-semibold text-white hover:bg-blue-700">Fechar</button>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={onClose} className="h-11 flex-1 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
              <button type="button" disabled={busy} onClick={() => void confirm()} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-70">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />} Bloquear
              </button>
            </>
          )}
        </div>
      </div>
    </DialogFrame>
  );
}
