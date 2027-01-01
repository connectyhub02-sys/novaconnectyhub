"use client";

import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, Eye, ImageIcon, GalleryHorizontal, Loader2, Lock, MessageSquareText, Mic, Repeat, Search, Sparkles, Vote, X, type LucideIcon } from "lucide-react";
import type { ClientSalesCatalogItem } from "@/lib/sales-catalog/shared";
import type { GroupCenter } from "@/lib/whatsapp/group-center-model";
import { AgentPhoto } from "./agent-photo";
import { Face } from "./chat-face";
import { FormattedTextarea } from "./formatted-textarea";
import { WhatsAppFormatted } from "./meta-whatsapp-message";
import { SocialBrandMark } from "./social-brand-marks";
import { Switch } from "./ui-kit";
import { WhatsappDailyTimes, dailyTimesError } from "./whatsapp-daily-times";
import { RoutinePostThumb, trafficToday } from "./whatsapp-traffic-campaign-editor";
import type { CampaignDraft, TrafficTarget } from "./whatsapp-traffic-routine-card";

export type GroupNumber = { agentId: string; name: string; phone: string | null; avatarUrl: string | null; connected: boolean };
type Step = 0 | 1 | 2;
type Places = GroupCenter["places"];

const field = "ch-field mt-1 w-full rounded-lg border bg-white px-2.5 text-sm text-slate-900";
const tidyPrice = (price: string | null | undefined) => price ? `R$ ${price.replace(/^\s*R\$\s*/i, "")}` : "";
const picture = (item: ClientSalesCatalogItem | null) => item?.media.find(media => media.kind === "image" && /^https:\/\//.test(media.storageUrl ?? ""))?.storageUrl ?? null;
const hasMedia = (item: ClientSalesCatalogItem) => item.media.some(media => ["image", "video", "document"].includes(media.kind) && /^https?:\/\//i.test(media.storageUrl ?? ""));
const formats: [CampaignDraft["postFormat"], string, string, LucideIcon][] = [
  ["auto", "Automático", "A IA varia o formato", Sparkles], ["product_button", "Produto", "Foto, texto e botão", ImageIcon],
  ["carousel", "Carrossel", "Vários produtos lado a lado", GalleryHorizontal], ["text", "Só texto", "Para puxar conversa", MessageSquareText], ["poll", "Enquete", "Pergunta com opções", Vote],
];
const schedules = [["once", "Uma vez", "Sai agora"], ["week", "7 dias", "Todo dia"], ["month", "30 dias", "Todo dia"], ["continuous", "Sem fim", "Até você parar"]] as const;
const colors = [[13, "Magenta", "#a3176a"], [8, "Azul", "#1f5fbf"], [4, "Verde", "#1ea55a"], [3, "Laranja", "#f29a1d"], [12, "Roxo", "#5b4bb5"], [7, "Azul claro", "#28a9c9"], [15, "Salmão", "#e8826f"], [19, "Cinza", "#3b4550"]] as const;
const quick = (draft: CampaignDraft) => Boolean(draft.postStatus || draft.instagramStory || draft.facebookStory);
const places = (total: number, kind: string) => `${total} ${kind === "channels" ? total === 1 ? "canal" : "canais" : total === 1 ? "grupo" : "grupos"}`;
/** Only who manages the place can post there. */
const closed = (target: TrafficTarget) => target.isAdmin === false && (target.type === "newsletter" || target.isAnnouncement === true);

/** What still has to be chosen in each step, in the order the person sees it. */
export function wizardGaps(draft: CampaignDraft, products: ClientSalesCatalogItem[]): [string, string, string] {
  const active = products.filter(item => item.status === "active"), ids = new Set(active.map(item => item.id)), carousel = draft.postFormat === "carousel" && draft.destination !== "status", size = draft.carouselSize ?? 4, own = draft.sourcePost ?? null;
  const where = !quick(draft) && !draft.targetIds.length ? draft.destination === "status" ? "Escolha onde publicar." : draft.destination === "channels" ? "Escolha pelo menos um canal." : "Escolha pelo menos um grupo." : draft.targetIds.length > 50 ? "Escolha no máximo 50 lugares." : "";
  const chosen = draft.catalogItemIds.filter(id => ids.has(id));
  const what = own ? own.text.trim() || own.poll && draft.destination === "groups" ? "" : "Escreva o texto da postagem."
    : draft.productMode === "featured" ? carousel && active.filter(hasMedia).length < size ? `O carrossel precisa de ${size} produtos com foto no catálogo.` : ""
    : carousel ? chosen.length === size && chosen.every(id => hasMedia(active.find(item => item.id === id)!)) ? "" : `Escolha ${size} produtos com foto (${chosen.length} de ${size}).`
    : !chosen.length || chosen.length !== draft.catalogItemIds.length ? "Escolha pelo menos um produto." : chosen.length > 12 ? "Escolha no máximo 12 produtos." : "";
  return [where, what, draft.scheduleMode !== "once" ? dailyTimesError(draft.dailyTimes) ?? "" : ""];
}

export function whenLabel(draft: CampaignDraft) {
  if (draft.scheduleMode === "once") return "Uma vez, assim que você confirmar";
  const span = draft.scheduleMode === "week" ? "por 7 dias" : draft.scheduleMode === "month" ? "por 30 dias" : "até você parar";
  return `Todo dia ${span}${draft.dailyTimes?.length ? `, às ${draft.dailyTimes.join(", ")}` : ", em horários variados"}`;
}

export function GroupAutomationWizard({ draft, setDraft, numbers, agentId, counts, onNumber, groups, channels, photos, products, loading, busy, notice, onSave, onClose, onPreview }: {
  draft: CampaignDraft; setDraft: (draft: CampaignDraft) => void; numbers: GroupNumber[]; agentId: string; counts: Places; onNumber: (agentId: string) => void;
  groups: TrafficTarget[]; channels: TrafficTarget[]; photos: Map<string, string | null>; products: ClientSalesCatalogItem[]; loading: boolean; busy: boolean; notice: string; onSave: () => void; onClose: () => void; onPreview: () => void;
}) {
  const [step, setStep] = useState<Step>(0), [search, setSearch] = useState(""), [find, setFind] = useState("");
  const gaps = wizardGaps(draft, products), set = (changes: Partial<CampaignDraft>) => setDraft({ ...draft, ...changes });
  const status = draft.destination === "status", mixed = draft.destination === "mixed", own = draft.sourcePost ?? null, stories = Boolean(draft.instagramStory || draft.facebookStory);
  const targets = draft.destination === "channels" ? channels : mixed ? [...groups, ...channels] : groups, listed = targets.filter(item => item.name.toLowerCase().includes(search.trim().toLowerCase()));
  const active = products.filter(item => item.status === "active"), carousel = !status && draft.postFormat === "carousel", size = draft.carouselSize ?? 4, limit = carousel ? size : 12, byHand = draft.productMode !== "featured";
  const format = draft.postFormat === "product_audio" ? "product_button" : draft.postFormat, audio = Boolean(draft.includeAudio || draft.postFormat === "product_audio");
  const audioOf = (kind: CampaignDraft["postFormat"], on: boolean): Partial<CampaignDraft> => kind === "product_button" ? { postFormat: on ? "product_audio" : "product_button", includeAudio: false } : { postFormat: kind, includeAudio: on && kind !== "auto" };
  const toggle = (key: "targetIds" | "catalogItemIds", id: string) => set({ [key]: draft[key].includes(id) ? draft[key].filter(item => item !== id) : [...draft[key], id], ...(key === "catalogItemIds" ? { productMode: "selected" as const } : {}) });
  const steps = ["Onde", "O quê", "Quando"], reach = (to: number) => gaps.slice(0, to).every(gap => !gap);
  const verb = draft.id ? "Salvar" : draft.scheduleMode === "once" ? "Publicar agora" : "Ativar automação";
  return <div className="ch-gw">
    <header className="ch-ga-side-head"><div className="min-w-0 flex-1"><h2>{draft.id ? "Editar automação" : "Nova automação"}</h2><p>{draft.id ? draft.name : "Três passos rápidos"}</p></div><button type="button" className="ch-mini ch-gw-peek" onClick={onPreview}><Eye size={15} />Prévia</button><button type="button" aria-label="Fechar" className="ch-mini ch-mini-icon" onClick={onClose}><X size={16} /></button></header>
    <nav className="ch-gw-steps" aria-label="Passos">{steps.map((name, index) => <button key={name} type="button" aria-current={step === index ? "step" : undefined} disabled={!reach(index)} onClick={() => setStep(index as Step)}><i>{!gaps[index] && step > index ? <Check size={12} /> : index + 1}</i>{name}</button>)}</nav>

    <fieldset disabled={busy} className="ch-ga-side-body ch-gw-body">
      {step === 0 && <>
        <Block title="De qual WhatsApp vai sair">{draft.id || numbers.length === 1
          ? <div className="ch-gw-from">{numbers.filter(item => item.agentId === agentId).map(item => <NumberCard key={item.agentId} number={item} counts={counts} />)}</div>
          : <div className="ch-gw-from">{numbers.map(item => <button key={item.agentId} type="button" aria-pressed={item.agentId === agentId} onClick={() => item.agentId !== agentId && onNumber(item.agentId)}><NumberCard number={item} counts={counts} /></button>)}</div>}</Block>
        {(status || mixed) && <Block title="Onde publicar"><div className="grid gap-1.5">{([["postStatus", "whatsapp_status", "Status do WhatsApp"], ...(status ? [["instagramStory", "instagram_story", "Stories do Instagram"], ["facebookStory", "facebook_story", "Stories do Facebook"]] as const : [])] as const).map(([key, brand, label]) => <label key={key} className="ch-gw-pick" data-on={Boolean(draft[key])}><SocialBrandMark brand={brand} size={20} /><span><b>{label}</b></span><input type="checkbox" checked={Boolean(draft[key])} onChange={() => set({ [key]: !draft[key] })} /></label>)}</div>
          {draft.postStatus && <label className="ch-gw-label">Quem pode ver<select className={field} value={draft.statusAudience} onChange={event => set({ statusAudience: event.target.value as CampaignDraft["statusAudience"] })}><option value="all">Todos os contatos</option><option value="interested">Interessados nos produtos</option><option value="customers">Clientes que já compraram</option><option value="hot">Leads quentes</option></select></label>}</Block>}
        {!status && <Block title={draft.destination === "channels" ? "Para quais canais" : "Para quais grupos"} extra={draft.targetIds.length > 0 ? <button type="button" onClick={() => set({ targetIds: [] })}>Limpar {draft.targetIds.length}</button> : null}>
          {targets.length > 6 && <label className="ch-inbox-search"><Search className="h-4 w-4" /><input type="search" value={search} placeholder="Buscar pelo nome…" aria-label="Buscar destino" onChange={event => setSearch(event.target.value)} /></label>}
          <div className="ch-gw-places">{listed.map(item => { const on = draft.targetIds.includes(item.id), off = closed(item) && !on; return <label key={item.id} className="ch-gw-pick" data-on={on} data-off={off}><Face name={item.name} photo={photos.get(item.id)} size={36} /><span><b>{item.name}</b><small>{off ? <><Lock size={11} />Só quem administra publica aqui</> : [item.participantCount ? `${item.participantCount.toLocaleString("pt-BR")} ${item.type === "newsletter" ? "seguidores" : "pessoas"}` : null, item.isAdmin ? "você administra" : null].filter(Boolean).join(" · ") || (item.type === "newsletter" ? "Canal" : "Grupo")}</small></span><input type="checkbox" checked={on} disabled={off} onChange={() => toggle("targetIds", item.id)} /></label>; })}
            {!listed.length && <p className="p-4 text-center text-sm text-slate-500">{loading ? "Carregando deste WhatsApp…" : targets.length ? "Nada com este nome." : draft.destination === "channels" ? "Este WhatsApp não tem canais." : "Este WhatsApp não tem grupos."}</p>}</div>
        </Block>}
      </>}

      {step === 1 && (own ? <Block title="Sua postagem"><div className="flex gap-3"><RoutinePostThumb post={own} /><p className="min-w-0 text-xs text-slate-600">Repete como está{own.button ? `, com o botão “${own.button.label}”` : ""}{own.poll ? ", com a pesquisa" : ""}. {status ? "Status e Stories não têm botão nem pesquisa." : draft.destination === "channels" ? "Canal não tem botão nem pesquisa: o link vai no texto." : ""}</p></div>
          <FormattedTextarea aria-label="Texto" style={status && stories ? "letters" : "whatsapp"} rows={5} maxLength={2200} value={own.text} onChange={text => set({ sourcePost: { ...own, text } })} />
          <button type="button" className="ch-mini justify-self-start" onClick={() => set({ sourcePost: null })}>Usar meus produtos no lugar</button></Block>
        : <>
          {!status && <Block title="Formato"><div className="ch-gw-formats">{formats.filter(([id]) => draft.destination === "groups" || id !== "carousel" && (id !== "poll" || mixed)).map(([id, name, hint, Icon]) => <button key={id} type="button" aria-pressed={format === id} onClick={() => set({ ...audioOf(id, audio), ...(id === "carousel" ? { catalogItemIds: draft.catalogItemIds.slice(0, size) } : {}) })}><Icon size={18} /><b>{name}</b><small>{hint}</small></button>)}</div>
            {carousel && <div className="ch-gw-line"><span>Produtos em cada carrossel</span><div className="ch-ga-seg ch-gw-seg">{[2, 3, 4].map(value => <button key={value} type="button" aria-selected={size === value} role="tab" onClick={() => set({ carouselSize: value, catalogItemIds: draft.catalogItemIds.slice(0, value) })}>{value}</button>)}</div></div>}
            {format !== "auto" && <div className="ch-gw-line"><span><Mic size={15} />Mandar também um áudio do agente<small>Usa a voz do agente e gasta créditos</small></span><Switch checked={audio} label="Mandar também um áudio do agente" onChange={() => set(audioOf(format, !audio))} /></div>}</Block>}
          {status && draft.postStatus && <Block title="Como aparece no Status"><div className="ch-ga-seg ch-gw-two"><button type="button" role="tab" aria-selected={draft.statusStyle !== "story"} onClick={() => set({ statusStyle: "single" })}>Uma publicação</button><button type="button" role="tab" aria-selected={draft.statusStyle === "story"} onClick={() => set({ statusStyle: "story" })}>Sequência de 3</button></div>
            <div className="ch-gw-line"><span>Cor de fundo do texto</span><div className="flex flex-wrap gap-1.5">{colors.map(([id, label, color]) => <button key={id} type="button" aria-label={`Cor ${label}`} aria-pressed={draft.statusColor === id} onClick={() => set({ statusColor: id })} className="h-6 w-6 rounded-full border-2 border-white" style={{ backgroundColor: color, boxShadow: draft.statusColor === id ? "0 0 0 2px #0f172a" : "0 0 0 1px #cbd5e1" }} />)}</div></div></Block>}
          <Block title="Produtos"><div className="ch-ga-seg ch-gw-two"><button type="button" role="tab" aria-selected={!byHand} onClick={() => set({ productMode: "featured" })}>A IA escolhe</button><button type="button" role="tab" aria-selected={byHand} onClick={() => set({ productMode: "selected" })}>Eu escolho</button></div>
            {!byHand ? <p className="text-xs text-slate-500">Ela alterna entre os {active.length.toLocaleString("pt-BR")} produtos ativos do seu catálogo.</p> : <>
              {active.length > 6 && <label className="ch-inbox-search"><Search className="h-4 w-4" /><input type="search" value={find} placeholder="Buscar produto…" aria-label="Buscar produto" onChange={event => setFind(event.target.value)} /></label>}
              <div className="ch-gw-places">{active.filter(item => item.title.toLowerCase().includes(find.trim().toLowerCase())).map(item => { const on = draft.catalogItemIds.includes(item.id), off = !on && (draft.catalogItemIds.length >= limit || carousel && !hasMedia(item)); return <label key={item.id} className="ch-gw-pick" data-on={on} data-off={off}><span className="ch-gw-thumb" style={picture(item) ? { backgroundImage: `url("${picture(item)}")` } : undefined}>{!picture(item) && <ImageIcon size={15} />}</span><span><b>{item.title}</b><small>{carousel && !hasMedia(item) ? "Sem foto" : tidyPrice(item.price)}</small></span><input type="checkbox" checked={on} disabled={off} onChange={() => toggle("catalogItemIds", item.id)} /></label>; })}</div></>}</Block>
          <Block title="Orientação para a IA" extra={<em>opcional</em>}><textarea className={`${field} py-2`} rows={2} maxLength={600} value={draft.idea} aria-label="Orientação para a IA" placeholder="Ex.: falar dos benefícios, sem oferecer desconto" onChange={event => set({ idea: event.target.value })} /></Block>
        </>)}

      {step === 2 && <>
        <Block title="Por quanto tempo"><div className="ch-gw-formats">{schedules.map(([id, name, hint]) => <button key={id} type="button" aria-pressed={draft.scheduleMode === id} onClick={() => set({ scheduleMode: id })}><b>{name}</b><small>{hint}</small></button>)}</div></Block>
        {draft.scheduleMode === "once" ? draft.postFormat !== "poll" && !own && <Block title="Texto pronto" extra={<em>opcional</em>}><FormattedTextarea aria-label="Texto pronto" style="whatsapp" rows={4} value={draft.manualText} maxLength={1500} onChange={manualText => set({ manualText })} placeholder="Deixe vazio para a IA escrever" /></Block>
          : <Block title="Horários"><WhatsappDailyTimes value={draft.dailyTimes} onChange={dailyTimes => set({ dailyTimes })} />
            {!draft.dailyTimes && <div className="grid grid-cols-2 gap-2"><label className="ch-gw-label">Por dia<select className={field} value={draft.intensity} onChange={event => set({ intensity: event.target.value as CampaignDraft["intensity"] })}><option value="light">1 postagem</option><option value="normal">2 postagens</option><option value="intense">3 postagens</option></select></label><label className="ch-gw-label">A partir das<select className={field} value={draft.startHour} onChange={event => set({ startHour: Number(event.target.value), startDate: start(draft) })}>{Array.from({ length: 15 }, (_, index) => index + 6).map(hour => <option key={hour} value={hour}>{String(hour).padStart(2, "0")}:00</option>)}</select></label></div>}
            <label className="ch-gw-label">Começa em<input type="date" className={field} min={trafficToday()} value={start(draft)} onChange={event => set({ startDate: event.target.value })} /></label></Block>}
        <Block title="Nome desta automação" extra={<em>só você vê</em>}><input className={field} value={draft.name} maxLength={80} aria-label="Nome desta automação" placeholder="Ex.: Destaques da semana" onChange={event => set({ name: event.target.value })} /></Block>
        <dl className="ch-gw-sum"><div><dt>Onde</dt><dd>{[draft.postStatus && "Status", draft.instagramStory && "Stories do Instagram", draft.facebookStory && "Stories do Facebook", draft.targetIds.length > 0 && places(draft.targetIds.length, draft.destination ?? "groups")].filter(Boolean).join(", ")} · {numbers.find(item => item.agentId === agentId)?.name}</dd></div><div><dt>O quê</dt><dd>{own ? "Sua postagem" : `${status ? draft.statusStyle === "story" ? "Sequência de 3 Status" : "Uma publicação" : formats.find(([id]) => id === format)?.[1]}${audio && !status ? " com áudio" : ""} · ${byHand ? `${draft.catalogItemIds.length} ${draft.catalogItemIds.length === 1 ? "produto" : "produtos"}` : "produtos à escolha da IA"}`}</dd></div><div><dt>Quando</dt><dd>{whenLabel(draft)}</dd></div></dl>
        <p className="text-xs text-slate-500">{own ? "A postagem sai como está, sem gastar créditos de IA." : "A IA escreve cada postagem com os créditos da sua conta."}{draft.id ? " Salvar troca as postagens que ainda estavam agendadas." : ""}</p>
      </>}
    </fieldset>

    <footer className="ch-ga-side-foot ch-gw-foot">{(notice || gaps[step]) && <p role={notice ? "alert" : "status"}>{notice || gaps[step]}</p>}<div>{step > 0 && <button type="button" className="ch-mini" disabled={busy} onClick={() => setStep((step - 1) as Step)}><ArrowLeft size={15} />Voltar</button>}
      {step < 2 ? <button type="button" className="ch-mini ch-mini-primary flex-1" disabled={Boolean(gaps[step])} onClick={() => setStep((step + 1) as Step)}>Continuar<ArrowRight size={15} /></button>
        : <button type="button" className="ch-mini ch-mini-primary flex-1" disabled={busy || gaps.some(Boolean)} onClick={onSave}>{busy ? <><Loader2 size={15} className="animate-spin" />Salvando…</> : <><Check size={15} />{verb}</>}</button>}</div></footer>
  </div>;
}

const start = (draft: CampaignDraft) => draft.startDate ?? (draft.startsAt && draft.startsAt.slice(0, 10) >= trafficToday() ? draft.startsAt.slice(0, 10) : trafficToday());

export function NumberCard({ number, counts, short }: { number: GroupNumber; counts: Places; short?: boolean }) {
  const place = counts.find(item => item.agentId === number.agentId);
  return <><AgentPhoto src={number.avatarUrl} name={number.name} size="sm" /><span><strong>{number.name}</strong><small>{number.connected ? [number.phone ? `final ${number.phone.slice(-4)}` : null, place ? short ? place.groups : places(place.groups, "groups") : null].filter(item => item !== null).join(" · ") || "Conectado" : "Desconectado"}</small></span></>;
}

function Block({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return <section className="ch-gw-block"><h3>{title}{extra}</h3>{children}</section>;
}

/** What the places will receive, drawn as WhatsApp shows it. */
export function AutomationPreview({ draft, products, number, targets, photos, onBack }: { draft: CampaignDraft; products: ClientSalesCatalogItem[]; number: GroupNumber | null; targets: TrafficTarget[]; photos: Map<string, string | null>; onBack: () => void }) {
  const chosen = draft.targetIds.flatMap(id => targets.find(item => item.id === id) ?? []), first = chosen[0] ?? null, status = draft.destination === "status", name = number?.name ?? "";
  return <div className="ch-gw-preview"><button type="button" className="ch-mini ch-gw-peek" onClick={onBack}><ArrowLeft size={15} />Voltar</button>
    <p>{status ? "Vai aparecer assim" : chosen.length ? `Vai aparecer assim em ${places(chosen.length, draft.destination ?? "groups")}` : "Escolha os lugares ao lado"}</p>
    {chosen.length > 1 && <div className="ch-gw-faces">{chosen.slice(0, 7).map(item => <span key={item.id} title={item.name}><Face name={item.name} photo={photos.get(item.id)} size={30} /></span>)}{chosen.length > 7 && <em>+{chosen.length - 7}</em>}</div>}
    <div className="ch-gw-phone"><header>{status ? <AgentPhoto src={number?.avatarUrl} name={name} size="sm" /> : <Face name={first?.name ?? "Grupo"} photo={first ? photos.get(first.id) : null} size={34} />}<div><b>{status ? name : first?.name ?? "Seu grupo"}</b><small>{status ? "Meu Status" : first?.participantCount ? `${first.participantCount.toLocaleString("pt-BR")} ${first.type === "newsletter" ? "seguidores" : "pessoas"}` : "WhatsApp"}</small></div></header>
      <div className="ch-gw-wall"><Post draft={draft} products={products} name={name} /></div></div>
    <small>{whenLabel(draft)}. {draft.sourcePost ? "Sai como está aqui." : draft.productMode === "featured" ? "Exemplo com um dos seus produtos: a IA troca o produto e o texto a cada postagem." : "A IA escreve um texto novo a cada postagem."}</small></div>;
}

function Post({ draft, products, name }: { draft: CampaignDraft; products: ClientSalesCatalogItem[]; name: string }) {
  const own = draft.sourcePost ?? null, chosen = draft.productMode === "featured" ? products.filter(item => item.status === "active") : draft.catalogItemIds.flatMap(id => products.find(item => item.id === id) ?? []), product = chosen[0] ?? null;
  const status = draft.destination === "status", poll = own?.poll ?? null, isPoll = !own && !status && draft.postFormat === "poll", carousel = !own && !status && draft.postFormat === "carousel";
  const text = own ? own.text : draft.scheduleMode === "once" && draft.manualText ? draft.manualText : product ? `*${product.title}*${product.price ? `\n${tidyPrice(product.price)}` : ""}` : "";
  const image = own ? own.mediaKind !== "video" ? own.mediaUrl ?? null : null : !status && draft.postFormat === "text" || isPoll ? null : picture(product), plain = !status && draft.destination !== "channels";
  return <>
    <article className="ch-ga-bubble ch-ga-out"><p className="ch-ga-from"><Repeat size={13} /><b>{name}</b></p>
      {own?.mediaKind === "video" && own.mediaUrl && <video src={own.mediaUrl} muted controls preload="metadata" />}
      {carousel ? <div className="ch-ga-cards">{chosen.slice(0, draft.carouselSize ?? 4).map(item => <span key={item.id}>{picture(item) ? <span style={{ backgroundImage: `url("${picture(item)}")` }} /> : <span />}<b>{item.title}</b><em>Ver produto</em></span>)}</div>
        /* eslint-disable-next-line @next/next/no-img-element -- the company's own file */
        : image && <img src={image} alt="" />}
      {!isPoll && text && <p className="ch-ga-text"><WhatsAppFormatted text={text} /></p>}
      {(plain && poll || isPoll) && <div className="ch-ga-poll"><b>{poll?.question ?? "A IA escreve a pergunta"}</b>{(poll?.options ?? (chosen.length ? chosen.slice(0, 3).map(item => item.title) : ["Opção 1", "Opção 2"])).map(option => <p key={option}><span>{option}</span></p>)}</div>}
      {plain && !isPoll && !carousel && (own ? own.button && <p className="ch-ga-button">{own.button.label}</p> : ["product_button", "product_audio", "auto"].includes(draft.postFormat) && product && <p className="ch-ga-button">Ver produto</p>)}
    </article>
    {!status && !own && (draft.includeAudio || draft.postFormat === "product_audio") && <article className="ch-ga-bubble ch-ga-out"><p className="ch-ga-file"><Mic size={16} />Áudio do agente apresentando o post</p></article>}
  </>;
}
