"use client";

import * as React from "react";
import { motion, useInView } from "framer-motion";
import {
  Camera,
  ChevronLeft,
  Film,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Mic,
  MoreVertical,
  Paperclip,
  Phone,
  Play,
  RotateCcw,
  Smile,
  Sparkles,
  ThumbsUp,
  Video,
} from "lucide-react";
import {
  InstagramBrandIcon,
  MessengerBrandIcon,
  PixBrandIcon,
  WhatsAppBrandIcon,
} from "./brand-icons";
import styles from "./multichannel-phone-demo.module.css";

type ChannelId = "whatsapp" | "instagram" | "messenger";
type MediaTag = "text" | "audio" | "photo" | "video" | "action";

type DemoEvent =
  | { kind: "lead-text"; text: string; time: string }
  | { kind: "clone-text"; text: string; quoteAuthor?: string; quoteText?: string; time: string }
  | { kind: "lead-audio"; duration: string; time: string }
  | { kind: "clone-audio"; duration: string; voiceLabel?: string; time: string }
  | { kind: "lead-photo"; badge: string; label: string; caption: string; altTone?: boolean; time: string }
  | { kind: "clone-photo"; badge: string; label: string; caption: string; altTone?: boolean; time: string }
  | { kind: "lead-video"; duration: string; label: string; caption: string; time: string }
  | { kind: "clone-video"; duration: string; label: string; caption: string; time: string }
  | { kind: "clone-card"; title: string; subtitle: string; cta: string; time: string }
  | { kind: "status"; mode: "typing" | "recording" | "photo" | "video"; text: string };

interface ChannelScenario {
  id: ChannelId;
  label: string;
  contactName: string;
  handle: string;
  initials: string;
  events: DemoEvent[];
}

