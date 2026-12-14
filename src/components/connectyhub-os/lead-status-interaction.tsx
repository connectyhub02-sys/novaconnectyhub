"use client";
import { useCallback, useEffect, useState } from "react";
import { Eye, Loader2, MessageCircle, SmilePlus } from "lucide-react";
import { IconTile, Switch } from "./ui-kit";

export type LeadStatusFlags = { leadStatusView: boolean; leadStatusReact: boolean; leadStatusComment: boolean };
type NumberRow = LeadStatusFlags & { agentId: string; name: string; whatsappStatus: string | null };

export const leadStatusOptions: Array<{ key: keyof LeadStatusFlags; label: string; hint: string; icon: typeof Eye }> = [
  { key: "leadStatusView", label: "Ver o Status do WhatsApp", hint: "O número da loja abre o Status que o lead postou no WhatsApp. A loja aparece na lista de quem viu (se a confirmação de leitura do número estiver ligada), lembrando o lead de vocês.", icon: Eye },
  { key: "leadStatusReact", label: "Reagir ao Status com emoji", hint: "O agente reage ao Status do lead no WhatsApp com um emoji que combina com o que ele postou (ex.: 😍 numa foto do filho). Até 40 reações por dia neste número.", icon: SmilePlus },
  { key: "leadStatusComment", label: "Responder o Status", hint: "O agente responde o Status com uma frase curta e pessoal, que chega no chat do lead no WhatsApp (ex.: “Que praia linda, Ana! Aproveita!”). Nunca oferece produto. No máximo 1 por dia para cada lead, nunca se ele recebeu mensagem da loja nas últimas 6 horas, e até 20 por dia neste número.", icon: MessageCircle },
];

export const leadStatusFootnote = "Vale só para o Status do WhatsApp deste número e só para leads que já conversaram com ele; nunca para quem pediu para não receber mensagens. O agente age alguns minutos depois do post, como uma pessoa faria. Stories de Instagram e Facebook não entram: a Meta não deixa uma conta ver ou responder Stories de outras pessoas por automação.";

/** The three switches for one number. Each click saves on its own. */
export function LeadStatusSwitches(props: { flags: LeadStatusFlags; disabled?: boolean; busyKey?: string | null; onToggle: (key: keyof LeadStatusFlags) => void }) {
  return (
    <div className="grid gap-2">
      {leadStatusOptions.map(({ key, label, hint, icon }) => (
        <div key={key} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <IconTile icon={icon} tone={key === "leadStatusReact" ? "amber" : key === "leadStatusComment" ? "blue" : "slate"} />
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900">{label}</span><span className="block text-sm text-slate-500">{hint}</span></span>
          {props.busyKey === key ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-700" /> : null}
          <Switch checked={props.flags[key]} label={label} disabled={props.disabled || Boolean(props.busyKey)} onChange={() => props.onToggle(key)} />
        </div>
      ))}
    </div>
  );
}

/** Every WhatsApp number of the company, for the intelligent follow-up. Same settings as the posting routines. */
export function LeadStatusInteractionPanel({ companyId }: { companyId: string }) {
  const [numbers, setNumbers] = useState<NumberRow[] | null>(null);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const load = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    let alive = true;
    fetch(`/api/dashboard/whatsapp/channels?companyId=${encodeURIComponent(companyId)}&statusInteraction=1`, { cache: "no-store" })
      .then(async response => ({ ok: response.ok, data: await response.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (!alive) return;
        if (!ok) { setError(data.error || "Não foi possível carregar."); setNumbers([]); return; }
        setError(""); setNumbers(Array.isArray(data.numbers) ? data.numbers : []);
      })
      .catch(() => { if (alive) { setError("Não foi possível carregar."); setNumbers([]); } })
      .finally(() => { if (alive) setBusy(null); });
    return () => { alive = false; };
  }, [companyId, revision]);

  async function toggle(row: NumberRow, key: keyof LeadStatusFlags) {
    setBusy(`${row.agentId}:${key}`);
    setSaveError("");
    const response = await fetch("/api/dashboard/whatsapp/channels", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save_traffic_routine", companyId, agentId: row.agentId, routine: { [key]: !row[key] } }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) setSaveError(data.error || "Não foi possível salvar.");
    load();
  }

  return (
    <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div>
        <p className="text-sm font-semibold text-slate-800">Status do WhatsApp dos leads</p>
        <p className="text-xs text-slate-500">Quando um lead posta um Status no WhatsApp, o agente da loja vê, reage ou responde como um conhecido atento. Não vende: serve para a loja continuar presente entre uma compra e outra.</p>
      </div>
      {error || saveError ? <p className="rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">{saveError || error}</p> : null}
      {numbers === null ? <p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Carregando números…</p>
        : numbers.length === 0 ? <p className="text-xs text-slate-500">Nenhum número de WhatsApp conectado a um agente.</p>
        : numbers.map(row => (
          <div key={row.agentId} className="grid gap-2">
            <p className="text-xs font-semibold text-slate-600">{row.name}{row.whatsappStatus && row.whatsappStatus !== "connected" ? " · desconectado" : ""}</p>
            <LeadStatusSwitches flags={row} busyKey={busy?.startsWith(`${row.agentId}:`) ? busy.split(":")[1] : null} disabled={Boolean(busy) && !busy?.startsWith(`${row.agentId}:`)} onToggle={key => void toggle(row, key)} />
          </div>
        ))}
      <p className="text-xs text-slate-500">{leadStatusFootnote}</p>
    </section>
  );
}
