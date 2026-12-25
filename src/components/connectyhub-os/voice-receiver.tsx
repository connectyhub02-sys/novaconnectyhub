"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle, CalendarClock, CheckCircle2, Clock3, FlaskConical, Hourglass, LoaderCircle, Megaphone, PhoneCall, PhoneForwarded,
  PhoneIncoming, PhoneOff, Coins, Disc, Mic, PhoneOutgoing, Power, RotateCw, Unplug, Video, Volume2, VolumeX, type LucideIcon,
} from "lucide-react";
import { iconTones } from "@/lib/ui/icon-tones";
import { cn } from "@/lib/utils";
import { maxCallMinutes, policyFor, policySchema, sessionCap, type VoicePolicy } from "@/lib/voice-pilot/policy";
import type { PanelVoiceState } from "@/lib/voice-pilot/receiver-view";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { FieldCard, InfoHint, ToggleTile } from "./behavior-controls";

type Result = { receiver: PanelVoiceState | null };
type Control = "enabled" | "receive" | "outbound" | "callbacks" | "muted" | "record" | "hangup" | "renew";
const action = "inline-flex min-h-9 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-55";
const field = "h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-blue-500";
const limits = [
  ["incoming", "Recebida"],
  ["callback", "Pedida ou retorno"],
  ["commercial", "Comercial"],
] as const;

export const clock = (seconds: number) => {
  const m = Math.floor(seconds / 60), s = Math.round(seconds % 60);
  return m && s ? `${m} min ${s} s` : m ? `${m} min` : `${s} s`;
};