const SCENARIOS: ChannelScenario[] = [
  {
    id: "whatsapp",
    label: "WhatsApp",
    contactName: "Seu Clone · Clínica",
    handle: "online",
    initials: "SC",
    events: [
      { kind: "lead-text", text: "Oi! Vi seu anúncio. Vocês fazem esse atendimento mesmo?", time: "10:42" },
      { kind: "status", mode: "typing", text: "digitando..." },
      { kind: "clone-text", text: "Oi, Mariana! Fazemos sim 😊 Me manda foto ou vídeo do que você precisa.", time: "10:42" },
      {
        kind: "lead-photo",
        badge: "Foto enviada",
        label: "Print / Referência do cliente",
        caption: "Queria exatamente parecido com essa foto aqui!",
        time: "10:43",
      },
      { kind: "status", mode: "photo", text: "analisando foto..." },
      {
        kind: "clone-text",
        quoteAuthor: "Mariana · Foto",
        quoteText: "Queria exatamente parecido com essa foto aqui!",
        text: "Vi a foto! Fica super natural. Deixa eu te explicar os detalhes em áudio 👇",
        time: "10:43",
      },
      { kind: "status", mode: "recording", text: "gravando áudio..." },
      { kind: "clone-audio", duration: "0:14", voiceLabel: "Sua voz clonada", time: "10:43" },
      { kind: "lead-audio", duration: "0:07", time: "10:44" },
      {
        kind: "lead-video",
        duration: "0:11",
        label: "Vídeo enviado pelo cliente",
        caption: "Gravei esse vídeo rápido pra te mostrar melhor.",
        time: "10:44",
      },
      { kind: "status", mode: "video", text: "assistindo vídeo..." },
      {
        kind: "clone-video",
        duration: "0:16",
        label: "Vídeo do catálogo enviado pelo clone",
        caption: "Assisti seu vídeo! Olha esse resultado parecido que separei pra você:",
        time: "10:45",
      },
      { kind: "status", mode: "typing", text: "digitando..." },
      {
        kind: "clone-card",
        title: "Horário reservado · Qui 14:00",
        subtitle: "Confirmação + link Pix ou Cartão",
        cta: "Confirmar horário",
        time: "10:45",
      },
    ],
  },
  {
    id: "instagram",
    label: "Direct",
    contactName: "suamarca.oficial",
    handle: "Ativo agora",
    initials: "IG",
    events: [
      {
        kind: "lead-video",
        duration: "Reels",
        label: "Comentou “QUERO” no Reels",
        caption: "Quero saber valores e se chega no meu CEP!",
        time: "14:18",
      },
      { kind: "status", mode: "typing", text: "digitando..." },
      { kind: "clone-text", text: "Oi, Lucas! Vi seu comentário no Reels 🙌", time: "14:18" },
      {
        kind: "lead-photo",
        badge: "Foto enviada",
        label: "Modelo desejado",
        caption: "Tem esse modelo na cor preta?",
        altTone: true,
        time: "14:19",
      },
      { kind: "status", mode: "photo", text: "analisando foto..." },
      {
        kind: "clone-photo",
        badge: "Foto do catálogo",
        label: "Kit Premium Preto · Em estoque",
        caption: "Temos sim! Acabei de conferir no catálogo.",
        time: "14:19",
      },
      { kind: "lead-audio", duration: "0:06", time: "14:19" },
      { kind: "status", mode: "recording", text: "gravando áudio..." },
      { kind: "clone-audio", duration: "0:11", voiceLabel: "Sua voz", time: "14:20" },
      {
        kind: "clone-card",
        title: "Kit Premium · Frete calculado",
        subtitle: "Chega em 2 dias · Pix com confirmação na hora",
        cta: "Abrir na loja",
        time: "14:20",
      },
    ],
  },
  {
    id: "messenger",
    label: "Messenger",
    contactName: "Sua Empresa",
    handle: "Online agora",
    initials: "FB",
    events: [
      { kind: "lead-text", text: "Boa tarde! Vocês entregam ainda hoje?", time: "16:05" },
      { kind: "status", mode: "typing", text: "digitando..." },
      { kind: "clone-text", text: "Boa tarde, Camila! Entregamos sim. Pode mandar foto ou vídeo do item.", time: "16:05" },
      {
        kind: "lead-video",
        duration: "0:09",
        label: "Vídeo enviado pelo cliente",
        caption: "Quero exatamente igual esse vídeo!",
        time: "16:06",
      },
      { kind: "status", mode: "video", text: "assistindo vídeo..." },
      { kind: "status", mode: "recording", text: "gravando áudio..." },
      { kind: "clone-audio", duration: "0:10", voiceLabel: "Áudio com contexto", time: "16:06" },
      {
        kind: "lead-photo",
        badge: "Foto do endereço / detalhe",
        label: "Detalhe enviado",
        caption: "Mandei a foto do acabamento também.",
        altTone: true,
        time: "16:07",
      },
      { kind: "status", mode: "photo", text: "analisando foto..." },
      {
        kind: "clone-video",
        duration: "0:12",
        label: "Vídeo rápido de demonstração",
        caption: "Perfeito! Olha o acabamento pronto que temos em estoque:",
        time: "16:07",
      },
      {
        kind: "clone-card",
        title: "Pedido pronto no checkout",
        subtitle: "Pix ou Cartão · Mesmo histórico no WhatsApp",
        cta: "Finalizar pedido",
        time: "16:08",
      },
    ],
  },
];

const WAVE_HEIGHTS = [7, 14, 9, 19, 11, 17, 8, 20, 13, 16, 10, 18, 9, 14, 7];

function getEventMediaTag(ev: DemoEvent | undefined): MediaTag {
  if (!ev) return "text";
  if (ev.kind === "lead-audio" || ev.kind === "clone-audio") return "audio";
  if (ev.kind === "lead-photo" || ev.kind === "clone-photo") return "photo";
  if (ev.kind === "lead-video" || ev.kind === "clone-video") return "video";
  if (ev.kind === "clone-card") return "action";
  if (ev.kind === "status") {
    if (ev.mode === "recording") return "audio";
    if (ev.mode === "photo") return "photo";
    if (ev.mode === "video") return "video";
    return "text";
  }
  return "text";
}

