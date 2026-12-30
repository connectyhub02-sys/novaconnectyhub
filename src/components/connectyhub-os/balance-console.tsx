"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, ChartColumn, Coins, FileSearch, MessageCircle, ReceiptText, RefreshCw } from "lucide-react";
import { accountCreditBalance } from "@/lib/billing/account-credit-summary";
import type { UsageOverview } from "@/lib/billing/usage-overview";
import { formatBrl } from "@/lib/meta/message-billing-policy";
import { iconTones } from "@/lib/ui/icon-tones";
import { AccountCard, AccountPage, Chip, creditsText, dateTimeText, Empty, InkCard, Meter, useAccount } from "./account-kit";
import type { AccountData } from "./account-types";
import { CreditsArea, useCredits } from "./credits-console";
import { MessageBalanceArea, useMessageBalance } from "./message-balance-console";
import { PanelTabs, readPanelTabParam, writePanelTabParams } from "./panel-tabs";

type Tab = "consumo" | "recarregar" | "automatica" | "whatsapp" | "extrato" | "avisos";
const tabs: Tab[] = ["consumo", "recarregar", "automatica", "whatsapp", "extrato", "avisos"];

export function BalanceConsole({ usage, consultation }: { usage: UsageOverview | null; consultation: number | null }) {
  const { account } = useAccount();
  const credits = useCredits(), official = useMessageBalance();
  const [tab, setTab] = useState<Tab>("consumo");
  useEffect(() => {
    // Only the browser knows the address: ?aba= and the links sent before this screen had tabs.
    const timer = window.setTimeout(() => {
      const wanted = ({ "#creditos-recargas": "recarregar", "#saldo-whatsapp": "whatsapp" } as Record<string, string>)[window.location.hash] ?? readPanelTabParam("aba");
      if (tabs.includes(wanted as Tab)) setTab(wanted as Tab);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  const open = (next: Tab) => { setTab(next); writePanelTabParams({ aba: next }); };

  const wallet = credits.data?.wallet;
  const balance = accountCreditBalance(Number(wallet?.balance_credits ?? 0), Number(wallet?.reserved_credits ?? 0), account?.usageSummary.referenceCredits ?? 0);
  const replies = account?.usageSummary.estimatedReplies;

  return (
    <AccountPage title="Saldo e consumo" description="Quanto você tem, onde está usando e como recarregar.">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-5">
        <InkCard className="flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <p className="ch-ink-muted text-xs">Créditos de IA disponíveis</p>
            {credits.data && account && balance.available <= 0 ? <Chip tone="bad">Sem saldo</Chip> : credits.data && account && balance.low ? <Chip tone="warn">Saldo baixo</Chip> : null}
          </div>
          <p className="mt-1 text-4xl font-semibold tabular-nums tracking-tight sm:text-5xl">{credits.data ? creditsText(balance.available) : credits.notice ? "Indisponível" : "…"}</p>
          <p className="ch-ink-muted mt-2 text-sm leading-5">
            {typeof replies === "number" ? `Rende cerca de ${replies.toLocaleString("pt-BR")} respostas dos seus agentes` : "Para agentes, voz e automações"}
            {Number(wallet?.reserved_credits ?? 0) > 0 ? `. ${creditsText(Number(wallet?.reserved_credits))} reservados em tarefas em andamento` : ""}
          </p>
          {account && credits.data && balance.remainingPercent !== null ? <div className="mt-5"><Meter tone="light" value={balance.remainingPercent} label="Saldo restante" /><p className="ch-ink-muted mt-2 text-xs">{Math.round(balance.remainingPercent)}% de {creditsText(balance.reference)}</p></div> : null}
          <div className="mt-auto flex flex-wrap gap-2 pt-6">
            <button type="button" className="ch-ink-button ch-ink-button-solid" onClick={() => open("recarregar")}>Comprar créditos</button>
            <button type="button" className="ch-ink-button" onClick={() => open("automatica")}><RefreshCw className="size-3.5" aria-hidden="true" />Recarga automática{credits.data?.policy?.enabled ? " ativada" : ""}</button>
          </div>
        </InkCard>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:gap-5">
          <Wallet icon={MessageCircle} tone="atendimento" title="WhatsApp oficial" value={official.data ? formatBrl(official.available) : official.notice ? "Indisponível" : "…"} detail="Mensagens da API oficial" action={<button type="button" className="ch-mini" onClick={() => open("whatsapp")}>Recarregar</button>} />
          <Wallet icon={FileSearch} tone="identidade" title="Consultas e pesquisa" value={consultation === null ? "Indisponível" : formatBrl(consultation)} detail="Consultas de CPF, CNPJ e outras" action={<Link className="ch-mini" href="/dashboard/consultas?tab=creditos">Recarregar</Link>} />
        </div>
      </div>
      <PanelTabs label="Saldo e consumo" value={tab} onChange={open} items={[
        { id: "consumo", label: "Consumo", icon: ChartColumn }, { id: "recarregar", label: "Comprar créditos", shortLabel: "Comprar", icon: Coins }, { id: "automatica", label: "Recarga automática", shortLabel: "Automática", icon: RefreshCw },
        { id: "whatsapp", label: "WhatsApp oficial" }, { id: "extrato", label: "Extrato", icon: ReceiptText }, { id: "avisos", label: "Avisos de saldo", shortLabel: "Avisos", icon: Bell },
      ]} />
      {tab === "consumo" ? <Usage usage={usage} /> : null}
      {tab === "recarregar" || tab === "automatica" || tab === "avisos" ? <CreditsArea area={tab} state={credits} /> : null}
      {tab === "whatsapp" ? <MessageBalanceArea state={official} /> : null}
      {tab === "extrato" ? <Statement account={account} /> : null}
    </AccountPage>
  );
}

function Wallet({ icon: Icon, tone, title, value, detail, action }: { icon: typeof MessageCircle; tone: "atendimento" | "identidade"; title: string; value: string; detail: string; action: React.ReactNode }) {
  return (
    <section className="ch-account-card flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: iconTones[tone].soft, color: iconTones[tone].color }}><Icon className="size-5" aria-hidden="true" /></span>
      <div className="min-w-0 flex-1 basis-32">
        <h2 className="text-sm text-slate-600">{title}</h2>
        <p className="text-2xl font-semibold tabular-nums tracking-tight">{value}</p>
        <p className="text-xs text-slate-500">{detail}</p>
      </div>
      {action}
    </section>
  );
}

const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

function Usage({ usage }: { usage: UsageOverview | null }) {
  const [day, setDay] = useState<number | null>(null);
  if (!usage) return <AccountCard title="Consumo dos últimos 30 dias"><Empty>Não foi possível carregar o consumo agora. Atualize a página para tentar de novo.</Empty></AccountCard>;
  const peak = Math.max(...usage.days.map((item) => item.credits)), shown = day === null ? null : usage.days[day];
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-5">
      <AccountCard>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-sm text-slate-600">{shown ? `Usados em ${shortDay(shown.day)}` : "Créditos usados em 30 dias"}</h2>
            <p className="text-2xl font-semibold tabular-nums tracking-tight">{creditsText(shown ? shown.credits : usage.total)}</p>
          </div>
          <p className="text-sm text-slate-500">Hoje: <span className="font-semibold tabular-nums text-slate-900">{creditsText(usage.today)}</span></p>
        </div>
        {peak > 0 ? <>
          <div className="mt-6 flex h-40 items-stretch gap-0.5 border-b border-slate-200" onMouseLeave={() => setDay(null)}>
            {usage.days.map((item, index) => (
              <span key={item.day} role="img" aria-label={`${shortDay(item.day)}: ${creditsText(item.credits)} créditos`} title={`${shortDay(item.day)}: ${creditsText(item.credits)} créditos`} className="flex min-w-0 flex-1 items-end justify-center" onMouseEnter={() => setDay(index)} onClick={() => setDay(index)}>
                <span className="w-full max-w-5 rounded-t transition-colors" style={{ height: item.credits > 0 ? `max(3px, ${item.credits / peak * 100}%)` : 0, background: day === null || day === index ? "#2563eb" : "#bfdbfe" }} />
              </span>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs tabular-nums text-slate-500"><span>{shortDay(usage.days[0].day)}</span><span>{shortDay(usage.days[Math.floor(usage.days.length / 2)].day)}</span><span>Hoje</span></div>
        </> : <div className="mt-5"><Empty>Nenhum crédito usado nos últimos 30 dias.</Empty></div>}
      </AccountCard>
      <AccountCard title="Onde você usou" description="Todas as empresas que dividem este saldo.">
        {usage.categories.length ? <ul className="space-y-4">{usage.categories.map((item) => {
          const share = usage.total > 0 ? item.credits / usage.total * 100 : 0;
          return <li key={item.category}>
            <p className="mb-1.5 flex items-baseline justify-between gap-3 text-sm"><span className="min-w-0 truncate text-slate-700">{item.category}</span><span className="shrink-0 tabular-nums"><span className="font-semibold">{creditsText(item.credits)}</span> <span className="text-slate-500">{share > 0 && share < 1 ? "<1" : Math.round(share)}%</span></span></p>
            <Meter value={share} label={item.category} />
          </li>;
        })}</ul> : <Empty>O consumo aparece aqui depois do primeiro uso.</Empty>}
      </AccountCard>
    </div>
  );
}

const featureNames: Record<string, string> = {
  chat_completion: "Resposta do agente", voice_reply_whatsapp: "Resposta por áudio", voice_generation_audio: "Voz gerada", text_to_speech: "Áudio gerado", audio_transcription: "Transcrição de áudio",
  media_image_analysis: "Leitura de imagem", media_video_analysis: "Leitura de vídeo", media_document_analysis: "Leitura de documento", human_handoff_detection: "Análise de atendimento",
  conversation_learning: "Aprendizado com a conversa", lead_memory: "Memória do cliente", clone_memory: "Memória do agente", conversation_state: "Contexto da conversa", follow_up_generation: "Mensagem de retorno",
  prompt_assistant: "Assistente de instruções", clone_profile_import: "Importação do seu jeito de falar", lead_analysis: "Análise de cliente", conversation_summary: "Resumo de conversa", content_generation: "Conteúdo gerado",
  traffic_agent: "Análise de tráfego", embedding_memory: "Busca na memória", external_ai: "Resposta no projeto de IA", external_ai_generation: "Conteúdo gerado pela API", external_ai_video: "Vídeo gerado pela API",
  external_ai_music: "Música gerada pela API", external_ai_batch: "Lote processado pela API", external_ai_cache: "Contexto guardado pela API", external_ai_indexing: "Arquivo indexado pela API",
  external_ai_interaction: "Ferramentas da API", external_ai_live: "Sessão de IA em tempo real", external_ai_agent: "Agente da API",
};
const entryNames: Record<string, string> = { admin_adjustment: "Ajuste da ConnectyHub", bonus: "Bônus", credit_pack: "Compra de créditos", debit: "Uso de créditos", grant: "Créditos do plano", refund: "Devolução", trial_grant: "Créditos do teste" };

function Statement({ account }: { account: AccountData | null }) {
  const [view, setView] = useState<"saldo" | "uso">("saldo");
  if (!account) return <p role="status" className="text-sm text-slate-500">Carregando…</p>;
  const rows = view === "saldo"
    ? account.creditTransactions.map((item) => ({ id: item.id, title: item.description ?? entryNames[item.type] ?? "Movimentação", at: item.createdAt, amount: item.amountCredits, after: item.balanceAfterCredits as number | null }))
    : account.usageEvents.map((item) => ({ id: item.id, title: featureNames[item.featureCode ?? ""] ?? item.publicCategory, at: item.createdAt, amount: -item.chargeCredits, after: null }));
  return (
    <AccountCard title="Extrato de créditos de IA" description={view === "saldo" ? "As últimas entradas e saídas do seu saldo." : "As últimas tarefas feitas pelos seus agentes e projetos."}>
      <PanelTabs variant="sub" label="Extrato" value={view} onChange={setView} items={[{ id: "saldo", label: "Entradas e saídas", icon: ArrowRight }, { id: "uso", label: "Tarefas recentes" }]} />
      {rows.length ? <ul className="mt-3 divide-y divide-slate-100 border-t border-slate-100">{rows.map((row) => (
        <li key={row.id} className="flex items-center justify-between gap-4 py-3">
          <div className="min-w-0"><p className="truncate text-sm font-medium">{row.title}</p><p className="text-xs text-slate-500">{dateTimeText(row.at)}</p></div>
          <div className="shrink-0 text-right tabular-nums"><p className={`text-sm font-semibold ${row.amount > 0 ? "text-emerald-700" : ""}`}>{row.amount > 0 ? "+" : ""}{creditsText(row.amount)}</p>{row.after === null ? null : <p className="text-xs text-slate-500">Saldo {creditsText(row.after)}</p>}</div>
        </li>
      ))}</ul> : <div className="mt-3"><Empty>Nenhuma movimentação até agora.</Empty></div>}
    </AccountCard>
  );
}
