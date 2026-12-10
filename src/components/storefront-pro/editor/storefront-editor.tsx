"use client";

import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Home,
  LayoutTemplate,
  Loader2,
  Menu as MenuIcon,
  MessageCircle,
  Monitor,
  Palette,
  PanelBottom,
  PanelTop,
  Redo2,
  RotateCcw,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Store,
  Tablet,
  Undo2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { StorefrontProConfig, StorefrontProProduct } from "@/lib/storefront-pro/types";
import type { EditorToPreviewMessage, PreviewToEditorMessage } from "./preview-client";
import { ImageUploadContext } from "./controls";
import {
  CatalogPanel,
  CheckoutPanel,
  CustomPagePanel,
  FloatingPanel,
  FooterPanel,
  HeaderPanel,
  IdentityPanel,
  MenuPanel,
  PagesPanel,
  ProductPanel,
  SectionPanel,
  SectionsPanel,
  sectionTitle,
  type PanelCtx,
  type StoreAgentOption,
} from "./panels";

export type SaveResult = { ok: true; savedAt?: string } | { ok: false; error: string };

type Props = {
  initialConfig: StorefrontProConfig;
  defaultConfig: StorefrontProConfig;
  products: StorefrontProProduct[];
  previewSrc: string;
  onSave: (config: StorefrontProConfig) => Promise<SaveResult>;
  backHref: string;
  backLabel?: string;
  /** Aviso no topo da barra (ex.: o que acontece ao salvar). */
  notice?: ReactNode;
  /** Painel do cliente: envia imagens do computador e devolve o endereço público. */
  uploadImage?: (file: File) => Promise<string>;
  /** Agentes da empresa que podem atender a loja pelo WhatsApp. */
  agents?: StoreAgentOption[];
  /** Painel do cliente: ativar este visual na loja pública (salva junto). */
  publish?: {
    published: boolean;
    storeUrl: string | null;
    onSave: (config: StorefrontProConfig, published: boolean) => Promise<SaveResult>;
  };
};

type Device = "desktop" | "tablet" | "mobile";

const rootPanels: Array<{ id: string; label: string; description: string; icon: typeof Palette; preview?: string }> = [
  { id: "identity", label: "Identidade e cores", description: "Nome, logotipo, cores, fonte e layout", icon: Palette },
  { id: "header", label: "Cabeçalho", description: "Faixa do topo, busca e ícones", icon: PanelTop },
  { id: "menu", label: "Menu", description: "Itens, submenus e banner do menu", icon: MenuIcon },
  { id: "sections", label: "Página inicial", description: "Carrosséis, banners e blocos", icon: Home, preview: "/" },
  { id: "catalog", label: "Página da loja", description: "Filtros, barra lateral e grade", icon: Store, preview: "/loja" },
  { id: "product", label: "Página de produto", description: "O que aparece em cada produto", icon: ShoppingBag, preview: "/produto/p1" },
  { id: "checkout", label: "Carrinho e checkout", description: "Frete grátis, pagamentos e selos", icon: ShoppingCart, preview: "/checkout" },
  { id: "pages", label: "Páginas extras", description: "Sobre nós, políticas, trocas…", icon: FileText },
  { id: "footer", label: "Rodapé", description: "Contatos, redes, links e textos", icon: PanelBottom },
  { id: "floating", label: "WhatsApp e botões", description: "Botão flutuante e atalhos do celular", icon: MessageCircle },
];

const HISTORY_LIMIT = 60;