export function MultichannelPhoneDemo() {
  return (
    <div className="w-full">
      {/* Desktop (>= 1024px): os 3 aplicativos lado a lado rodando ao vivo */}
      <div className={styles.desktopTripleGrid}>
        {SCENARIOS.map((scenario, idx) => (
          <div key={scenario.id} className={styles.desktopCardCol}>
            <div className={styles.desktopChannelBadge}>
              {scenario.id === "whatsapp" ? (
                <WhatsAppBrandIcon size={16} />
              ) : scenario.id === "instagram" ? (
                <InstagramBrandIcon size={16} />
              ) : (
                <MessengerBrandIcon size={16} />
              )}
              <span>
                {scenario.id === "whatsapp"
                  ? "WhatsApp"
                  : scenario.id === "instagram"
                    ? "Instagram Direct"
                    : "Facebook Messenger"}
              </span>
            </div>
            <SingleChannelPhone scenario={scenario} startDelayMs={idx * 450} />
          </div>
        ))}
      </div>

      {/* Mobile / Tablet (< 1024px): 1 celular com abas e troca automática */}
      <div className={styles.mobileSingleWrap}>
        <MobileTabbedPhoneDemo />
      </div>
    </div>
  );
}

function SingleChannelPhone({
  scenario,
  startDelayMs = 0,
}: {
  scenario: ChannelScenario;
  startDelayMs?: number;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const inView = useInView(containerRef, { margin: "-80px", once: false });

  const [visibleCount, setVisibleCount] = React.useState(1);
  const [replaySeed, setReplaySeed] = React.useState(0);

  React.useEffect(() => {
    if (!inView) return;

    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setVisibleCount(1), 0));

    scenario.events.forEach((_, idx) => {
      timers.push(
        setTimeout(() => {
          setVisibleCount(idx + 1);
        }, startDelayMs + 420 + idx * 820)
      );
    });

    const loopMs = startDelayMs + 420 + scenario.events.length * 820 + 4500;
    timers.push(
      setTimeout(() => {
        setReplaySeed((n) => n + 1);
      }, loopMs)
    );

    return () => timers.forEach(clearTimeout);
  }, [inView, replaySeed, scenario.events, startDelayMs]);

  React.useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [visibleCount]);

  const visibleEvents = scenario.events.slice(0, visibleCount);
  const lastEvent = visibleEvents[visibleEvents.length - 1];
  const liveHeaderStatus = lastEvent?.kind === "status" ? lastEvent.text : scenario.handle;
  const activeTag = getEventMediaTag(lastEvent);

  const renderedEvents = visibleEvents.filter((ev, idx) => {
    if (ev.kind === "status") {
      return idx === visibleEvents.length - 1;
    }
    return true;
  });

  return (
    <div ref={containerRef} className="w-full">
      <LiveMediaStrip activeTag={activeTag} />
      <PhoneFrame
        scenario={scenario}
        liveHeaderStatus={liveHeaderStatus}
        renderedEvents={renderedEvents}
        bodyRef={bodyRef}
      />
      <div className={styles.footerBar}>
        <span>Ao vivo · {scenario.label}</span>
        <button
          type="button"
          onClick={() => setReplaySeed((n) => n + 1)}
          className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold text-zinc-200 hover:border-[#00ff88]/40 hover:text-white"
        >
          <RotateCcw size={11} /> Repetir
        </button>
      </div>
    </div>
  );
}

