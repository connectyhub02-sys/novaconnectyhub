"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, MessageCircle } from "lucide-react";

type Release = { id: string; code: string; number: string; numberLabel: string; message: string };
const onPhone = () => /android|iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /macintosh/i.test(navigator.userAgent));

/**
 * The person confirms the number by writing to us. Computer: WhatsApp opens in a tab reserved by the click, because
 * browsers block tabs opened after a request. Phone: the app opens and this page stays behind, waiting.
 */
export function useWhatsappRelease(onReleased: () => void) {
  const [release, setRelease] = useState<Release | null>(null);
  const [working, setWorking] = useState(false);
  const [released, setReleased] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = useRef(onReleased);
  useEffect(() => { done.current = onReleased; });

  /** `before` saves what must exist before the message is prepared. Returning false stops here. */
  async function open(phone: string, before?: () => Promise<boolean | void>) {
    if (working) return;
    const tab = onPhone() ? null : window.open("about:blank", "_blank");
    setWorking(true); setReleased(false); setError(null);
    try {
      if (before && await before() === false) { tab?.close(); return; }
      const response = await fetch("/api/account/phone-verification", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone }) });
      const data = await response.json().catch(() => null) as (Release & { error?: string }) | null;
      if (!response.ok || !data?.id) throw new Error(data?.error ?? "Não foi possível abrir o WhatsApp. Tente novamente.");
      setRelease(data);
      const text = encodeURIComponent(data.message);
      if (onPhone()) window.location.href = `whatsapp://send?phone=${data.number}&text=${text}`;
      else if (tab) tab.location.replace(`https://wa.me/${data.number}?text=${text}`);
    } catch (problem) {
      tab?.close();
      setError(problem instanceof Error ? problem.message : "Não foi possível abrir o WhatsApp. Tente novamente.");
    } finally { setWorking(false); }
  }

  const id = release?.id;
  useEffect(() => {
    if (!id || released) return;
    let alive = true, busy = false;
    const check = async () => {
      if (busy) return;
      busy = true;
      const data = await fetch(`/api/account/phone-verification?id=${id}`, { cache: "no-store" })
        .then(response => response.ok ? response.json() as Promise<{ state: string; error: string | null }> : null).catch(() => null);
      busy = false;
      if (!alive || !data) return;
      if (data.state === "released") { setReleased(true); done.current(); }
      if (data.state === "failed") { setRelease(null); setError(data.error ?? "Não foi possível liberar com este WhatsApp."); }
      if (data.state === "expired") { setRelease(null); setError("O tempo desta liberação acabou. Abra o WhatsApp de novo."); }
    };
    const timer = window.setInterval(check, 3000), back = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", back);
    return () => { alive = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", back); };
  }, [id, released]);

  return { open, release, released, working, error, setError };
}

export function WhatsappReleaseWait({ flow, onOpen, onEdit, doneText }: {
  flow: ReturnType<typeof useWhatsappRelease>; onOpen: () => void; onEdit?: () => void; doneText: string;
}) {
  if (flow.released) return (
    <div role="status" className="grid justify-items-center gap-2 py-6 text-center">
      <CheckCircle2 className="size-12 text-emerald-600" aria-hidden="true" />
      <p className="text-lg font-semibold text-slate-900">{doneText}</p>
    </div>
  );
  return (
    <div className="grid gap-4">
      <p className="text-[15px] leading-6 text-slate-600">Envie a mensagem que já está escrita. Assim que ela chegar, seguimos daqui sozinhos.</p>
      <button type="button" onClick={onOpen} disabled={flow.working}
        className="inline-flex w-full py-2.5 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-[15px] font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-60">
        {flow.working ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <MessageCircle className="size-5" aria-hidden="true" />}
        {flow.release ? "Abrir o WhatsApp de novo" : "Abrir o WhatsApp"}
      </button>
      {flow.release ? <>
        <p role="status" className="flex items-center justify-center gap-2 text-sm font-medium text-slate-600"><Loader2 className="size-4 animate-spin text-blue-700" aria-hidden="true" />Esperando a sua mensagem</p>
        <p className="rounded-xl bg-slate-50 px-3 py-2.5 text-center text-sm leading-6 text-slate-600">
          Se não abrir, mande <strong className="whitespace-nowrap font-semibold text-slate-900">{flow.release.code}</strong> do seu celular para <strong className="whitespace-nowrap font-semibold text-slate-900">{flow.release.numberLabel}</strong>
        </p>
      </> : null}
      {flow.error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{flow.error}</p> : null}
      {onEdit ? <button type="button" onClick={onEdit} className="py-1.5 text-sm font-medium text-slate-500 hover:text-slate-800">Corrigir meus dados</button> : null}
    </div>
  );
}
