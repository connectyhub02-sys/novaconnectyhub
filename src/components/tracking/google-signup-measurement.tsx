"use client";
import { useEffect, useState } from "react";
const endpoint = "/api/account/google-signup-measurement";
/** Render only after the authenticated account-completion flow confirms completion. */
export function GoogleSignupMeasurement({ completedAt }: { completedAt: string }) {
  const [receipt, setReceipt] = useState<string | null>(null), [choice, setChoice] = useState<string | null>(null);
  useEffect(() => {
    if (Date.now() - Date.parse(completedAt) > 30 * 60_000) return;
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(r => r.ok ? r.json() : null).then(d => {
      if (!d?.active || !/^[a-f0-9]{64}$/.test(d.eventId) || controller.signal.aborted) return;
      // Previously handled receipts are not replayed; the Ads transaction ID also deduplicates reloads.
      try { if (localStorage.getItem(`connecty:signup-measurement:${d.eventId}`)) return; } catch { /* Google still receives a stable event ID. */ }
      setReceipt(d.eventId);
    }).catch(() => {});
    return () => controller.abort();
  }, [completedAt]);
  if (!receipt) return null;
  function choose(value: "granted" | "denied") {
    try { localStorage.setItem(`connecty:signup-measurement:${receipt}`, value); } catch { /* Choice lasts this session. */ }
    setChoice(value);
  }
  if (choice === "denied") return null;
  if (choice === "granted") return <iframe title="Medição autorizada deste cadastro" src={`${endpoint}?format=frame`} className="hidden" referrerPolicy="no-referrer" onLoad={e => e.currentTarget.contentWindow?.postMessage({ type: "connectyhub:signup-consent", granted: true }, location.origin)} />;
  return <aside aria-label="Medição opcional do cadastro" className="fixed bottom-4 right-4 z-[100] max-w-sm rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-900 shadow-lg">
    <p className="font-semibold">Medição opcional do cadastro</p><p className="mt-2">Permite enviar a confirmação deste cadastro ao Google Ads para medir os anúncios da ConnectyHub? Não incluímos nome, e-mail, telefone ou conteúdo do painel no evento. O Google recebe informações técnicas do navegador e pode usar cookies para atribuição. Recusar não muda seu acesso.</p>
    <div className="mt-3 flex gap-3"><button className="rounded-lg border px-3 py-2" onClick={() => choose("denied")}>Recusar</button><button className="rounded-lg bg-blue-600 px-3 py-2 text-white" onClick={() => choose("granted")}>Permitir medição</button></div>
  </aside>;
}
