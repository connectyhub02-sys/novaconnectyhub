"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  BarChart3, Bot, CircleDot, DoorOpen, Eye, FileText, Filter, Loader2, MessageCircle, Mic, MousePointerClick, Paperclip, PauseCircle, Pencil, PlayCircle,
  Plus, Radio, RefreshCcw, Repeat, Search, Send, ShoppingBag, Smile, Square, Trash2, UserPlus, Users, Vote, X, Zap, type LucideIcon,
} from "lucide-react";
import { useAvailablePaneHeight } from "@/hooks/use-available-pane-height";
import { emojis } from "@/lib/social/text-format";
import type { ClientSalesCatalogItem, ClientSalesCatalogOrder, ClientSalesCatalogPaymentSession } from "@/lib/sales-catalog/shared";
import { parseRoutinePost, type RoutinePost } from "@/lib/whatsapp/routine-post-model";
import { aiAnswers, filterChats, isLive, roomScore, weekDays, type ChatFilter, type GroupBubble, type GroupCenter, type GroupChatRow, type GroupChatView, type GroupEvent, type StatusEntry } from "@/lib/whatsapp/group-center-model";
import { AgentPhoto } from "./agent-photo";
import { ParticipantBag } from "./leads-crm-console";
import { WhatsAppFormatted } from "./meta-whatsapp-message";
import { Switch } from "./ui-kit";
import { CampaignEditor, trafficToday } from "./whatsapp-traffic-campaign-editor";
import { NumberSettings, newCampaign, numberDefaults, type CampaignDraft, type TrafficCampaignView, type TrafficNumberSettings, type TrafficPayload, type TrafficTarget } from "./whatsapp-traffic-routine-card";

export type GroupNumber = { agentId: string; name: string; phone: string | null; avatarUrl: string | null; connected: boolean };
type Kind = "group" | "channel" | "status";
type Pane = "auto" | "info" | "order" | "edit" | "room" | "poll" | null;
type Behavior = { campaignBroadcasts: boolean; interactiveMessages: boolean };
type Operations = { behavior: Behavior; targets: TrafficTarget[] };
type Person = { leadId: string; name: string; phone: string; conversationId: string | null };

const clock = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
const dayOf = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
const dayLabel = (iso: string, now: number) => dayOf(iso) === dayOf(new Date(now).toISOString()) ? "Hoje" : dayOf(iso) === dayOf(new Date(now - 86_400_000).toISOString()) ? "Ontem" : new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
const shortTime = (iso: string, now: number) => dayLabel(iso, now) === "Hoje" ? clock(iso) : dayLabel(iso, now);
const moment = (iso: string, now: number) => dayLabel(iso, now) === "Hoje" ? `às ${clock(iso)}` : `${dayLabel(iso, now).toLowerCase()} às ${clock(iso)}`;
const initials = (name: string) => name.replace(/[^\p{L}\p{N} ]/gu, "").trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "G";
const shades = [["#dcefe9", "#0f6b57"], ["#e9e3f6", "#5b3c9c"], ["#dfe8fb", "#1f4fb0"], ["#f3e9db", "#85551a"], ["#f8e1e8", "#9c2f58"], ["#dff0f5", "#0c6075"]] as const;
const shade = (name: string) => shades[[...name].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)!) >>> 0, 7) % shades.length];
const count = (value: number, one: string, many: string) => `${value.toLocaleString("pt-BR")} ${value === 1 ? one : many}`;
const eventIcons: Record<GroupEvent["kind"], LucideIcon> = { open: DoorOpen, close: DoorOpen, warn: DoorOpen, invite: UserPlus, invited: UserPlus, post: Repeat, reply: Bot };
const origins: Record<GroupBubble["by"], [string, LucideIcon]> = { person: ["", Users], ai: ["IA", Bot], automation: ["Postagem automática", Repeat], publication: ["Publicação", Send], human: ["Pelo painel", MessageCircle], phone: ["Pelo celular", MessageCircle] };

function Face({ name, size = 40 }: { name: string; size?: number }) {
  const [background, color] = shade(name);
  return <span aria-hidden className="grid shrink-0 place-items-center rounded-full text-xs font-semibold" style={{ width: size, height: size, background, color }}>{initials(name)}</span>;
}
function Tag({ tone, children }: { tone: "amber" | "blue" | "green" | "violet" | "gray"; children: ReactNode }) {
  return <span className={`ch-ga-tag ch-ga-tag-${tone}`}>{children}</span>;
}

function useLive<T>(url: string | null, every: number, pick: (body: Record<string, unknown>) => T) {
  const [state, setState] = useState<{ url: string; data: T | null; error: string } | null>(null), [round, setRound] = useState(0), reader = useRef(pick);
  useEffect(() => {
    if (!url) return;
    const control = new AbortController();
    void (async () => {
      try {
        const response = await fetch(url, { cache: "no-store", signal: control.signal }), body = await response.json();
        if (!response.ok) throw new Error(body.error || "Não foi possível carregar agora.");
        if (!control.signal.aborted) setState({ url, data: reader.current(body), error: "" });
      } catch (error) {
        if (!control.signal.aborted) setState(old => ({ url, data: old?.url === url ? old.data : null, error: error instanceof Error ? error.message : "Não foi possível carregar agora." }));
      }
    })();
    return () => control.abort();
  }, [url, round]);
  useEffect(() => {
    if (!url) return;
    const timer = setInterval(() => { if (!document.hidden) setRound(value => value + 1); }, every);
    return () => clearInterval(timer);
  }, [url, every]);
  const refresh = useCallback(() => setRound(value => value + 1), []);
  return { data: state?.url === url ? state.data : null, error: state?.url === url ? state.error : "", refresh };
}

