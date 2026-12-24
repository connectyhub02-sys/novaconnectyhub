"use client";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { peaks } from "@/lib/voice-pilot/peaks";

const bars = 64, speeds = [1, 1.5, 2];
const clock = (n: number) => `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;
/** Uma ligação longa cabe na memória: para desenhar as ondas basta uma taxa baixa. */
async function wave(bytes: ArrayBuffer) {
  const audio = await new OfflineAudioContext(1, 1, 8000).decodeAudioData(bytes);
  return { peaks: peaks(audio.getChannelData(0), bars), duration: audio.duration };
}

/** Player no estilo do WhatsApp. Baixa o áudio inteiro antes de tocar, para avançar e voltar sem novas consultas. */
export function VoicePlayer({ src }: { src: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [url, setUrl] = useState(""), [shape, setShape] = useState<number[]>([]), [total, setTotal] = useState(0);
  const [at, setAt] = useState(0), [playing, setPlaying] = useState(false), [speed, setSpeed] = useState(1), [error, setError] = useState(""), [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const stop = new AbortController();
    let made = "";
    void (async () => {
      try {
        const r = await fetch(src, { signal: stop.signal, cache: "no-store" });
        if (!r.ok) throw Error("status");
        const bytes = await r.arrayBuffer();
        if (stop.signal.aborted) return;
        made = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
        setUrl(made);
        // Sem as ondas o áudio ainda toca.
        const drawn = await wave(bytes).catch(() => null);
        if (!drawn || stop.signal.aborted) return;
        setShape(drawn.peaks);
        setTotal(drawn.duration);
      } catch {
        if (!stop.signal.aborted) setError("Não foi possível carregar o áudio.");
      }
    })();
    return () => { stop.abort(); if (made) URL.revokeObjectURL(made); };
  }, [src, attempt]);
  // Acompanha o som quadro a quadro: a barra corre em vez de pular.
  useEffect(() => {
    if (!playing) return;
    let id = 0;
    const tick = () => { setAt(audio.current?.currentTime ?? 0); id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing]);
  if (error) return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 text-sm">{error}
      <button type="button" onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Tentar de novo</button></div>
  );
  const done = total ? at / total : 0, head = Math.min(bars - 1, Math.floor(done * bars));
  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (!el.paused) return el.pause();
    el.playbackRate = speed;
    el.play().catch(() => setError("O navegador não conseguiu tocar o áudio."));
  };
  const next = () => {
    const value = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setSpeed(value);
    if (audio.current) audio.current.playbackRate = value;
  };
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
      <button type="button" aria-label={playing ? "Pausar gravação" : "Tocar gravação"} disabled={!url} onClick={toggle}
        style={{ width: 44, height: 44, padding: 0, borderRadius: 999, background: url ? "#7c3aed" : "#c4b5fd", borderColor: "transparent", color: "#fff", justifyContent: "center", flexShrink: 0 }}>
        {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="relative h-10">
          <div aria-hidden="true" data-wave={shape.length ? "ready" : "loading"} className={"flex h-full items-center gap-[2px]" + (url ? "" : " animate-pulse")}>
            {Array.from({ length: bars }, (_, i) => {
              const live = playing && Math.abs(i - head) < 3;
              return <span key={i} className="min-w-0 flex-1 rounded-full" style={{
                height: `${Math.max(10, (shape[i] ?? 0.12) * 84) * (live ? 1.02 + 0.17 * Math.sin(at * 14 + i * 1.7) : 1)}%`,
                background: shape.length && i / bars < done ? "#7c3aed" : "#cbd5e1" }} />;
            })}
          </div>
          <input type="range" aria-label="Posição da gravação" min={0} max={total || 1} step={0.1} value={Math.min(at, total || 1)} disabled={!url || !total}
            aria-valuetext={`${clock(at)} de ${clock(total)}`}
            onChange={(e) => { const value = Number(e.target.value); setAt(value); if (audio.current) audio.current.currentTime = value; }}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", minHeight: 0, padding: 0, margin: 0, border: 0, opacity: 0, cursor: "pointer" }} />
        </div>
        <div className="mt-1 flex justify-between text-xs tabular-nums text-slate-600"><span>{url ? clock(at) : "Carregando áudio…"}</span><span>{total ? clock(total) : ""}</span></div>
      </div>
      <button type="button" aria-label={`Velocidade ${speed}x`} disabled={!url} onClick={next} style={{ flexShrink: 0, minWidth: 48, justifyContent: "center", borderRadius: 999 }}>{String(speed).replace(".", ",")}x</button>
      <audio ref={audio} src={url || undefined} onLoadedMetadata={(e) => { const n = e.currentTarget.duration; if (Number.isFinite(n)) setTotal((old) => old || n); }}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setAt(0); if (audio.current) audio.current.currentTime = 0; }} />
    </div>
  );
}
