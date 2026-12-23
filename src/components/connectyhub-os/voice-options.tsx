"use client";
import { useState } from "react";
import {
  policyFor,
  policySchema,
  type VoicePolicy,
} from "@/lib/voice-pilot/policy";
import type { PanelVoiceState } from "@/lib/voice-pilot/line-control";
const field =
  "max-w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm";
const row = "flex items-center justify-between gap-2 py-2";
export function VoiceOptions({
  state,
  busy,
  onSave,
}: {
  state: PanelVoiceState;
  busy: boolean;
  onSave: (p: VoicePolicy) => Promise<boolean>;
}) {
  const [draft, edit] = useState<{
    policy: VoicePolicy;
    revision: string;
  } | null>(null);
  const [saved, notify] = useState(false);
  const [tab, choose] = useState(0);
  const p = draft?.policy ?? { ...policyFor(state.policy), voice: null };
  const change = (patch: Partial<VoicePolicy>) => {
    notify(false);
    edit({
      policy: { ...p, ...patch },
      revision: draft?.revision ?? state.changed_at,
    });
  };
  const stale = !!draft && draft.revision !== state.changed_at;
  const valid = policySchema.safeParse(p).success;
  return (
    <div className="min-w-0 space-y-2 text-sm">
      <div className="flex flex-wrap gap-1">
        {["Ligações", "Tempo e consumo"].map((text, i) => (
          <button
            key={text}
            type="button"
            className="rounded-lg border px-2.5 py-2 text-xs aria-pressed:border-blue-400 aria-pressed:bg-blue-50 aria-pressed:text-blue-800"
            aria-pressed={i === tab}
            onClick={() => choose(i)}
          >
            {text}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <div className="grid gap-x-5 md:grid-cols-2">
          {(
            [
              ["scheduled", "Realizar ligações agendadas"],
              ["sdr", "Prospecção comercial (SDR)"],
              ["always", "Receber 24 horas"],
            ] as const
          ).map(([key, title]) => (
            <label key={key} className={row}>
              {title}
              <input
                className="h-5 w-9 shrink-0 cursor-pointer appearance-none rounded-full bg-slate-300 p-0.5 checked:bg-blue-600 disabled:opacity-50 before:block before:size-4 before:rounded-full before:bg-white checked:before:translate-x-4"
                type="checkbox"
                role="switch"
                checked={p[key]}
                onChange={(e) => change({ [key]: e.target.checked })}
              />
            </label>
          ))}
          {!p.always && (
            <div className="flex flex-wrap gap-2">
              {(["start", "end"] as const).map((k) => (
                <label key={k}>
                  {k === "start" ? "Das " : "Às "}
                  <input
                    className={field}
                    type="time"
                    value={p[k]}
                    onChange={(e) => change({ [k]: e.target.value })}
                  />
                </label>
              ))}{" "}
              Brasília
            </div>
          )}
          <div className={row}>
            Chamada de vídeo{" "}
            <span className="text-xs text-amber-800">Em desenvolvimento</span>
          </div>
          <p className="text-xs text-slate-600">
            Para uma ligação comercial, ative saída, agendadas e SDR. Para um
            retorno, ative saída, agendadas e retornos. O horário de recepção só
            vale para chamadas de entrada.
          </p>
        </div>
      )}
      {tab === 1 && (
        <div className="grid gap-x-5 md:grid-cols-2">
          {(
            [
              ["incoming", "Recebida (min)", 120],
              ["commercial", "Comercial (min)", 120],
              ["callback", "Retorno (min)", 120],
              ["warn", "Avisar antes do fim (s)", 300],
              ["daily", "Minutos por dia · 0 pausa a voz", 1440],
            ] as const
          ).map(([key, title, max]) => (
            <label key={key} className={row}>
              {title}
              <input
                type="number"
                className={field + " w-24"}
                min={key === "daily" ? 0 : key === "warn" ? 5 : 1}
                max={max}
                value={Number.isFinite(p[key]) ? p[key] : ""}
                onChange={(e) => change({ [key]: e.target.valueAsNumber })}
              />
            </label>
          ))}
          <p>
            Vale o menor limite entre a duração configurada, o tempo restante da
            reserva, o saldo diário e o teto do teste ({state.max_seconds} s).
            Sem débito na carteira dos clientes.
          </p>
        </div>
      )}
      {draft && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy || !!state.session_id || stale || !valid}
            className="rounded-lg bg-blue-700 px-3 py-2 text-white disabled:opacity-50"
            onClick={async () => {
              if (await onSave(p)) {
                edit(null);
                notify(true);
              }
            }}
          >
            Salvar opções de ligação
          </button>
          <button type="button" onClick={() => edit(null)}>
            Descartar
          </button>
          {stale
            ? "A linha mudou. Descarte e confira."
            : !valid
              ? "Confira os horários e os limites."
              : state.session_id
                ? "Aguarde o término da ligação."
                : ""}
        </div>
      )}
      {saved && <p role="status">Opções salvas para a próxima ligação.</p>}
    </div>
  );
}