function MobileTabbedPhoneDemo() {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const inView = useInView(containerRef, { margin: "-80px", once: false });

  const [channelIdx, setChannelIdx] = React.useState(0);
  const [autoCycle, setAutoCycle] = React.useState(true);
  const [visibleCount, setVisibleCount] = React.useState(1);
  const [replaySeed, setReplaySeed] = React.useState(0);

  const scenario = SCENARIOS[channelIdx] ?? SCENARIOS[0];

  React.useEffect(() => {
    if (!inView) return;

    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => setVisibleCount(1), 0));

    scenario.events.forEach((_, idx) => {
      timers.push(
        setTimeout(() => {
          setVisibleCount(idx + 1);
        }, 380 + idx * 780)
      );
    });

    if (autoCycle) {
      const totalMs = 380 + scenario.events.length * 780 + 2800;
      timers.push(
        setTimeout(() => {
          setChannelIdx((prev) => (prev + 1) % SCENARIOS.length);
        }, totalMs)
      );
    }

    return () => timers.forEach(clearTimeout);
  }, [inView, channelIdx, autoCycle, replaySeed, scenario.events]);

  React.useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [visibleCount, channelIdx]);

  const visibleEvents = scenario.events.slice(0, visibleCount);
  const lastEvent = visibleEvents[visibleEvents.length - 1];
  const liveHeaderStatus = lastEvent?.kind === "status" ? lastEvent.text : scenario.handle;
  const activeTag = getEventMediaTag(lastEvent);

  const renderedEvents = visibleEvents.filter((ev, idx) => {
    if (ev.kind === "status") {
      return idx === visibleEvents.length - 1;
    }
    return true;
  });

  function selectChannel(idx: number) {
    setChannelIdx(idx);
    setAutoCycle(false);
    setReplaySeed((n) => n + 1);
  }

  return (
    <div ref={containerRef} className={styles.wrapper}>
      <div className={styles.channelSwitch} role="tablist" aria-label="Escolha o aplicativo simulado">
        <button
          type="button"
          role="tab"
          aria-selected={scenario.id === "whatsapp"}
          onClick={() => selectChannel(0)}
          className={`${styles.channelBtn} ${scenario.id === "whatsapp" ? styles.channelBtnWa : ""}`}
        >
          <WhatsAppBrandIcon size={15} /> WhatsApp
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={scenario.id === "instagram"}
          onClick={() => selectChannel(1)}
          className={`${styles.channelBtn} ${scenario.id === "instagram" ? styles.channelBtnIg : ""}`}
        >
          <InstagramBrandIcon size={15} /> Direct
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={scenario.id === "messenger"}
          onClick={() => selectChannel(2)}
          className={`${styles.channelBtn} ${scenario.id === "messenger" ? styles.channelBtnMsg : ""}`}
        >
          <MessengerBrandIcon size={15} /> Messenger
        </button>
      </div>

      <LiveMediaStrip activeTag={activeTag} />
      <PhoneFrame
        scenario={scenario}
        liveHeaderStatus={liveHeaderStatus}
        renderedEvents={renderedEvents}
        bodyRef={bodyRef}
      />

      <div className={styles.footerBar}>
        <span>
          {autoCycle
            ? "Alterna sozinho: WhatsApp · Direct · Messenger"
            : `Visualizando ${scenario.label}`}
        </span>
        <button
          type="button"
          onClick={() => setReplaySeed((n) => n + 1)}
          className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold text-zinc-200 hover:border-[#00ff88]/40 hover:text-white"
        >
          <RotateCcw size={11} /> Repetir
        </button>
      </div>
    </div>
  );
}

function LiveMediaStrip({ activeTag }: { activeTag: MediaTag }) {
  return (
    <div className={styles.liveMediaStrip} aria-hidden="true">
      {[
        { id: "text" as const, icon: MessageSquare, label: "Texto" },
        { id: "audio" as const, icon: Mic, label: "Áudio" },
        { id: "photo" as const, icon: ImageIcon, label: "Foto" },
        { id: "video" as const, icon: Film, label: "Vídeo" },
        { id: "action" as const, icon: Sparkles, label: "Agenda & Pix" },
      ].map((chip) => {
        const Icon = chip.icon;
        const isLit = activeTag === chip.id;
        return (
          <span
            key={chip.id}
            className={`${styles.liveMediaChip} ${isLit ? styles.liveMediaChipActive : ""}`}
          >
            <Icon size={11} />
            {chip.label}
          </span>
        );
      })}
    </div>
  );
}

