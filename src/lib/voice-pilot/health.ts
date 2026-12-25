import { policyFor, withinReception } from "./policy";
import { isLive, voiceIdleReason, voiceOnline, voiceTakesCall, type VoiceControl } from "./line-control";

export type VoiceFacts = {
  /** Voz escolhida em Comportamento > Voz. */
  voice: boolean;
  /** Voz autorizada pelo dono e pronta. */
  consent: boolean;
  agent: boolean;
  /** Saldo suficiente para uma ligação. A linha da própria ConnectyHub não tem débito. */
  credit?: boolean;
  /** Segundos de voz já reservados ou usados hoje. */
  used: number;
};
export type VoiceCheck = { id: string; label: string; ok: boolean; fix: string };

/** Ligar a voz ou mudar uma opção reinicia a conexão da linha. Só depois disso a demora é um problema. */
export const connectingFor = 90_000;
const starting = (c: VoiceControl, online: boolean, now: number) =>
  online ? c.worker_status !== "ready" && c.worker_status !== "error" : now - Date.parse(c.changed_at) < connectingFor;
/** O que precisa estar certo para a próxima ligação ser atendida, na ordem em que a pessoa deve corrigir. */
export function voiceChecks(c: VoiceControl, f: VoiceFacts, now = Date.now()): VoiceCheck[] {
  const p = policyFor(c.policy);
  const online = voiceOnline(c, now);
  const idle = voiceIdleReason(c, now);
  const left = Math.max(0, p.daily * 60 - f.used);
  return [
    { id: "enabled", label: "Atendimento por voz ligado", ok: c.enabled, fix: "Ligue o atendimento por voz." },
    { id: "receive", label: "Receber ligações ligado", ok: c.receive, fix: "Ligue “Receber ligações”." },
    { id: "muted", label: "Voz sem pausa", ok: !c.muted, fix: "Retome a voz." },
    { id: "hours", label: "Dentro do horário", ok: withinReception(p, new Date(now)), fix: `Agora está fora do horário (${p.start} às ${p.end}).` },
    { id: "voice", label: "Voz do agente escolhida", ok: f.voice, fix: "Escolha a voz do agente em Comportamento, Voz." },
    { id: "consent", label: "Voz autorizada para uso", ok: f.consent, fix: "A voz escolhida ainda não tem autorização de uso." },
    { id: "agent", label: "Agente ativo", ok: f.agent, fix: "Ligue o agente para ele poder atender." },
    ...(f.credit === false ? [{ id: "credit", label: "Saldo de créditos", ok: false, fix: "O saldo não cobre uma ligação. Adicione créditos para o agente voltar a atender por voz." }] : []),
    ...(isLive(c) ? [] : [
    { id: "valid", label: "Teste dentro da validade", ok: idle !== "expired", fix: "O período de teste terminou. Renove o teste." },
    { id: "attempts", label: "Ligações disponíveis", ok: c.remaining > 0, fix: "As ligações do teste acabaram. Renove o teste." },
    { id: "minutes", label: "Minutos de hoje", ok: left >= 10, fix: "Os minutos de hoje acabaram. Aumente o limite diário ou espere até amanhã." },
    ]),
    // Sem isso, tudo acima pode estar certo e mesmo assim ninguém atende.
    { id: "engine", label: "Motor de voz conectado",
      ok: !!c.session_id || (online && c.worker_status === "ready"),
      fix: starting(c, online, now) ? "Aguarde um momento, costuma levar menos de um minuto. Enquanto isso, quem ligar recebe resposta por mensagem."
        : !online ? "O motor de voz está fora do ar. Ligações recebem resposta por mensagem até ele voltar."
          : "O motor falhou ao conectar e vai tentar de novo em instantes." },
  ];
}
export function voiceVerdict(c: VoiceControl, checks: VoiceCheck[], now = Date.now()) {
  const failed = checks.filter((check) => !check.ok);
  return {
    ready: failed.length === 0 && (!!c.session_id || voiceTakesCall(c, c.authorized_phone ?? "qualquer contato", now)),
    first: failed[0]?.fix ?? null,
    /** Tudo certo, só falta a linha terminar de conectar. */
    connecting: failed.length === 1 && failed[0].id === "engine" && starting(c, voiceOnline(c, now), now),
  };
}
