"use client";

import * as React from "react";
import Link from "next/link";
import { storefrontPurchaseHref, type StorefrontProduct } from "@/lib/platform-products-storefront-shared";
import { motion, AnimatePresence, useInView } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  CodeXml,
  CreditCard,
  GraduationCap,
  Layers,
  Languages,
  Megaphone,
  MessageSquare,
  Mic,
  Pause,
  Play,
  PlugZap,
  Power,
  RefreshCw,
  Rocket,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  User,
  Users,
  Video,
} from "lucide-react";
import { ConnectyLogo } from "@/components/brand/connecty-logo";
import { PricingPlansGrid } from "@/components/connectyhub-os/pricing-plans-grid";
import { Spotlight } from "@/components/ui/spotlight";
import { PublicSiteHeader } from "@/components/seo/public-site-header";
import { connectyhubSocialProfiles } from "@/lib/seo/site";
import {
  FacebookBrandIcon,
  GoogleBrandIcon,
  InstagramBrandIcon,
  MetaBrandIcon,
  MessengerBrandIcon,
  PixBrandIcon,
  TikTokBrandIcon,
  WhatsAppBrandIcon,
  YouTubeBrandIcon,
} from "./brand-icons";
import { MultichannelPhoneDemo } from "./multichannel-phone-demo";
import styles from "./connectyhub-home.module.css";

const HERO_VIDEO_MP4 = "https://pub-9f5b2802265a4ee2b52bc4e080f3941e.r2.dev/avatar%20connectyhub.mp4";
const G = "#00ff88";
const AUTOPLAY_MS = 5500;

/* ── DATA ─────────────────────────────────────────── */

type ToolboxKey = "canais" | "vendas" | "social" | "trafego" | "voz-apis";

interface ToolboxPillar {
  key: ToolboxKey;
  tabLabel: string;
  accent: string;
  titleColor: string;
  title: string;
  subtitle: string;
  bullets: string[];
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel?: string;
  secondaryHref?: string;
}

const toolboxPillars: ToolboxPillar[] = [
  {
    key: "canais",
    tabLabel: "Clone nas Redes",
    accent: "#25D366",
    titleColor: "#4ADE80",
    title: "Seu clone no WhatsApp, Instagram e Facebook.",
    subtitle: "Atende, qualifica de 0 a 100 e entrega no CRM.",
    bullets: [
      "WhatsApp diário + Canal Oficial",
      "Direct, Messenger e comentários automáticos",
      "Score 0–100 e assuma a conversa em 1 clique",
    ],
    ctaLabel: "Ativar meu clone",
    ctaHref: "/iniciar",
    secondaryLabel: "Ver detalhes",
    secondaryHref: "/solucoes/agente-ia-whatsapp",
  },
  {
    key: "vendas",
    tabLabel: "Loja & Agenda",
    accent: "#32BCAD",
    titleColor: "#5EEAD4",
    title: "Loja própria, Pix e agenda compartilhada.",
    subtitle: "Do primeiro “oi” no chat até o pagamento.",
    bullets: [
      "Importe catálogo por foto, PDF, CSV ou site",
      "Checkout Pix/cartão (Asaas, PagBank, MP) + frete",
      "Agenda unificada: WhatsApp, loja e painel",
    ],
    ctaLabel: "Criar loja e clone",
    ctaHref: "/iniciar",
    secondaryLabel: "Ver catálogo",
    secondaryHref: "/solucoes/catalogo-whatsapp",
  },
  {
    key: "social",
    tabLabel: "Publicações IA",
    accent: "#E1306C",
    titleColor: "#F472B6",
    title: "1 vídeo, publicado nas suas redes.",
    subtitle: "Prévia 9:16, corte automático e análise com IA.",
    bullets: [
      "Instagram & Facebook (Reels/Stories), YouTube e TikTok",
      "WhatsApp Status, Grupos e Canais na mesma tela",
      "Diagnóstico de criativos + aprovação antes de postar",
    ],
    ctaLabel: "Acessar Redes sociais",
    ctaHref: "/dashboard/redes-sociais/contas",
    secondaryLabel: "Ver planos",
    secondaryHref: "#planos",
  },
  {
    key: "trafego",
    tabLabel: "Meta & Google",
    accent: "#4285F4",
    titleColor: "#60A5FA",
    title: "Anúncios e dados no mesmo painel.",
    subtitle: "IA lê seus números; você aprova cada verba.",
    bullets: [
      "Meta Ads, Lead Ads no CRM e Pixel/CAPI",
      "Google Ads + Google Analytics (GA4)",
      "Search Console (SEO) e PageSpeed ao vivo",
    ],
    ctaLabel: "Testar por 7 dias",
    ctaHref: "/iniciar",
    secondaryLabel: "Ver planos",
    secondaryHref: "#planos",
  },
  {
    key: "voz-apis",
    tabLabel: "Voz e Áudio",
    accent: "#A855F7",
    titleColor: "#C084FC",
    title: "Sua voz em cada atendimento.",
    subtitle: "Mesma carteira de créditos para voz, WhatsApp e IA.",
    bullets: [
      "Narração, transcrição, dublagem e legendas",
      "Clones de voz para os seus agentes",
      "Histórico e consumo por operação",
    ],
    ctaLabel: "Abrir Estúdio de Voz",
    ctaHref: "/dashboard/voz",
    secondaryLabel: "Projetos sob medida",
    secondaryHref: "/solucoes-personalizadas",
  },
];

const compactDifferentials = [
  {
    icon: MessageSquare,
    color: "#25D366",
    bg: "rgba(37, 211, 102, 0.14)",
    title: "Sem menu travado",
    text: "Zero “digite 1 ou 2”.",
  },
  {
    icon: Layers,
    color: "#38BDF8",
    bg: "rgba(56, 189, 248, 0.14)",
    title: "Nada de textão",
    text: "Responde em partes reais.",
  },
  {
    icon: Mic,
    color: "#A855F7",
    bg: "rgba(168, 85, 247, 0.14)",
    title: "Áudio com sua voz",
    text: "Ouve e responde em voz.",
  },
  {
    icon: Video,
    color: "#F43F5E",
    bg: "rgba(244, 63, 94, 0.14)",
    title: "Lê foto e vídeo",
    text: "Print, vídeo e PDF no contexto.",
  },
  {
    icon: TrendingUp,
    color: "#F59E0B",
    bg: "rgba(245, 158, 11, 0.14)",
    title: "Quebra objeções",
    text: "Conduz até agenda ou Pix.",
  },
  {
    icon: ShieldCheck,
    color: "#2DD4BF",
    bg: "rgba(45, 212, 191, 0.14)",
    title: "Você no comando",
    text: "Assuma a conversa em 1 clique.",
  },
];