/** Atendimento › what the automations do in groups, channels and Status, as it happens. */
export function GroupAutomationsConsole({ shell, companyId, numbers, products, orders = [], paymentSessions = [], commerce, performanceHref, attendanceHref }: {
  shell: "client" | "admin"; companyId: string; numbers: GroupNumber[]; products: ClientSalesCatalogItem[];
  orders?: ClientSalesCatalogOrder[]; paymentSessions?: ClientSalesCatalogPaymentSession[]; commerce: boolean; performanceHref: string; attendanceHref: string;
}) {
  const [agentId, setAgentId] = useState((numbers.find(number => number.connected) ?? numbers[0])?.agentId ?? "");
  const number = numbers.find(item => item.agentId === agentId) ?? null;
  const [kind, setKind] = useState<Kind>("group"), [filter, setFilter] = useState<ChatFilter>("all"), [onlyAutomated, setOnlyAutomated] = useState(false), [search, setSearch] = useState(""), [pickAgent, setPickAgent] = useState(false);
  const [picked, setPicked] = useState<string | null>(null), [pane, setPane] = useState<Pane>("auto"), [mobile, setMobile] = useState<"list" | "chat" | "side">("list");
  const [draft, setDraft] = useState<CampaignDraft | null>(null), [person, setPerson] = useState<Person | null>(null);
  const [traffic, setTraffic] = useState<TrafficPayload | null>(null), [operations, setOperations] = useState<Operations | null>(null);
  const [busy, setBusy] = useState<string | null>(null), [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const [kept, setKept] = useState<{ name: string; post: RoutinePost } | null>(null);
  const frame = useAvailablePaneHeight(mobile);

  const center = useLive(agentId ? `/api/dashboard/attendance/groups?agentId=${agentId}` : null, 15_000, body => body.center as GroupCenter);
  const data = center.data, now = data ? Date.parse(data.checkedAt) : 0;
  const listed = useMemo(() => data && kind !== "status" ? filterChats(data.chats, kind, filter, search).filter(chat => !onlyAutomated || chat.automations > 0) : [], [data, kind, filter, search, onlyAutomated]);
  const chat = kind === "status" ? null : data?.chats.find(item => item.jid === picked && item.kind === kind) ?? listed[0] ?? null;
  const live = useLive(chat ? `/api/dashboard/attendance/groups?agentId=${agentId}&chat=${encodeURIComponent(chat.jid)}` : null, 6_000, body => body.chat as GroupChatView);
  const people = useMemo(() => {
    const map = new Map<string, { id: string; name: string; statuses: StatusEntry[] }>();
    for (const status of data?.leadStatuses ?? []) { const key = status.lead!.id, found = map.get(key); if (found) found.statuses.push(status); else map.set(key, { id: key, name: status.lead!.name, statuses: [status] }); }
    return [...map.values()].filter(item => !search.trim() || item.name.toLowerCase().includes(search.trim().toLowerCase()));
  }, [data, search]);

  const channelsUrl = `/api/dashboard/whatsapp/channels?companyId=${companyId}&agentId=${agentId}&shell=${shell}`;
  const readOperations = useCallback((body: { operations?: Operations | null; traffic?: TrafficPayload | null }) => { if (body.operations) setOperations(body.operations); if (body.traffic) setTraffic(body.traffic); }, []);
  const loadOperations = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(channelsUrl, { cache: "no-store", signal }), body = await response.json().catch(() => ({}));
    if (response.ok && !signal?.aborted) readOperations(body);
  }, [channelsUrl, readOperations]);
  useEffect(() => {
    if (!agentId) return;
    const control = new AbortController();
    const load = () => void loadOperations(control.signal).catch(() => undefined);
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 60_000);
    return () => { control.abort(); clearInterval(timer); };
  }, [agentId, loadOperations]);

  // "Criar rotina com esta postagem" leaves the post here: the owner only chooses where it repeats.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("connecty:rotina") ?? "null") as { name?: unknown; post?: unknown } | null;
      sessionStorage.removeItem("connecty:rotina");
      const post = parseRoutinePost(saved?.post);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the browser when the page is ready
      if (post) setKept({ name: typeof saved?.name === "string" ? saved.name : "", post });
    } catch { /* nothing to repeat */ }
  }, []);

  async function act(key: string, action: string, payload: Record<string, unknown> = {}) {
    setBusy(key); setNotice(null);
    try {
      const response = await fetch("/api/dashboard/whatsapp/channels", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId, agentId, shell, action, ...payload }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Não foi possível salvar agora.");
      readOperations(body); setNotice(body.notice ?? { tone: "success", message: "Salvo." });
      center.refresh(); live.refresh();
      return true;
    } catch (error) { setNotice({ tone: "error", message: error instanceof Error ? error.message : "Não foi possível salvar agora." }); return false; }
    finally { setBusy(null); }
  }
  async function send(key: string, fields: Record<string, string | File | null>) {
    if (!chat) return false;
    setBusy(key); setNotice(null);
    try {
      const form = new FormData(); form.set("agentId", agentId); form.set("chat", chat.jid);
      for (const [name, value] of Object.entries(fields)) if (value) form.set(name, value);
      const response = await fetch("/api/dashboard/attendance/groups", { method: "POST", body: form }), body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Não foi possível concluir agora.");
      if (fields.action !== "send") setNotice({ tone: "success", message: body.message });
      live.refresh(); center.refresh();
      return true;
    } catch (error) { setNotice({ tone: "error", message: error instanceof Error ? error.message : "Não foi possível concluir agora." }); return false; }
    finally { setBusy(null); }
  }

  const openPane = (next: Pane) => { setPane(next); if (next) setMobile("side"); else setMobile(old => old === "side" ? "chat" : old); };
  const choose = (jid: string) => { setPicked(jid); setMobile("chat"); setPerson(null); if (pane !== "auto" && pane !== null) setPane("auto"); setDraft(null); };
  const changeKind = (next: Kind) => { setKind(next); setPicked(null); setFilter("all"); setDraft(null); setPerson(null); setPane("auto"); setMobile("list"); };
  const routine = traffic?.routine ?? numberDefaults;
  const startRoutine = (format: CampaignDraft["postFormat"] = "auto") => {
    const destination = kind === "status" ? "status" as const : kind === "channel" ? "channels" as const : "groups" as const;
    setDraft({ ...newCampaign, destination, postStatus: kind === "status", targetIds: chat?.targetId ? [chat.targetId] : [], postFormat: format, startDate: trafficToday(), ...(kept ? { name: kept.name, sourcePost: kept.post, postFormat: "text" as const } : {}) });
    openPane("edit");
  };
  const editRoutine = (campaign: TrafficCampaignView) => { setDraft({ ...campaign }); openPane("edit"); };
  const discover = async () => { if (await act("discover", "refresh_groups")) await act("discover", "refresh_newsletters"); await loadOperations().catch(() => undefined); };
  const targets = operations?.targets ?? [];

  if (!numbers.length) return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center"><Users className="mx-auto h-6 w-6 text-slate-400" /><h1 className="mt-2 text-base font-semibold text-slate-900">Conecte um WhatsApp para ver seus grupos</h1><p className="mt-1 text-sm text-slate-600">Os grupos, canais e Status do número aparecem aqui, com as automações funcionando ao vivo.</p><Link href={shell === "admin" ? "/admin/whatsapp/agentes" : "/dashboard/whatsapp"} className="ch-mini ch-mini-primary mt-4">Conectar WhatsApp</Link></div>;

  const groups = data?.chats.filter(item => item.kind === "group") ?? [], channels = data?.chats.filter(item => item.kind === "channel") ?? [], mine = kind === "channel" ? channels : groups;
  const title = kind === "status" ? "Status" : kind === "channel" ? "Canais" : "Grupos", statusPicked = kind === "status" ? picked === "own" ? null : people.find(item => item.id === picked) ?? (picked === null && people[0] ? people[0] : null) : null;
  return (
    <div ref={frame} className="ch-attendance ch-ga" data-pane={mobile === "list" ? "inbox" : "chat"} data-view={mobile}>
      <div className="ch-attendance-frame overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="ch-ga-grid" data-side={pane ? "true" : "false"} data-wide={pane === "edit" || pane === "room" ? "true" : "false"}>
          <aside className="ch-ga-list" aria-label={title}>
            <div className="ch-inbox-toolbar">
              <div className="ch-inbox-title">
                <div><h1>{title}</h1><span>{kind === "status" ? count(people.length, "contato", "contatos") : count(mine.length, kind === "channel" ? "canal" : "grupo", kind === "channel" ? "canais" : "grupos")}{number ? ` · ${number.name}` : ""}</span></div>
                <button type="button" aria-label="Buscar grupos e canais no WhatsApp" title="Buscar grupos e canais no WhatsApp" disabled={Boolean(busy)} onClick={() => void discover()}><RefreshCcw className={`h-4 w-4 ${busy === "discover" ? "animate-spin" : ""}`} /></button>
                {kind !== "status" && <button type="button" aria-label="Só com automação ligada" title="Só com automação ligada" aria-pressed={onlyAutomated} onClick={() => setOnlyAutomated(value => !value)} style={onlyAutomated ? { color: "#2563eb", background: "#eff6ff" } : undefined}><Filter className="h-4 w-4" /></button>}
                {numbers.length > 1 && <button type="button" aria-label="Escolher o agente" title="Escolher o agente" aria-expanded={pickAgent} onClick={() => setPickAgent(value => !value)}><Bot className="h-4 w-4" /></button>}
                <Link href={performanceHref} aria-label="Ver o desempenho" title="Ver o desempenho"><BarChart3 className="h-4 w-4" /></Link>
              </div>
              {pickAgent && <div className="ch-inbox-agents mb-2"><div>{numbers.map(item => <button key={item.agentId} type="button" aria-pressed={item.agentId === agentId} onClick={() => { setAgentId(item.agentId); setPickAgent(false); setPicked(null); setTraffic(null); setOperations(null); setDraft(null); setPerson(null); setPane("auto"); setNotice(null); }}><AgentPhoto src={item.avatarUrl} name={item.name} size="sm" /><span><strong>{item.name}</strong><small>{item.connected ? item.phone ? `final ${item.phone.slice(-4)}` : "Conectado" : "Desconectado"}</small></span></button>)}</div></div>}
              <div role="tablist" aria-label="O que ver" className="ch-ga-seg">
                {([["group", "Grupos", groups.reduce((sum, item) => sum + item.questions, 0)], ["channel", "Canais", 0], ["status", "Status", data?.leadStatuses.filter(item => Date.parse(item.until) > now).length ?? 0]] as const).map(([id, name, n]) => <button key={id} type="button" role="tab" aria-selected={kind === id} onClick={() => changeKind(id)}>{name}{n > 0 && <b>{n}</b>}</button>)}
              </div>
              <label className="ch-inbox-search"><Search className="h-4 w-4" /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={kind === "status" ? "Buscar contato…" : kind === "channel" ? "Buscar canal…" : "Buscar grupo…"} aria-label={`Buscar em ${title}`} /></label>
              {kind !== "status" && <div className="ch-inbox-tabs">{([["all", "Todos", mine.length], ...(kind === "group" ? [["questions", "Com perguntas", mine.filter(item => item.questions > 0).length] as const] : []), ["live", "Ao vivo", mine.filter(isLive).length]] as const).map(([id, name, n]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{name} <span>{n}</span></button>)}</div>}
            </div>
            <div className="ch-ga-rows">
              {!data ? <p role={center.error ? "alert" : "status"} className="p-6 text-center text-sm text-slate-500">{center.error || "Abrindo seus grupos…"}</p>
                : kind === "status" ? <>
                  <button type="button" className="ch-ga-row" aria-current={statusPicked === null} onClick={() => { setPicked("own"); setMobile("chat"); }}><Face name={number?.name ?? "Eu"} /><span><span className="ch-ga-row-top"><b>Meu Status</b></span><span className="ch-ga-row-text">{data.ownStatuses.filter(item => Date.parse(item.until) > now).length ? `${data.ownStatuses.filter(item => Date.parse(item.until) > now).length} no ar` : "Nada no ar agora"}</span></span></button>
                  {people.map(item => { const last = item.statuses[0]; return <button key={item.id} type="button" className="ch-ga-row" aria-current={statusPicked?.id === item.id} onClick={() => { setPicked(item.id); setMobile("chat"); }}><Face name={item.name} /><span><span className="ch-ga-row-top"><b>{item.name}</b><time>{shortTime(last.at, now)}</time></span><span className="ch-ga-row-text">{last.text || (last.media === "video" ? "Vídeo" : last.media === "image" ? "Foto" : "Status")}</span><span className="ch-ga-tags">{last.comment ? <Tag tone="green">Comentou</Tag> : last.reaction ? <Tag tone="violet">Reagiu {last.reaction}</Tag> : last.viewedAt ? <Tag tone="blue">Visto</Tag> : <Tag tone="gray">Ainda não visto</Tag>}</span></span></button>; })}
                  {!people.length && <p className="p-6 text-center text-sm text-slate-500">Nenhum contato postou Status nos últimos dois dias.</p>}
                </>
                : listed.length ? listed.map(item => <ChatRow key={item.jid} chat={item} active={chat?.jid === item.jid} agentOn={data.agentOn} now={now} onClick={() => choose(item.jid)} />)
                : <div className="p-6 text-center text-sm text-slate-500"><p>{mine.length ? "Nada com este filtro." : kind === "channel" ? "Nenhum canal encontrado neste número." : "Nenhum grupo encontrado neste número."}</p>{!mine.length && <button type="button" className="ch-mini mt-3" disabled={Boolean(busy)} onClick={() => void discover()}>{busy === "discover" ? "Buscando…" : "Buscar no WhatsApp"}</button>}</div>}
            </div>
          </aside>

          <main className="ch-chat-main ch-ga-chat">
            {kind === "status" ? <StatusView key={statusPicked?.id ?? "own"} now={now} person={statusPicked} own={data?.ownStatuses ?? []} numberName={number?.name ?? ""} attendanceHref={attendanceHref} paneOpen={pane === "auto"} onBack={() => setMobile("list")} onAutomations={() => openPane(pane === "auto" && mobile !== "chat" ? null : "auto")} notice={notice} agentOn={data?.agentOn ?? true} preview={pane === "edit" ? draft : null} products={products} />
              : chat && data ? <ChatView key={`${agentId}:${chat.jid}`} center={data} chat={chat} view={live.data} error={live.error} now={now} number={number} agentId={agentId} busy={busy} notice={notice} commerce={commerce} pane={pane}
                  onBack={() => setMobile("list")} onPane={next => openPane(pane === next && mobile !== "chat" ? null : next)} onSend={send} onPerson={item => { setPerson(item); openPane("order"); }}
                  onMute={() => void act("mute", "update_target_settings", { targetId: chat.targetId, muteUntil: chat.mutedUntil && Date.parse(chat.mutedUntil) > now ? null : new Date(Date.now() + 3600_000).toISOString() })}
                  preview={pane === "edit" ? draft : null} products={products} />
              : <div className="grid h-full place-items-center p-6 text-center text-sm text-slate-500">{data ? "Escolha um grupo ou canal na lista." : center.error ? <span>{center.error}<br /><button type="button" className="ch-mini mt-3" onClick={center.refresh}>Tentar de novo</button></span> : <Loader2 className="h-5 w-5 animate-spin" />}</div>}
          </main>

          {pane && <aside className="ch-ga-side" aria-label={pane === "order" ? "Pedido" : pane === "info" ? "Ficha" : "Automações"}>
            {pane === "edit" && draft ? <>
              <SideHeader title={draft.id ? "Editar automação" : "Nova automação"} hint="A prévia aparece no meio da tela" onClose={() => { setDraft(null); openPane("auto"); }} />
              <div className="ch-ga-side-body"><CampaignEditor compact draft={draft} setDraft={next => { setDraft(next); if (!next) openPane("auto"); }} groups={targets.filter(item => item.type === "group")} channels={targets.filter(item => item.type === "newsletter")} products={products} busy={busy === "save"} discovering={busy === "discover"} onDiscover={() => void discover()}
                onSave={async () => { const { id, ...campaign } = draft; if (await act("save", "save_traffic_campaign", { campaignId: id, campaign: { ...campaign, ...(campaign.postFormat === "carousel" ? { carouselSize: campaign.carouselSize ?? 4, productMode: campaign.productMode === "single" ? "selected" : campaign.productMode } : {}) } })) { setDraft(null); setKept(null); openPane("auto"); } }} /></div>
            </> : pane === "room" ? <>
              <SideHeader title="Sala de dúvidas" hint="Grupos, dias e horário" onClose={() => openPane("auto")} />
              <div className="ch-ga-side-body"><NumberSettings compact section="sala" key={JSON.stringify(routine)} saved={routine} groups={targets.filter(item => item.type === "group")} holders={traffic?.groupHolders ?? {}} disabled={!traffic} busy={busy} onSave={(settings, key) => act(key, "save_traffic_routine", { routine: settings })} /></div>
            </> : pane === "poll" && chat ? <PollPane key={chat.jid} busy={busy === "poll"} onClose={() => openPane("auto")} onSend={async (question, choices) => {
                for (const [on, capability] of [[operations?.behavior.campaignBroadcasts, "campaigns"], [operations?.behavior.interactiveMessages, "interactive"]] as const) if (on === false && !await act("poll", "set_automation_capability", { capability, enabled: true })) return;
                if (await act("poll", "send_target_poll", { pollTitle: question.slice(0, 80), pollQuestion: question, pollChoices: choices, targetIds: [chat.targetId], scheduledFor: new Date().toISOString(), pollSelectableCount: 1 })) openPane("auto");
              }} />
            : pane === "order" ? <OrderPane key={person?.leadId ?? "list"} person={person} view={live.data} companyId={companyId} products={products} orders={orders} paymentSessions={paymentSessions} attendanceHref={attendanceHref} onPick={setPerson} onClose={() => { setPerson(null); openPane("auto"); }} />
            : pane === "info" && chat ? <InfoPane chat={chat} agentName={data?.agentName ?? ""} busy={Boolean(busy)} onClose={() => openPane(null)} onSave={changes => void act("rules", "update_target_settings", { targetId: chat.targetId, ...changes })} />
            : <AutomationsPane kind={kind} others={numbers.filter(item => item.agentId !== agentId)} chat={chat} center={data} view={live.data} traffic={traffic} routine={routine} now={now} busy={busy} kept={kept} onDropKept={() => setKept(null)} onClose={() => openPane(null)} onEdit={editRoutine} onNew={startRoutine} onRoom={() => openPane("room")}
                onAct={act} onOpenRoom={minutes => void send("room-now", { action: "open_room", minutes: String(minutes) })} onSwitchStatus={key => void act(`status:${key}`, "save_lead_status", { routine: { [key]: !routine[key] } }).then(ok => { if (ok) void loadOperations(); })} />}
          </aside>}
        </div>
      </div>
    </div>
  );
}