export function StorefrontEditor({ initialConfig, defaultConfig, products, previewSrc, onSave, backHref, backLabel = "Voltar ao painel", notice, publish, uploadImage, agents }: Props) {
  const productPreview = products[0] ? `/produto/${products[0].id}` : "/produto/p1";
  const [published, setPublished] = useState(publish?.published ?? true);
  const [config, setConfig] = useState(initialConfig);
  const [savedConfig, setSavedConfig] = useState(initialConfig);
  const [past, setPast] = useState<StorefrontProConfig[]>([]);
  const [future, setFuture] = useState<StorefrontProConfig[]>([]);
  const lastPush = useRef(0);
  const [panel, setPanel] = useState<string | null>(null);
  const [device, setDevice] = useState<Device>("desktop");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const iframe = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(0);

  const dirty = useMemo(() => JSON.stringify(config) !== JSON.stringify(savedConfig), [config, savedConfig]);

  const set = useCallback(
    (next: StorefrontProConfig) => {
      const now = Date.now();
      // Digitação seguida vira um passo só no desfazer.
      if (now - lastPush.current > 700) setPast((p) => [...p.slice(-HISTORY_LIMIT + 1), config]);
      lastPush.current = now;
      setFuture([]);
      setConfig(next);
      setStatus(null);
    },
    [config],
  );

  const undo = () => {
    if (!past.length) return;
    setFuture((f) => [config, ...f]);
    setConfig(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    lastPush.current = 0;
  };
  const redo = () => {
    if (!future.length) return;
    setPast((p) => [...p, config]);
    setConfig(future[0]);
    setFuture((f) => f.slice(1));
    lastPush.current = 0;
  };

  // Última página pedida: é reenviada quando a prévia termina de carregar.
  const lastNav = useRef<string | null>(null);
  const post = useCallback((message: EditorToPreviewMessage) => {
    if (message.type === "sp-nav") lastNav.current = message.href;
    iframe.current?.contentWindow?.postMessage(message, window.location.origin);
  }, []);

  // Prévia ao vivo.
  useEffect(() => {
    if (ready) post({ type: "sp-config", config });
  }, [config, ready, post]);

  useEffect(() => {
    if (ready && lastNav.current) post({ type: "sp-nav", href: lastNav.current });
  }, [ready, post]);

  const openPanel = useCallback(
    (id: string | null) => {
      setPanel(id);
      const root = rootPanels.find((p) => p.id === id);
      if (root?.preview) post({ type: "sp-nav", href: root.preview === "/produto/p1" ? productPreview : root.preview });
      if (id?.startsWith("section:") || id === "menu" || id === "header" || id === "identity") post({ type: "sp-nav", href: "/" });
      if (id?.startsWith("custom:")) {
        const page = config.customPages.find((p) => `custom:${p.id}` === id);
        if (page) post({ type: "sp-nav", href: `/pagina/${page.slug}` });
      }
    },
    [post, config.customPages, productPreview],
  );

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== iframe.current?.contentWindow) return;
      const data = event.data as PreviewToEditorMessage | null;
      if (data?.type === "sp-ready") setReady((n) => n + 1);
      if (data?.type === "sp-edit") {
        const target = data.target;
        if (target.startsWith("page:")) setPanel(target.slice(5));
        else setPanel(target);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = async () => {
    setSaving(true);
    setStatus(null);
    const result = await onSave(config).catch((error: unknown) => ({ ok: false as const, error: error instanceof Error ? error.message : "Não foi possível salvar." }));
    setSaving(false);
    if (result.ok) {
      setSavedConfig(config);
      setStatus({ tone: "ok", text: "Alterações salvas." });
    } else {
      setStatus({ tone: "error", text: result.error });
    }
  };

  const togglePublished = async (next: boolean) => {
    if (!publish) return;
    if (next && !window.confirm("Salvar e colocar este visual na sua loja pública agora? Seus clientes passam a ver a nova loja.")) return;
    if (!next && !window.confirm("Voltar a loja pública para o visual anterior? O layout continua salvo aqui.")) return;
    setSaving(true);
    setStatus(null);
    const result = await publish.onSave(config, next).catch((error: unknown) => ({ ok: false as const, error: error instanceof Error ? error.message : "Não foi possível salvar." }));
    setSaving(false);
    if (result.ok) {
      setSavedConfig(config);
      setPublished(next);
      setStatus({ tone: "ok", text: next ? "Salvo e ativado na loja pública." : "A loja pública voltou ao visual anterior." });
    } else {
      setStatus({ tone: "error", text: result.error });
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
      if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        document.getElementById("sp-editor-save")?.click();
      } else if (!typing && e.key.toLowerCase() === "z") {
        e.preventDefault();
        document.getElementById(e.shiftKey ? "sp-editor-redo" : "sp-editor-undo")?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const links = useMemo(
    () => ({
      categories: [...new Set(products.map((p) => p.category))].sort(),
      brands: [...new Set(products.map((p) => p.brand))].sort(),
      products,
      pages: config.customPages,
    }),
    [products, config.customPages],
  );
  const ctx: PanelCtx = { config, set, products, links, open: openPanel, agents: agents ?? null };

  const { title, parent } = panelMeta(panel, config);

  const width = device === "desktop" ? "100%" : device === "tablet" ? "820px" : "390px";

  return (
    <ImageUploadContext.Provider value={uploadImage ?? null}>
    <div className="fixed inset-0 z-[80] flex bg-slate-100 text-slate-800" style={{ fontFamily: "var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif" }}>
      {/* Barra lateral */}
      <aside className="flex w-full max-w-[380px] shrink-0 flex-col border-r border-slate-200 bg-white max-md:max-w-none md:w-[360px] xl:w-[380px]">
        <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2.5">
          <a href={backHref} onClick={(e) => { if (dirty && !window.confirm("Há alterações não salvas. Sair mesmo assim?")) e.preventDefault(); }} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12.5px] font-medium text-slate-600 hover:bg-slate-100" title={backLabel}>
            <ArrowLeft className="size-4" /> <span className="max-sm:hidden">{backLabel}</span>
          </a>
          <div className="ml-auto flex items-center gap-1">
            <button id="sp-editor-undo" type="button" onClick={undo} disabled={!past.length} title="Desfazer (Ctrl+Z)" aria-label="Desfazer" className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"><Undo2 className="size-4" /></button>
            <button id="sp-editor-redo" type="button" onClick={redo} disabled={!future.length} title="Refazer (Ctrl+Shift+Z)" aria-label="Refazer" className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-30"><Redo2 className="size-4" /></button>
            <button
              id="sp-editor-save"
              type="button"
              onClick={save}
              disabled={!dirty || saving}
              className={`ml-1 flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12.5px] font-semibold transition ${dirty ? "bg-sky-600 text-white hover:bg-sky-700" : "bg-slate-100 text-slate-400"}`}
            >
              {saving ? <Loader2 className="size-3.5 animate-spin" /> : !dirty ? <Check className="size-3.5" /> : null}
              {saving ? "Salvando…" : dirty ? "Salvar" : "Salvo"}
            </button>
          </div>
        </div>

        {status && (
          <p className={`border-b px-4 py-2 text-[12px] ${status.tone === "ok" ? "border-emerald-100 bg-emerald-50 text-emerald-700" : "border-rose-100 bg-rose-50 text-rose-700"}`}>{status.text}</p>
        )}

        <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2.5">
          {panel ? (
            <button type="button" onClick={() => openPanel(parent)} aria-label="Voltar" className="grid size-8 shrink-0 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50">
              <ChevronLeft className="size-4" />
            </button>
          ) : (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-sky-50 text-sky-600"><LayoutTemplate className="size-4" /></span>
          )}
          <div className="min-w-0">
            <p className="text-[11px] text-slate-400">{panel ? "Editando" : "Você está editando"}</p>
            <p className="truncate text-[14px] font-semibold text-slate-900">{title}</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {panel ? (
            <div key={panel}><PanelBody panel={panel} ctx={ctx} /></div>
          ) : (
            <>
              {publish && (
                <div className={`m-3 rounded-lg px-3 py-3 text-[12px] leading-5 ring-1 ${published ? "bg-emerald-50 text-emerald-900 ring-emerald-100" : "bg-amber-50 text-amber-900 ring-amber-100"}`}>
                  <p className="font-semibold">{published ? "Loja pública usando este visual" : "Loja pública com o visual anterior"}</p>
                  <p className="mt-0.5 opacity-80">{published ? "Ao salvar, as mudanças aparecem na loja na hora." : "Você escolheu manter o visual anterior. Edite à vontade; os clientes voltam a ver esta loja quando você ativar."}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    {published ? (
                      <button type="button" disabled={saving} onClick={() => togglePublished(false)} className="rounded-md bg-white px-2.5 py-1.5 font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 disabled:opacity-50">Voltar ao visual anterior</button>
                    ) : (
                      <button type="button" id="sp-editor-publish" disabled={saving} onClick={() => togglePublished(true)} className="rounded-md bg-emerald-600 px-2.5 py-1.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">Salvar e ativar na loja</button>
                    )}
                    {publish.storeUrl && <a href={publish.storeUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline underline-offset-2">Ver loja pública</a>}
                  </div>
                </div>
              )}
              {notice && <div className="m-3 rounded-lg bg-amber-50 px-3 py-2.5 text-[12px] leading-5 text-amber-800 ring-1 ring-amber-100">{notice}</div>}
              <ul className="p-2">
                {rootPanels.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => openPanel(p.id)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-slate-50">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500"><p.icon className="size-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13.5px] font-medium text-slate-800">{p.label}</span>
                        <span className="block truncate text-[11.5px] text-slate-400">{p.description}</span>
                      </span>
                      <ChevronRight className="size-4 text-slate-300" />
                    </button>
                  </li>
                ))}
              </ul>
              <div className="border-t border-slate-100 p-3">
                <button
                  type="button"
                  onClick={() => { if (window.confirm("Voltar todo o layout para o modelo padrão? Você ainda pode desfazer antes de salvar.")) set(structuredClone(defaultConfig)); }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-[12px] text-slate-500 hover:bg-slate-50 hover:text-slate-700"
                >
                  <RotateCcw className="size-3.5" /> Restaurar modelo padrão
                </button>
              </div>
            </>
          )}
        </div>
        <p className="border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400 max-md:hidden">Dica: passe o mouse na prévia e clique em “Editar” para ir direto ao ajuste.</p>
      </aside>

      {/* Prévia */}
      <section className="hidden min-w-0 flex-1 flex-col md:flex">
        <div className="flex items-center justify-center gap-3 border-b border-slate-200 bg-white px-4 py-2">
          <div className="flex rounded-lg bg-slate-100 p-0.5">
            {([["desktop", Monitor, "Computador"], ["tablet", Tablet, "Tablet"], ["mobile", Smartphone, "Celular"]] as const).map(([d, Icon, label]) => (
              <button key={d} type="button" onClick={() => setDevice(d)} title={label} aria-label={label} className={`grid h-8 w-10 place-items-center rounded-md transition ${device === d ? "bg-white text-slate-900 shadow-sm" : "text-slate-400 hover:text-slate-700"}`}>
                <Icon className="size-4" />
              </button>
            ))}
          </div>
          <select
            onChange={(e) => { if (e.target.value) post({ type: "sp-nav", href: e.target.value }); e.target.value = ""; }}
            defaultValue=""
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12.5px] text-slate-600 outline-none"
            aria-label="Ir para a página"
          >
            <option value="">Ver página…</option>
            <option value="/">Página inicial</option>
            {config.pages.catalog.enabled && <option value="/loja">Página da loja</option>}
            {products.length > 0 && <option value={productPreview}>Página de produto</option>}
            <option value="/checkout">Checkout</option>
            {config.customPages.filter((p) => p.enabled).map((p) => <option key={p.id} value={`/pagina/${p.slug}`}>{p.title}</option>)}
          </select>
        </div>
        <div className="flex flex-1 justify-center overflow-hidden p-3">
          <div className={`h-full overflow-hidden bg-white shadow-[0_10px_40px_-20px_rgba(15,23,42,0.4)] transition-[width] duration-300 ${device === "desktop" ? "rounded-lg" : "rounded-[22px] ring-8 ring-slate-800"}`} style={{ width, maxWidth: "100%" }}>
            <iframe ref={iframe} src={previewSrc} title="Prévia da loja" className="size-full border-0" />
          </div>
        </div>
      </section>
    </div>
    </ImageUploadContext.Provider>
  );
}

function panelMeta(panel: string | null, config: StorefrontProConfig): { title: string; parent: string | null } {
  if (!panel) return { title: config.storeName || "Minha loja", parent: null };
  if (panel.startsWith("section:")) {
    const section = config.sections.find((s) => s.id === panel.slice(8));
    return { title: section ? sectionTitle(section) : "Bloco", parent: "sections" };
  }
  if (panel.startsWith("custom:")) {
    const page = config.customPages.find((p) => p.id === panel.slice(7));
    return { title: page?.title ?? "Página", parent: "pages" };
  }
  return { title: rootPanels.find((p) => p.id === panel)?.label ?? "Editar", parent: null };
}

function PanelBody({ panel, ctx }: { panel: string; ctx: PanelCtx }) {
  if (panel.startsWith("section:")) return <SectionPanel ctx={ctx} sectionId={panel.slice(8)} />;
  if (panel.startsWith("custom:")) return <CustomPagePanel ctx={ctx} pageId={panel.slice(7)} />;
  switch (panel) {
    case "identity":
      return <IdentityPanel {...ctx} />;
    case "header":
      return <HeaderPanel {...ctx} />;
    case "menu":
      return <MenuPanel {...ctx} />;
    case "sections":
      return <SectionsPanel {...ctx} />;
    case "catalog":
      return <CatalogPanel {...ctx} />;
    case "product":
      return <ProductPanel {...ctx} />;
    case "checkout":
      return <CheckoutPanel {...ctx} />;
    case "pages":
      return <PagesPanel {...ctx} />;
    case "footer":
      return <FooterPanel {...ctx} />;
    case "floating":
      return <FloatingPanel {...ctx} />;
    default:
      return null;
  }
}