const automations247 = [
  {
    icon: RefreshCw,
    color: "#38BDF8",
    bg: "rgba(56, 189, 248, 0.14)",
    title: "Follow-up",
    text: "Retoma leads pelo contexto.",
  },
  {
    icon: CreditCard,
    color: "#32BCAD",
    bg: "rgba(50, 188, 173, 0.14)",
    title: "Recupera Pix",
    text: "Fecha carrinhos pendentes.",
  },
  {
    icon: Sparkles,
    color: "#F59E0B",
    bg: "rgba(245, 158, 11, 0.14)",
    title: "Pós-venda",
    text: "Confirma agenda e recompra.",
  },
  {
    icon: Megaphone,
    color: "#25D366",
    bg: "rgba(37, 211, 102, 0.14)",
    title: "Grupos & Status",
    text: "Rotinas e enquetes no chat.",
  },
];

const niches = [
  { icon: GraduationCap, color: "#A855F7", title: "Infoprodutor", note: "Qualifica e fecha no Pix" },
  { icon: Briefcase, color: "#38BDF8", title: "Clínicas & Serviços", note: "Agenda cheia sem perder lead" },
  { icon: ShoppingCart, color: "#32BCAD", title: "Loja & Delivery", note: "Catálogo, frete e checkout" },
  { icon: Users, color: "#E1306C", title: "Agências", note: "Redes, anúncios e voz" },
];

const steps = [
  {
    n: "01",
    color: "#25D366",
    title: "Conecte seus canais",
    text: "WhatsApp primeiro — redes e Google quando quiser.",
  },
  {
    n: "02",
    color: "#38BDF8",
    title: "Ensine seu jeito",
    text: "Informe oferta, tom de voz e ative as ferramentas.",
  },
  {
    n: "03",
    color: "#A855F7",
    title: "Revise e ative",
    text: "Começa desligado; você liga e acompanha ao vivo.",
  },
];

const languageSamples = [
  "Português",
  "English",
  "Español",
  "Français",
  "Deutsch",
  "Italiano",
  "Japanese",
  "Arabic",
  "Mandarin",
];

const faqs: [string, string][] = [
  [
    "O que é o Teste de Turing no WhatsApp?",
    "É a prova prática de que o atendimento deixou de parecer robô. O cliente pode saber que existe IA — se perguntar, o assistente é transparente — mas continua porque recebe resposta rápida, útil e natural.",
  ],
  [
    "Preciso usar todas as ferramentas logo no início?",
    "Não. Você pode começar só com o seu clone no WhatsApp em minutos e ir ativando loja, agenda, redes sociais, Meta/Google, Voz e APIs no seu ritmo.",
  ],
  [
    "Quando eu conecto o WhatsApp, ele responde conversas antigas?",
    "Não. Todo clone nasce desligado até você revisar e ativar, e o histórico importado não dispara respostas automáticas.",
  ],
  [
    "Como funcionam loja, Pix, agenda e redes sociais?",
    "Você pode importar seu catálogo com IA, receber por Pix/cartão (Asaas, PagBank ou Mercado Pago), usar agenda compartilhada e publicar vídeos/carrosséis nas redes conforme as permissões oficiais de cada conta.",
  ],
  [
    "Como funcionam os créditos de IA e de voz?",
    "Os créditos inclusos nos planos valem para agentes, Estúdio de Voz e ferramentas de IA, com extrato por operação e acúmulo de saldo dentro da conta ativa.",
  ],
  [
    "Preciso assinar outro plano para publicar nas redes sociais?",
    "Não. Start, Pro e Scale já incluem o agendamento e a publicação do seu conteúdo nas redes conectadas. A verba de anúncios é separada.",
  ],
];

/* ── FRAMER VARIANTS ──────────────────────────────── */

const stagger = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.05 },
  },
} as const;

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: "easeOut" },
  },
} as const;

/* ── PAGE ─────────────────────────────────────────── */