function SideHeader({ title, hint, onClose }: { title: string; hint?: string; onClose: () => void }) {
  return <header className="ch-ga-side-head"><div className="min-w-0 flex-1"><h2>{title}</h2>{hint && <p>{hint}</p>}</div><button type="button" aria-label="Fechar" className="ch-mini ch-mini-icon" onClick={onClose}><X size={16} /></button></header>;
}

function ChatRow({ chat, active, agentOn, now, onClick }: { chat: GroupChatRow; active: boolean; agentOn: boolean; now: number; onClick: () => void }) {
  return <button type="button" className="ch-ga-row" aria-current={active} onClick={onClick}><Face name={chat.name} /><span>
    <span className="ch-ga-row-top"><b>{chat.name}</b>{chat.last && <time>{shortTime(chat.last.at, now)}</time>}</span>
    <span className="ch-ga-row-text">{chat.last ? `${chat.last.who ? `${chat.last.who}: ` : ""}${chat.last.text.replace(/\s+/g, " ")}` : chat.kind === "channel" ? "Canal do WhatsApp" : "Sem mensagens guardadas"}{chat.questions > 0 && <em aria-label={count(chat.questions, "pergunta sem resposta", "perguntas sem resposta")}>{chat.questions}</em>}</span>
    <span className="ch-ga-tags">{chat.room.open && <Tag tone="amber"><i />Sala aberta</Tag>}{chat.pollOnAir && <Tag tone="violet"><i />Enquete no ar</Tag>}{!chat.room.open && aiAnswers(chat, agentOn, now) && <Tag tone="green">{chat.reply === "all" ? "IA responde" : "IA responde se marcarem"}</Tag>}{chat.automations > 0 ? <Tag tone="blue">{count(chat.automations, "automação", "automações")}</Tag> : <Tag tone="gray">Sem automação</Tag>}</span>
  </span></button>;
}

