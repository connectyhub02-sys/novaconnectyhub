"use client";
import { useEffect, useRef, useState } from "react";
import { PhoneIncoming, PhoneOff, PhoneOutgoing, Radio } from "lucide-react";
import { duration } from "@/lib/voice-pilot/activity";
import type { PanelLiveCall } from "@/lib/voice-pilot/live";

type Post = <T>(body: object) => Promise<T>;
/** Ligações em curso em todos os números da empresa. */
export function VoiceLive({ post, onEnd }: { post: Post; onEnd: () => void }) {
  const [calls, setCalls] = useState<PanelLiveCall[] | null>(null);
  const [failed, setFailed] = useState(false);
  const ended = useRef(onEnd), before = useRef("");
  useEffect(() => { ended.current = onEnd; }, [onEnd]);
  const busy = !!calls?.length;
  useEffect(() => {
    let alive = true, pending = false;
    const load = async () => {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const next = (await post<{ live: PanelLiveCall[] }>({ action: "live" })).live;
        if (!alive) return;
        // Uma ligação que sumiu da lista acabou: o histórico precisa mostrar.
        const now = next.map((c) => c.session);
        if (before.current.split(",").some((id) => id && !now.includes(id))) ended.current();
        before.current = now.join(",");
        setCalls(next); setFailed(false);
      } catch { if (alive) setFailed(true); } finally { pending = false; }
    };
    void load();
    const timer = setInterval(load, busy ? 2000 : 5000);
    return () => { alive = false; clearInterval(timer); };
  }, [post, busy]);

  if (!calls?.length) return (
    <p role="status" className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
      <Radio size={16} color="#64748b" /> {failed ? "Não foi possível ver as ligações em curso. Tentando de novo." : calls ? "Nenhuma ligação em curso agora" : "Consultando ligações em curso…"}
    </p>
  );
  return (
    <section aria-label="Ligações em curso" className="grid gap-2">
      {failed ? <p role="alert" className="text-sm text-rose-700">Sem atualização agora. Tentando de novo.</p> : null}
      {calls.map((call) => <LiveCard key={call.session} call={call} post={post} />)}
    </section>
  );
}

function LiveCard({ call, post }: { call: PanelLiveCall; post: Post }) {
  const [clock, setClock] = useState(call.seconds ?? 0);
  const [state, setState] = useState<"" | "ending" | "failed">("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (call.seconds === null) return;
    const from = Date.now() - call.seconds * 1000;
    const tick = () => setClock(Math.floor((Date.now() - from) / 1000));
    const first = setTimeout(tick, 0), timer = setInterval(tick, 500);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, [call.seconds]);
  const count = call.lines?.length ?? 0;
  useEffect(() => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; }, [count]);
  const ending = state === "ending" || call.status === "stopping";
  const Icon = call.inbound ? PhoneIncoming : PhoneOutgoing;
  async function hangup() {
    setState("ending");
    try { await post({ action: "receiver", line: call.line, revision: call.revision, control: "hangup", value: true, session: call.session }); }
    catch { setState("failed"); }
  }
  return (
    <article className="grid gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-emerald-700">
          <Icon size={19} />
          <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-pulse rounded-full border-2 border-white bg-rose-500" />
        </span>
        <div className="min-w-0 flex-1 basis-40">
          <strong className="block truncate text-sm text-slate-900">{call.name || "Contato"}{call.ending ? " · •••• " + call.ending : ""}</strong>
          <span className="block truncate text-xs text-slate-600">{call.inbound ? "Recebida" : "Realizada"} · {call.number}</span>
        </div>
        <div className="text-right" role="timer" aria-label="Tempo da ligação">
          <strong className="block text-lg tabular-nums text-emerald-800">{call.status === "ringing" ? "Chamando" : duration(clock)}</strong>
          {call.limit && call.status !== "ringing" ? <span className="block text-xs text-slate-600">de até {duration(call.limit)}</span> : null}
        </div>
        {call.manages ? (
          <button type="button" disabled={ending} onClick={() => void hangup()} style={{ color: "#be123c" }}>
            <PhoneOff size={15} /> {ending ? "Encerrando" : "Encerrar"}
          </button>
        ) : null}
      </div>
      {state === "failed" ? <p role="alert" className="text-sm text-rose-700">Não foi possível encerrar. Tente de novo.</p> : null}
      {call.lines ? (
        <div ref={box} aria-label="Conversa ao vivo" className="grid max-h-60 gap-1.5 overflow-y-auto rounded-lg bg-white p-2">
          {call.lines.length ? call.lines.map((l, i) => (
            <p key={call.lines!.length + "-" + i} className={"max-w-[85%] rounded-lg px-2.5 py-1.5 text-sm text-slate-800 " + (l.who === "agent" ? "ml-auto bg-blue-50" : "mr-auto bg-slate-100")}>
              <small className="block text-slate-500">{l.who === "agent" ? "Agente" : "Contato"}</small>{l.text}
            </p>
          )) : <p className="text-sm text-slate-500">A conversa aparece aqui conforme acontece.</p>}
        </div>
      ) : call.manages && call.status === "active" ? (
        <p className="text-xs text-slate-600">A conversa ao vivo só aparece em ligações gravadas, porque a pessoa é avisada.</p>
      ) : null}
    </article>
  );
}
