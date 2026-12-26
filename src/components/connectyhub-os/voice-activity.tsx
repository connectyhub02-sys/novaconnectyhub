"use client";
import { useState, useEffect } from "react";
import { Headphones, Clock3, Timer, PhoneIncoming, PhoneOutgoing } from "lucide-react";
import { activity, duration, type Call } from "@/lib/voice-pilot/activity";
import { VoiceRecording } from "./voice-recording";
import styles from "./voice-pilot.module.css";

export function VoiceActivity({
  calls,
  status,
  post,
}: {
  calls: Call[];
  status: Record<string, string>;
  post: <T>(body: object) => Promise<T>;
}) {
  const [open, setOpen] = useState("");
  const [direction, setDirection] = useState(""),
    [digits, setDigits] = useState("");
  const { incoming, outgoing, total, average, bins, measured, rows } = activity(
    calls,
    direction,
    digits,
  );
  const max = Math.max(1, ...bins.map((b) => b.incoming + b.outgoing));
  return (
    <>
      <div className={styles.row}>
        <select
          aria-label="Direção"
          value={direction}
          onChange={(e) => setDirection(e.target.value)}
        >
          <option value="">Entradas e saídas</option>
          <option value="in">Recebidas</option>
          <option value="out">Realizadas</option>
        </select>
        <input
          aria-label="Final do telefone"
          inputMode="numeric"
          placeholder="Final do telefone"
          maxLength={4}
          value={digits}
          onChange={(e) => setDigits(e.target.value.replace(/\D/g, ""))}
        />
        <small>{rows.length} chamadas no filtro</small>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {(
          [
            [
              "Recebidas",
              incoming,
              PhoneIncoming,
              "text-emerald-700 bg-emerald-50",
            ],
            ["Realizadas", outgoing, PhoneOutgoing, "text-blue-700 bg-blue-50"],
            [
              "Tempo total",
              duration(total),
              Clock3,
              "text-indigo-700 bg-indigo-50",
            ],
            [
              "Tempo médio",
              duration(average),
              Timer,
              "text-violet-700 bg-violet-50",
            ],
          ] as const
        ).map(([label, n, Icon, color]) => (
          <div key={label} className={"rounded-xl p-3 " + color}>
            <span className="flex items-center gap-1.5 text-xs font-medium">
              <Icon size={15} />
              {label}
            </span>
            <strong className="mt-1 block text-base tabular-nums lg:text-xl">
              {n}
            </strong>
          </div>
        ))}
      </div>
      {!!bins.length && (
        <figure className="rounded-xl border border-slate-200 p-3">
          <figcaption className="mb-3 flex flex-wrap items-center gap-3 text-xs">
            <strong className="mr-auto">Chamadas por dia · Brasília</strong>
            <span className="text-emerald-700">● Recebidas</span>
            <span className="text-blue-700">● Realizadas</span>
          </figcaption>
          <div className="flex max-w-full gap-2 overflow-x-auto">
            {bins.map((b) => (
              <div
                className="min-w-12 flex-1 text-center text-xs tabular-nums"
                key={b.label}
                title={
                  b.label +
                  " · " +
                  b.incoming +
                  " recebidas e " +
                  b.outgoing +
                  " realizadas"
                }
              >
                <div className="flex h-28 flex-col items-center justify-end border-b border-slate-200">
                  <span>{b.incoming + b.outgoing}</span>
                  <div
                    className="w-8 rounded-t bg-blue-600"
                    style={{ height: (80 * b.outgoing) / max }}
                  />
                  <div
                    className="w-8 bg-emerald-600"
                    style={{ height: (80 * b.incoming) / max }}
                  />
                </div>
                <span className="mt-1 block">{b.label.slice(0, 5)}</span>
              </div>
            ))}
          </div>
        </figure>
      )}
      <p>
        Tempo em horas, minutos e segundos. {measured} de {rows.length} chamadas
        com duração informada pela operadora.
      </p>
      {open ? <VoiceRecording key={open} id={open} post={post} close={() => setOpen("")} /> : null}
      <div className={styles.list}>
        {rows.map((c) => (
          <div key={c.id} className={styles.item}>
            {c.inbound ? (
              <PhoneIncoming size={16} color="#048365" />
            ) : (
              <PhoneOutgoing size={16} color="#2563eb" />
            )}
            <span>
              {c.inbound ? "Recebida" : "Realizada"} ·{" "}
              {c.ending ? "•••• " + c.ending : "Número indisponível"} ·{" "}
              {c.video ? "Vídeo" : "Voz"}
            </span>
            <span>
              {status[c.result] ?? "A confirmar"} ·{" "}
              {c.seconds === null
                ? "Duração indisponível"
                : duration(c.seconds)}
            </span>
            <small>{time(c.at)}</small>
            {c.recording?.status === "ready" ? (
              <button type="button" aria-pressed={open === c.recording.id} onClick={() => setOpen(c.recording!.id)}><Headphones size={15} color="#7c3aed" /> Ouvir</button>
            ) : c.recording && ["pending", "failed", "discarded", "expired"].includes(c.recording.status) ? (
              <small>{({ pending: "Preparando gravação", failed: "Gravação indisponível", discarded: "Gravação descartada", expired: "Gravação vencida" } as Record<string, string>)[c.recording.status]}</small>
            ) : null}
          </div>
        ))}
        {!rows.length && <p>Nenhum registro para exibir.</p>}
      </div>
    </>
  );
}
const time = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: "short",
  });
