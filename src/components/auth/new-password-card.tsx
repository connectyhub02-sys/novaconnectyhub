"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { ConnectyLogo } from "@/components/brand/connecty-logo";

const field = "h-12 w-full rounded-md border border-white/15 bg-black/40 px-4 text-white outline-none focus:border-[#0aff0a]";
const action = "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-[#0aff0a] px-4 text-sm font-bold text-black hover:bg-[#5cff5c] disabled:opacity-60";
export function NewPasswordCard({ code }: { code: string }) {
  const [password, setPassword] = useState(""), [again, setAgain] = useState(""), [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState(false);
  // The code leaves the address bar and the history as soon as the page opens.
  useEffect(() => { if (code) window.history.replaceState(null, "", "/nova-senha"); }, [code]);
  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (password !== again) { setError("As duas senhas estão diferentes."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/account/nova-senha", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setDone(true);
    } catch (e) { setError(e instanceof Error && e.message ? e.message : "Não foi possível salvar agora."); } finally { setBusy(false); }
  }
  return <main className="grid min-h-screen place-items-center bg-[#050505] px-4 py-10 text-white">
    <section className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-6 sm:p-8">
      <ConnectyLogo className="h-5 w-[156px]" tone="white" type="full" />
      {done ? <><CheckCircle2 className="mt-8 text-[#0aff0a]" size={34} /><h1 className="mt-3 text-2xl font-bold">Senha criada</h1><p className="mt-2 text-sm text-zinc-300">Entre no painel com a nova senha. Os outros aparelhos foram desconectados.</p><Link href="/login" className={`${action} mt-6`}>Entrar no painel</Link></>
        : !code ? <><h1 className="mt-8 text-2xl font-bold">Peça o seu link</h1><p className="mt-2 text-sm text-zinc-300">O link para criar uma nova senha chega no WhatsApp cadastrado na sua conta.</p><a href="/contato/senha" className={`${action} mt-6`}>Pedir pelo WhatsApp</a></>
          : <form onSubmit={save} className="mt-8 grid gap-4">
            <div><h1 className="text-2xl font-bold">Crie uma nova senha</h1><p className="mt-2 text-sm text-zinc-300">Use 8 letras ou números, no mínimo.</p></div>
            <label className="grid gap-1.5 text-sm font-medium">Nova senha<span className="relative"><input required minLength={8} maxLength={128} autoComplete="new-password" type={show ? "text" : "password"} className={`${field} pr-12`} value={password} onChange={e => setPassword(e.target.value)} />
              <button type="button" aria-label={show ? "Esconder a senha" : "Mostrar a senha"} onClick={() => setShow(v => !v)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-zinc-300">{show ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
            <label className="grid gap-1.5 text-sm font-medium">Repita a senha<input required minLength={8} maxLength={128} autoComplete="new-password" type={show ? "text" : "password"} className={field} value={again} onChange={e => setAgain(e.target.value)} /></label>
            {error ? <p role="alert" className="rounded-md bg-rose-500/15 px-3 py-2 text-sm text-rose-200">{error}</p> : null}
            <button disabled={busy} className={action}>{busy ? <Loader2 size={16} className="animate-spin" /> : null}Salvar nova senha</button>
          </form>}
    </section>
  </main>;
}