function ChatView({ center, chat, view, error, now, number, agentId, busy, notice, commerce, pane, onBack, onPane, onSend, onPerson, onMute, preview, products }: {
  center: GroupCenter; chat: GroupChatRow; view: GroupChatView | null; error: string; now: number; number: GroupNumber | null; agentId: string; busy: string | null; notice: { tone: "success" | "error"; message: string } | null; commerce: boolean; pane: Pane;
  onBack: () => void; onPane: (pane: Pane) => void; onSend: (key: string, fields: Record<string, string | File | null>) => Promise<boolean>; onPerson: (person: Person | null) => void; onMute: () => void; preview: CampaignDraft | null; products: ClientSalesCatalogItem[];
}) {
  const muted = Boolean(chat.mutedUntil && Date.parse(chat.mutedUntil) > now), openedAt = view?.events.filter(event => event.kind === "open").at(-1)?.at ?? null, score = roomScore(view?.messages ?? [], openedAt);
  const [older, setOlder] = useState<{ messages: GroupBubble[]; events: GroupEvent[]; next: string | null } | null>(null), [loadingOlder, setLoadingOlder] = useState(false);
  const scroller = useRef<HTMLDivElement>(null), stuck = useRef(true), newest = view?.messages.at(-1)?.id;
  useEffect(() => { const box = scroller.current; if (box && (stuck.current || preview)) box.scrollTop = box.scrollHeight; }, [newest, view?.events.length, preview]);
  const messages = useMemo(() => { const map = new Map<string, GroupBubble>(); for (const item of [...older?.messages ?? [], ...view?.messages ?? []]) map.set(item.id, item); return [...map.values()]; }, [older, view]);
  const line = useMemo(() => [...messages.map(item => ({ at: item.at, key: item.id, message: item, event: null })), ...[...new Map([...older?.events ?? [], ...view?.events ?? []].map(item => [item.id, item])).values()].map(item => ({ at: item.at, key: item.id, message: null, event: item }))].sort((a, b) => a.at.localeCompare(b.at)), [messages, older, view]);
  const before = older ? older.next : view?.older ?? null;
  const loadOlder = async () => {
    if (!before) return; setLoadingOlder(true);
    try { const response = await fetch(`/api/dashboard/attendance/groups?agentId=${agentId}&chat=${encodeURIComponent(chat.jid)}&before=${encodeURIComponent(before)}`, { cache: "no-store" }), body = await response.json(); if (response.ok) { const part = body.chat as GroupChatView; stuck.current = false; setOlder(old => ({ messages: [...part.messages, ...old?.messages ?? []], events: [...part.events, ...old?.events ?? []], next: part.older })); } } finally { setLoadingOlder(false); }
  };
  const where = chat.kind === "channel" ? `Canal do WhatsApp${chat.participants ? ` · ${count(chat.participants, "seguidor", "seguidores")}` : ""}` : `Grupo do WhatsApp${chat.participants ? ` · ${count(chat.participants, "pessoa", "pessoas")}` : ""}`;
  return <>
    <header className="ch-ga-head">
      <button type="button" className="ch-mini ch-mini-icon ch-ga-back" aria-label="Voltar à lista" onClick={onBack}>←</button>
      <Face name={chat.name} />
      <div className="ch-ga-who"><h2>{chat.name}</h2><p>{where}</p><p className="ch-ga-agent"><AgentPhoto src={number?.avatarUrl} name={center.agentName} size="sm" /><span>Agente <b>{center.agentName}</b>{center.number.phone ? ` · final ${center.number.phone.slice(-4)}` : ""}{!center.agentOn && " · desligado"}</span></p></div>
      <nav aria-label="Ações">
        {chat.kind === "group" && <button type="button" className="ch-mini" disabled={Boolean(busy) || !chat.targetId || !center.agentOn && !muted} title={muted ? `Você está atendendo até ${clock(chat.mutedUntil!)}` : "A IA para de responder aqui por 1 hora"} onClick={onMute}>{muted ? <PlayCircle size={15} /> : <PauseCircle size={15} />}{muted ? "Devolver à IA" : "Assumir"}</button>}
        <button type="button" className="ch-mini" aria-pressed={pane === "info"} onClick={() => onPane("info")}><FileText size={15} />Ficha</button>
        <button type="button" className={`ch-mini ${pane === "auto" ? "ch-mini-primary" : ""}`} onClick={() => onPane("auto")}><Zap size={15} />Automações</button>
        {commerce && chat.kind === "group" && <button type="button" className={`ch-mini ${pane === "order" ? "ch-mini-primary" : ""}`} onClick={() => onPerson(null)}><ShoppingBag size={15} />Pedido</button>}
      </nav>
    </header>
    {chat.room.open && <div className="ch-ga-strip"><i /><p><b>Sala de dúvidas aberta{chat.room.until ? ` até ${clock(chat.room.until)}` : ""}</b> {view && `${count(score.asked, "pergunta", "perguntas")} · ${count(score.answered, "respondida", "respondidas")}`}</p><button type="button" className="ch-mini" disabled={Boolean(busy) || !chat.room.until} onClick={() => void onSend("room-now", { action: "close_room" })}>{busy === "room-now" ? "Fechando…" : "Fechar agora"}</button></div>}
    {muted && <p className="ch-ga-note">Você assumiu este grupo. A IA volta a responder {moment(chat.mutedUntil!, now)}.</p>}
    {!center.number.connected && <p className="ch-ga-note" role="alert">O WhatsApp deste agente está desconectado. Conecte para as automações voltarem.</p>}
    {notice && <p role={notice.tone === "error" ? "alert" : "status"} className={`ch-ga-note ${notice.tone === "success" ? "ch-ga-note-ok" : ""}`}>{notice.message}</p>}
    <div ref={scroller} className="ch-ga-history" onLoadCapture={() => { const box = scroller.current; if (box && stuck.current) box.scrollTop = box.scrollHeight; }} onScroll={event => { const box = event.currentTarget; stuck.current = box.scrollHeight - box.scrollTop - box.clientHeight < 80; }}>
      {preview ? <PostPreview draft={preview} products={products} agentName={center.agentName} /> : !view ? <p role={error ? "alert" : "status"} className="m-auto text-sm text-slate-500">{error || "Abrindo a conversa…"}</p> : <>
        {before && <button type="button" className="ch-mini mx-auto" disabled={loadingOlder} onClick={() => void loadOlder()}>{loadingOlder ? "Carregando…" : "Mensagens anteriores"}</button>}
        {!line.length && <p className="m-auto max-w-sm text-center text-sm text-slate-500">{chat.kind === "channel" ? "O que for publicado neste canal pelo painel aparece aqui." : "Nenhuma mensagem guardada ainda. As próximas aparecem aqui ao vivo."}</p>}
        {line.map((item, index) => { const day = index === 0 || dayOf(line[index - 1].at) !== dayOf(item.at), Icon = item.event ? eventIcons[item.event.kind] : null; return <div key={item.key} className="contents">{day && <p className="ch-ga-day">{dayLabel(item.at, now)}</p>}{item.event && Icon ? <p className="ch-ga-event"><Icon size={13} />{clock(item.at)} · {item.event.text}</p> : item.message && <Bubble message={item.message} onPerson={commerce && item.message.lead ? () => onPerson({ leadId: item.message!.lead!.id, name: item.message!.who, phone: item.message!.phone ?? "", conversationId: item.message!.lead!.conversationId }) : null} />}</div>; })}
      </>}
    </div>
    {!preview && <Composer channel={chat.kind === "channel"} blocked={!center.number.connected ? "WhatsApp desconectado" : chat.kind === "channel" && chat.isAdmin === false ? "Só quem administra o canal publica nele" : ""} busy={busy === "send"} onPoll={chat.kind === "group" && chat.targetId ? () => onPane("poll") : null} onSend={(text, file) => { stuck.current = true; return onSend("send", { action: "send", text, file }); }} />}
  </>;
}

