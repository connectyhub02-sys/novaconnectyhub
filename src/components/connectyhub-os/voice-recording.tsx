"use client";
import { useEffect, useRef, useState } from "react";
import { FileText, Headphones, Sparkles, Trash2, X } from "lucide-react";
import { VoicePlayer } from "./voice-player";
import type { Turn } from "@/lib/voice-pilot/recordings";

type Saved = { id: string; summary: string | null; transcript: Turn[] | null; expires_at: string };
const clock = (n: number) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;

/** Player da ligação escolhida, com resumo e conversa. Aparece acima da lista. */
export function VoiceRecording({ id, post, close }: { id: string; post: <T>(body: object) => Promise<T>; close: () => void }) {
  const [data, setData] = useState<Saved>(), [error, setError] = useState(""), [asking, setAsking] = useState(false), [gone, setGone] = useState(false);
  const box = useRef<HTMLElement>(null);
  // A lista é longa: quem toca em Ouvir lá embaixo precisa ver o player.
  // As chaves importam: o Chrome novo devolve uma promessa aqui, e um efeito não pode retornar isso.
  useEffect(() => { void box.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }, [data]);
  useEffect(() => {
    let alive = true;
    post<{ recording: Saved }>({ action: "recording", call: id }).then((r) => alive && setData(r.recording), () => alive && setError("Não foi possível abrir a gravação."));
    return () => { alive = false; };
  }, [id, post]);
  const remove = () => post({ action: "recording-delete", call: id }).then(() => setGone(true), () => setError("Não foi possível apagar. Tente de novo."));
  return (
    <section ref={box} aria-label="Gravação da ligação" className="grid scroll-mt-20 gap-3 rounded-xl border border-violet-200 bg-violet-50/50 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="mr-auto inline-flex items-center gap-2 text-sm"><Headphones size={17} color="#7c3aed" /> Gravação da ligação</strong>
        {data && !gone ? (asking
          ? <><span className="text-sm">Apagar para sempre?</span><button type="button" onClick={remove}>Sim, apagar</button><button type="button" onClick={() => setAsking(false)}>Não</button></>
          : <button type="button" onClick={() => setAsking(true)}><Trash2 size={15} color="#be123c" /> Apagar</button>) : null}
        <button type="button" aria-label="Fechar gravação" onClick={close}><X size={15} /></button>
      </div>
      {error ? <p role="alert">{error}</p> : null}
      {gone ? <p role="status">Gravação apagada.</p> : !data ? (error ? null : <p role="status">Abrindo a gravação…</p>) : (
        <>
          <VoicePlayer src={"/api/dashboard/voice-pilot/recording?call=" + id} />
          {data.summary ? (
            <div className="rounded-lg bg-white p-3"><span className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles size={15} color="#d97706" /> Resumo</span><p className="mt-1 leading-5">{data.summary}</p></div>
          ) : null}
          {data.transcript?.length ? (
            <div className="rounded-lg bg-white p-3">
              <span className="flex items-center gap-1.5 text-sm font-semibold"><FileText size={15} color="#2563eb" /> Conversa</span>
              <ol className="mt-2 grid max-h-80 gap-2 overflow-y-auto">
                {data.transcript.map((t, i) => (
                  <li key={i} className={"max-w-[85%] rounded-xl px-3 py-2 text-sm leading-5 " + (t.who === "agent" ? "justify-self-end bg-blue-50" : "justify-self-start bg-slate-100")}>
                    <small className="block">{t.who === "agent" ? "Agente" : "Contato"} · {clock(t.at)}</small>{t.text}
                  </li>
                ))}
              </ol>
            </div>
          ) : null}
          <small>Apagada automaticamente em {new Date(data.expires_at).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.</small>
        </>
      )}
    </section>
  );
}