export default function Home({ products = [] }: { products?: StorefrontProduct[] }) {
  const [activeToolIdx, setActiveToolIdx] = React.useState(0);
  const [autoPlay, setAutoPlay] = React.useState(true);
  const [videoTab, setVideoTab] = React.useState<"demo" | "mercado">("demo");
  const [tierTab, setTierTab] = React.useState<"starter" | "business">("starter");

  const deckRef = React.useRef<HTMLDivElement>(null);
  const deckInView = useInView(deckRef, { margin: "-80px", once: false });

  // Sync deep-link anchors (#redes-sociais / #estudio-voz)
  React.useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (hash === "redes-sociais") {
        setActiveToolIdx(2);
        setAutoPlay(false);
      } else if (hash === "estudio-voz") {
        setActiveToolIdx(4);
        setAutoPlay(false);
      }
    };

    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  // Auto-advance the Toolbox deck while visible unless user paused/interacted
  React.useEffect(() => {
    if (!autoPlay || !deckInView) return;
    const timer = setInterval(() => {
      setActiveToolIdx((prev) => (prev + 1) % toolboxPillars.length);
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [autoPlay, deckInView]);

  const currentPillar = toolboxPillars[activeToolIdx] ?? toolboxPillars[0];

  function selectToolManual(index: number) {
    setActiveToolIdx(index);
    setAutoPlay(false);
  }

  function stepTool(delta: number) {
    setActiveToolIdx((prev) => (prev + delta + toolboxPillars.length) % toolboxPillars.length);
    setAutoPlay(false);
  }

  return (
    <main className="min-h-screen bg-[#0a0a0a] text-white overflow-x-hidden">
      <Header />

      {/* ── 1. HERO (ROBOZINHOS PRESERVADOS + ÍCONES REAIS DAS REDES + ZERO VÁCUO NO CELULAR) ── */}
      <section id="inicio" className="connecty-hero relative w-full overflow-hidden">
        <Spotlight className="-top-60 right-0 md:right-32" fill={G} />

        {/* Mobile: vídeo original dos dois robozinhos mais nítido com máscara suave que preserva o rosto */}
        <div className="hero-mobile-clone-bg pointer-events-none absolute inset-0 z-0 overflow-hidden lg:hidden">
          <video
            autoPlay
            muted
            loop
            playsInline
            className="absolute inset-0 h-full w-full object-cover object-top"
            style={{ opacity: 0.88, filter: "brightness(1.24) contrast(1.06)" }}
          >
            <source src={HERO_VIDEO_MP4} type="video/mp4" />
          </video>
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(95deg, rgba(8,10,10,0.62) 0%, rgba(8,10,10,0.26) 56%, rgba(8,10,10,0.08) 100%), linear-gradient(to bottom, rgba(10,10,10,0.34) 0%, rgba(10,10,10,0.38) 58%, rgba(10,10,10,0.92) 100%)",
            }}
          />
        </div>

        <div className="hero-layout mx-auto max-w-[1760px] px-5 md:px-10">
          {/* ── Coluna esquerda: copy direta ── */}
          <motion.div
            variants={stagger}
            initial="hidden"
            animate="visible"
            className={`hero-copy ${styles.heroCopyCompact} relative z-10 flex flex-col justify-start`}
          >
            <motion.div variants={fadeUp}>
              <GreenPill className="turing-pulse-pill">
                <WhatsAppBrandIcon size={13} className="mr-1.5" />
                Clone-se · Teste de Turing no WhatsApp
              </GreenPill>
            </motion.div>

            <motion.h1 variants={fadeUp} className="hero-headline mt-4">
              Atende como humano.
              <br />
              <span style={{ color: G }}>Escala como máquina.</span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              className="hero-subcopy mt-4 max-w-xl text-sm leading-relaxed text-zinc-200 sm:text-base lg:text-lg"
            >
              Crie o <strong className="text-[#00ff88]">Seu Clone Digital</strong> nas redes com uma{" "}
              <strong className="text-white">caixa de ferramentas</strong> para atender, agendar,
              vender e publicar 24h.
            </motion.p>

            {/* Desktop: barra de ícones das redes + 55 idiomas; Mobile: escondida para deixar o Hero limpo */}
            <motion.div variants={fadeUp} className={`${styles.heroBrandsRow} mt-4 hidden lg:flex`}>
              <span className={styles.heroBrandChip}>
                <WhatsAppBrandIcon size={15} /> WhatsApp
              </span>
              <span className={styles.heroBrandChip}>
                <InstagramBrandIcon size={15} /> Instagram
              </span>
              <span className={styles.heroBrandChip}>
                <FacebookBrandIcon size={15} /> Facebook
              </span>
              <span className={styles.heroBrandChip}>
                <YouTubeBrandIcon size={15} /> YouTube
              </span>
              <span className={styles.heroBrandChip}>
                <TikTokBrandIcon size={15} /> TikTok
              </span>
              <span className={styles.heroBrandChip}>
                <GoogleBrandIcon size={15} /> Google
              </span>
              <span className={styles.heroBrandChip}>
                <MetaBrandIcon size={15} /> Meta
              </span>
              <span className={styles.heroBrandChip}>
                <Languages size={14} className="text-[#00ff88]" /> 55 idiomas
              </span>
            </motion.div>

            {/* Mobile e Desktop: Teste grátis 7 dias, Sem cartão e Sem programar sempre em 1 única linha horizontal */}
            <motion.div variants={fadeUp} className={`${styles.heroTrialInline} mt-4`}>
              <span className={`${styles.heroTrialBadge} ${styles.heroTrialBadgePrimary}`}>
                <Check size={13} className="shrink-0 text-[#00ff88]" />
                <span>
                  <span className="sm:hidden">7 dias grátis</span>
                  <span className="hidden sm:inline">Teste grátis 7 dias</span>
                </span>
              </span>
              <span className={styles.heroTrialBadge}>
                <CreditCard size={13} className="shrink-0 text-amber-400" />
                Sem cartão
              </span>
              <span className={styles.heroTrialBadge}>
                <CodeXml size={13} className="shrink-0 text-sky-400" />
                Sem programar
              </span>
            </motion.div>

            {/* Botão de Start futurista com LED circulante — rola suavemente até #planos */}
            <motion.div
              variants={fadeUp}
              className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <StartCloneButton href="#planos" label="Ativar meu clone agora" eyebrow="Start · Seu Eu Digital" />
            </motion.div>
          </motion.div>

          {/* ── Coluna direita: vídeo original dos dois robozinhos — desktop only ── */}
          <div className="hero-visual-shell">
            <div className="hero-visual">
              <div className="hero-digital-card">
                <CloneScannerCard />
              </div>

              <div className="clone-video-frame">
                <div className="hud-grid" />
                <div className="hud-scanlines" />
                <div className="hud-glow-top" />
                <div className="hud-glow-br" />
                <span className="hud-corner hud-corner-tl" />
                <span className="hud-corner hud-corner-tr" />
                <span className="hud-corner hud-corner-bl" />
                <span className="hud-corner hud-corner-br" />
                <video
                  autoPlay
                  muted
                  loop
                  playsInline
                  style={{ filter: "brightness(1.3) contrast(1.05)" }}
                >
                  <source src={HERO_VIDEO_MP4} type="video/mp4" />
                </video>
                <div className="hud-status-bar">
                  <span className="hud-dot" />
                  <span className="hud-dot hud-dot-dim" />
                  <span className="hud-dot hud-dot-dim" />
                  <span className="hud-label">SEU.CLONE.ACTIVE</span>
                </div>
                <div className="hud-side-lines">
                  <div className="hud-side-line" style={{ width: "20px" }} />
                  <div className="hud-side-line" style={{ width: "13px", opacity: 0.55 }} />
                  <div className="hud-side-line" style={{ width: "17px", opacity: 0.35 }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── 2. TESTE DE TURING NA PRÁTICA (3 CELULARES LADO A LADO NO DESKTOP, ABAS NO CELULAR) ── */}
      <PageSection id="teste-turing" bg="#101010">
        <div className="flex flex-col gap-6">
          <div className="lg:text-center">
            <GreenPill className="turing-pulse-pill lg:mx-auto">
              <WhatsAppBrandIcon size={13} className="mr-1.5" />
              Teste de Turing na prática
            </GreenPill>
            <h2 className="section-heading mt-3">
              Veja seu clone atendendo ao vivo.
            </h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-zinc-300 lg:mx-auto">
              Conversa natural do “oi” ao Pix — sem menu engessado.
            </p>
          </div>
          <MultichannelPhoneDemo />
        </div>
      </PageSection>

      {/* ── 3. A CAIXA DE FERRAMENTAS (APP DECK ASSISTIDO COM AUTOPLAY) ── */}
      <PageSection id="ferramentas" bg="#0a0a0a">
        <span id="redes-sociais" className="sr-only" />
        <span id="estudio-voz" className="sr-only" />

        <div ref={deckRef}>
          <GreenPill>{"// A caixa de ferramentas do seu clone"}</GreenPill>
          <h2 className="section-heading mt-3">
            Seu Eu Digital não vem de mãos vazias.
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">
            Assista cada módulo ou toque para explorar.
          </p>

          <div className={`${styles.appDeck} mt-6`}>
            {/* Barra superior com status de modo assistido + controles claros */}
            <div className={styles.deckTopBar}>
              <div className={styles.deckAutoBadge}>
                <span
                  className={styles.deckPulseDot}
                  style={autoPlay ? undefined : { background: "#71717a", boxShadow: "none" }}
                />
                <span>
                  0{activeToolIdx + 1} / 0{toolboxPillars.length} ·{" "}
                  {autoPlay ? "Passando sozinho" : "Pausado para leitura"}
                </span>
              </div>
              <div className={styles.deckControls}>
                <button
                  type="button"
                  onClick={() => setAutoPlay((v) => !v)}
                  className={styles.deckControlBtn}
                  aria-label={autoPlay ? "Pausar apresentação automática" : "Retomar apresentação automática"}
                >
                  {autoPlay ? <Pause size={12} /> : <Play size={12} />}
                  <span>{autoPlay ? "Pausar" : "Assistir"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepTool(-1)}
                  className={styles.deckControlBtn}
                  aria-label="Ferramenta anterior"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => stepTool(1)}
                  className={styles.deckControlBtn}
                  aria-label="Próxima ferramenta"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            {/* 5 botões sempre visíveis em grid compacto (sem scroll escondido!) */}
            <div className={styles.deckTabGrid} role="tablist" aria-label="Módulos da caixa de ferramentas">
              {toolboxPillars.map((pillar, idx) => {
                const isActive = idx === activeToolIdx;
                return (
                  <button
                    key={pillar.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => selectToolManual(idx)}
                    style={{ ["--tab-accent" as string]: pillar.accent }}
                    className={`${styles.deckTabBtn} ${isActive ? styles.deckTabBtnActive : ""} ${
                      idx === toolboxPillars.length - 1 ? styles.deckTabSpanLast : ""
                    }`}
                  >
                    <ToolboxTabMiniIcon pillarKey={pillar.key} />
                    <span className="truncate text-xs font-bold text-white">{pillar.tabLabel}</span>
                    {isActive ? (
                      <div className={styles.deckProgressTrack}>
                        <motion.div
                          key={`${pillar.key}-${autoPlay ? "play" : "pause"}`}
                          className={styles.deckProgressBar}
                          initial={{ scaleX: autoPlay ? 0 : 1 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: autoPlay ? AUTOPLAY_MS / 1000 : 0.2, ease: "linear" }}
                        />
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {/* Conteúdo enxuto + Preview visual estilo tela de app */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentPillar.key}
                role="tabpanel"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className={styles.deckStage}
              >
                <div>
                  <ToolboxBrandStrip pillarKey={currentPillar.key} />
                  <h3
                    className="mt-3 text-xl font-extrabold leading-snug sm:text-2xl"
                    style={{ color: currentPillar.titleColor }}
                  >
                    {currentPillar.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-6 text-zinc-200">{currentPillar.subtitle}</p>

                  <ul className="mt-4 space-y-2.5 text-sm text-zinc-200">
                    {currentPillar.bullets.map((bullet) => (
                      <li key={bullet} className="flex items-start gap-2.5">
                        <Check
                          size={15}
                          className="mt-0.5 shrink-0"
                          style={{ color: currentPillar.accent }}
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5 flex flex-wrap items-center gap-4">
                    <Link
                      href={currentPillar.ctaHref}
                      className="inline-flex items-center gap-2 rounded-full bg-[#00ff88] px-5 py-2.5 text-xs font-bold text-black transition hover:opacity-90"
                    >
                      {currentPillar.ctaLabel} <ArrowRight size={14} />
                    </Link>
                    {currentPillar.secondaryHref && currentPillar.secondaryLabel ? (
                      <Link
                        href={currentPillar.secondaryHref}
                        className="text-xs font-semibold text-zinc-300 underline underline-offset-4 hover:text-white"
                      >
                        {currentPillar.secondaryLabel}
                      </Link>
                    ) : null}
                  </div>
                </div>

                <ToolboxAppPreview pillarKey={currentPillar.key} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </PageSection>

      {/* ── 4. DIFERENCIAIS + PLAYER DE VÍDEOS ── */}
      <PageSection id="diferencial" bg="#0d0d0d">
        <GreenPill>{"// Não é bot. É seu clone."}</GreenPill>
        <h2 className="section-heading mt-3">
          Atendimento natural que segura o lead.
        </h2>

        {/* Grid 2x3 super compacto com ícones coloridos */}
        <div className={`${styles.compactTileGrid} mt-6`}>
          {compactDifferentials.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className={styles.compactTile}>
                <span
                  className={styles.compactTileIcon}
                  style={{ background: item.bg, color: item.color }}
                >
                  <Icon size={18} />
                </span>
                <h3 className="mt-3 text-sm font-bold text-white">{item.title}</h3>
                <p className="mt-1 text-xs leading-5 text-zinc-400">{item.text}</p>
              </div>
            );
          })}
        </div>

        {/* Player único de vídeos com 2 abas (sem o bloco repetido Bot vs Clone) */}
        <div className="mt-10 border-t border-white/[0.06] pt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <GreenPill>{"// Assista na prática"}</GreenPill>
              <h3 className="mt-2 text-xl font-bold text-white sm:text-2xl">
                {videoTab === "demo"
                  ? "Clone atendendo ao vivo."
                  : "Por que a atenção está nas conversas."}
              </h3>
            </div>
            <div className={styles.segmentedBar}>
              <button
                type="button"
                onClick={() => setVideoTab("demo")}
                className={`${styles.segmentedBtn} ${
                  videoTab === "demo" ? styles.segmentedBtnActive : ""
                }`}
              >
                <YouTubeBrandIcon size={15} /> Demo ao vivo
              </button>
              <button
                type="button"
                onClick={() => setVideoTab("mercado")}
                className={`${styles.segmentedBtn} ${
                  videoTab === "mercado" ? styles.segmentedBtnActive : ""
                }`}
              >
                <YouTubeBrandIcon size={15} /> O mercado mudou
              </button>
            </div>
          </div>

          <div className="mt-5">
            <div className="video-frame">
              <div className="video-frame-inner">
                <iframe
                  key={videoTab}
                  src={
                    videoTab === "demo"
                      ? "https://www.youtube.com/embed/lE_I0YhhD0I?rel=0&modestbranding=1"
                      : "https://www.youtube.com/embed/LwBEVnjdISM?rel=0&modestbranding=1"
                  }
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  loading="lazy"
                  title={
                    videoTab === "demo"
                      ? "Veja seu clone digital em ação no WhatsApp"
                      : "O mercado mudou — ConnectyHub"
                  }
                  style={{ width: "100%", aspectRatio: "16/9", borderRadius: "12px" }}
                />
              </div>
            </div>
          </div>
        </div>
      </PageSection>

      {/* ── 5. 55 IDIOMAS + AUTOMAÇÕES 24/7 INTEGRADOS EM 1 CARD FULL-WIDTH ──── */}
      <PageSection id="idiomas" bg="#0a0a0a">
        <div className={`${styles.compactOrbit} p-5 md:p-7`}>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Languages size={18} className="text-[#00ff88]" />
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#00ff88]">
                  Atendimento global · Automações 24h
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="display-type text-4xl font-black text-[#00ff88] sm:text-5xl">55</span>
                <span className="text-base font-bold text-white sm:text-lg">
                  idiomas ativos + vendas rodando 24h.
                </span>
              </div>
              <p className="mt-1 text-xs leading-5 text-zinc-300">
                Detecta o idioma na hora, vende em qualquer país e recupera oportunidades automaticamente.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5 lg:max-w-md lg:justify-end">
              {languageSamples.map((lang) => (
                <span
                  key={lang}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-zinc-200"
                >
                  {lang}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-5 lg:grid-cols-4">
            {automations247.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className={styles.compactTileInner}>
                  <span
                    className={styles.compactTileIcon}
                    style={{ background: item.bg, color: item.color }}
                  >
                    <Icon size={17} />
                  </span>
                  <h3 className="mt-2.5 text-xs font-bold text-white sm:text-sm">{item.title}</h3>
                  <p className="mt-1 text-[11px] leading-5 text-zinc-400">{item.text}</p>
                </article>
              );
            })}
          </div>
        </div>
      </PageSection>

      {/* ── 6. DO INICIANTE AO BUSINESS (TOGGLE SOMENTE NO CELULAR + LADO A LADO NO DESKTOP) ── */}
      <PageSection id="para-quem" bg="#0d0d0d">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <GreenPill>{"// Do iniciante ao corporativo"}</GreenPill>
            <h2 className="section-heading mt-3">Comece simples. Escale aqui.</h2>
          </div>
          <div className={`${styles.segmentedBar} ${styles.segmentedBarMobileOnly}`}>
            <button
              type="button"
              onClick={() => setTierTab("starter")}
              className={`${styles.segmentedBtn} ${
                tierTab === "starter" ? styles.segmentedBtnActive : ""
              }`}
            >
              <Rocket size={14} /> Iniciante
            </button>
            <button
              type="button"
              onClick={() => setTierTab("business")}
              className={`${styles.segmentedBtn} ${
                tierTab === "business" ? styles.segmentedBtnCyan : ""
              }`}
            >
              <Building2 size={14} /> Business
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <article
            className={`${styles.tierCardStarter} ${
              tierTab === "starter" ? "block md:block" : "hidden md:block"
            }`}
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00ff88]/35 bg-[#00ff88]/10 px-3 py-1 font-mono text-[10px] uppercase text-[#00ff88]">
              <Rocket size={12} /> Iniciante & Autônomo
            </span>
            <h3 className="mt-3 text-xl font-bold text-white">Seu 1º Clone no ar hoje</h3>
            <ul className="mt-4 space-y-2 text-xs leading-6 text-zinc-200 sm:text-sm">
              {[
                "1 clone no WhatsApp sem programar",
                "Catálogo, agenda e Pix no mesmo painel",
                "7 dias grátis sem cartão para testar tudo",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check size={15} className="mt-0.5 shrink-0 text-[#00ff88]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <a
              href="/iniciar"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#00ff88] px-5 py-2.5 text-xs font-bold text-black transition hover:opacity-90"
            >
              Começar teste grátis <ArrowRight size={14} />
            </a>
          </article>

          <article
            className={`${styles.tierCardBusiness} ${
              tierTab === "business" ? "block md:block" : "hidden md:block"
            }`}
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-400/10 px-3 py-1 font-mono text-[10px] uppercase text-sky-300">
              <Building2 size={12} /> Business & Corporativo
            </span>
            <h3 className="mt-3 text-xl font-bold text-white">Operação completa em escala</h3>
            <ul className="mt-4 space-y-2 text-xs leading-6 text-zinc-200 sm:text-sm">
              {[
                "Múltiplos clones, equipe e WhatsApp Oficial",
                "Redes sociais, Meta Ads, Google Ads e GA4",
                "Estúdio de Voz, IA e projetos sob medida",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check size={15} className="mt-0.5 shrink-0 text-sky-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <a
                href="#planos"
                className="inline-flex items-center gap-2 rounded-full border border-sky-400/45 bg-sky-400/12 px-5 py-2.5 text-xs font-bold text-sky-200 transition hover:bg-sky-400/20"
              >
                Ver Scale & Personalizado <ArrowRight size={14} />
              </a>
              <Link
                href="/solucoes-personalizadas"
                className="text-xs font-semibold text-zinc-300 underline underline-offset-4 hover:text-white"
              >
                Projetos sob medida
              </Link>
            </div>
          </article>
        </div>

        {/* 4 nichos em grid 2x2 compacto */}
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {niches.map((niche) => {
            const Icon = niche.icon;
            return (
              <div
                key={niche.title}
                className="flex items-start gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3.5"
              >
                <Icon size={18} style={{ color: niche.color }} className="mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white sm:text-sm">{niche.title}</div>
                  <div className="mt-0.5 text-[11px] leading-4 text-zinc-400">{niche.note}</div>
                </div>
              </div>
            );
          })}
        </div>
      </PageSection>

      {/* ── 7. COMO FUNCIONA + SOLUÇÕES DEDICADAS (UNIFICADOS E COMPACTOS) ── */}
      <PageSection id="como-funciona" bg="#0a0a0a">
        <GreenPill>{"// Como funciona"}</GreenPill>
        <h2 className="section-heading mt-3">No ar em 3 passos.</h2>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {steps.map((s) => (
            <div
              key={s.n}
              className="flex items-start gap-3.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4 sm:block sm:p-5"
            >
              <span
                className="font-mono text-2xl font-black leading-none sm:text-3xl"
                style={{ color: s.color }}
              >
                {s.n}
              </span>
              <div className="sm:mt-3">
                <h3 className="text-sm font-bold text-white">{s.title}</h3>
                <p className="mt-1 text-xs leading-5 text-zinc-400">{s.text}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Soluções dedicadas logo abaixo, sem abrir seção pesada separada */}
        <div id="solucoes" className="mt-10 border-t border-white/[0.06] pt-8">
          <GreenPill>{"// Soluções dedicadas ConnectyHub"}</GreenPill>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <article className={styles.solutionCardVideo}>
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-teal-300/40 bg-teal-300/15 text-teal-300">
                  <Clapperboard size={20} strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-white sm:text-lg">
                    Publicações nas redes sociais
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-zinc-300">
                    Agende fotos e vídeos, publique em vários perfis e acompanhe o desempenho de cada postagem.
                  </p>
                  <Link
                    href="#planos"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-teal-300 hover:text-teal-200"
                  >
                    Comparar planos <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </article>

            <article className={styles.solutionCardCustom}>
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#00ff88]/40 bg-[#00ff88]/12 text-[#00ff88]">
                  <CodeXml size={20} strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-white sm:text-lg">
                    Desenvolvimento Sob Medida
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-zinc-300">
                    Sua ideia, seu software: SaaS, apps e integrações exclusivas com IA.
                  </p>
                  <Link
                    href="/solucoes-personalizadas"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#00ff88] hover:opacity-90"
                  >
                    Falar sobre projeto <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </article>
          </div>
        </div>
      </PageSection>

      {products.length ? (
        <PageSection id="loja" bg="#0a0a0a">
          <GreenPill>{"// Loja ConnectyHub"}</GreenPill>
          <h2 className="section-heading mt-3">Cursos, métodos e eventos.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">Produtos da ConnectyHub para fazer sua empresa vender mais.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <Link key={product.id} href={storefrontPurchaseHref(product.id)} className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] transition hover:border-white/30">
                {product.image ? <img src={product.image} alt="" className="aspect-video w-full object-cover" loading="lazy" /> : null}
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <h3 className="font-semibold text-white">{product.name}</h3>
                  {product.description ? <p className="line-clamp-3 text-sm leading-6 text-zinc-400">{product.description}</p> : null}
                  <div className="mt-auto flex items-center justify-between pt-3 text-sm">
                    <b className="text-white">{product.price ? product.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "Consultar"}</b>
                    <span className="inline-flex items-center gap-1 text-zinc-300">{product.recurring ? "Assinar" : "Comprar"} <ArrowRight className="h-4 w-4" /></span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </PageSection>
      ) : null}

      {/* ── 8. PLANOS ────────────────────────────────── */}
      <PageSection id="planos" bg="#0d0d0d">
        <GreenPill>{"// Planos"}</GreenPill>
        <h2 className="section-heading mt-3">Planos para iniciar e escalar.</h2>
        <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">
          7 dias grátis para testar. Evolua quando quiser.
        </p>
        <div className="mt-8">
          <PricingPlansGrid />
        </div>
      </PageSection>

      {/* ── 9. FAQ ENXUTO (6 PERGUNTAS DIRETAS) ──────── */}
      <PageSection id="faq" bg="#0a0a0a">
        <GreenPill>{"// FAQ"}</GreenPill>
        <h2 className="section-heading mt-3">Perguntas rápidas.</h2>
        <div className="mx-auto mt-6 max-w-3xl space-y-2">
          {faqs.map(([q, a]) => (
            <FaqItem key={q} question={q} answer={a} />
          ))}
        </div>

        {/* Nota discreta de transparência das integrações e APIs */}
        <div className="mx-auto mt-8 max-w-4xl rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 text-[11px] leading-5 text-zinc-400">
          <strong className="text-zinc-200">Transparência das integrações:</strong> redes sociais
          (YouTube, TikTok, Instagram, Facebook e WhatsApp) dependem de autorização oficial e das
          aprovações vigentes de cada conta. Estúdio de Voz e APIs seguem créditos e contrato da
          conta.{" "}
          <Link href="/dashboard/redes-sociais/contas" className="text-zinc-200 underline">
            Redes sociais
          </Link>{" "}
          ·{" "}
          <Link href="/dashboard/voz" className="text-zinc-200 underline">
            Estúdio de Voz
          </Link>{" "}
        </div>
      </PageSection>

      {/* ── 10. CTA FINAL ─────────────────────────────── */}
      <section className="border-t border-white/5 px-6 py-16 text-center md:py-24 lg:px-16">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-2xl"
        >
          <h2 className="display-type text-[44px] leading-[1.02] text-white sm:text-[68px] lg:text-[88px]">
            <span style={{ color: G }}>Clone-se</span> agora.
          </h2>
          <p className="mt-3 text-sm text-zinc-300 sm:text-base">
            Seu eu digital e toda a caixa de ferramentas prontos hoje.
          </p>
          <div className="mt-6 flex flex-col items-center gap-3">
            <StartCloneButton href="#planos" label="Ativar meu clone agora" eyebrow="Start · 7 dias grátis" />
            <div className={`${styles.heroTrialInline} justify-center`}>
              <span className={styles.heroTrialBadge}>
                <CreditCard size={13} className="text-amber-400" />
                Sem cartão
              </span>
              <span className={styles.heroTrialBadge}>
                <CodeXml size={13} className="text-sky-400" />
                Sem programar
              </span>
              <span className={styles.heroTrialBadge}>
                <Check size={13} className="text-[#00ff88]" />
                Cancele quando quiser
              </span>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── 11. FOOTER ───────────────────────────────── */}
      <footer className="border-t border-white/[0.05] bg-[#0a0a0a] px-6 py-8 pb-16 md:px-12 lg:px-16">
        <nav
          aria-label="Soluções ConnectyHub"
          className="mx-auto mb-6 grid max-w-[1760px] grid-cols-2 gap-x-4 gap-y-3 text-xs text-zinc-300 sm:text-sm md:grid-cols-4"
        >
          {[
            ["/solucoes/agente-ia-whatsapp", "Agentes de IA para WhatsApp"],
            ["/solucoes/automacao-whatsapp", "Automação de atendimento"],
            ["/solucoes/catalogo-whatsapp", "Catálogo e vendas"],
            ["/solucoes/api-whatsapp", "API WhatsApp"],
            ["/dashboard/voz", "Estúdio de Voz AI"],
            ["/solucoes-personalizadas", "Software sob medida"],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="underline underline-offset-4 hover:text-white">
              {label}
            </Link>
          ))}
        </nav>
        <div className="mx-auto flex max-w-[1760px] flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <ConnectyLogo className="h-5 w-[150px]" tone="white" type="full" />
          <div className="flex gap-5 font-mono text-xs text-zinc-400">
            <a href="/termos" className="hover:text-zinc-200">Termos</a>
            <a href="/privacidade" className="hover:text-zinc-200">Privacidade</a>
            <a href="/exclusao-de-dados" className="hover:text-zinc-200">Exclusão de dados</a>
          </div>
          <p className="font-mono text-[11px] text-zinc-500">
            &copy; {new Date().getFullYear()} ConnectyHub
          </p>
        </div>
        <nav
          aria-label="Redes sociais oficiais"
          className="mx-auto mt-5 flex max-w-[1760px] flex-wrap justify-center gap-5 text-xs text-zinc-300"
        >
          {connectyhubSocialProfiles.map((profile) => (
            <a
              key={profile.name}
              href={profile.url}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:text-white"
            >
              {profile.name}
            </a>
          ))}
        </nav>
      </footer>

      {/* ── FLOATING ANIMATED ELIANE WHATSAPP BUTTON (SEM BARRA FIXA TAMPANDO A TELA) ── */}
      <a
        href="/contato/whatsapp"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar com a Eliane no WhatsApp"
        className={styles.elianeFab}
      >
        <span className={styles.elianeAvatarWrap}>
          <span className={styles.elianeVideoCircle}>
            <video
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              poster="/brand/eliane-whatsapp-poster.jpg"
            >
              <source src="/brand/eliane-whatsapp-loop.mp4" type="video/mp4" />
            </video>
          </span>
          <span className={styles.elianeOnlineDot} aria-hidden="true" />
          <span className={styles.elianeWaBadge} aria-hidden="true">
            <WhatsAppBrandIcon size={20} />
          </span>
        </span>
        <span className={styles.elianePill}>Falar com Eliane</span>
      </a>
    </main>
  );
}

/* ── TOOLBOX ICON HELPERS & APP PREVIEWS ─────────── */

function ToolboxTabMiniIcon({ pillarKey }: { pillarKey: ToolboxKey }) {
  if (pillarKey === "canais") return <WhatsAppBrandIcon size={18} className="shrink-0" />;
  if (pillarKey === "vendas") return <ShoppingBag size={17} className="shrink-0 text-[#32BCAD]" />;
  if (pillarKey === "social") return <InstagramBrandIcon size={18} className="shrink-0" />;
  if (pillarKey === "trafego") return <GoogleBrandIcon size={18} className="shrink-0" />;
  return <Mic size={17} className="shrink-0 text-purple-400" />;
}

function ToolboxBrandStrip({ pillarKey }: { pillarKey: ToolboxKey }) {
  if (pillarKey === "canais") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className={styles.heroBrandChip}><WhatsAppBrandIcon size={14} /> WhatsApp</span>
        <span className={styles.heroBrandChip}><InstagramBrandIcon size={14} /> Direct</span>
        <span className={styles.heroBrandChip}><MessengerBrandIcon size={14} /> Messenger</span>
        <span className={styles.heroBrandChip}><FacebookBrandIcon size={14} /> Comentários</span>
      </div>
    );
  }
  if (pillarKey === "vendas") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className={styles.heroBrandChip}><WhatsAppBrandIcon size={14} /> Loja no chat</span>
        <span className={styles.heroBrandChip}><PixBrandIcon size={14} /> Pix & Cartão</span>
        <span className={styles.heroBrandChip}><CalendarDays size={14} className="text-sky-400" /> Agenda</span>
      </div>
    );
  }
  if (pillarKey === "social") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className={styles.heroBrandChip}><InstagramBrandIcon size={14} /> Reels & Stories</span>
        <span className={styles.heroBrandChip}><FacebookBrandIcon size={14} /> Facebook</span>
        <span className={styles.heroBrandChip}><YouTubeBrandIcon size={14} /> YouTube</span>
        <span className={styles.heroBrandChip}><TikTokBrandIcon size={14} /> TikTok</span>
        <span className={styles.heroBrandChip}><WhatsAppBrandIcon size={14} /> Status</span>
      </div>
    );
  }
  if (pillarKey === "trafego") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className={styles.heroBrandChip}><MetaBrandIcon size={14} /> Meta Ads & Pixel</span>
        <span className={styles.heroBrandChip}><GoogleBrandIcon size={14} /> Google Ads · GA4 · SEO</span>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={styles.heroBrandChip}><Mic size={14} className="text-purple-400" /> Estúdio de Voz</span>
      <span className={styles.heroBrandChip}><WhatsAppBrandIcon size={14} /> WhatsApp</span>
      <span className={styles.heroBrandChip}><PlugZap size={14} className="text-[#00ff88]" /> Agentes de IA</span>
    </div>
  );
}

function ToolboxAppPreview({ pillarKey }: { pillarKey: ToolboxKey }) {
  if (pillarKey === "canais") {
    return (
      <div className={styles.previewScreen}>
        <div className={styles.previewScreenHeader}>
          <div className="flex items-center gap-2">
            <WhatsAppBrandIcon size={16} />
            <InstagramBrandIcon size={16} />
            <MessengerBrandIcon size={16} />
            <span className="text-xs font-bold text-white">Caixa Unificada + CRM</span>
          </div>
          <span className="rounded-full bg-[#25D366]/15 px-2 py-0.5 font-mono text-[10px] font-bold text-[#25D366]">
            SCORE 92 · VIP
          </span>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/50 p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <strong className="text-white">Mariana · Clínica</strong>
            <span className="text-[11px] text-zinc-400">Reels → Direct → WhatsApp</span>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full w-[92%] rounded-full bg-gradient-to-r from-[#25D366] to-sky-400" />
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-300">
            <span>Horário sugerido: Qui 14h</span>
            <span className="rounded-full border border-[#00ff88]/35 bg-[#00ff88]/10 px-2 py-0.5 font-mono text-[10px] text-[#00ff88]">
              Assumir 1 clique
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (pillarKey === "vendas") {
    return (
      <div className={styles.previewScreen}>
        <div className={styles.previewScreenHeader}>
          <div className="flex items-center gap-2">
            <PixBrandIcon size={16} />
            <CalendarDays size={16} className="text-sky-400" />
            <span className="text-xs font-bold text-white">Clone Onipresente na Loja</span>
          </div>
          <span className="font-mono text-[10px] text-[#32BCAD]">PIX · CARTÃO</span>
        </div>
        <div className="space-y-2.5">
          <div className="rounded-xl border border-white/10 bg-black/50 p-3 text-xs text-zinc-200">
            “Calculei o frete pro seu CEP. Quer fechar no <strong className="text-[#32BCAD]">Pix</strong> ou{" "}
            <strong className="text-white">Cartão</strong>?”
          </div>
          <div className="grid grid-cols-4 gap-1.5 font-mono text-[11px]">
            {["09:30", "11:00", "14:00", "16:30"].map((slot, i) => (
              <span
                key={slot}
                className={`rounded-lg border py-1.5 text-center ${
                  i === 2
                    ? "border-[#32BCAD] bg-[#32BCAD]/20 font-bold text-[#32BCAD]"
                    : "border-white/10 bg-black/40 text-zinc-300"
                }`}
              >
                {slot}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (pillarKey === "social") {
    return (
      <div className={styles.previewScreen}>
        <div className={styles.previewScreenHeader}>
          <div className="flex items-center gap-1.5">
            <InstagramBrandIcon size={15} />
            <FacebookBrandIcon size={15} />
            <YouTubeBrandIcon size={15} />
            <TikTokBrandIcon size={15} />
            <WhatsAppBrandIcon size={15} />
          </div>
          <span className="font-mono text-[10px] text-pink-300">CORTE AUTO 9:16</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          {[
            { icon: <InstagramBrandIcon size={14} />, name: "Reels & Stories", sub: "60s Stories" },
            { icon: <FacebookBrandIcon size={14} />, name: "Facebook", sub: "90s Reels · 30s" },
            { icon: <YouTubeBrandIcon size={14} />, name: "YouTube", sub: "Original intacto" },
            { icon: <WhatsAppBrandIcon size={14} />, name: "Status & Grupos", sub: "30s Status auto" },
          ].map((dest) => (
            <div
              key={dest.name}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/45 p-2.5"
            >
              {dest.icon}
              <div className="min-w-0">
                <div className="truncate font-bold text-white">{dest.name}</div>
                <div className="truncate font-mono text-[10px] text-zinc-400">{dest.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (pillarKey === "trafego") {
    return (
      <div className={styles.previewScreen}>
        <div className={styles.previewScreenHeader}>
          <div className="flex items-center gap-2">
            <MetaBrandIcon size={16} />
            <GoogleBrandIcon size={16} />
            <span className="text-xs font-bold text-white">Central Meta & Google</span>
          </div>
          <span className="font-mono text-[10px] text-sky-300">VERBA APROVADA</span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          {[
            { icon: <MetaBrandIcon size={15} />, title: "Meta Ads", desc: "Lead Ads + Pixel/CAPI" },
            { icon: <GoogleBrandIcon size={15} />, title: "Google Ads", desc: "Diagnóstico & conversões" },
            { icon: <BarChart3 size={15} className="text-amber-400" />, title: "GA4 Analytics", desc: "Sessões e origem real" },
            { icon: <TrendingUp size={15} className="text-[#00ff88]" />, title: "Search & SEO", desc: "Cliques e indexação" },
          ].map((card) => (
            <div
              key={card.title}
              className="rounded-xl border border-white/10 bg-black/45 p-2.5"
            >
              <div className="flex items-center gap-1.5 font-bold text-white">
                {card.icon}
                <span>{card.title}</span>
              </div>
              <div className="mt-1 text-[10px] text-zinc-400">{card.desc}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.previewScreen}>
      <div className={styles.previewScreenHeader}>
        <div className="flex items-center gap-2">
          <Mic size={16} className="text-purple-400" />
          <WhatsAppBrandIcon size={16} />
          <span className="text-xs font-bold text-white">Estúdio de Voz e Áudio</span>
        </div>
        <span className="font-mono text-[10px] text-purple-300">200 OK</span>
      </div>
      <div className="rounded-xl border border-white/10 bg-black/60 p-3 font-mono text-[11px] leading-5 text-emerald-300">
        {`POST /api/v1/ai · /v1/voice · /v1/provider`}
        <div className="mt-1 text-zinc-400">
          {`{ "wallet": "credits", "voice": "autorizada" }`}
        </div>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
        <div className="rounded-lg border border-purple-400/25 bg-purple-400/10 py-2 text-purple-200">
          Estúdio Voz
        </div>
        <div className="rounded-lg border border-[#25D366]/25 bg-[#25D366]/10 py-2 text-emerald-200">
          API WhatsApp
        </div>
        <div className="rounded-lg border border-sky-400/25 bg-sky-400/10 py-2 text-sky-200">
          API IA/LLM
        </div>
      </div>
    </div>
  );
}

/* ── SHARED COMPONENTS ────────────────────────────── */

function StartCloneButton({
  href,
  label,
  eyebrow,
}: {
  href: string;
  label: string;
  eyebrow: string;
}) {
  function handleClick(event: React.MouseEvent<HTMLAnchorElement>) {
    if (!href.startsWith("#")) return;
    const target = document.getElementById(href.slice(1));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: "smooth", block: "start" });
    window.history.replaceState(null, "", href);
  }

  return (
    <a href={href} onClick={handleClick} className={styles.startButton}>
      <span className={styles.startButtonInner}>
        <span className={styles.startPowerRing} aria-hidden="true">
          <Power size={20} strokeWidth={2.4} />
        </span>
        <span className={styles.startTextBlock}>
          <span className={styles.startEyebrow}>{eyebrow}</span>
          <span className={styles.startLabel}>{label}</span>
        </span>
        <span className={styles.startArrowBadge} aria-hidden="true">
          <ArrowRight size={16} />
        </span>
      </span>
    </a>
  );
}

function Header() {
  return <PublicSiteHeader active="home" fixed />;
}

function PageSection({
  children,
  id,
  bg = "#0a0a0a",
}: {
  children: React.ReactNode;
  id?: string;
  bg?: string;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-20 border-t border-white/5 px-5 py-10 md:px-12 md:py-16 lg:px-16"
      style={{ background: bg }}
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-20px", amount: 0.05 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="mx-auto max-w-[1760px]"
      >
        {children}
      </motion.div>
    </section>
  );
}

function GreenPill({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`green-pill inline-flex w-fit items-center rounded-full border px-3 py-1 font-mono text-[10px] uppercase ${className}`}
      style={{
        borderColor: `${G}38`,
        background: `${G}08`,
        color: G,
      }}
    >
      {children}
    </span>
  );
}

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="faq-new-item">
      <button
        type="button"
        className="faq-new-trigger"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span>{question}</span>
        <motion.div
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.22 }}
          className="flex-shrink-0 text-zinc-400"
        >
          <ChevronDown size={16} />
        </motion.div>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <p className="faq-new-answer">{answer}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CloneScannerCard({ className }: { className?: string }) {
  return (
    <div className={`clone-scanner-card ${className ?? ""}`}>
      <div className="clone-scanner-line" />
      <div className="clone-scanner-line clone-scanner-line-reverse" />
      <div className="clone-orbit" style={{ top: "62px", width: "100px", height: "100px" }} />
      <div className="clone-avatar-wrapper !mt-2 !h-20 !w-20">
        <div className="clone-pulse-ring" />
        <div className="clone-pulse-ring clone-pulse-ring-delay" />
        <div className="clone-avatar !h-16 !w-16">
          <User className="text-[#00ff88]" size={30} />
        </div>
      </div>
      <h4 className="mt-3 text-sm font-bold tracking-wider text-white">
        VOCÊ <span className="text-[#00ff88]">(DIGITAL)</span>
      </h4>
      <p className="mt-0.5 font-mono text-[9px] text-[#00ff88]/60">
        ID: SEU_CLONE_#001 — REDE NEURAL v2.4
      </p>
      <div className="mt-4 w-full space-y-1.5 px-3">
        {[
          {
            label: "Personalidade",
            pct: "94%",
            colorClass: "text-[#00ff88]",
            fillClass: "clone-progress-fill",
          },
          {
            label: "Voz",
            pct: "78%",
            colorClass: "text-[#00f3ff]",
            fillClass: "clone-progress-fill clone-progress-fill-cyan",
          },
          {
            label: "Contexto",
            pct: "100%",
            colorClass: "text-[#00ff88]",
            fillClass: "clone-progress-fill",
          },
        ].map((row) => (
          <div key={row.label} className="clone-progress-row !text-[9px]">
            <span>{row.label}</span>
            <div className="clone-progress-bar !h-1">
              <div className={row.fillClass} style={{ width: row.pct }} />
            </div>
            <span className={row.colorClass}>{row.pct}</span>
          </div>
        ))}
      </div>
      <div className="voice-bars !mt-3 !h-8">
        {[14, 26, 8, 30, 16, 24, 12, 20, 10, 28].map((h, i) => (
          <span
            key={i}
            style={{
              ["--speed" as string]: `${0.3 + i * 0.08}s`,
              ["--max-h" as string]: `${h}px`,
            }}
          />
        ))}
      </div>
      <p className="mt-2 animate-pulse font-mono text-[9px] text-[#00ff88]">
        ● SINTETIZANDO VOZ...
      </p>
    </div>
  );
}