function Bubble({ message, onPerson }: { message: GroupBubble; onPerson: (() => void) | null }) {
  const [origin, Icon] = origins[message.by], out = message.side === "out", result = message.result, media = message.media;
  const facts = result ? [result.seen !== null && ([Eye, count(result.seen, "leu", "leram")] as const), result.clicks !== null && ([MousePointerClick, count(result.clicks, "clique", "cliques")] as const), result.answers !== null && result.answers > 0 && ([MessageCircle, count(result.answers, "resposta", "respostas")] as const)].filter(fact => fact !== false) : [];
  const votes = message.poll ? Math.max(1, ...message.poll.options.map(option => option.votes ?? 0)) : 1;
  return <article className={`ch-ga-bubble ${out ? "ch-ga-out" : ""}`}>
    <p className="ch-ga-from">{out ? <><Icon size={13} /><b>{message.who}</b><span>{origin}</span></> : onPerson ? <button type="button" title="Abrir a sacola desta pessoa" onClick={onPerson} style={{ color: shade(message.who)[1] }}>{message.who}</button> : <b style={{ color: shade(message.who)[1] }}>{message.who}</b>}{message.lead && <Tag tone="green">Cliente</Tag>}</p>
    {message.quoted && <blockquote>{message.quoted.who && <b>{message.quoted.who}</b>}{message.quoted.text}</blockquote>}
    {media && (media.url && media.kind === "video" ? <video src={media.url} controls preload="metadata" /> : media.url && media.kind === "audio" ? <audio src={media.url} controls preload="none" /> : media.url && media.kind !== "document" ? <a href={media.url} target="_blank" rel="noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element -- private media served by our own address */}
      <img src={media.url} alt={media.kind === "sticker" ? "Figurinha" : "Foto"} loading="lazy" className={media.kind === "sticker" ? "ch-ga-sticker" : ""} /></a> : <p className="ch-ga-file"><FileText size={16} />{media.url ? <a href={media.url} target="_blank" rel="noreferrer">{media.name ?? "Documento"}</a> : media.name ?? { image: "Foto", video: "Vídeo", audio: "Áudio", document: "Documento", sticker: "Figurinha" }[media.kind]}</p>)}
    {message.deleted ? <p className="italic text-slate-500">Mensagem apagada</p> : message.text && <p className="ch-ga-text"><WhatsAppFormatted text={message.text} /></p>}
    {message.poll && <div className="ch-ga-poll"><b>{message.poll.question}</b>{message.poll.options.map(option => <p key={option.label}><span>{option.label}</span>{option.votes !== null && <em>{option.votes}</em>}<i style={{ width: `${(option.votes ?? 0) / votes * 100}%` }} /></p>)}</div>}
    {message.buttons.map(label => <p key={label} className="ch-ga-button">{label}</p>)}
    <p className="ch-ga-foot">{facts.map(([FactIcon, text]) => <span key={text}><FactIcon size={13} />{text}</span>)}<time>{message.state === "failed" ? "Não enviada · " : message.state === "sending" ? "Enviando · " : ""}{clock(message.at)}</time></p>
    {message.reactions.length > 0 && <p className="ch-ga-reactions" title={message.reactions.map(item => `${item.who} ${item.emoji}`).join("\n")}>{[...new Set(message.reactions.map(item => item.emoji))].slice(0, 4).join("")}{message.reactions.length > 1 && <span>{message.reactions.length}</span>}</p>}
  </article>;
}

function Composer({ channel, blocked, busy, onPoll, onSend }: { channel: boolean; blocked: string; busy: boolean; onPoll: (() => void) | null; onSend: (text: string, file: File | null) => Promise<boolean> }) {
  const [text, setText] = useState(""), [file, setFile] = useState<File | null>(null), [open, setOpen] = useState(false), [error, setError] = useState(""), [recording, setRecording] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null), recorder = useRef<MediaRecorder | null>(null), discard = useRef(false);
  useEffect(() => () => { discard.current = true; if (recorder.current?.state === "recording") recorder.current.stop(); }, []);
  const ready = !blocked && !busy && !recording && Boolean(text.trim() || file);
  const submit = async () => { if (!ready) return; if (await onSend(text.trim(), file)) { setText(""); setFile(null); setOpen(false); } };
  const pick = (chosen: File | null) => { setError(""); if (chosen && chosen.size > 16 * 1024 * 1024) { setError("Envie um arquivo de até 16 MB."); return; } setFile(chosen); };
  const record = async () => {
    if (recording) { recorder.current?.stop(); return; }
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(type => MediaRecorder.isTypeSupported(type)), item = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined), chunks: Blob[] = [];
      recorder.current = item;
      const limit = setTimeout(() => { if (item.state === "recording") item.stop(); }, 5 * 60_000);
      item.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      item.onstop = () => { clearTimeout(limit); stream.getTracks().forEach(track => track.stop()); if (discard.current) return; setRecording(false); const type = item.mimeType.split(";")[0]; if (chunks.length) pick(new File(chunks, `audio.${type === "audio/mp4" ? "m4a" : type === "audio/ogg" ? "ogg" : "webm"}`, { type })); };
      item.start(1000); setRecording(true);
    } catch { setError("Libere o microfone no navegador para gravar."); }
  };
  return <form className="ch-ga-composer" onSubmit={event => { event.preventDefault(); void submit(); }}>
    {error && <p role="alert" className="text-xs text-amber-800">{error}</p>}
    {open && <div className="ch-ga-emojis">{emojis[0][1].split(" ").map(item => <button key={item} type="button" aria-label={`Colocar ${item}`} onClick={() => { const at = field.current?.selectionStart ?? text.length; setText(text.slice(0, at) + item + text.slice(at)); field.current?.focus(); }}>{item}</button>)}</div>}
    {(file || recording) && <p className="ch-ga-attached">{recording ? <><i />Gravando… toque no quadrado para terminar</> : <><FileText size={14} /><span>{file!.type.startsWith("audio/") || file!.type === "video/webm" ? "Áudio gravado" : file!.name}</span><button type="button" aria-label="Tirar o anexo" onClick={() => setFile(null)}><X size={14} /></button></>}</p>}
    <div><div className="ch-ga-field">
      <button type="button" aria-label="Emojis" title="Emojis" aria-expanded={open} disabled={Boolean(blocked)} onClick={() => setOpen(value => !value)}><Smile size={18} /></button>
      <label title="Anexar foto, vídeo ou arquivo" className={blocked ? "opacity-40" : ""}><Paperclip size={18} /><span className="sr-only">Anexar foto, vídeo ou arquivo</span><input type="file" className="sr-only" disabled={Boolean(blocked) || recording} accept="image/jpeg,image/png,image/webp,video/mp4,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.csv" onChange={event => { pick(event.target.files?.[0] ?? null); event.target.value = ""; }} /></label>
      <textarea ref={field} rows={1} maxLength={4000} value={text} disabled={Boolean(blocked)} placeholder={blocked || "Mensagem"} aria-label={channel ? "Mensagem para o canal" : "Mensagem para o grupo"} onChange={event => setText(event.target.value)} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void submit(); } }} />
      {onPoll && <button type="button" aria-label="Enviar enquete" title="Enviar enquete" disabled={Boolean(blocked)} onClick={onPoll}><Vote size={18} /></button>}
      <button type="button" aria-label={recording ? "Terminar a gravação" : "Gravar áudio"} title={recording ? "Terminar a gravação" : "Gravar áudio"} disabled={Boolean(blocked)} onClick={() => void record()}>{recording ? <Square size={17} /> : <Mic size={18} />}</button>
    </div><button type="submit" className="ch-mini ch-mini-primary ch-ga-send" disabled={!ready}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}<span>Enviar</span></button></div>
  </form>;
}