function PhoneFrame({
  scenario,
  liveHeaderStatus,
  renderedEvents,
  bodyRef,
}: {
  scenario: ChannelScenario;
  liveHeaderStatus: string;
  renderedEvents: DemoEvent[];
  bodyRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className={styles.phoneShell}>
      <div
        className={`${styles.statusBar} ${
          scenario.id === "whatsapp" ? styles.statusBarWa : styles.statusBarLight
        }`}
      >
        <span>10:45</span>
        <span className="flex items-center gap-1.5 text-[10px]">
          <span>5G</span>
          <span>98%</span>
        </span>
      </div>

      {scenario.id === "whatsapp" ? (
        <div className={styles.waHeader}>
          <div className="flex min-w-0 items-center gap-2">
            <ChevronLeft size={19} className="shrink-0 opacity-90" />
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-xs font-black text-white">
              {scenario.initials}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold leading-tight text-white">
                {scenario.contactName}
              </div>
              <div className="truncate text-[10.5px] leading-tight text-emerald-100">
                {liveHeaderStatus}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3 opacity-90">
            <Video size={16} />
            <Phone size={15} />
            <MoreVertical size={15} />
          </div>
        </div>
      ) : scenario.id === "instagram" ? (
        <div className={styles.igHeader}>
          <div className="flex min-w-0 items-center gap-2">
            <ChevronLeft size={20} className="shrink-0 text-zinc-900" />
            <div className={styles.igRing}>
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-900 text-[10px] font-black text-white">
                {scenario.initials}
              </div>
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold leading-tight text-zinc-900">
                {scenario.contactName}
              </div>
              <div className="truncate text-[10.5px] leading-tight text-zinc-500">
                {liveHeaderStatus}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-zinc-800">
            <Phone size={16} />
            <Video size={17} />
          </div>
        </div>
      ) : (
        <div className={styles.msgHeader}>
          <div className="flex min-w-0 items-center gap-2">
            <ChevronLeft size={20} className="shrink-0 text-[#0084ff]" />
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0084ff] text-[11px] font-black text-white">
              {scenario.initials}
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#31a24c]" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-bold leading-tight text-zinc-900">
                {scenario.contactName}
              </div>
              <div className="truncate text-[10.5px] leading-tight text-zinc-500">
                {liveHeaderStatus}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-[#0084ff]">
            <Phone size={16} />
            <Video size={17} />
          </div>
        </div>
      )}

      <div
        ref={bodyRef}
        className={
          scenario.id === "whatsapp"
            ? styles.waBody
            : scenario.id === "instagram"
              ? styles.igBody
              : styles.msgBody
        }
      >
        {scenario.id === "whatsapp" ? <span className={styles.waDatePill}>Hoje</span> : null}

        {renderedEvents.map((ev, index) => (
          <ChatBubble
            key={`${scenario.id}-${index}-${ev.kind}`}
            channel={scenario.id}
            event={ev}
          />
        ))}
      </div>

      {scenario.id === "whatsapp" ? (
        <div className={styles.waInputBar}>
          <div className={styles.waInputPill}>
            <span className="flex items-center gap-2">
              <Smile size={16} />
              <span>Mensagem</span>
            </span>
            <span className="flex items-center gap-2.5">
              <Paperclip size={15} />
              <Camera size={15} />
            </span>
          </div>
          <span className={styles.waMicBtn}>
            <Mic size={16} />
          </span>
        </div>
      ) : scenario.id === "instagram" ? (
        <div className={styles.igInputBar}>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#3797f0] text-white">
            <Camera size={15} />
          </span>
          <div className={styles.igInputPill}>
            <span>Mensagem...</span>
            <span className="flex items-center gap-2.5 text-zinc-700">
              <Mic size={15} />
              <ImageIcon size={15} />
              <Heart size={15} />
            </span>
          </div>
        </div>
      ) : (
        <div className={styles.msgInputBar}>
          <Camera size={17} className="shrink-0 text-[#0084ff]" />
          <ImageIcon size={17} className="shrink-0 text-[#0084ff]" />
          <Mic size={17} className="shrink-0 text-[#0084ff]" />
          <div className={styles.msgInputPill}>
            <span>Aa</span>
            <Smile size={15} className="text-[#0084ff]" />
          </div>
          <ThumbsUp size={17} className="shrink-0 text-[#0084ff]" />
        </div>
      )}
    </div>
  );
}