export function VoiceReceiver({ line, post, onChooseVoice }: { line: string; post: <T>(body: object) => Promise<T>; onChooseVoice?: () => void }) {
  const [askVoice, setAskVoice] = useState(false);
  const [state, setState] = useState<PanelVoiceState | null>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Partial<VoicePolicy>>({});
  const revision = useRef(0);
  const settling = !!state?.session_id || state?.status === "connecting" || !!state?.verdict.connecting;

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const version = revision.current;
      try {
        const result = await post<Result>({ action: "receiver", line });
        if (alive && version === revision.current) {
          setState(result.receiver);
          setError("");
        }
      } catch {
        if (alive && version === revision.current) setError("Não foi possível consultar a linha. Tentando de novo.");
      }
    };
    if (busy) return;
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, settling ? 2000 : 8000);
    return () => { alive = false; clearInterval(timer); };
  }, [line, post, busy, settling]);

  async function send(body: object) {
    if (!state || busy) return false;
    revision.current++;
    setBusy(true);
    try {
      const r = await post<Result>({ action: "receiver", line, revision: state.changed_at, ...body });
      setState(r.receiver);
      setError("");
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (state === null) return <VoiceEmpty icon="test" title="Ligações por voz ainda não disponíveis neste número" text="Nenhuma ligação automática está habilitada neste número." />;
  if (!state) return <p role="status" className="text-sm text-slate-600">{error || "Consultando o atendimento por voz…"}</p>;

  const control = (key: Control, value: boolean) => void send({ control: key, value, session: state.session_id ?? undefined });
  const saved = { ...policyFor(state.policy), voice: null };
  for (const [key] of limits) saved[key] = Math.min(maxCallMinutes, saved[key]);
  const policy = { ...saved, ...draft };
  const savePolicy = (patch: Partial<VoicePolicy>) => send({ policy: { ...saved, ...patch } });
  const active = !!state.session_id;
  // Desligado, nada funciona: nenhuma opção aparece como ligada.
  const on = state.enabled;
  const off = busy || !on;
  const nothing = on && !state.receive && !state.outbound;
  // Em ligação, as regras ficam travadas para não mudar o combinado no meio da conversa.
  const locked = off || active;
  const valid = policySchema.safeParse(policy).success;
  const edited = Object.entries(draft).some(([key, value]) => saved[key as keyof VoicePolicy] !== value);
  const failed = state.checks.filter((check) => !check.ok);
  const View = active ? inCall : !state.enabled ? turnedOff : state.verdict.ready ? readyView : nothing ? chooseView : state.verdict.connecting ? connectingView : blocked;
  const minutesUsed = Math.ceil(state.used / 60);
  const number = (key: "incoming" | "callback" | "commercial" | "warn" | "daily", label: string, unit: string, min: number, max: number) => (
    <label className="flex items-center justify-between gap-2 text-sm text-slate-700">
      {label}
      <span className="flex items-center gap-1.5 text-slate-500">
        <input type="number" aria-label={label} className={cn(field, "w-20 text-right")} min={min} max={max} disabled={locked}
          value={Number.isFinite(policy[key]) ? policy[key] : ""}
          onChange={(event) => setDraft({ ...draft, [key]: Math.min(max, event.target.valueAsNumber) })} />
        <span className="w-6">{unit}</span>
      </span>
    </label>
  );

  return (
    <section aria-label="Ligações de WhatsApp" className="grid min-w-0 gap-3">
      {askVoice ? (
        <DialogFrame onClose={() => setAskVoice(false)} aria-labelledby="voz-premium" className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <span className="grid h-11 w-11 place-items-center rounded-xl" style={{ background: iconTones.voz.soft, color: iconTones.voz.color }}><Mic className="h-5 w-5" /></span>
            <h2 id="voz-premium" className="mt-3 text-lg font-semibold text-slate-900">Escolha uma voz premium para as ligações</h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">Este agente usa áudio de baixo custo, que não funciona em ligações. Em Voz, selecione <strong>Áudio premium</strong>, escolha a voz e salve. Depois volte aqui e ligue o atendimento.</p>
            <p className="mt-2 text-sm leading-6 text-slate-600">Se ligar sem trocar, o agente atende com a voz premium padrão {state.maleVoice ? "masculina" : "feminina"}.</p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
              <button type="button" className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800" onClick={() => { setAskVoice(false); onChooseVoice?.(); }}>Escolher voz premium</button>
              <button type="button" className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50" onClick={() => { setAskVoice(false); control("enabled", true); }}>Ligar com a voz padrão</button>
            </div>
          </div>
        </DialogFrame>
      ) : null}
      <div className="grid gap-3 rounded-xl border p-3" style={{ background: View.soft, borderColor: View.border }}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white" style={{ color: View.color }}>
            <View.icon className={cn("h-5 w-5", View === connectingView && "animate-spin motion-reduce:animate-none")} />
          </span>
          <div className="min-w-0 flex-1 basis-52" role="status">
            <p className="text-base font-semibold text-slate-900">{state.status === "stopping" ? "Encerrando a ligação" : View.title}</p>
            <p className="text-sm leading-5 text-slate-700">
              {active || !state.enabled || nothing || state.verdict.ready ? View.text : state.verdict.first}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {active ? (
              <button type="button" className={cn(action, "border-rose-200 bg-white text-rose-700 hover:bg-rose-50")} disabled={busy || state.status === "stopping"} onClick={() => control("hangup", true)}>
                <PhoneOff className="h-4 w-4" /> Encerrar ligação
              </button>
            ) : null}
            {state.enabled ? (
              <button type="button" className={cn(action, "border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50")} disabled={busy} onClick={() => control("muted", !state.muted)}>
                {state.muted ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                {state.muted ? "Retomar voz" : "Pausar voz"}
              </button>
            ) : null}
            <ToggleTile compact icon={Power} tone="atendimento" label="Atendimento por voz" checked={state.enabled} disabled={busy} onChange={() => (!state.enabled && state.voice === "standard" ? setAskVoice(true) : control("enabled", !state.enabled))} />
          </div>
        </div>
        {state.enabled && !active && !nothing && failed.length > 1 ? (
          <ul className="flex flex-wrap gap-1.5" aria-label="O que falta para atender">
            {failed.map((check) => (
              <li key={check.id} className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-white px-2.5 py-1 text-xs font-semibold text-amber-800">
                <AlertTriangle className="h-3.5 w-3.5" /> {check.label} <InfoHint text={check.fix} />
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {state.price || state.voice === "standard" ? (
        <div className={cn("grid gap-2", state.price && state.voice === "standard" && "lg:grid-cols-2")}>
          {state.price ? (
            <Note icon={Coins} tone="vendas" title={`${money(state.price / 100)} por minuto falado`} text={`${state.price} créditos por minuto, só do tempo em que o agente atende. Sem saldo, quem ligar recebe mensagem.`} />
          ) : null}
          {state.voice === "standard" ? (
            <Note icon={Mic} tone="voz" title="Ligações usam só áudio premium" text={`A voz deste agente é de baixo custo e vale só para mensagens de áudio. Nas ligações ele fala com a voz premium padrão ${state.maleVoice ? "masculina" : "feminina"}. Para escolher outra, selecione Áudio premium em Voz.`}
              action={onChooseVoice ? <button type="button" onClick={onChooseVoice} className="mt-1.5 text-sm font-semibold text-blue-700 hover:underline">Escolher voz premium</button> : null} />
          ) : null}
        </div>
      ) : null}
      {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}

      <FieldCard icon={PhoneCall} tone="atendimento" title="O que o agente pode fazer" help="Se a pessoa pedir para ligar agora, ele avisa e liga na hora. Se marcar dia e hora, ele pergunta “Posso te ligar agora?” no horário e só liga depois do “pode”.">
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          <ToggleTile icon={PhoneIncoming} tone="atendimento" label="Receber ligações" checked={on && state.receive} disabled={off} onChange={() => control("receive", !state.receive)} />
          <ToggleTile icon={PhoneOutgoing} tone="conversa" label="Ligar quando pedirem" description="A IA entende o pedido com qualquer palavra, responde “Um momento, já estou te ligando” e liga. Também libera as opções ao lado." checked={on && state.outbound} disabled={off} onChange={() => control("outbound", !state.outbound)} />
          <ToggleTile icon={PhoneForwarded} tone="tempo" label="Retornar perdidas" description="Se a linha estiver ocupada, avisa quem ligou e, ao terminar, pergunta “Posso te ligar agora?”. Também oferece retorno às perdidas. Só liga depois do sim. Precisa de “Ligar quando pedirem” e “Ligações agendadas”." checked={on && state.outbound && state.callbacks} disabled={off || !state.outbound} onChange={() => control("callbacks", !state.callbacks)} />
          <ToggleTile icon={CalendarClock} tone="tempo" label="Ligações agendadas" description="Liga no horário marcado na Agenda, depois da confirmação." checked={on && state.outbound && saved.scheduled} disabled={locked || !state.outbound} onChange={() => void savePolicy({ scheduled: !saved.scheduled })} />
          <ToggleTile icon={Megaphone} tone="vendas" label="Prospecção (SDR)" description="Ligações comerciais para quem agendou. Precisa de “Ligações agendadas”." checked={on && state.outbound && saved.scheduled && saved.sdr} disabled={locked || !state.outbound || !saved.scheduled} onChange={() => void savePolicy({ sdr: !saved.sdr })} />
          <ToggleTile icon={Disc} tone="voz" label="Gravar ligações" description="O agente avisa que a ligação é gravada. Áudio, transcrição e resumo ficam no histórico por 90 dias, só para quem administra a empresa. Se a pessoa não quiser, a gravação é descartada." checked={on && !!state.record} disabled={locked} onChange={() => control("record", !state.record)} />
          <div className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: iconTones.midia.soft, color: iconTones.midia.color }}><Video className="h-4 w-4" /></span>
            Vídeo em testes
            <InfoHint text="Quem ligar por vídeo recebe uma mensagem oferecendo a ligação de voz." />
          </div>
        </div>
      </FieldCard>

      <div className={cn("grid gap-3", state.live ? "lg:grid-cols-2" : "lg:grid-cols-3")}>
        <FieldCard icon={Clock3} tone="tempo" title="Horário para receber" help="Vale para quem liga para você. Horário de Brasília.">
          <div className="flex"><ToggleTile compact icon={Clock3} tone="tempo" label="24 horas" checked={on && saved.always} disabled={locked} onChange={() => void savePolicy({ always: !saved.always })} /></div>
          {!saved.always ? (
            <div className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
              das <input type="time" aria-label="Início" className={field} value={policy.start} disabled={locked} onChange={(event) => setDraft({ ...draft, start: event.target.value })} />
              às <input type="time" aria-label="Fim" className={field} value={policy.end} disabled={locked} onChange={(event) => setDraft({ ...draft, end: event.target.value })} />
            </div>
          ) : null}
        </FieldCard>

        <FieldCard icon={Hourglass} tone="tempo" title="Tempo de cada ligação" help={`Escolha quantos minutos cada ligação pode durar, até ${maxCallMinutes}. Antes do fim, o agente diz que precisa desligar para outra ligação, oferece continuar por mensagem e se despede. Ele nunca fala em limite de tempo.`}>
          {limits.map(([key, label]) => <div key={key}>{number(key, label, "min", 1, maxCallMinutes)}</div>)}
          {number("warn", "Começar a despedida", "s", 30, 300)}
          {state.live ? <p className="text-xs text-slate-500">Hoje: {minutesUsed} min em ligações. Uma ligação por vez; quem ligar durante outra recebe mensagem.</p> : null}
        </FieldCard>

        {state.live ? null : (
        <FieldCard icon={FlaskConical} tone="voz" title="Limite do teste" help="Nesta fase só um número autorizado fala por voz. Os outros recebem resposta por mensagem. Não há débito de créditos.">
          <p className="text-sm leading-5 text-slate-700">
            Contato final <strong>{state.ending}</strong> · {state.remaining === 1 ? "1 ligação restante" : `${state.remaining} ligações restantes`}
            <br />Válido até {new Date(state.expires_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
            {state.max_seconds < sessionCap(saved) ? <><br />Por enquanto até {clock(state.max_seconds)} por ligação. Renove para usar os tempos definidos.</> : null}
          </p>
          {number("daily", "Minutos por dia", "min", 0, 120)}
          <p className="text-xs text-slate-500">{minutesUsed} de {saved.daily} min usados hoje</p>
          <button type="button" className={cn(action, "w-fit border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:bg-blue-50")} disabled={busy || active} onClick={() => control("renew", true)}>
            <RotateCw className="h-4 w-4" /> Renovar teste
          </button>
        </FieldCard>
        )}
      </div>

      {edited ? (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={locked || !valid} data-connecty-contrast="dark" className={cn(action, "connecty-dark-action border-blue-700 text-white")} style={{ background: "#1d4ed8" }}
            onClick={async () => { if (await savePolicy(draft)) setDraft({}); }}>
            Salvar horários e tempos
          </button>
          <button type="button" className={cn(action, "border-transparent text-slate-600 hover:bg-slate-100")} onClick={() => setDraft({})}>Descartar</button>
          {!valid ? <span className="text-sm text-rose-700">Confira os horários e os números.</span> : active ? <span className="text-sm text-slate-600">Disponível quando a ligação terminar.</span> : null}
        </div>
      ) : null}
    </section>
  );
}

const money = (value: number) => value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function Note({ icon: Icon, tone, title, text, action = null }: { icon: LucideIcon; tone: "vendas" | "voz"; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg" style={{ background: iconTones[tone].soft, color: iconTones[tone].color }}><Icon className="h-4 w-4" /></span>
      <div className="min-w-0"><p className="text-sm font-semibold text-slate-900">{title}</p><p className="mt-0.5 text-sm leading-5 text-slate-600">{text}</p>{action}</div>
    </div>
  );
}

type Look = { icon: LucideIcon; title: string; text: string; color: string; soft: string; border: string };
const readyView: Look = { icon: CheckCircle2, title: "Pronto para atender", text: "O motor de voz está conectado e esperando ligações.", color: "#047857", soft: "#ECFDF5", border: "#A7F3D0" };
const chooseView: Look = { icon: PhoneCall, title: "Escolha o que o agente pode fazer", text: "Ligue as opções abaixo. Para ele atender o telefone, comece por “Receber ligações”.", color: "#1D4ED8", soft: "#EFF6FF", border: "#BFDBFE" };
const connectingView: Look = { icon: LoaderCircle, title: "Conectando a voz…", text: "", color: "#1D4ED8", soft: "#EFF6FF", border: "#BFDBFE" };
const inCall: Look = { icon: PhoneCall, title: "Em ligação", text: "Quem ligar agora recebe uma mensagem avisando.", color: "#1D4ED8", soft: "#EFF6FF", border: "#BFDBFE" };
const turnedOff: Look = { icon: Power, title: "Atendimento por voz desligado", text: "Quem ligar recebe uma resposta por mensagem.", color: "#475569", soft: "#F8FAFC", border: "#E2E8F0" };
const blocked: Look = { icon: AlertTriangle, title: "Não vai atender agora", text: "", color: "#B45309", soft: "#FFFBEB", border: "#FDE68A" };

export function VoiceEmpty({ icon, title, text }: { icon: "connect" | "test"; title: string; text: string }) {
  const Icon = icon === "connect" ? Unplug : FlaskConical;
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ background: iconTones.voz.soft, color: iconTones.voz.color }}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="mt-0.5 text-sm leading-5 text-slate-600">{text}</p>
      </div>
    </div>
  );
}
