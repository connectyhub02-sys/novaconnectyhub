"use client";
import {DriveFileButton} from "./drive-file-button";
/* eslint-disable @next/next/no-img-element -- previews use user-uploaded public media URLs */

import type { ReactNode } from "react";
import { MediaRetentionChoice } from './media-retention-choice';
import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  RefreshCcw,
  Send,
  XCircle,
} from "lucide-react";
import { KpiStat, NeonBadge, PageHeader, Panel } from "@/components/connectyhub-os/panel-primitives";
import { cn } from "@/lib/utils";
import { MetaCreativeStudio } from "./meta-creative-studio";
import Link from "next/link";
import { socialPath, type SocialShell } from "@/lib/social/policy";
import type { WhatsappPublishingOverview } from "@/lib/social/whatsapp-delivery";
import { DateTimePicker } from "./date-time-picker";
import { SocialBrandMark } from "./social-brand-marks";
import type {
  ClientMetaOrganicMediaAsset,
  ClientMetaOrganicOverview,
  ClientMetaOrganicPost,
  ClientMetaOrganicPostStatus,
} from "@/lib/meta/organic-publishing";
import { metaOrganicFormats, type MetaOrganicFormat, type MetaOrganicMedia, type MetaOrganicSurface } from "@/lib/meta/organic-publishing-policy";

type Notice = {
  message: string;
  tone: "success" | "error";
};

type DraftState = {
  caption: string;
  facebook: boolean;
  instagram: boolean;
  linkUrl: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  media: MetaOrganicMedia[];
  format: MetaOrganicFormat;
  scheduledFor: string;
  title: string;
};

const emptyDraft: DraftState = {
  caption: "",
  facebook: true,
  instagram: true,
  linkUrl: "",
  mediaUrl: "",
  mediaType: "image",
  media: [],
  format: "feed",
  scheduledFor: "",
  title: "",
};

