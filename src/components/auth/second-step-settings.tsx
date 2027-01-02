"use client";

import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { confirmCode, type Device } from "./second-step-actions";

type Setup = { id: string; image: string; secret: string };
const button = "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold disabled:opacity-60";

export function SecondStepSettings() {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [setup, setSetup] = useState<Setup | null>(null);
  const [removing, setRemoving] = useState<Device | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await createClient().auth.mfa.listFactors();
    if (error) { setMessage({ ok: false, text: "Não consegui consultar a entrada em duas etapas. Atualize a página." }); return; }
    setDevices(data.totp.map(item => ({ id: item.id, name: item.friendly_name || "Aplicativo autenticador" })));
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- first read of an external service
  useEffect(() => { void load(); }, [load]);

  async function start() {
    setBusy(true); setMessage(null); setRemoving(null);
    const mfa = createClient().auth.mfa;
    // A setup left halfway would block the name and count against the limit.
    const { data: current } = await mfa.listFactors();
    for (const item of current?.all ?? []) if (item.status === "unverified") await mfa.unenroll({ factorId: item.id });
    const names = new Set((current?.totp ?? []).map(item => item.friendly_name));
    let number = names.size + 1;
    while (names.has(`Celular ${number}`)) number++;
    const { data, error } = await mfa.enroll({ factorType: "totp", friendlyName: `Celular ${number}`, issuer: "ConnectyHub" });
    setBusy(false); setCode("");
    if (error) { setMessage({ ok: false, text: "Não consegui iniciar. Tente de novo." }); return; }
    setSetup({ id: data.id, image: data.totp.qr_code, secret: data.totp.secret });
  }

  async function finish(value: string) {
    if (!setup || busy || value.length !== 6) return;
    setBusy(true);
    const problem = await confirmCode(setup.id, value);
    setBusy(false); setCode("");
    if (problem) { setMessage({ ok: false, text: problem }); return; }
    setSetup(null);
    setMessage({ ok: true, text: "Pronto. No próximo login, o painel vai pedir o código do celular." });
    await load();
  }

  async function cancel() {
    if (setup) await createClient().auth.mfa.unenroll({ factorId: setup.id });
    setSetup(null); setCode(""); setMessage(null);
  }

  async function remove(device: Device) {
    setBusy(true);
    const { error } = await createClient().auth.mfa.unenroll({ factorId: device.id });
    setBusy(false); setRemoving(null);
    setMessage(error ? { ok: false, text: "Não consegui remover. Saia, entre de novo com o código e repita." } : { ok: true, text: `${device.name} foi removido.` });
    await load();
  }

  const active = Boolean(devices?.length);
  return (
    <section className="ch-panel mb-4 rounded-xl border border-slate-200 p-4">
      <div className="flex flex-wrap items-center gap-3">
        {active ? <ShieldCheck className="shrink-0 text-emerald-600" size={22} /> : <ShieldAlert className="shrink-0 text-amber-600" size={22} />}
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-base font-semibold text-slate-900">Entrada em duas etapas{devices ? <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${active ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{active ? "Ligada" : "Desligada"}</span> : null}</h2>
          <p className="text-sm text-slate-600">{active ? "Além da senha ou do Google, o painel pede o código do seu celular." : "Mesmo que descubram sua senha, ninguém entra sem o código do seu celular."}</p>
        </div>
        {devices && !setup ? <button className={`${button} ${active ? "border border-slate-300 text-slate-700" : "bg-slate-900 text-white"}`} disabled={busy} onClick={start} type="button">{busy ? <Loader2 className="animate-spin" size={15} /> : null}{active ? "Adicionar outro celular" : "Ligar"}</button> : null}
      </div>

      {setup ? (
        <div className="mt-4 flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row">
          {/* eslint-disable-next-line @next/next/no-img-element -- one-time image, never cached or optimized */}
          <img alt="Código para ler com o aplicativo autenticador" className="h-44 w-44 shrink-0 self-center rounded-lg border border-slate-200 bg-white p-2 sm:self-start" src={setup.image} />
          <form className="min-w-0 flex-1" onSubmit={event => { event.preventDefault(); void finish(code); }}>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
              <li>No celular, abra o Google Authenticator ou outro aplicativo autenticador.</li>
              <li>Toque em adicionar e leia a imagem. Se estiver neste celular, copie a chave abaixo.</li>
              <li>Digite aqui os 6 números que aparecerem.</li>
            </ol>
            <p className="mt-2 break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-700">{setup.secret}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <input aria-label="Código de 6 números" autoComplete="one-time-code" className="min-h-9 w-32 rounded-lg border border-slate-300 bg-white px-3 text-center font-mono text-base tracking-widest text-slate-900" inputMode="numeric" maxLength={6} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" value={code} />
              <button className={`${button} bg-slate-900 text-white`} disabled={busy || code.length !== 6} type="submit">{busy ? <Loader2 className="animate-spin" size={15} /> : null}Confirmar</button>
              <button className={`${button} text-slate-600`} disabled={busy} onClick={cancel} type="button">Cancelar</button>
            </div>
          </form>
        </div>
      ) : null}

      {active && !setup ? (
        <ul className="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-3">
          {devices!.map(device => <li className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1 text-sm text-slate-700" key={device.id}>{device.name}<button className="min-h-9 text-rose-700 hover:underline" disabled={busy} onClick={() => setRemoving(device)} type="button">Remover</button></li>)}
        </ul>
      ) : null}
      {removing ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-900" role="alertdialog">
          <span className="min-w-0 flex-1 basis-56">{devices?.length === 1 ? "Sem nenhum celular, a entrada volta a pedir só a senha. Remover mesmo assim?" : `Remover ${removing.name}?`}</span>
          <button className={`${button} bg-rose-700 text-white`} disabled={busy} onClick={() => remove(removing)} type="button">Remover</button>
          <button className={`${button} text-slate-700`} onClick={() => setRemoving(null)} type="button">Manter</button>
        </div>
      ) : null}
      {message ? <p className={`mt-3 rounded-lg p-3 text-sm ${message.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"}`} role="status">{message.text}</p> : null}
    </section>
  );
}