function ChatBubble({ channel, event }: { channel: ChannelId; event: DemoEvent }) {
  if (event.kind === "status") {
    const bgClass =
      channel === "whatsapp"
        ? "bg-[#d9fdd3] text-[#075e54] shadow-sm"
        : channel === "instagram"
          ? "bg-purple-100 text-purple-800"
          : "bg-blue-100 text-[#0084ff]";
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className={`${styles.typingPill} ${bgClass}`}
      >
        {event.mode === "recording" ? (
          <Mic size={12} className="animate-pulse" />
        ) : event.mode === "photo" ? (
          <ImageIcon size={12} />
        ) : event.mode === "video" ? (
          <Film size={12} />
        ) : (
          <span className={styles.typingDots}>
            <i />
            <i />
            <i />
          </span>
        )}
        <span>Seu clone {event.text}</span>
      </motion.div>
    );
  }

  const isLead = event.kind.startsWith("lead");
  const bubbleClass =
    channel === "whatsapp"
      ? isLead
        ? styles.waBubbleLead
        : styles.waBubbleClone
      : channel === "instagram"
        ? isLead
          ? styles.igBubbleLead
          : styles.igBubbleClone
        : isLead
          ? styles.msgBubbleLead
          : styles.msgBubbleClone;

  const isDarkClone = !isLead && channel !== "whatsapp";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.24 }}
      className={bubbleClass}
    >
      {event.kind === "lead-audio" || event.kind === "clone-audio" ? (
        <div>
          <div className={styles.audioRow}>
            <span
              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                isDarkClone
                  ? "bg-white/20 text-white"
                  : channel === "whatsapp"
                    ? "bg-[#00a884] text-white"
                    : "bg-zinc-800 text-white"
              }`}
            >
              <Play size={12} fill="currentColor" />
            </span>
            <div className={styles.waveform}>
              {WAVE_HEIGHTS.map((h, i) => (
                <span
                  key={i}
                  style={{
                    height: `${h}px`,
                    background: isDarkClone
                      ? i < 9
                        ? "#ffffff"
                        : "rgba(255,255,255,0.45)"
                      : channel === "whatsapp"
                        ? i < 9
                          ? "#00a884"
                          : "#9fb3aa"
                        : i < 9
                          ? "#111827"
                          : "#9ca3af",
                  }}
                />
              ))}
            </div>
            <span className="text-[10.5px] font-semibold opacity-80">{event.duration}</span>
          </div>
          {event.kind === "clone-audio" && event.voiceLabel ? (
            <div className="mt-1 flex items-center gap-1 text-[10px] opacity-75">
              <Mic size={10} />
              <span>{event.voiceLabel}</span>
            </div>
          ) : null}
        </div>
      ) : event.kind === "lead-photo" || event.kind === "clone-photo" ? (
        <div>
          <div className={`${styles.photoFrame} ${event.altTone ? styles.photoFrameAlt : ""}`}>
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold">
              <ImageIcon size={10} /> {event.badge}
            </span>
            <span className="text-[11px] font-bold drop-shadow">{event.label}</span>
          </div>
          <p>{event.caption}</p>
        </div>
      ) : event.kind === "lead-video" || event.kind === "clone-video" ? (
        <div>
          <div className={styles.videoThumb}>
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold">
              <Film size={10} /> {event.duration}
            </span>
            <span className={styles.videoPlayBadge}>
              <Play size={15} fill="currentColor" />
            </span>
            <span className="text-[11px] font-bold drop-shadow">{event.label}</span>
          </div>
          <p>{event.caption}</p>
        </div>
      ) : event.kind === "clone-card" ? (
        <div
          className={`rounded-lg p-2.5 ${
            isDarkClone ? "bg-white/15" : "border border-emerald-600/20 bg-white/80"
          }`}
        >
          <div className="flex items-center gap-1.5 text-[11.5px] font-bold">
            <PixBrandIcon size={14} />
            <span>{event.title}</span>
          </div>
          <p className="mt-0.5 text-[11px] opacity-85">{event.subtitle}</p>
          <div
            className={`mt-2 rounded-md py-1 text-center text-[11px] font-bold ${
              isDarkClone ? "bg-white text-zinc-900" : "bg-[#00a884] text-white"
            }`}
          >
            {event.cta} →
          </div>
        </div>
      ) : (
        <div>
          {event.kind === "clone-text" && event.quoteText ? (
            <div className={`${styles.quoteBox} ${isDarkClone ? styles.quoteBoxLight : ""}`}>
              <div className="font-bold opacity-85">{event.quoteAuthor}</div>
              <div className="truncate opacity-75">{event.quoteText}</div>
            </div>
          ) : null}
          <p>{event.text}</p>
        </div>
      )}

      {channel === "whatsapp" ? (
        <div className={styles.waMeta}>
          <span>{event.time}</span>
          {!isLead ? <span className={styles.waTicks}>✓✓</span> : null}
        </div>
      ) : null}
    </motion.div>
  );
}
