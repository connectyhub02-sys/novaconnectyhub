"use client";

import { Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { confirmCode, listDevices, type Device } from "./second-step-actions";

export function SecondStepCard({ next }: { next: string }) {
  const [devices, setDevices] = useState<Device[]>([]);
  const [device, setDevice] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void listDevices().then(found => {
      setDevices(found);
      setDevice(found[0]?.id ?? "");
      if (!found.length) setError("Não consegui abrir a confirmação. Atualize a página.");
    });
  }, []);

  async function submit(value: string) {
    if (busy || value.length !== 6) return;
    setBusy(true); setError("");
    // The phone can fill the code before the list of devices arrives.
    const target = device || (await listDevices())[0]?.id;
    const problem = target ? await confirmCode(target, value) : "Não consegui abrir a confirmação. Atualize a página.";
    if (!problem) { window.location.assign(next); return; }
    setBusy(false); setCode(""); setError(problem);
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#050505] px-4 py-8 text-white">
      <form className="w-full max-w-sm rounded-lg border border-white/[0.1] bg-[#0c0c0e] p-5" onSubmit={event => { event.preventDefault(); void submit(code); }}>
        <ShieldCheck className="text-[#0aff0a]" size={26} />
        <h1 className="mt-3 text-xl font-semibold">Confirme que é você</h1>
        <p className="mt-1 text-sm leading-6 text-zinc-400">Digite o código de 6 números que aparece no aplicativo autenticador do seu celular.</p>
        {devices.length > 1 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {devices.map(item => <button aria-pressed={item.id === device} className={`min-h-9 rounded-md border px-3 text-sm ${item.id === device ? "border-[#0aff0a] text-[#0aff0a]" : "border-white/15 text-zinc-300"}`} key={item.id} onClick={() => setDevice(item.id)} type="button">{item.name}</button>)}
          </div>
        ) : null}
        <input
          aria-label="Código de 6 números" autoComplete="one-time-code" autoFocus inputMode="numeric" maxLength={6} placeholder="000000" value={code}
          className="mt-4 w-full rounded-md border border-white/15 bg-black px-3 py-3 text-center font-mono text-2xl tracking-[0.35em] text-white outline-none focus:border-[#0aff0a]"
          onChange={event => { const value = event.target.value.replace(/\D/g, "").slice(0, 6); setCode(value); if (value.length === 6) void submit(value); }}
        />
        {error ? <p className="mt-3 rounded-md border border-rose-300/25 bg-rose-300/8 p-3 text-sm text-rose-100" role="alert">{error}</p> : null}
        <button className="mt-4 inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-md bg-[#0aff0a] px-4 py-2.5 text-sm font-bold text-black disabled:opacity-60" disabled={busy || code.length !== 6} type="submit">
          {busy ? <Loader2 className="animate-spin" size={16} /> : null}Entrar
        </button>
        {/* A full request, so the server ends the session. */}
        <button className="mt-4 w-full text-center text-sm text-zinc-400 hover:text-white" onClick={() => window.location.assign("/auth/signout")} type="button">Sair e entrar com outra conta</button>
      </form>
    </main>
  );
}