/** What the group will receive, before the automation is switched on. */
function PostPreview({ draft, products, agentName }: { draft: CampaignDraft; products: ClientSalesCatalogItem[]; agentName: string }) {
  const own = draft.sourcePost ?? null, chosen = draft.productMode === "featured" ? products.filter(item => item.status === "active") : draft.catalogItemIds.flatMap(id => products.find(item => item.id === id) ?? []), product = chosen[0] ?? null;
  const image = (item: ClientSalesCatalogItem | null) => item?.media.find(media => media.kind === "image" && /^https:\/\//.test(media.storageUrl ?? ""))?.storageUrl ?? null;
  const poll = own?.poll ?? null, isPoll = !own && draft.postFormat === "poll", carousel = !own && draft.postFormat === "carousel", status = Boolean(draft.postStatus || draft.instagramStory || draft.facebookStory) && !draft.targetIds.length && draft.destination === "status";
  const text = own ? own.text : draft.scheduleMode === "once" && draft.manualText ? draft.manualText : product ? `*${product.title}*${product.price ? `\nR$ ${product.price}` : ""}` : "";
  const picture = own ? own.mediaKind !== "video" ? own.mediaUrl ?? null : null : draft.postFormat === "text" || isPoll ? null : image(product);
  return <div className="ch-ga-preview"><p>Prévia da postagem</p>
    <article className="ch-ga-bubble ch-ga-out"><p className="ch-ga-from"><Repeat size={13} /><b>{agentName}</b><span>Postagem automática</span></p>
      {own?.mediaKind === "video" && own.mediaUrl && <video src={own.mediaUrl} muted controls preload="metadata" />}
      {carousel ? <div className="ch-ga-cards">{chosen.slice(0, draft.carouselSize ?? 4).map(item => <span key={item.id}>{image(item) ? <span style={{ backgroundImage: `url("${image(item)}")` }} /> : <span />}<b>{item.title}</b><em>Ver produto</em></span>)}</div>
        /* eslint-disable-next-line @next/next/no-img-element -- the company's own file */
        : picture && <img src={picture} alt="" />}
      {text && <p className="ch-ga-text"><WhatsAppFormatted text={text} /></p>}
      {(poll || isPoll) && <div className="ch-ga-poll"><b>{poll?.question ?? "A IA escreve a pergunta"}</b>{(poll?.options ?? (chosen.length ? chosen.slice(0, 3).map(item => item.title) : ["Opção 1", "Opção 2"])).map(option => <p key={option}><span>{option}</span></p>)}</div>}
      {!status && !isPoll && !carousel && (own ? own.button && <p className="ch-ga-button">{own.button.label}</p> : (draft.postFormat === "product_button" || draft.postFormat === "product_audio" || draft.postFormat === "auto") && product && <p className="ch-ga-button">Ver produto</p>)}
    </article>
    {(draft.includeAudio || draft.postFormat === "product_audio") && !own && <article className="ch-ga-bubble ch-ga-out"><p className="ch-ga-file"><Mic size={16} />Áudio do agente apresentando o post</p></article>}
    <small>{own ? "A postagem sai como está aqui." : "A IA escreve um texto novo a cada postagem, seguindo o que você escolheu."}</small></div>;
}

function Automation({ icon: Icon, tone, title, when, now, live, on, disabled, onSwitch, actions }: { icon: LucideIcon; tone: string; title: string; when: string; now?: string | null; live?: boolean; on: boolean; disabled?: boolean; onSwitch: () => void; actions?: ReactNode }) {
  return <li className="ch-ga-auto"><span className="ch-ga-auto-icon" style={{ background: `${tone}1a`, color: tone }}><Icon size={17} /></span><div><b>{title}</b><p>{when}</p>{now && <p className={live ? "ch-ga-auto-live" : "ch-ga-auto-now"}>{live && <i />}{now}</p>}{actions && <p className="ch-ga-auto-actions">{actions}</p>}</div><Switch checked={on} label={title} disabled={disabled} onChange={onSwitch} /></li>;
}

function AutomationsPane({ kind, others, chat, center, view, traffic, routine, now, busy, kept, onDropKept, onClose, onEdit, onNew, onRoom, onAct, onOpenRoom, onSwitchStatus }: {
  kind: Kind; others: GroupNumber[]; chat: GroupChatRow | null; center: GroupCenter | null; view: GroupChatView | null; traffic: TrafficPayload | null; routine: TrafficNumberSettings; now: number; busy: string | null; kept: { name: string; post: RoutinePost } | null; onDropKept: () => void;
  onClose: () => void; onEdit: (campaign: TrafficCampaignView) => void; onNew: (format?: CampaignDraft["postFormat"]) => void; onRoom: () => void; onAct: (key: string, action: string, payload?: Record<string, unknown>) => Promise<boolean>; onOpenRoom: (minutes: number) => void; onSwitchStatus: (key: "leadStatusView" | "leadStatusReact" | "leadStatusComment") => void;
}) {
  const target = chat?.targetId ?? null, locked = Boolean(busy) || !traffic, campaigns = (traffic?.campaigns ?? []).filter(item => item.status !== "ended" && (kind === "status" ? item.postStatus || item.instagramStory || item.facebookStory : target && item.targetIds.includes(target)));
  const roomOn = Boolean(target && routine.roomEnabled && routine.roomTargetIds.includes(target)), answering = Boolean(chat && chat.reply !== "off"), agentOn = center?.agentOn ?? true;
  const switchRoom = () => { if (!target) return; const ids = roomOn ? routine.roomTargetIds.filter(id => id !== target) : [...new Set([...routine.roomTargetIds, target])]; void onAct("room", "save_traffic_routine", { routine: { ...routine, roomTargetIds: ids, roomEnabled: ids.length > 0 } }); };
  const schedule = (item: TrafficCampaignView) => `${item.scheduleMode === "once" ? "Uma vez" : item.scheduleMode === "continuous" ? "Todo dia" : item.scheduleMode === "week" ? "Todo dia, por 7 dias" : "Todo dia, por 30 dias"}${item.dailyTimes?.length && item.scheduleMode !== "once" ? `, ${item.dailyTimes.map(time => time.replace(/^0/, "").replace(":00", "h")).join(" e ")}` : ""}${kind !== "status" && item.targetIds.length > 1 ? ` · em ${item.targetIds.length} lugares` : ""}`;
  const next = (item: TrafficCampaignView) => { const at = traffic?.upcoming.find(post => post.campaign === item.name && post.scheduledFor)?.scheduledFor; return item.lastError ? item.lastError : at ? `Próxima ${moment(at, now)}` : item.sent ? count(item.sent, "postagem feita", "postagens feitas") : null; };
  const feed = [...(view?.events ?? []).map(item => ({ at: item.at, key: item.id, text: item.text.replace(/^A automação /, "").replace(/^./, letter => letter.toUpperCase()) })), ...(view?.messages ?? []).filter(item => item.by === "automation" || item.by === "ai").map(item => ({ at: item.at, key: item.id, text: item.by === "ai" ? "Respondeu no grupo" : item.poll ? "Publicou uma enquete" : `Publicou: ${(item.text || "postagem").replace(/[*_~]/g, "").split("\n")[0].slice(0, 42)}` }))].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  const statusFeed = (center?.leadStatuses ?? []).flatMap(item => [item.viewedAt && { at: item.viewedAt, key: `${item.id}v`, text: `Viu o Status de ${item.lead!.name}` }, item.reaction && item.viewedAt && { at: item.viewedAt, key: `${item.id}r`, text: `Reagiu ${item.reaction} a ${item.lead!.name}` }, item.commentedAt && { at: item.commentedAt, key: `${item.id}c`, text: `Respondeu o Status de ${item.lead!.name}` }]).filter(item => Boolean(item)).map(item => item as { at: string; key: string; text: string }).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  const names = new Set(campaigns.map(item => item.name)), upcoming = (traffic?.upcoming ?? []).filter(post => post.campaign && names.has(post.campaign)).slice(0, 4);
  const shown = kind === "status" ? statusFeed : feed;
  return <>
    <SideHeader title="Automações" hint={kind === "status" ? "Status deste número" : chat?.name} onClose={onClose} />
    <div className="ch-ga-side-body">
      {!agentOn && <p className="ch-ga-note rounded-lg">Agente desligado: postagens, enquetes, Status e a sala continuam. Responder, comentar e chamar no privado ficam parados.</p>}
      {kept && <div className="ch-ga-kept"><p><b>{kept.name || "Sua postagem"}</b>Toque em Nova automação para repetir esta postagem aqui.</p><button type="button" aria-label="Desistir desta postagem" onClick={onDropKept}><X size={15} /></button></div>}
      {kind !== "status" && !chat ? <p className="text-sm text-slate-500">Escolha um grupo na lista.</p> : kind !== "status" && !target ? <p className="text-sm text-slate-600">Atualize a lista de grupos para ligar automações aqui.</p> : <ul>
        {kind === "group" && chat && <Automation icon={DoorOpen} tone="#b45309" title="Sala de dúvidas" on={roomOn} disabled={locked || !roomOn && chat.isAdmin === false} onSwitch={switchRoom} live={chat.room.open}
          when={roomOn ? `${weekDays(routine.roomDays)}, ${routine.roomOpenHour}h às ${routine.roomCloseHour}h` : chat.isAdmin === false ? "O número precisa ser admin do grupo" : "Abre, responde e fecha o grupo sozinha"}
          now={chat.room.open ? `Aberta${chat.room.until ? ` · fecha ${moment(chat.room.until, now)}` : ""}` : chat.room.next ? `Abre ${moment(chat.room.next, now)}` : null}
          actions={<><button type="button" disabled={locked} onClick={onRoom}>Dias e horário</button>{!chat.room.open && chat.isAdmin !== false && <button type="button" disabled={locked} onClick={() => { if (window.confirm(`Abrir a sala em "${chat.name}" agora, por 1 hora? O grupo recebe uma mensagem avisando.`)) onOpenRoom(60); }}>{busy === "room-now" ? "Abrindo…" : "Abrir agora"}</button>}</>} />}
        {campaigns.map(item => <Automation key={item.id} icon={item.postFormat === "poll" || item.sourcePost?.poll ? Vote : Repeat} tone={item.postFormat === "poll" || item.sourcePost?.poll ? "#7c3aed" : "#2563eb"} title={item.name} when={schedule(item)} now={item.status === "active" ? next(item) : "Parada"} on={item.status === "active"} disabled={locked} onSwitch={() => void onAct(item.id, "campaign_status", { campaignId: item.id, campaignAction: item.status === "active" ? "pause" : "resume" })}
          actions={<><button type="button" disabled={locked} onClick={() => onEdit(item)}><Pencil size={12} />Editar</button><button type="button" disabled={locked} onClick={() => { if (window.confirm(`Excluir a automação "${item.name}"? As postagens agendadas dela são canceladas.`)) void onAct(item.id, "campaign_status", { campaignId: item.id, campaignAction: "delete" }); }}><Trash2 size={12} />Excluir</button></>} />)}
        {kind === "group" && chat && <>
          <Automation icon={MessageCircle} tone="#047857" title="Responder perguntas" on={answering} disabled={locked || Boolean(chat.lockedBy) && !answering} onSwitch={() => void onAct("reply", "update_target_settings", { targetId: target, enabled: !answering, ...(answering ? {} : { replyMode: "mentions" }) })}
            when={chat.lockedBy ?? (agentOn ? chat.reply === "all" ? "Responde a todos" : "Responde quando marcarem o número" : "Precisa do agente ligado")} now={view?.repliesToday ? `${count(view.repliesToday, "resposta", "respostas")} hoje` : null}
            actions={answering && !chat.room.open ? <><button type="button" aria-pressed={chat.reply === "mentions"} disabled={locked} onClick={() => void onAct("reply", "update_target_settings", { targetId: target, replyMode: "mentions" })}>Se marcarem</button><button type="button" aria-pressed={chat.reply === "all"} disabled={locked} onClick={() => void onAct("reply", "update_target_settings", { targetId: target, replyMode: "all" })}>Todas</button></> : null} />
          <Automation icon={UserPlus} tone="#be185d" title="Chamar no privado" on={chat.privateInvites} disabled={locked} onSwitch={() => void onAct("invites", "update_target_settings", { targetId: target, privateInvites: !chat.privateInvites })} when={agentOn ? "Quem perguntou ou votou, das 8h às 21h" : "Precisa do agente ligado"} now={view?.pendingInvites ? `${count(view.pendingInvites, "pessoa", "pessoas")} na fila` : null} />
        </>}
      </ul>}
      {kind === "status" && <><h3 className="mt-3 text-[13px] font-semibold text-slate-900">Status dos contatos</h3><ul>
        <Automation icon={Eye} tone="#0891b2" title="Ver o Status" when="O número aparece na lista de quem viu" on={routine.leadStatusView} disabled={locked} onSwitch={() => onSwitchStatus("leadStatusView")} />
        <Automation icon={Smile} tone="#b45309" title="Reagir com emoji" when="Até 40 reações por dia" on={routine.leadStatusReact} disabled={locked} onSwitch={() => onSwitchStatus("leadStatusReact")} />
        <Automation icon={MessageCircle} tone="#047857" title="Responder o Status" when={agentOn ? "Uma frase pessoal, sem oferta. Até 1 por dia para cada contato" : "Precisa do agente ligado"} on={routine.leadStatusComment} disabled={locked} onSwitch={() => onSwitchStatus("leadStatusComment")} />
      </ul><p className="mt-2 text-xs text-slate-500">Só no WhatsApp e só para quem já conversou com este número.</p></>}
      {upcoming.length > 0 && <section className="ch-ga-feed"><h3>Próximas postagens</h3>{upcoming.map(post => <p key={post.id}><time>{post.scheduledFor ? shortTime(post.scheduledFor, now) : "logo"}</time><span className="min-w-0 flex-1 truncate" title={post.text || post.title}>{(post.text || post.title).replace(/[*_~]/g, "").split("\n")[0]}</span><button type="button" className="ch-ga-skip" disabled={locked} aria-label={`Pular ${post.title}`} onClick={() => void onAct(post.id, "skip_routine_post", { itemId: post.id })}>{busy === post.id ? "…" : "Pular"}</button></p>)}</section>}
      {shown.length > 0 && <section className="ch-ga-feed"><h3>Acontecendo agora</h3>{shown.map(item => <p key={item.key}><time>{shortTime(item.at, now)}</time>{item.text}</p>)}</section>}
      {others.length > 0 && traffic && !traffic.campaigns.length && <section className="ch-ga-feed"><h3>Copiar de outro número</h3><div className="flex flex-wrap gap-1.5">{others.map(item => <button key={item.agentId} type="button" className="ch-mini" disabled={locked} onClick={() => void onAct("copy", "copy_traffic_routine", { fromAgentId: item.agentId })}>{item.name}</button>)}</div><small className="mt-1 block text-xs text-slate-500">As automações chegam paradas.</small></section>}
    </div>
    <footer className="ch-ga-side-foot">{(kind === "status" || target) && <div className="flex gap-2"><button type="button" className="ch-mini ch-mini-primary flex-1" disabled={locked} onClick={() => onNew()}><Plus size={15} />Nova automação</button>{kind === "group" && !kept && <button type="button" className="ch-mini" disabled={locked} onClick={() => onNew("poll")}><Vote size={15} />Enquete</button>}</div>}</footer>
  </>;
}

function InfoPane({ chat, agentName, busy, onClose, onSave }: { chat: GroupChatRow; agentName: string; busy: boolean; onClose: () => void; onSave: (changes: Record<string, unknown>) => void }) {
  const facts = [["Tipo", chat.kind === "channel" ? "Canal do WhatsApp" : "Grupo do WhatsApp"], [chat.kind === "channel" ? "Seguidores" : "Pessoas", chat.participants?.toLocaleString("pt-BR") ?? "Não informado"], ["O número administra", chat.isAdmin === null ? "Não informado" : chat.isAdmin ? "Sim" : "Não"], ["Agente", agentName], ["Última mensagem", chat.last ? new Date(chat.last.at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" }) : "Nenhuma guardada"]];
  return <><SideHeader title="Ficha" hint={chat.name} onClose={onClose} /><div className="ch-ga-side-body"><dl className="ch-ga-facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    {chat.kind === "group" && chat.targetId && <label className="mt-3 block text-xs font-medium text-slate-600">Limite de respostas da IA por hora neste grupo<select className="ch-field mt-1 w-full rounded-lg border px-2 text-sm text-slate-900" disabled={busy} value={chat.replyLimit} onChange={event => onSave({ maxRepliesPerHour: Number(event.target.value) })}>{[...new Set([3, 6, 12, 20, 40, 80, 120, chat.replyLimit])].sort((a, b) => a - b).map(value => <option key={value} value={value}>{value}</option>)}</select></label>}
    {chat.lockedBy && <p className="ch-ga-note mt-3 rounded-lg">{chat.lockedBy}</p>}</div></>;
}

function OrderPane({ person, view, companyId, products, orders, paymentSessions, attendanceHref, onPick, onClose }: { person: Person | null; view: GroupChatView | null; companyId: string; products: ClientSalesCatalogItem[]; orders: ClientSalesCatalogOrder[]; paymentSessions: ClientSalesCatalogPaymentSession[]; attendanceHref: string; onPick: (person: Person | null) => void; onClose: () => void }) {
  const clients = [...new Map((view?.messages ?? []).filter(item => item.lead).map(item => [item.lead!.id, { leadId: item.lead!.id, name: item.who, phone: item.phone ?? "", conversationId: item.lead!.conversationId }])).values()].reverse();
  if (person?.conversationId) return <><SideHeader title={person.name} hint="O pedido vai só para o privado desta pessoa" onClose={onClose} /><div className="min-h-0 flex-1"><ParticipantBag companyId={companyId} orders={orders} paymentSessions={paymentSessions} products={products} person={{ ...person, conversationId: person.conversationId }} /></div><footer className="ch-ga-side-foot"><Link className="ch-mini w-full" href={`${attendanceHref}?conversation=${person.conversationId}`}><MessageCircle size={15} />Abrir a conversa no privado</Link></footer></>;
  return <><SideHeader title="Pedido" hint="De quem é o pedido?" onClose={onClose} /><div className="ch-ga-side-body">
    {person && <p className="ch-ga-note mb-3 rounded-lg">{person.name} ainda não conversou no privado com este número. O pedido abre quando essa conversa existir.</p>}
    {clients.length ? <ul className="ch-ga-people">{clients.map(item => <li key={item.leadId}><button type="button" onClick={() => onPick(item)}><Face name={item.name} size={32} /><span>{item.name}</span><ShoppingBag size={15} /></button></li>)}</ul> : <p className="text-sm text-slate-600">Ninguém que escreveu aqui é seu contato ainda. Quando a pessoa conversar no privado, o pedido dela abre por aqui.</p>}</div></>;
}

function PollPane({ busy, onClose, onSend }: { busy: boolean; onClose: () => void; onSend: (question: string, choices: string[]) => void }) {
  const [question, setQuestion] = useState(""), [choices, setChoices] = useState(["", ""]), filled = [...new Set(choices.map(item => item.trim()).filter(Boolean))], field = "ch-field w-full rounded-lg border px-2 text-sm text-slate-900";
  return <><SideHeader title="Enviar enquete" hint="Vai para este grupo agora" onClose={onClose} /><div className="ch-ga-side-body grid content-start gap-2"><label className="text-xs font-medium text-slate-600">Pergunta<input className={`${field} mt-1`} maxLength={255} value={question} onChange={event => setQuestion(event.target.value)} /></label><p className="mt-1 text-xs font-medium text-slate-600">Opções</p>{choices.map((value, index) => <input key={index} className={field} maxLength={100} aria-label={`Opção ${index + 1}`} value={value} onChange={event => setChoices(list => list.map((item, at) => at === index ? event.target.value : item))} />)}{choices.length < 12 && <button type="button" className="ch-mini justify-self-start" onClick={() => setChoices(list => [...list, ""])}><Plus size={14} />Opção</button>}</div><footer className="ch-ga-side-foot"><button type="button" className="ch-mini ch-mini-primary w-full" disabled={busy || !question.trim() || filled.length < 2} onClick={() => onSend(question.trim(), filled)}>{busy ? "Enviando…" : "Enviar enquete"}</button></footer></>;
}

function StatusView({ now, person, own, numberName, attendanceHref, paneOpen, onBack, onAutomations, notice, agentOn, preview, products }: { now: number; person: { id: string; name: string; statuses: StatusEntry[] } | null; own: StatusEntry[]; numberName: string; attendanceHref: string; paneOpen: boolean; onBack: () => void; onAutomations: () => void; notice: { tone: "success" | "error"; message: string } | null; agentOn: boolean; preview: CampaignDraft | null; products: ClientSalesCatalogItem[] }) {
  const list = person ? person.statuses : own;
  const did = (item: StatusEntry) => [item.viewedAt && ["Visto", Eye, moment(item.viewedAt, now)], item.reaction && ["Reagiu", Smile, item.reaction], item.comment && ["Respondeu", MessageCircle, `“${item.comment}”`]].filter(Boolean) as [string, LucideIcon, string][];
  return <>
    <header className="ch-ga-head"><button type="button" className="ch-mini ch-mini-icon ch-ga-back" aria-label="Voltar à lista" onClick={onBack}>←</button><Face name={person?.name ?? numberName} /><div className="ch-ga-who"><h2>{person?.name ?? "Meu Status"}</h2><p>{person ? "Status do contato e o que o agente fez" : `O que está no ar por ${numberName}`}</p></div><nav aria-label="Ações">{person && <Link className="ch-mini" href={`${attendanceHref}?lead=${person.id}`}><MessageCircle size={15} />Conversa</Link>}<button type="button" className={`ch-mini ${paneOpen ? "ch-mini-primary" : ""}`} onClick={onAutomations}><Zap size={15} />Automações</button></nav></header>
    {notice && <p role={notice.tone === "error" ? "alert" : "status"} className={`ch-ga-note ${notice.tone === "success" ? "ch-ga-note-ok" : ""}`}>{notice.message}</p>}
    <div className="ch-ga-history">{preview ? <PostPreview draft={preview} products={products} agentName={numberName} /> : !list.length ? <p className="m-auto max-w-sm text-center text-sm text-slate-500">Nenhum Status publicado pelo número nos últimos 7 dias.</p> : <ul className="ch-ga-stories">{list.map(item => { const onAir = Date.parse(item.until) > now, steps = did(item); return <li key={item.id}>
      <div className="ch-ga-story">{item.media === "video" ? <PlayCircle size={20} /> : item.media === "image" ? <CircleDot size={20} /> : <Radio size={20} />}<p><WhatsAppFormatted text={item.text || (item.media === "video" ? "Vídeo sem legenda" : item.media === "image" ? "Foto sem legenda" : "Sem texto")} /></p></div>
      <p className="ch-ga-story-top"><Tag tone={onAir ? "green" : "gray"}>{onAir ? "No ar" : "Saiu do ar"}</Tag>{!person && item.fromRoutine && <Tag tone="blue">Automação</Tag>}<time>{moment(item.at, now)}</time></p>
      {person ? steps.length ? steps.map(([name, Icon, text]) => <p key={name} className="ch-ga-story-did"><Icon size={14} /><b>{name}</b>{text}</p>) : <p className="ch-ga-story-did">{item.error ?? (!onAir ? "O agente não agiu neste Status" : agentOn ? "Na fila" : "Ver e reagir continuam; responder precisa do agente ligado")}</p> : <p className="ch-ga-story-did"><Eye size={14} />{item.views === null ? "O WhatsApp não informou quem viu" : count(item.views, "pessoa viu", "pessoas viram")}</p>}
    </li>; })}</ul>}</div>
  </>;
}