type Details = {
  receiver: unknown;
  events:
    | {
        id: string;
        kind: string;
        created_at: string;
        result: string;
        seconds: number | null;
      }[]
    | null;
  queue: { id: string; name: string; starts_at: string }[] | null;
};
export function SdrHistory({
  line,
  post,
}: {
  line: string;
  post: <T>(body: object) => Promise<T>;
}) {
  const [data, set] = useState<Details | null>(),
    [error, fail] = useState(false);
  useEffect(() => {
    let alive = true,
      pending = false;
    async function refresh() {
      if (pending || document.hidden) return;
      pending = true;
      try {
        const r = await post<Details>({
          action: "receiver",
          line,
          details: true,
        });
        if (alive) {
          set(r.receiver ? r : null);
          fail(false);
        }
      } catch {
        if (alive) fail(true);
      } finally {
        pending = false;
      }
    }
    void refresh();
    const id = setInterval(refresh, 15000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [line, post]);
  if (error)
    return <p role="alert">Histórico indisponível. Tentando novamente…</p>;
  if (!data)
    return (
      <p>
        {data === null
          ? "Linha fora do piloto de SDR."
          : "Consultando a linha…"}
      </p>
    );
  return (
    <>
      <h3 className="font-semibold">Próximas ligações · Brasília</h3>
      <div className={styles.list}>
        {data.queue?.length ? (
          data.queue.map((b) => (
            <div className={styles.item} key={b.id}>
              {time(b.starts_at)} · {b.name}
            </div>
          ))
        ) : (
          <p>
            {data.queue ? "Nenhuma reserva de voz." : "Agenda indisponível."}
          </p>
        )}
      </div>
      <h3 className="font-semibold">Últimos 15 eventos do SDR e da linha</h3>
      <div className={styles.list}>
        {data.events?.length ? (
          data.events.map((e) => (
            <div className={styles.item} key={e.id}>
              {time(e.created_at)} ·{" "}
              {e.kind === "incoming"
                ? "Entrada"
                : e.kind === "callback"
                  ? "Retorno"
                  : e.kind === "guided"
                    ? "Recado da equipe"
                    : e.kind === "requested"
                      ? "Pedida pelo contato"
                      : "SDR"}{" "}
              · {e.result} {e.seconds != null ? duration(e.seconds) : ""}
            </div>
          ))
        ) : (
          <p>
            {data.events
              ? "Sem atividade registrada."
              : "Histórico indisponível."}
          </p>
        )}
      </div>
    </>
  );
}