export function MetaOrganicConsole({ initialImages, overview: initialOverview, initialView = "compose", companyId, socialShell }: { initialImages?: MetaOrganicMedia[]; companyId: string; overview: ClientMetaOrganicOverview; initialView?: "compose" | "calendar" | "library"; socialShell?: SocialShell }) {
  const [view, setView] = useState(initialView);
  const [draft, setDraft] = useState<DraftState>(()=>initialImages?.length ? {
    ...emptyDraft, media:initialImages, format:initialImages.length>1?"carousel":"feed",
    instagram:false, facebook:false
  } : emptyDraft);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [overview, setOverview] = useState(initialOverview);
  const [keepFile,setKeepFile] = useState(false);
  /** Where the first photo also goes as a Story. */
  const [stories, setStories] = useState<MetaOrganicSurface[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [workingAction, setWorkingAction] = useState<string | null>(null);
  const [waOverview, setWaOverview] = useState<WhatsappPublishingOverview | null>(null);
  const [waInstanceId, setWaInstanceId] = useState("");
  const [waSendStatus, setWaSendStatus] = useState(false);
  const [waTargetIds, setWaTargetIds] = useState<string[]>([]);
  const [waBusy, setWaBusy] = useState(false);
  const [waSyncing, setWaSyncing] = useState(false);
  const visibleItems = overview.items;
  const apiUrl = `/api/dashboard/meta-organic?companyId=${encodeURIComponent(companyId)}`;

  async function syncMetaWhatsappTargets(instanceId: string) {
    if (!socialShell || !instanceId) return;
    setWaSyncing(true);
    try {
      const res = await fetch("/api/dashboard/social/whatsapp-targets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shell: socialShell, companyId, instanceId }),
      });
      const body = (await res.json().catch(() => ({}))) as { targets?: WhatsappPublishingOverview["targets"] };
      if (!res.ok || !body.targets) return;
      setWaOverview(prev => {
        if (!prev) return prev;
        const others = prev.targets.filter(t => t.instanceId !== instanceId);
        return { ...prev, targets: [...others, ...body.targets!] };
      });
    } catch {
      // Preserve cached targets silently.
    } finally {
      setWaSyncing(false);
    }
  }

  useEffect(() => {
    if (!socialShell) return;
    const controller = new AbortController();
    void fetch(`/api/dashboard/social/whatsapp-share?shell=${socialShell}&companyId=${encodeURIComponent(companyId)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async res => {
        if (!res.ok) return;
        const body = (await res.json()) as { whatsapp?: WhatsappPublishingOverview };
        if (controller.signal.aborted || !body.whatsapp) return;
        setWaOverview(body.whatsapp);
        const firstId = body.whatsapp.instances[0]?.id || "";
        setWaInstanceId(prev => prev || firstId);
        if (firstId) {
          void fetch("/api/dashboard/social/whatsapp-targets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ shell: socialShell, companyId, instanceId: firstId }),
            signal: controller.signal,
          })
            .then(async syncRes => {
              if (!syncRes.ok) return;
              const syncBody = (await syncRes.json()) as { targets?: WhatsappPublishingOverview["targets"] };
              if (controller.signal.aborted || !syncBody.targets) return;
              setWaOverview(prev => {
                if (!prev) return prev;
                const others = prev.targets.filter(t => t.instanceId !== firstId);
                return { ...prev, targets: [...others, ...syncBody.targets!] };
              });
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [companyId, socialShell]);

  async function publishToWhatsapp() {
    if (!socialShell) return;
    const primaryMedia = draft.media[0];
    if (!primaryMedia) {
      setNotice({ message: "Adicione uma foto ou vídeo antes de publicar no WhatsApp.", tone: "error" });
      return;
    }
    if (!waSendStatus && waTargetIds.length === 0) {
      setNotice({ message: "Marque Status ou selecione pelo menos um grupo/canal do WhatsApp.", tone: "error" });
      return;
    }
    setWaBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/dashboard/social/whatsapp-share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shell: socialShell,
          companyId,
          instanceId: waInstanceId || undefined,
          sendStatus: waSendStatus,
          targetIds: waTargetIds,
          mediaUrl: primaryMedia.url,
          mediaType: primaryMedia.type,
          caption: draft.caption,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!response.ok) {
        throw new Error(body.error ?? "Não foi possível publicar no WhatsApp.");
      }
      setNotice({ message: body.message ?? "Publicado no WhatsApp.", tone: "success" });
    } catch (error) {
      setNotice({
        message: error instanceof Error ? error.message : "Erro ao publicar no WhatsApp.",
        tone: "error",
      });
    } finally {
      setWaBusy(false);
    }
  }
  function addAsset(asset: ClientMetaOrganicMediaAsset) { setDraft(current => ({ ...current, media: [...current.media, { url: asset.storageUrl, type: asset.contentType.startsWith("video/") ? "video" : "image" }].slice(0, 10) as MetaOrganicMedia[] })); }

  async function submitDraft() {
    const surfaces: MetaOrganicSurface[] = [
      draft.facebook ? "facebook_page" : null,
      draft.instagram ? "instagram_feed" : null,
    ].filter((item): item is MetaOrganicSurface => Boolean(item));

    const story = stories.length && draft.format !== "story" ? draft.media.find(item => item.type === "image") : undefined;
    const saved = await runAction("create_draft", {
      caption: draft.caption,
      linkUrl: draft.linkUrl,
      media: draft.media,
      format: draft.format,
      scheduledFor: toApiScheduledFor(draft.scheduledFor),
      surfaces,
      title: draft.title,
    }, {
      clearDraft: !story,
      label: "Rascunho criado.",
    });
    // The Story is a publication of its own: it lasts 24 hours and has its own result.
    if (saved && story) await runAction("create_draft", {
      caption: draft.caption, media: [story], format: "story", surfaces: stories, title: `${draft.title.trim() || draft.caption.trim().slice(0, 80)} (Stories)`.slice(0, 140),
      scheduledFor: toApiScheduledFor(draft.scheduledFor),
    }, { clearDraft: true, label: "Dois rascunhos criados: o post e o Story. Revise e aprove cada um." });
  }

  async function refresh() {
    setWorkingAction("refresh");
    setNotice(null);

    try {
      const response = await fetch(apiUrl, { cache: "no-store" });
      const payload = await response.json().catch(() => ({})) as { error?: string; overview?: ClientMetaOrganicOverview };

      if (!response.ok || !payload.overview) {
        throw new Error(payload.error ?? "Nao foi possivel atualizar publicacoes Meta.");
      }

      setOverview(payload.overview);
    } catch (error) {
      setNotice({
        message: error instanceof Error ? error.message : "Erro inesperado ao atualizar.",
        tone: "error",
      });
    } finally {
      setWorkingAction(null);
    }
  }

  async function uploadMedia(file: File | null) {
    if (!file) {
      return;
    }

    setUploadingMedia(true);
    setNotice(null);

    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("keepFile",String(keepFile));
      const response = await fetch(`/api/dashboard/meta-organic/media?companyId=${encodeURIComponent(companyId)}`, {
        body: formData,
        method: "POST",
      });
      const payload = await response.json().catch(() => ({})) as {
        error?: string;
        media?: ClientMetaOrganicMediaAsset;
        overview?: ClientMetaOrganicOverview;
      };

      if (!response.ok || !payload.media || !payload.overview) {
        throw new Error(payload.error ?? "Nao foi possivel enviar midia Meta.");
      }

      setOverview(payload.overview);
      addAsset(payload.media);
      setNotice({ message: "Midia enviada para biblioteca Meta.", tone: "success" });
    } catch (error) {
      setNotice({
        message: error instanceof Error ? error.message : "Erro inesperado ao enviar midia.",
        tone: "error",
      });
    } finally {
      setUploadingMedia(false);
    }
  }

  async function runAction(
    action: "create_draft" | "approve" | "publish" | "archive",
    payload: Record<string, unknown>,
    options: { clearDraft?: boolean; label: string },
  ) {
    setWorkingAction(`${action}:${String(payload.itemId ?? "new")}`);
    setNotice(null);

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; overview?: ClientMetaOrganicOverview };

      if (!response.ok || !body.overview) {
        throw new Error(body.error ?? "Nao foi possivel processar a publicacao Meta.");
      }

      setOverview(body.overview);
      setNotice({ message: options.label, tone: "success" });

      if (options.clearDraft) {
        setDraft(emptyDraft);
        setStories([]);
      }
      return true;
    } catch (error) {
      setNotice({
        message: error instanceof Error ? error.message : "Erro inesperado na publicacao Meta.",
        tone: "error",
      });
      return false;
    } finally {
      setWorkingAction(null);
    }
  }

  return (
    <section>
      <PageHeader
        eyebrow={socialShell ? "Redes sociais" : "Meta / Orgânico"}
        title={socialShell ? view === "calendar" ? "Calendário de posts" : view === "library" ? "Biblioteca de mídias" : "Publicações" : "Publicações e calendário"}
        description="Planeje posts, Reels, Stories, carrosséis e vídeos para Instagram e Facebook."
        actions={
          <button
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-slate-300 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-55"
            disabled={workingAction === "refresh"}
            onClick={() => void refresh()}
            type="button"
          >
            {workingAction === "refresh" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCcw className="h-3.5 w-3.5" />}
            Atualizar
          </button>
        }
      />

      {socialShell && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900"><p>Histórico e formatos exclusivos de Instagram e Facebook. Para vídeos em várias redes, use o editor principal de Publicações.</p><Link className="font-medium underline" href={socialPath(socialShell, "contas")}>Gerenciar contas</Link></div>}
      {initialImages?.length ? <p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-blue-900">Revise a arte, escreva a legenda e selecione onde publicar. Salvar o rascunho não envia nada.</p>
        : <div className="mb-5"><MetaCreativeStudio companyId={companyId} publicationsHref={socialShell ? socialPath(socialShell) : undefined}/></div>}
      <nav aria-label="Planejamento de publicações" className="mb-5 flex flex-wrap gap-2">
        {([["compose","Criar publicação"],["calendar","Calendário"],["library","Biblioteca de criativos"]] as const).map(([key,label]) => <button key={key} className={`rounded-xl border px-4 py-2 text-sm ${view===key ? "border-blue-300 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600"}`} onClick={()=>setView(key)}>{label}</button>)}
      </nav>
      {view === "calendar" && <MetaMonthCalendar apiUrl={apiUrl} items={overview.items} onDay={date => {setDraft(current=>({...current,scheduledFor:date+"T09:00"}));setView("compose");}}/>}
      {view === "library" && <div className="mb-5 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="mb-2 font-semibold text-slate-900">Biblioteca de criativos</h2><p className="mb-4 text-sm text-slate-500">Selecione imagens e vídeos para compor uma publicação ou envie novos arquivos pelo editor. A biblioteca mantém as mídias da sua empresa.</p><MediaLibrary media={overview.media} onUse={asset=>{addAsset(asset);setView("compose");}}/>{!overview.media.length && <p className="text-sm text-slate-500">Nenhuma mídia enviada ainda.</p>}<button className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-sm text-white" onClick={()=>setView("compose")}>Enviar mídia e criar post</button></div>}
      <div className="mb-5 grid grid-cols-2 gap-2 lg:grid-cols-7">
        <KpiStat label="Total" value={String(overview.summary.total)} tone="cyan" />
        <KpiStat label="Rascunhos" value={String(overview.summary.drafts)} tone="zinc" />
        <KpiStat label="Aprovados" value={String(overview.summary.approved)} tone="amber" />
        <KpiStat label="Agendados" value={String(overview.summary.scheduled)} tone="violet" />
        <KpiStat label="Publicando" value={String(overview.summary.publishing)} tone="cyan" />
        <KpiStat label="Publicados" value={String(overview.summary.published)} tone="green" />
        <KpiStat label="Falhas" value={String(overview.summary.failed)} tone="rose" />
      </div>

      <div className={view === "compose" ? "grid gap-5 xl:grid-cols-[420px_minmax(0,1fr)]" : "hidden"}>
        <Panel eyebrow="Composicao" title="Novo rascunho" tone="cyan">
          <div className="grid grid-cols-1 gap-3">
            {notice ? (
              <div className={cn(
                "rounded-xl border px-3 py-2 text-[12px]",
                notice.tone === "success"
                  ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-100"
                  : "border-rose-400/25 bg-rose-400/10 text-rose-100",
              )}>
                {notice.message}
              </div>
            ) : null}

            <label className="grid grid-cols-1 gap-2">
              <span className="font-mono text-[11px] uppercase tracking-widest text-slate-500">Titulo</span>
              <input
                className="h-10 rounded-xl border border-white/10 bg-slate-950/60 px-3 text-[13px] text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-300/45"
                maxLength={140}
                onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                placeholder="Campanha de julho"
                value={draft.title}
              />
            </label>

            <label className="grid grid-cols-1 gap-2">
              <span className="font-mono text-[11px] uppercase tracking-widest text-slate-500">Legenda</span>
              <textarea
                className="min-h-[170px] resize-y rounded-xl border border-white/10 bg-slate-950/60 px-3 py-3 text-[13px] leading-5 text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-300/45"
                maxLength={2200}
                onChange={(event) => setDraft((current) => ({ ...current, caption: event.target.value }))}
                placeholder="Texto do post..."
                value={draft.caption}
              />
            </label>

            <label className="grid grid-cols-1 gap-2 text-sm">Formato
              <select className="rounded-xl border border-slate-200 bg-white p-3 text-slate-900" value={draft.format} onChange={e=>setDraft(current=>({...current,format:e.target.value as MetaOrganicFormat}))}>
                {Object.entries(metaOrganicFormats).map(([key,label])=><option value={key} key={key}>{label}</option>)}
              </select>
            </label>
            <p className="text-xs leading-5 text-slate-500">{draft.format === "carousel" ? "De 2 a 10 mídias, na ordem abaixo. No Facebook, será um álbum de fotos; vídeos no carrossel são exclusivos do Instagram." : draft.format === "story" ? "Uma imagem ou vídeo vertical. Stories do Instagram exigem conta empresarial. O texto deve estar na própria mídia; não há legenda ou stickers nesta versão." : draft.format === "reel" || draft.format === "video" ? "Um vídeo MP4. Instagram e Facebook distribuem os vídeos como Reels. Prefira 9:16, H.264 e áudio AAC. A Meta valida duração e proporção no processamento." : "Imagem com legenda ou texto com link para o Facebook."}</p>
            <div className="grid grid-cols-2 gap-2">
              {draft.media.map((media,index)=><div key={`${index}:${media.url}`} className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2 text-slate-900">
                {media.type === "video" ? <video src={media.url} controls preload="metadata" className="h-32 w-full rounded-lg object-contain"/> : <img src={media.url} alt={`Mídia ${index+1}`} className="h-32 w-full rounded-lg object-contain"/>}
                <div className="mt-2 flex items-center justify-between gap-1 text-xs"><span>{index+1}</span><button type="button" disabled={index===0} aria-label={`Mover mídia ${index+1} para antes`} onClick={()=>setDraft(current=>{const media=[...current.media];[media[index-1],media[index]]=[media[index],media[index-1]];return {...current,media};})}>← Mover</button><button type="button" onClick={()=>setDraft(current=>({...current,media:current.media.filter((_,i)=>i!==index)}))}>Remover</button></div>
              </div>)}
            </div>
            {companyId&&!uploadingMedia&&draft.media.length<10&&<DriveFileButton key={companyId} org={companyId} onFile={file=>void uploadMedia(file)}/>}
            <MediaRetentionChoice keep={keepFile} disabled={uploadingMedia} onChange={setKeepFile}/>
            <label className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 p-3 text-sm">
              <span>{uploadingMedia ? "Enviando mídia…" : `Adicionar mídia (${draft.media.length}/10)`}</span>
              <input accept="image/jpeg,image/png,image/webp,video/mp4" disabled={uploadingMedia || draft.media.length>=10} type="file" onChange={event=>{void uploadMedia(event.target.files?.[0] ?? null);event.target.value="";}} />
              <span className="text-xs text-slate-500">Imagens até 8 MB, convertidas para JPEG. Vídeo MP4 até 100 MB.</span>
            </label>
            <div className="rounded-xl border border-slate-200 p-3 text-sm"><div className="cursor-pointer">Usar URL pública</div>
              <input aria-label="URL pública da mídia" className="mt-2 w-full rounded-lg border p-2" placeholder="https://..." value={draft.mediaUrl} onChange={e=>setDraft(current=>({...current,mediaUrl:e.target.value}))}/>
              <div className="mt-2 flex gap-2"><select aria-label="Tipo da mídia" value={draft.mediaType} onChange={e=>setDraft(current=>({...current,mediaType:e.target.value as "image"|"video"}))}><option value="image">JPEG</option><option value="video">MP4</option></select><button type="button" disabled={!draft.mediaUrl || draft.media.length>=10} onClick={()=>setDraft(current=>({...current,media:[...current.media,{url:current.mediaUrl,type:current.mediaType}],mediaUrl:""}))}>Adicionar à publicação</button></div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 text-sm"><div className="cursor-pointer">Escolher da biblioteca</div><MediaLibrary media={overview.media} onUse={addAsset}/></div>

            <label className={draft.format === "feed" ? "grid gap-2" : "hidden"}>
              <span className="font-mono text-[11px] uppercase tracking-widest text-slate-500">Link (Facebook)</span>
              <input
                className="h-10 rounded-xl border border-white/10 bg-slate-950/60 px-3 text-[13px] text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-cyan-300/45"
                onChange={(event) => setDraft((current) => ({ ...current, linkUrl: event.target.value }))}
                placeholder="https://..."
                value={draft.linkUrl}
              />
            </label>

            <DateTimePicker label="Agendar para" maxDays={365} onChange={(value) => setDraft((current) => ({ ...current, scheduledFor: value }))} onClear={() => setDraft((current) => ({ ...current, scheduledFor: "" }))} value={draft.scheduledFor} />

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <ChannelToggle
                active={draft.facebook}
                icon="facebook"
                label="Facebook"
                onClick={() => setDraft((current) => ({ ...current, facebook: !current.facebook }))}
              />
              <ChannelToggle
                active={draft.instagram}
                icon="instagram"
                label="Instagram"
                onClick={() => setDraft((current) => ({ ...current, instagram: !current.instagram }))}
              />
            </div>

            {draft.format !== "story" && draft.media.some(item => item.type === "image") ? (
              <div className="rounded-xl border border-slate-200 bg-white p-3 text-slate-900">
                <p className="text-sm font-semibold">Também nos Stories <span className="font-normal text-slate-600">· some em 24 horas</span></p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {([["facebook_page", "facebook", "Stories do Facebook"], ["instagram_feed", "instagram", "Stories do Instagram"]] as const).map(([surface, icon, label]) => (
                    <ChannelToggle key={surface} active={stories.includes(surface)} icon={icon} label={label}
                      onClick={() => setStories(current => current.includes(surface) ? current.filter(item => item !== surface) : [...current, surface])} />
                  ))}
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500">{draft.media.length > 1 ? "Entra a primeira foto, em pé e sem corte." : "A foto entra em pé e sem corte."} O texto do post não aparece no Story.</p>
              </div>
            ) : null}

            <button
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-cyan-300 px-4 font-mono text-[11px] font-bold uppercase tracking-wide text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={Boolean(workingAction) || uploadingMedia}
              onClick={() => void submitDraft()}
              type="button"
            >
              {workingAction === "create_draft:new" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              Salvar rascunho
            </button>
            <p className="text-xs leading-5 text-slate-500">Horário local do navegador. Salvar não publica. Revise e aprove para ativar o agendamento. A publicação exige a conexão e as permissões de publicação concedidas pela Meta.</p>

            {socialShell ? (
              <div className="mt-1 space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-slate-900">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#101828]">
                    <SocialBrandMark brand="whatsapp" size={18} />
                    <span>Também publicar no WhatsApp</span>
                  </span>
                  {waInstanceId ? (
                    <button
                      type="button"
                      disabled={waSyncing}
                      onClick={() => void syncMetaWhatsappTargets(waInstanceId)}
                      className="text-[11px] font-semibold text-[#2F5BEA] hover:underline disabled:opacity-50"
                    >
                      {waSyncing ? "Buscando…" : "Atualizar grupos"}
                    </button>
                  ) : null}
                </div>

                {!waOverview?.instances.length ? (
                  <p className="text-xs text-slate-600">
                    Nenhuma instância WhatsApp conectada. Conecte em{" "}
                    <Link
                      href={socialShell === "admin" ? "/admin/whatsapp/agentes" : "/dashboard/whatsapp"}
                      className="font-semibold text-[#2F5BEA] underline"
                    >
                      {socialShell === "admin" ? "Agentes internos" : "Conexão WhatsApp"}
                    </Link>{" "}
                    para publicar fotos ou vídeos no Status, Grupos e Canais.
                  </p>
                ) : (
                  <>
                    {waOverview.instances.length > 1 ? (
                      <select
                        aria-label="Instância WhatsApp"
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900"
                        value={waInstanceId}
                        onChange={e => {
                          setWaInstanceId(e.target.value);
                          setWaTargetIds([]);
                          void syncMetaWhatsappTargets(e.target.value);
                        }}
                      >
                        {waOverview.instances.map(inst => (
                          <option key={inst.id} value={inst.id}>
                            {inst.label}{inst.phoneNumber ? ` (${inst.phoneNumber})` : ""}
                          </option>
                        ))}
                      </select>
                    ) : null}

                    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-[#101828]">
                      <input
                        type="checkbox"
                        className="h-3.5 w-3.5 accent-[#2F5BEA]"
                        checked={waSendStatus}
                        onChange={e => setWaSendStatus(e.target.checked)}
                      />
                      <span>Publicar no Status do WhatsApp</span>
                    </label>

                    {(() => {
                      const availableTargets = waOverview.targets.filter(t => !waInstanceId || t.instanceId === waInstanceId);
                      if (!availableTargets.length) {
                        return (
                          <p className="text-[11px] text-slate-500">
                            Para enviar em grupos ou canais, habilite os destinos na aba Grupos, canais e status.
                          </p>
                        );
                      }
                      return (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-slate-600">
                            Grupos e canais ({waTargetIds.length}/{availableTargets.length})
                          </p>
                          <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                            {availableTargets.map(targetItem => {
                              const picked = waTargetIds.includes(targetItem.id);
                              return (
                                <label
                                  key={targetItem.id}
                                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                >
                                  <span className="flex min-w-0 items-center gap-2">
                                    <input
                                      type="checkbox"
                                      className="h-3.5 w-3.5 shrink-0 accent-[#2F5BEA]"
                                      checked={picked}
                                      onChange={() =>
                                        setWaTargetIds(prev =>
                                          picked ? prev.filter(id => id !== targetItem.id) : [...prev, targetItem.id].slice(0, 50),
                                        )
                                      }
                                    />
                                    <span className="truncate font-medium text-[#101828]">{targetItem.name}</span>
                                  </span>
                                  <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                                    {targetItem.type === "newsletter" ? "Canal" : "Grupo"}
                                  </span>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {draft.media.length > 1 ? (
                      <p className="text-[11px] text-slate-500">
                        No WhatsApp, a primeira mídia selecionada será enviada junto com a legenda.
                      </p>
                    ) : null}

                    <button
                      type="button"
                      disabled={waBusy || uploadingMedia || !draft.media.length || (!waSendStatus && waTargetIds.length === 0)}
                      onClick={() => void publishToWhatsapp()}
                      style={{ backgroundColor: "#16A34A", color: "#FFFFFF" }}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold shadow-xs transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {waBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                      Publicar mídia atual no WhatsApp
                    </button>
                  </>
                )}
              </div>
            ) : null}
          </div>
        </Panel>

        <Panel
          eyebrow="Pipeline"
          title="Publicacoes Meta"
          tone={overview.summary.failed ? "rose" : "amber"}
          action={<NeonBadge tone={overview.summary.failed ? "rose" : "amber"}>{overview.items.length} itens</NeonBadge>}
        >
          <div className="grid grid-cols-1 gap-3">
            <EditorialCalendar items={overview.items} />

            {visibleItems.map((item) => (
              <OrganicPostItem
                item={item}
                key={item.id}
                onApprove={() => runAction("approve", { itemId: item.id }, { label: "Publicacao aprovada." })}
                onArchive={() => runAction("archive", { itemId: item.id }, { label: "Publicacao arquivada." })}
                onPublish={() => runAction("publish", { itemId: item.id }, { label: "Tentativa de publicacao registrada." })}
                workingAction={workingAction}
              />
            ))}
            {!visibleItems.length ? (
              <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-6 text-center">
                <ImageIcon className="h-8 w-8 text-slate-600" />
                <p className="mt-3 text-[14px] font-semibold text-white">Sem publicacoes Meta</p>
                <p className="mt-1 max-w-[420px] text-[12px] leading-5 text-slate-500">Os rascunhos organicos aparecem aqui.</p>
              </div>
            ) : null}
          </div>
        </Panel>
      </div>
    </section>
  );
}

function OrganicPostItem({
  item,
  onApprove,
  onArchive,
  onPublish,
  workingAction,
}: {
  item: ClientMetaOrganicPost;
  onApprove: () => Promise<unknown>;
  onArchive: () => Promise<unknown>;
  onPublish: () => Promise<unknown>;
  workingAction: string | null;
}) {
  const approveKey = `approve:${item.id}`;
  const archiveKey = `archive:${item.id}`;
  const publishKey = `publish:${item.id}`;
  const canApprove = item.status === "draft";
  const canPublish = item.status === "approved" || item.status === "scheduled" || item.retryable;
  const canArchive = item.status !== "published" && item.status !== "archived" && item.status !== "publishing";

  return (
    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-slate-950/35 p-3 lg:grid-cols-[minmax(0,1fr)_190px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={item.status} text={item.statusLabel} warning={Boolean(item.lastError)} />
          <NeonBadge tone="violet">{metaOrganicFormats[item.format]}</NeonBadge>
          {item.surfaceLabels.map((label) => (
            <span key={label} className="rounded-lg border border-white/10 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-400">
              {label}
            </span>
          ))}
          <span className="rounded-lg border border-white/10 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
            {formatDateTime(item.publishedAt ?? item.scheduledFor ?? item.approvedAt ?? item.createdAt)}
          </span>
        </div>

        {item.scheduledFor && item.status === "scheduled" ? (
          <div className="inline-flex items-center gap-2 rounded-xl border border-violet-300/20 bg-violet-300/10 px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-wide text-violet-100">
            <Clock3 className="h-3.5 w-3.5" />
            {formatDateTime(item.scheduledFor)}
          </div>
        ) : null}

        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-white">{item.title}</p>
          <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-[12px] leading-5 text-slate-400">{item.caption}</p>
        </div>

        {item.mediaUrl || item.linkUrl ? (
          <div className="flex flex-wrap gap-2">
            {item.mediaUrl ? <ExternalBadge href={item.mediaUrl} icon={<ImageIcon className="h-3.5 w-3.5" />} label="Midia" /> : null}
            {item.linkUrl ? <ExternalBadge href={item.linkUrl} icon={<ExternalLink className="h-3.5 w-3.5" />} label="Link" /> : null}
          </div>
        ) : null}

        {item.deliveryStatus?.length ? <div className="flex flex-wrap gap-2 text-xs text-slate-500">{item.deliveryStatus.map(d=><span key={d.surface}>{d.surface === "facebook_page" ? "Facebook" : "Instagram"}: {d.phase === "published" ? "Publicado" : d.phase === "sending" ? "A confirmar" : "Processando"}</span>)}</div> : null}
        {item.lastError ? (
          <p className="line-clamp-2 rounded-xl border border-rose-300/20 bg-rose-300/10 px-3 py-2 text-[12px] leading-5 text-rose-100">
            {item.lastError}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-1.5">
          {item.providerIds.slice(0, 3).map((id) => (
            <span key={id} className="rounded-md border border-white/10 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
              ID {id}
            </span>
          ))}
          {item.audit[0] ? (
            <span className="rounded-md border border-white/10 px-2 py-1 font-mono text-[11px] uppercase tracking-wide text-slate-500">
              {formatAudit(item.audit[0].type)}
            </span>
          ) : null}
        </div>
      </div>

      <div className="grid content-start gap-2">
        {canApprove ? (
          <button
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-amber-300/25 bg-amber-300/10 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-amber-100 transition hover:bg-amber-300/15 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={workingAction === approveKey}
            onClick={() => void onApprove()}
            type="button"
          >
            {workingAction === approveKey ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            Aprovar
          </button>
        ) : null}
        {canPublish ? (
          <button
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-emerald-300/25 bg-emerald-300/15 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-emerald-100 transition hover:bg-emerald-300/20 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={workingAction === publishKey}
            onClick={() => void onPublish()}
            type="button"
          >
            {workingAction === publishKey ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Publicar
          </button>
        ) : null}
        {canArchive ? (
          <button
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-rose-300/25 bg-rose-300/10 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-rose-100 transition hover:bg-rose-300/15 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={workingAction === archiveKey}
            onClick={() => void onArchive()}
            type="button"
          >
            {workingAction === archiveKey ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
            Arquivar
          </button>
        ) : null}
        {!canApprove && !canPublish && !canArchive ? (
          <span className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-white/10 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-slate-500">
            <Archive className="h-3.5 w-3.5" />
            Sem acao
          </span>
        ) : null}
      </div>
    </div>
  );
}

function MediaLibrary({
  media,
  onUse,
}: {
  media: ClientMetaOrganicMediaAsset[];
  onUse: (asset: ClientMetaOrganicMediaAsset) => void;
}) {
  const recentMedia = media;

  if (!recentMedia.length) {
    return null;
  }

  return (
    <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/10 bg-slate-950/35 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] uppercase tracking-widest text-slate-500">Biblioteca</span>
        <NeonBadge tone="violet">{media.length} midias</NeonBadge>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {recentMedia.map((asset) => (
          <button
            className="group grid min-w-0 gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-2 text-left transition hover:border-violet-300/35 hover:bg-violet-300/10"
            key={asset.id}
            onClick={() => onUse(asset)}
            title={`Usar ${asset.fileName}`}
            type="button"
          >
            <span className="aspect-square overflow-hidden rounded-lg border border-white/10 bg-slate-950/60">
              {asset.contentType.startsWith("video/") ? <video src={asset.storageUrl} preload="metadata" className="h-full w-full object-cover"/> : <img
                alt=""
                className="h-full w-full object-cover"
                loading="lazy"
                src={asset.storageUrl}
              />}
            </span>
            <span className="min-w-0 truncate font-mono text-[11px] uppercase tracking-wide text-slate-500 group-hover:text-violet-100">
              {formatBytes(asset.bytesSize)}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function EditorialCalendar({ items }: { items: ClientMetaOrganicPost[] }) {
  const calendarItems = useMemo(() => {
    return items
      .map((item) => ({
        item,
        date: item.scheduledFor ?? item.publishedAt ?? null,
      }))
      .filter((entry): entry is { item: ClientMetaOrganicPost; date: string } => Boolean(entry.date))
      .sort((left, right) => new Date(left.date).getTime() - new Date(right.date).getTime())
      .slice(0, 8);
  }, [items]);

  return (
    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-violet-300/20 bg-violet-300/5 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-violet-200" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-wide text-violet-100">Calendario editorial</span>
        </div>
        <NeonBadge tone="violet">{calendarItems.length} datas</NeonBadge>
      </div>

      {calendarItems.length ? (
        <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {calendarItems.map(({ item, date }) => (
            <div
              className="grid min-w-0 grid-cols-[64px_minmax(0,1fr)] gap-2 rounded-xl border border-white/10 bg-slate-950/35 p-2"
              key={`${item.id}:${date}`}
            >
              <div className="grid h-14 place-items-center rounded-lg border border-violet-300/20 bg-violet-300/10 text-center font-mono text-[11px] font-bold uppercase leading-4 text-violet-100">
                {formatCalendarDate(date)}
              </div>
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                  <StatusPill status={item.status} text={item.statusLabel} warning={Boolean(item.lastError)} />
                  <span className="truncate font-mono text-[11px] uppercase tracking-wide text-slate-500">{formatDateTime(date)}</span>
                </div>
                <p className="mt-1 truncate text-[12px] font-semibold text-white">{item.title}</p>
                <p className="truncate text-[11px] text-slate-500">{item.surfaceLabels.join(" + ")}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-white/10 bg-slate-950/30 px-3 py-6 text-center text-[12px] text-slate-500">
          Nenhuma data editorial registrada.
        </div>
      )}
    </div>
  );
}

function ChannelToggle({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: "facebook" | "instagram";
  label: string;
  onClick: () => void;
}) {


  return (
    <button
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-3 font-mono text-[11px] font-bold uppercase tracking-wide transition",
        active
          ? "border-blue-600 bg-blue-50 text-blue-800"
          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
      )}
      aria-pressed={active}
      onClick={onClick}
      type="button"
    >
      <SocialBrandMark brand={icon} size={16} />
      {label}
    </button>
  );
}

function StatusPill({
  status,
  text,
  warning,
}: {
  status: ClientMetaOrganicPostStatus;
  text: string;
  warning: boolean;
}) {
  return <NeonBadge tone={warning ? "rose" : getStatusTone(status)}>{text}</NeonBadge>;
}

function ExternalBadge({ href, icon, label }: { href: string; icon: ReactNode; label: string }) {
  return (
    <a
      className="inline-flex h-8 items-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-300/10 px-3 font-mono text-[11px] font-bold uppercase tracking-wide text-cyan-100 transition hover:bg-cyan-300/15"
      href={href}
      rel="noreferrer"
      target="_blank"
    >
      {icon}
      {label}
    </a>
  );
}

function getStatusTone(status: ClientMetaOrganicPostStatus): "green" | "cyan" | "amber" | "rose" | "violet" | "zinc" {
  switch (status) {
    case "approved":
      return "amber";
    case "scheduled":
      return "violet";
    case "publishing":
      return "cyan";
    case "published":
      return "green";
    case "review":
      return "rose";
    case "archived":
    case "draft":
      return "zinc";
  }
}

function formatAudit(value: string) {
  switch (value) {
    case "draft_created":
      return "rascunho criado";
    case "post_approved":
      return "aprovado";
    case "post_scheduled":
      return "agendado";
    case "publish_started":
      return "envio iniciado";
    case "scheduled_publish_started":
      return "agendamento iniciado";
    case "publish_completed":
      return "publicado";
    case "publish_failed":
    case "scheduled_publish_failed":
      return "falhou";
    case "post_archived":
      return "arquivado";
    default:
      return value.replace(/_/g, " ");
  }
}

function formatDateTime(value: string | null | undefined) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "2-digit",
  }).format(new Date(value));
}

function formatCalendarDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "--";
  }

  const parts = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
  }).formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value ?? "--";
  const month = parts.find((part) => part.type === "month")?.value.replace(".", "") ?? "";

  return `${day} ${month}`;
}

function getDatetimeLocalMin() {
  const date = new Date(Date.now() + 60_000);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function toApiScheduledFor(value: string) {
  if (!value.trim()) {
    return null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

function formatBytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) {
    return "0 KB";
  }

  if (value < 1024 * 1024) {
    return `${Math.ceil(value / 1024)} KB`;
  }

  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function MetaMonthCalendar({ items, onDay, apiUrl }: {apiUrl: string; items: ClientMetaOrganicPost[];onDay:(date:string)=>void}) {
  const [month,setMonth]=useState(()=>getDatetimeLocalMin().slice(0,7));
  const [calendarItems,setCalendarItems]=useState(items);
  const [calendarError,setCalendarError]=useState("");
  const [loadedMonth,setLoadedMonth]=useState("");
  const loading=loadedMonth!==month;
  useEffect(()=>{
    const controller=new AbortController();
    const [y,m]=month.split("-").map(Number);
    const from=new Date(y,m-1,1).toISOString(),until=new Date(y,m,1).toISOString();

    fetch(`${apiUrl}&from=${encodeURIComponent(from)}&until=${encodeURIComponent(until)}`,{signal:controller.signal,cache:"no-store"}).then(async response=>{const body=await response.json();if(!response.ok || !body.overview)throw new Error(body.error ?? "Não foi possível carregar o calendário.");setCalendarItems(body.overview.items);setCalendarError("");}).catch(error=>{if(!controller.signal.aborted){setCalendarItems([]);setCalendarError(error.message);}}).finally(()=>{if(!controller.signal.aborted)setLoadedMonth(month);});
    return ()=>controller.abort();
  },[month,apiUrl]);
  const [network,setNetwork]=useState("all");
  const [status,setStatus]=useState("all");
  const [year,m]=month.split("-").map(Number);
  const days=new Date(year,m,0).getDate();
  const offset=(new Date(year,m-1,1).getDay()+6)%7;
  const relevant=calendarItems.filter(item=>(network==="all" || item.surfaces.includes(network as MetaOrganicSurface)) && (status==="all" || item.status===status));
  function dayKey(value:string) { const date=new Date(value);return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`; }
  function shift(delta:number) {const d=new Date(year,m-1+delta,1);setMonth(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`);}
  return <section aria-label="Calendário mensal de publicações" className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 text-slate-900">
    <div className="mb-4 flex flex-wrap items-center gap-3"><button aria-label="Mês anterior" className="rounded-lg border px-3 py-2" onClick={()=>shift(-1)}>←</button><input type="month" aria-label="Mês das publicações" className="rounded-lg border p-2" value={month} onChange={e=>{if(/^\d{4}-\d{2}$/.test(e.target.value))setMonth(e.target.value);}}/><button aria-label="Próximo mês" className="rounded-lg border px-3 py-2" onClick={()=>shift(1)}>→</button><select aria-label="Rede social" className="rounded-lg border p-2 text-sm" value={network} onChange={e=>setNetwork(e.target.value)}><option value="all">Todas as redes</option><option value="facebook_page">Facebook</option><option value="instagram_feed">Instagram</option></select><select aria-label="Status da publicação" className="rounded-lg border p-2 text-sm" value={status} onChange={e=>setStatus(e.target.value)}><option value="all">Todos os status</option><option value="draft">Rascunhos</option><option value="scheduled">Agendadas</option><option value="published">Publicadas</option><option value="approved">Aprovadas</option></select></div>
    <p className="mb-3 text-xs text-slate-500">Publicações do mês selecionado. Horário local do navegador. Escolha um dia para preparar um post. Salvar rascunho não publica: revise e aprove para ativar o agendamento.</p>
    {loading && <p className="mb-3 text-sm text-blue-600">Carregando mês…</p>}{calendarError && <p role="alert" className="mb-3 text-sm text-red-600">{calendarError}</p>}
    <div className="overflow-x-auto"><div className="grid min-w-[600px] grid-cols-7">{["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"].map(d=><div key={d} className="p-2 text-center text-xs text-slate-500">{d}</div>)}{Array.from({length:offset},(_,i)=><div key={`empty-${i}`} className="border border-slate-100 bg-slate-50"/>)}{Array.from({length:days},(_,i)=>{const key=`${month}-${String(i+1).padStart(2,"0")}`;const entries=relevant.filter(item=>{const at=item.scheduledFor || item.publishedAt;return at && dayKey(at)===key;});return <button key={key} onClick={()=>onDay(key)} className="min-h-28 border border-slate-100 p-2 text-left align-top hover:bg-blue-50" aria-label={`Preparar publicação em ${key}`}><span className="text-xs font-semibold">{i+1}</span>{entries.map(item=><span key={item.id} title={item.caption} className="mt-1 block rounded bg-blue-50 px-2 py-1 text-[10px] text-blue-800"><span className="block truncate font-semibold">{item.title}</span>{metaOrganicFormats[item.format]} · {item.statusLabel}</span>)}</button>;})}</div></div>
    <p className="mt-3 text-xs text-slate-500">{relevant.filter(item=>!item.scheduledFor&&!item.publishedAt).length} publicações sem data. Use “Criar publicação” para revisar a lista e as aprovações.</p>
  </section>;
}
