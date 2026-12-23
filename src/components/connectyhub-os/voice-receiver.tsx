"use client";
import { useEffect, useState, useRef } from "react";
import {
  PhoneIncoming,
  PhoneOutgoing,
  PhoneForwarded,
  PhoneOff,
  Volume2,
  VolumeX,
  Power,
} from "lucide-react";
import { VoiceOptions,type VoiceDetails } from "./voice-options";
import type { PanelVoiceState } from "@/lib/voice-pilot/line-control";

const settings = [
  ["receive", "Receber chamadas", PhoneIncoming],
  ["outbound", "Realizar chamadas", PhoneOutgoing],
  ["callbacks", "Retornar chamadas perdidas", PhoneForwarded],
] as const;
const labels: Record<string, string> = {
  ready: "Aguardando ligação",
  connecting: "Conectando",
  paused: "Recepção pausada",
  active: "Em ligação",
  offline: "Motor desconectado",
  stopping: "Encerrando",
  exhausted: "Limite do teste atingido",
  expired: "Teste encerrado",
  error: "Falha de conexão",
};
type Result = VoiceDetails & { receiver: PanelVoiceState | null };
export function VoiceReceiver({
  line,
  post,
}: {
  line: string;
  post: <T>(body: object) => Promise<T>;
}) {
  const [state, setState] = useState<PanelVoiceState | null>();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const revision = useRef(0);
  const [details,setDetails]=useState<VoiceDetails>({});
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const version = revision.current;
      try {
        const result = await post<Result>({ action: "receiver", line,details:true });
        if (alive && version === revision.current) {
          setState(result.receiver);setDetails(result);
          setError("");
        }
      } catch {
        if (alive && version === revision.current)
          setError("Não foi possível verificar o motor de voz.");
      }
    };
    if (busy) return;
    void load();
    const timer = setInterval(
      () => {
        if (!document.hidden) void load();
      },
      state?.session_id ? 2000 : 10000,
    );
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [line, post, busy, state?.session_id]);
  async function update(control: string, value: boolean) {
    if (!state || busy) return;
    revision.current++;
    setBusy(true);
    try {
      const r = await post<Result>({
        action: "receiver",
        line,
        control,
        value,
        revision: state.changed_at,
        session: state.session_id ?? undefined,
      });
      setState(r.receiver);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Confira o status da linha.");
    } finally {
      setBusy(false);
    }
  }
  if (state === null) return <p>Linha fora do piloto de voz. Nenhuma ligação automática habilitada.</p>;
  if (!state)
    return <p role="status">{error || "Consultando atendimento por voz…"}</p>;
  const active = !!state.session_id,
    live = state.status === "ready" || state.status === "active";
  const Mute = state.muted ? Volume2 : VolumeX;
  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>Atendimento por voz</h2>
        <strong
          role="status"
          className={live && !error ? "text-emerald-700" : "text-amber-800"}
        >
          {error || labels[state.status] || "Verificando"}
        </strong>
      </div>
      <p>
        Teste interno · Apenas o contato final {state.ending} ·{" "}
        {state.remaining} tentativa(s) disponível(is) ao todo · Até{" "}
        {state.max_seconds} s por ligação.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="inline-flex items-center gap-2"
          disabled={busy}
          onClick={() => update("enabled", !state.enabled)}
        >
          <Power size={16} />
          {state.enabled ? "Desligar atendimento" : "Ativar atendimento"}
        </button>
        <button
          type="button"
          className="inline-flex items-center gap-2"
          disabled={busy || !state.enabled}
          onClick={() => update("muted", !state.muted)}
        >
          <Mute size={16} />
          {state.muted ? "Retomar voz" : "Silenciar voz"}
        </button>
        {active && (
          <button
            type="button"
            className="inline-flex items-center gap-2 text-red-700"
            disabled={busy || state.status === "stopping"}
            onClick={() => update("hangup", true)}
          >
            <PhoneOff size={16} />
            Encerrar chamada
          </button>
        )}
      </div>
      {state.muted && (
        <p>
          A voz está silenciada. Novas ligações não serão atendidas até você
          retomar a voz.
        </p>
      )}
      <small>Os controles abaixo têm efeito imediato.</small><div className="divide-y divide-slate-100">
        {settings.map(([key, label, Icon]) => (
          <label
            className="flex cursor-pointer items-center gap-2 py-2 text-sm"
            key={key}
          >
            <Icon className="text-blue-700" size={16} />
            <span className="flex-1">{label}</span>
            <input
              type="checkbox"
              role="switch"
              className="size-5 accent-blue-700"
              disabled={
                busy ||
                !state.enabled ||
                (key === "callbacks" && !state.outbound)
              }
              checked={
                state[key] &&
                state.enabled &&
                (key !== "callbacks" || state.outbound)
              }
              onChange={(e) => update(key, e.target.checked)}
            />
          </label>
        ))}
      </div>
      <VoiceOptions state={state} details={details} busy={busy} onSave={async(policy)=>{
        if(busy)return false;
        revision.current++;setBusy(true);
        try{const r=await post<Result>({action:"receiver",line,policy,revision:state.changed_at});setState(r.receiver);setError("");return true}
        catch{setError("Não foi possível salvar. Confira a linha e a voz escolhida.");return false}finally{setBusy(false)}
      }}/>
      <p className="rounded-lg bg-blue-50 p-3">
        <strong>Antes de ligar ou retornar, mesmo com horário marcado</strong>,
        o agente envia “Posso te ligar agora?” pelo WhatsApp e aguarda a
        confirmação do contato. Sem resposta ou em caso de dúvida, não liga.
        Cada confirmação permite uma única tentativa.
      </p>
      <p>
        Saídas e retornos exigem reserva válida na Agenda pelo WhatsApp do contato de teste.
        Ativar uma opção não inicia chamadas. Desligar o atendimento encerra a
        ligação em curso.
      </p>
      {state.last_result && !active && (
        <p>
          Última tentativa · {state.last_result} · {state.last_seconds ?? 0} s
        </p>
      )}
    </section>
  );
}
