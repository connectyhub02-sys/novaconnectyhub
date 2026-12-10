"use client";

import { ChevronDown, ChevronRight, ChevronUp, Copy, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { slugify } from "@/lib/storefront-pro/normalize";
import type {
  StorefrontProBanner,
  StorefrontProCarouselOptions,
  StorefrontProConfig,
  StorefrontProCustomPage,
  StorefrontProFooterContact,
  StorefrontProMenuItem,
  StorefrontProProduct,
  StorefrontProSection,
  StorefrontProSocial,
} from "@/lib/storefront-pro/types";
import { sectionLabels } from "../storefront-pro";
import {
  ColorField,
  Group,
  IconButton,
  ImageField,
  LinkField,
  ListEditor,
  ProductPicker,
  RangeField,
  Segmented,
  SelectField,
  StringList,
  TextArea,
  TextField,
  Toggle,
  newId,
  type LinkOptions,
} from "./controls";

/** storefrontEnabled: "Atender na loja e nos produtos" ligado no agente (atendimento onipresente). */
export type StoreAgentOption = { id: string; name: string; avatarUrl: string | null; phone: string | null; connected: boolean; storefrontEnabled: boolean };

type Ctx = {
  config: StorefrontProConfig;
  set: (next: StorefrontProConfig) => void;
  products: StorefrontProProduct[];
  links: LinkOptions;
  open: (panel: string) => void;
  /** null na demonstração: o número é digitado. */
  agents: StoreAgentOption[] | null;
};

const colorPresets = [
  { name: "Vermelho", primary: "#e11d2e", heading: "#111827" },
  { name: "Azul", primary: "#2563eb", heading: "#0f172a" },
  { name: "Verde", primary: "#059669", heading: "#052e16" },
  { name: "Laranja", primary: "#ea580c", heading: "#1c1917" },
  { name: "Roxo", primary: "#7c3aed", heading: "#1e1b4b" },
  { name: "Rosa", primary: "#db2777", heading: "#1f1020" },
  { name: "Preto e dourado", primary: "#b8860b", heading: "#0a0a0a" },
  { name: "Grafite", primary: "#111827", heading: "#111827" },
];

/* ---------------- Identidade ---------------- */

export function IdentityPanel({ config, set }: Ctx) {
  const theme = (patch: Partial<StorefrontProConfig["theme"]>) => {
    const primary = patch.primary;
    const old = config.theme.primary;
    set({
      ...config,
      theme: { ...config.theme, ...patch },
      // Faixas que usavam a cor principal acompanham a nova cor.
      topBar: primary && config.topBar.background === old ? { ...config.topBar, background: primary } : config.topBar,
      sections: primary ? config.sections.map((s) => (s.type === "ticker" && s.background === old ? { ...s, background: primary } : s)) : config.sections,
    });
  };
  return (
    <>
      <Group title="Nome e logotipo">
        <TextField label="Nome da loja" value={config.storeName} onChange={(v) => set({ ...config, storeName: v })} maxLength={80} />
        <ImageField label="Imagem do logotipo (opcional)" value={config.logoImage} onChange={(v) => set({ ...config, logoImage: v })} hint="Se colocar uma imagem, ela substitui o logo em texto." />
        {!config.logoImage && (
          <>
            <div className="grid grid-cols-[1fr_72px] gap-2">
              <TextField label="Texto do logo" value={config.logoText} onChange={(v) => set({ ...config, logoText: v })} maxLength={24} />
              <TextField label="Ícone" value={config.logoMark} onChange={(v) => set({ ...config, logoMark: v.slice(0, 2) })} maxLength={2} />
            </div>
            <TextField label="Frase abaixo do logo" value={config.logoSubtitle} onChange={(v) => set({ ...config, logoSubtitle: v })} placeholder="Deixe vazio para não mostrar" maxLength={30} />
          </>
        )}
      </Group>
      <Group title="Cores">
        <div className="grid grid-cols-4 gap-1.5">
          {colorPresets.map((p) => (
            <button key={p.name} type="button" title={p.name} onClick={() => theme({ primary: p.primary, heading: p.heading })} className={`flex flex-col items-center gap-1 rounded-lg border p-1.5 text-[10px] text-slate-500 transition ${config.theme.primary === p.primary ? "border-sky-500 ring-2 ring-sky-500/20" : "border-slate-200 hover:border-slate-300"}`}>
              <span className="flex h-5 w-full overflow-hidden rounded"><span className="flex-1" style={{ background: p.primary }} /><span className="w-2" style={{ background: p.heading }} /></span>
              <span className="truncate">{p.name}</span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <ColorField label="Cor principal" value={config.theme.primary} onChange={(v) => theme({ primary: v })} />
          <ColorField label="Texto dos botões" value={config.theme.primaryText} onChange={(v) => theme({ primaryText: v })} />
          <ColorField label="Títulos" value={config.theme.heading} onChange={(v) => theme({ heading: v })} />
          <ColorField label="Textos" value={config.theme.text} onChange={(v) => theme({ text: v })} />
          <ColorField label="Fundo da loja" value={config.theme.surface} onChange={(v) => theme({ surface: v })} />
          <ColorField label="Fundo da página" value={config.theme.pageBackground} onChange={(v) => theme({ pageBackground: v })} />
        </div>
        <ImageField label="Imagem de fundo da página (opcional)" value={config.theme.pageBackgroundImage} onChange={(v) => theme({ pageBackgroundImage: v })} hint="Aparece nas laterais quando o layout é em caixa." />
      </Group>
      <Group title="Estilo">
        <Segmented label="Layout" value={config.theme.layout} onChange={(v) => theme({ layout: v })} options={[{ value: "boxed", label: "Em caixa" }, { value: "full", label: "Largura total" }]} />
        {config.theme.layout === "boxed" && <RangeField label="Largura da caixa" value={config.theme.containerWidth} min={1024} max={1600} step={8} onChange={(v) => theme({ containerWidth: v })} format={(v) => `${v}px`} />}
        <RangeField label="Arredondamento" value={config.theme.radius} min={0} max={24} onChange={(v) => theme({ radius: v })} format={(v) => `${v}px`} />
        <SelectField label="Fonte" value={config.theme.font} onChange={(v) => theme({ font: v })} options={[{ value: "geist", label: "Moderna" }, { value: "system", label: "Do sistema" }, { value: "serif", label: "Clássica (com serifa)" }]} />
      </Group>
    </>
  );
}

/* ---------------- Cabeçalho ---------------- */

export function HeaderPanel({ config, set, open }: Ctx) {
  const header = (patch: Partial<StorefrontProConfig["header"]>) => set({ ...config, header: { ...config.header, ...patch } });
  const top = (patch: Partial<StorefrontProConfig["topBar"]>) => set({ ...config, topBar: { ...config.topBar, ...patch } });
  return (
    <>
      <Group title="Faixa do topo">
        <Toggle label="Mostrar faixa do topo" checked={config.topBar.enabled} onChange={(v) => top({ enabled: v })} />
        {config.topBar.enabled && (
          <>
            <TextField label="Texto" value={config.topBar.text} onChange={(v) => top({ text: v })} maxLength={160} />
            <div className="grid grid-cols-2 gap-2">
              <ColorField label="Fundo" value={config.topBar.background} onChange={(v) => top({ background: v })} />
              <ColorField label="Texto" value={config.topBar.color} onChange={(v) => top({ color: v })} />
            </div>
          </>
        )}
      </Group>
      <Group title="Itens do cabeçalho">
        <Toggle label="Busca de produtos" checked={config.header.search} onChange={(v) => header({ search: v })} />
        {config.header.search && <TextField label="Texto da busca" value={config.searchPlaceholder} onChange={(v) => set({ ...config, searchPlaceholder: v })} maxLength={80} />}
        <Toggle label="Ícone de conta" checked={config.header.account} onChange={(v) => header({ account: v })} />
        <Toggle label="Ícone de favoritos" checked={config.header.wishlist} onChange={(v) => header({ wishlist: v })} />
        <Toggle label="Carrinho" checked={config.header.cart} onChange={(v) => header({ cart: v })} />
        <Toggle label="“Vistos recentemente” no menu" checked={config.header.recentlyViewed} onChange={(v) => header({ recentlyViewed: v })} />
        <Toggle label="Cabeçalho fixo ao rolar" checked={config.header.sticky} onChange={(v) => header({ sticky: v })} />
      </Group>
      <Group title="Menu">
        <button type="button" onClick={() => open("menu")} className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-[13px] text-slate-700 hover:border-sky-300">
          Editar menu e submenus <ChevronRight className="size-4 text-slate-400" />
        </button>
      </Group>
    </>
  );
}

/* ---------------- Menu ---------------- */

export function MenuPanel({ config, set, links }: Ctx) {
  return (
    <Group title="Itens do menu" description="Arraste com as setas para mudar a ordem. O olho esconde o item sem apagar.">
      <ListEditor<StorefrontProMenuItem>
        items={config.menu}
        onChange={(menu) => set({ ...config, menu })}
        title={(item) => `${item.label}${item.columns?.length ? " ▾" : ""}`}
        create={() => ({ id: newId("m"), label: "Novo item", href: "/loja" })}
        addLabel="Adicionar item ao menu"
        render={(item, update) => (
          <>
            <TextField label="Nome" value={item.label} onChange={(v) => update({ label: v })} maxLength={40} />
            <LinkField value={item.href} onChange={(v) => update({ href: v })} options={links} />
            <div className="space-y-2 rounded-lg bg-slate-50 p-2.5">
              <p className="text-[12px] font-medium text-slate-600">Submenu (colunas)</p>
              <ListEditor
                items={item.columns ?? []}
                onChange={(columns) => update({ columns })}
                title={(c) => c.title}
                create={() => ({ title: "Nova coluna", links: [{ label: "Novo link", href: "/loja" }] })}
                addLabel="Adicionar coluna"
                empty="Sem submenu. Adicione uma coluna para virar um menu suspenso."
                maxItems={5}
                render={(col, updateCol) => (
                  <>
                    <TextField label="Título da coluna" value={col.title} onChange={(v) => updateCol({ title: v })} maxLength={40} />
                    <ListEditor
                      items={col.links}
                      onChange={(l) => updateCol({ links: l })}
                      title={(l) => l.label}
                      create={() => ({ label: "Novo link", href: "/loja" })}
                      addLabel="Adicionar link"
                      maxItems={12}
                      render={(l, updateLink) => (
                        <>
                          <TextField label="Texto" value={l.label} onChange={(v) => updateLink({ label: v })} maxLength={50} />
                          <LinkField value={l.href} onChange={(v) => updateLink({ href: v })} options={links} />
                        </>
                      )}
                    />
                  </>
                )}
              />
              {(item.columns?.length ?? 0) > 0 && (
                <>
                  <Toggle label="Banner dentro do submenu" checked={Boolean(item.promo)} onChange={(v) => update({ promo: v ? { image: "https://images.unsplash.com/photo-1579722821273-0f6c7d44362f?auto=format&fit=crop&w=600&q=70", title: "Confira as ofertas", href: "/ofertas" } : null })} />
                  {item.promo && (
                    <>
                      <ImageField label="Imagem do banner" value={item.promo.image} allowEmpty={false} onChange={(v) => v && update({ promo: { ...item.promo!, image: v } })} />
                      <TextField label="Texto do banner" value={item.promo.title} onChange={(v) => update({ promo: { ...item.promo!, title: v } })} maxLength={60} />
                      <LinkField value={item.promo.href} onChange={(v) => update({ promo: { ...item.promo!, href: v } })} options={links} />
                    </>
                  )}
                </>
              )}
            </div>
          </>
        )}
      />
    </Group>
  );
}

/* ---------------- Página inicial: lista de seções ---------------- */

const newSection: Record<StorefrontProSection["type"], () => StorefrontProSection> = {
  hero: () => ({ id: newId("hero-"), type: "hero", enabled: true, autoplayMs: 6000, transition: "fade", height: { desktop: 520, mobile: 420 }, slides: [{ id: newId("s"), image: "https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=1600&q=70", title: "Novo banner", subtitle: "Escreva uma frase curta aqui.", eyebrow: "Novidade", buttonLabel: "Ver loja", buttonHref: "/loja", align: "left", overlay: 0.45 }] }),
  ticker: () => ({ id: newId("ticker-"), type: "ticker", enabled: true, speedSeconds: 40, background: "#111827", color: "#ffffff", items: ["Frete grátis acima de R$ 199", "Compra 100% segura"] }),
  "category-banners": () => ({ id: newId("banners-"), type: "category-banners", enabled: true, banners: [{ id: newId("b"), image: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=70", title: "CATEGORIA", subtitle: "Descrição curta", buttonLabel: "Comprar", href: "/loja" }] }),
  "featured-with-sidebar": () => ({
    id: newId("destaques-"),
    type: "featured-with-sidebar",
    enabled: true,
    title: "Produtos em destaque",
    tabs: [{ label: "Mais procurados", productIds: [] }],
    carousel: { perView: { mobile: 2, tablet: 3, desktop: 3 }, autoplayMs: 3000, arrows: true, dots: true, loop: true },
    sidebar: { dealTitle: "Oferta do dia", dealProductIds: [], dealAutoplayMs: 4000, topRatedTitle: "Mais bem avaliados", topRatedProductIds: [], verticalBanner: null },
    wideBanner: null,
    gridTitle: "Mais produtos",
    gridProductIds: [],
  }),
  features: () => ({ id: newId("vantagens-"), type: "features", enabled: true, items: [{ icon: "truck", title: "Envio para todo o Brasil", text: "Postagem em até 24h úteis" }, { icon: "shield", title: "Compra protegida", text: "Pagamento 100% seguro" }] }),
  "product-carousel": () => ({ id: newId("carrossel-"), type: "product-carousel", enabled: true, title: "Novo carrossel", productIds: [], carousel: { perView: { mobile: 2, tablet: 3, desktop: 4 }, autoplayMs: 3500, arrows: true, dots: false, loop: true } }),
  testimonials: () => ({ id: newId("depoimentos-"), type: "testimonials", enabled: true, title: "Quem compra, recomenda", autoplayMs: 5000, items: [{ quote: "Escreva aqui o depoimento de um cliente.", name: "Nome do cliente", role: "Cliente", initials: "NC" }] }),
};

export function sectionTitle(section: StorefrontProSection) {
  if ("title" in section && section.title) return `${sectionLabels[section.type]} · ${section.title}`;
  return sectionLabels[section.type];
}

export function SectionsPanel({ config, set, open }: Ctx) {
  const [adding, setAdding] = useState(false);
  const sections = config.sections;
  const setSections = (next: StorefrontProSection[]) => set({ ...config, sections: next });
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= sections.length) return;
    const next = [...sections];
    [next[i], next[j]] = [next[j], next[i]];
    setSections(next);
  };
  return (
    <>
      <Group title="Blocos da página inicial" description="Clique num bloco para editar. O olho esconde o bloco do site sem apagar.">
        <ul className="space-y-1.5">
          {sections.map((s, i) => (
            <li key={s.id} className={`flex items-center gap-0.5 rounded-lg border bg-white py-1 pl-1 pr-1 ${s.enabled ? "border-slate-200" : "border-dashed border-slate-200 opacity-60"}`}>
              <button type="button" onClick={() => open(`section:${s.id}`)} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] text-slate-700 hover:bg-slate-50">
                <span className={`truncate ${s.enabled ? "" : "line-through decoration-slate-300"}`}>{sectionTitle(s)}</span>
                <ChevronRight className="ml-auto size-3.5 shrink-0 text-slate-300" />
              </button>
              <IconButton label={s.enabled ? "Ocultar do site" : "Mostrar no site"} onClick={() => setSections(sections.map((x) => (x.id === s.id ? { ...x, enabled: !x.enabled } : x)))}>
                {s.enabled ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
              </IconButton>
              <IconButton label="Subir" onClick={() => move(i, -1)}><ChevronUp className="size-3.5" /></IconButton>
              <IconButton label="Descer" onClick={() => move(i, 1)}><ChevronDown className="size-3.5" /></IconButton>
              <IconButton label="Duplicar" onClick={() => setSections([...sections.slice(0, i + 1), { ...structuredClone(s), id: newId(`${s.type}-`) }, ...sections.slice(i + 1)])}><Copy className="size-3.5" /></IconButton>
              <IconButton label="Excluir" onClick={() => { if (window.confirm(`Excluir o bloco "${sectionTitle(s)}"? Para só esconder, use o olho.`)) setSections(sections.filter((x) => x.id !== s.id)); }}><Trash2 className="size-3.5" /></IconButton>
            </li>
          ))}
        </ul>
        {adding ? (
          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-50 p-2">
            {(Object.keys(newSection) as StorefrontProSection["type"][]).map((type) => (
              <button key={type} type="button" onClick={() => { const s = newSection[type](); setSections([...sections, s]); setAdding(false); open(`section:${s.id}`); }} className="rounded-md border border-slate-200 bg-white px-2 py-2 text-left text-[12px] text-slate-700 hover:border-sky-400">
                {sectionLabels[type]}
              </button>
            ))}
            <button type="button" onClick={() => setAdding(false)} className="col-span-2 py-1 text-[12px] text-slate-500">Cancelar</button>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2 text-[12px] font-medium text-slate-500 hover:border-sky-400 hover:text-sky-600">
            <Plus className="size-3.5" /> Adicionar bloco
          </button>
        )}
      </Group>
    </>
  );
}

/* ---------------- Editor de cada seção ---------------- */

function CarouselFields({ value, onChange }: { value: StorefrontProCarouselOptions; onChange: (v: StorefrontProCarouselOptions) => void }) {
  return (
    <>
      <div className="grid grid-cols-3 gap-2">
        {(["desktop", "tablet", "mobile"] as const).map((k) => (
          <SelectField
            key={k}
            label={k === "desktop" ? "Computador" : k === "tablet" ? "Tablet" : "Celular"}
            value={String(value.perView[k])}
            onChange={(v) => onChange({ ...value, perView: { ...value.perView, [k]: Number(v) } })}
            options={["1", "2", "3", "4", "5", "6"].map((n) => ({ value: n, label: `${n} por vez` }))}
          />
        ))}
      </div>
      <RangeField label="Troca automática" value={value.autoplayMs} min={0} max={10000} step={500} onChange={(v) => onChange({ ...value, autoplayMs: v })} format={(v) => (v ? `a cada ${(v / 1000).toLocaleString("pt-BR")}s` : "desligada")} />
      <Toggle label="Setas" checked={value.arrows} onChange={(v) => onChange({ ...value, arrows: v })} />
      <Toggle label="Bolinhas" checked={value.dots} onChange={(v) => onChange({ ...value, dots: v })} />
      <Toggle label="Voltar ao início no fim" checked={value.loop} onChange={(v) => onChange({ ...value, loop: v })} />
    </>
  );
}

function BannerFields({ banner, update, links }: { banner: StorefrontProBanner; update: (patch: Partial<StorefrontProBanner>) => void; links: LinkOptions }) {
  return (
    <>
      <ImageField label="Imagem" value={banner.image} allowEmpty={false} onChange={(v) => v && update({ image: v })} />
      <TextField label="Título" value={banner.title} onChange={(v) => update({ title: v })} maxLength={60} />
      <TextField label="Subtítulo" value={banner.subtitle ?? ""} onChange={(v) => update({ subtitle: v })} maxLength={90} />
      <TextField label="Texto do botão" value={banner.buttonLabel ?? ""} onChange={(v) => update({ buttonLabel: v })} placeholder="Vazio = sem botão" maxLength={30} />
      <LinkField value={banner.href} onChange={(v) => update({ href: v })} options={links} />
    </>
  );
}

function OptionalBanner({ label, banner, onChange, links }: { label: string; banner: StorefrontProBanner | null; onChange: (b: StorefrontProBanner | null) => void; links: LinkOptions }) {
  return (
    <div className="space-y-3 rounded-lg bg-slate-50 p-2.5">
      <Toggle label={label} checked={Boolean(banner && !banner.hidden)} onChange={(v) => onChange(v ? { ...(banner ?? { id: newId("b"), image: "https://images.unsplash.com/photo-1593079831268-3381b0db4a77?auto=format&fit=crop&w=1400&q=70", title: "Novo banner", subtitle: "", buttonLabel: "Ver mais", href: "/loja" }), hidden: false } : banner ? { ...banner, hidden: true } : null)} />
      {banner && !banner.hidden && <BannerFields banner={banner} update={(patch) => onChange({ ...banner, ...patch })} links={links} />}
    </div>
  );
}

export function SectionPanel({ ctx, sectionId }: { ctx: Ctx; sectionId: string }) {
  const { config, set, products, links } = ctx;
  const section = config.sections.find((s) => s.id === sectionId);
  if (!section) return <p className="p-4 text-[13px] text-slate-500">Este bloco foi excluído.</p>;
  const update = (next: StorefrontProSection) => set({ ...config, sections: config.sections.map((s) => (s.id === sectionId ? next : s)) });

  const visibility = <Toggle label="Mostrar este bloco no site" checked={section.enabled} onChange={(v) => update({ ...section, enabled: v })} />;

  switch (section.type) {
    case "hero":
      return (
        <>
          <Group title="Geral">
            {visibility}
            <RangeField label="Tempo de cada slide" value={section.autoplayMs} min={0} max={15000} step={500} onChange={(v) => update({ ...section, autoplayMs: v })} format={(v) => (v ? `${(v / 1000).toLocaleString("pt-BR")}s` : "sem troca automática")} />
            <RangeField label="Altura no computador" value={section.height.desktop} min={280} max={800} step={10} onChange={(v) => update({ ...section, height: { ...section.height, desktop: v } })} format={(v) => `${v}px`} />
            <RangeField label="Altura no celular" value={section.height.mobile} min={240} max={700} step={10} onChange={(v) => update({ ...section, height: { ...section.height, mobile: v } })} format={(v) => `${v}px`} />
          </Group>
          <Group title="Slides">
            <ListEditor
              items={section.slides}
              onChange={(slides) => update({ ...section, slides })}
              title={(s) => s.title}
              duplicable
              maxItems={10}
              create={() => ({ id: newId("s"), image: "https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1600&q=70", eyebrow: "", title: "Novo slide", subtitle: "", buttonLabel: "Ver loja", buttonHref: "/loja", align: "left" as const, overlay: 0.45 })}
              addLabel="Adicionar slide"
              render={(slide, u) => (
                <>
                  <ImageField label="Imagem (computador)" value={slide.image} allowEmpty={false} onChange={(v) => v && u({ image: v })} hint="Tamanho ideal: 1600 × 600 px." />
                  <ImageField label="Imagem para celular (opcional)" value={slide.mobileImage} onChange={(v) => u({ mobileImage: v })} hint="Tamanho ideal: 800 × 1000 px." />
                  <TextField label="Etiqueta acima do título" value={slide.eyebrow ?? ""} onChange={(v) => u({ eyebrow: v })} maxLength={40} />
                  <TextField label="Título" value={slide.title} onChange={(v) => u({ title: v })} maxLength={80} />
                  <TextArea label="Subtítulo" value={slide.subtitle ?? ""} onChange={(v) => u({ subtitle: v })} rows={2} maxLength={160} />
                  <TextField label="Texto do botão" value={slide.buttonLabel ?? ""} onChange={(v) => u({ buttonLabel: v })} placeholder="Vazio = sem botão" maxLength={30} />
                  <LinkField value={slide.buttonHref ?? "/loja"} onChange={(v) => u({ buttonHref: v })} options={links} />
                  <Segmented label="Posição do texto" value={slide.align} onChange={(v) => u({ align: v })} options={[{ value: "left", label: "Esquerda" }, { value: "center", label: "Centro" }, { value: "right", label: "Direita" }]} />
                  <RangeField label="Escurecer a imagem" value={Math.round(slide.overlay * 100)} min={0} max={80} step={5} onChange={(v) => u({ overlay: v / 100 })} format={(v) => `${v}%`} />
                </>
              )}
            />
          </Group>
        </>
      );
    case "ticker":
      return (
        <Group title="Faixa de avisos">
          {visibility}
          <StringList label="Mensagens" items={section.items} onChange={(items) => update({ ...section, items })} addLabel="Adicionar mensagem" placeholder="Ex.: Frete grátis acima de R$ 199" />
          <RangeField label="Velocidade (uma volta completa)" value={section.speedSeconds} min={10} max={120} step={5} onChange={(v) => update({ ...section, speedSeconds: v })} format={(v) => `${v}s`} />
          <div className="grid grid-cols-2 gap-2">
            <ColorField label="Fundo" value={section.background} onChange={(v) => update({ ...section, background: v })} />
            <ColorField label="Texto" value={section.color} onChange={(v) => update({ ...section, color: v })} />
          </div>
        </Group>
      );
    case "category-banners":
      return (
        <Group title="Banners de categoria">
          {visibility}
          <ListEditor
            items={section.banners}
            onChange={(banners) => update({ ...section, banners })}
            title={(b) => b.title}
            duplicable
            maxItems={4}
            create={() => ({ id: newId("b"), image: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=900&q=70", title: "NOVA CATEGORIA", subtitle: "", buttonLabel: "Comprar", href: "/loja" })}
            addLabel="Adicionar banner"
            render={(b, u) => <BannerFields banner={b} update={u} links={links} />}
          />
        </Group>
      );
    case "featured-with-sidebar":
      return (
        <>
          <Group title="Geral">
            {visibility}
            <TextField label="Título" value={section.title} onChange={(v) => update({ ...section, title: v })} maxLength={60} />
          </Group>
          <Group title="Abas de produtos">
            <ListEditor
              items={section.tabs}
              onChange={(tabs) => update({ ...section, tabs })}
              title={(t) => `${t.label} (${t.productIds.length})`}
              hideable={false}
              maxItems={6}
              minItems={1}
              create={() => ({ label: "Nova aba", productIds: [] })}
              addLabel="Adicionar aba"
              render={(t, u) => (
                <>
                  <TextField label="Nome da aba" value={t.label} onChange={(v) => u({ label: v })} maxLength={30} />
                  <ProductPicker label="Produtos" value={t.productIds} onChange={(v) => u({ productIds: v })} products={products} />
                </>
              )}
            />
            <CarouselFields value={section.carousel} onChange={(carousel) => update({ ...section, carousel })} />
          </Group>
          <Group title="Coluna lateral">
            <TextField label="Título da oferta do dia" value={section.sidebar.dealTitle} onChange={(v) => update({ ...section, sidebar: { ...section.sidebar, dealTitle: v } })} />
            <ProductPicker label="Produtos da oferta do dia" value={section.sidebar.dealProductIds} onChange={(v) => update({ ...section, sidebar: { ...section.sidebar, dealProductIds: v } })} products={products} hint="Produtos com data de fim de oferta mostram a contagem regressiva." />
            <TextField label="Título da lista lateral" value={section.sidebar.topRatedTitle} onChange={(v) => update({ ...section, sidebar: { ...section.sidebar, topRatedTitle: v } })} />
            <ProductPicker label="Produtos da lista lateral" value={section.sidebar.topRatedProductIds} onChange={(v) => update({ ...section, sidebar: { ...section.sidebar, topRatedProductIds: v } })} products={products} />
            <OptionalBanner label="Banner vertical" banner={section.sidebar.verticalBanner} onChange={(b) => update({ ...section, sidebar: { ...section.sidebar, verticalBanner: b } })} links={links} />
          </Group>
          <Group title="Abaixo dos destaques">
            <OptionalBanner label="Banner largo" banner={section.wideBanner} onChange={(b) => update({ ...section, wideBanner: b })} links={links} />
            <TextField label="Título da grade" value={section.gridTitle} onChange={(v) => update({ ...section, gridTitle: v })} />
            <ProductPicker label="Produtos da grade" value={section.gridProductIds} onChange={(v) => update({ ...section, gridProductIds: v })} products={products} hint="Sem produtos, a grade não aparece." />
          </Group>
        </>
      );
    case "features":
      return (
        <Group title="Vantagens">
          {visibility}
          <ListEditor
            items={section.items}
            onChange={(items) => update({ ...section, items })}
            title={(i) => i.title}
            maxItems={6}
            create={() => ({ icon: "chat" as const, title: "Nova vantagem", text: "Descrição curta" })}
            addLabel="Adicionar vantagem"
            render={(item, u) => (
              <>
                <SelectField label="Ícone" value={item.icon} onChange={(v) => u({ icon: v })} options={[{ value: "truck", label: "Caminhão (entrega)" }, { value: "refresh", label: "Setas (troca)" }, { value: "map", label: "Mapa (rastreio)" }, { value: "shield", label: "Escudo (segurança)" }, { value: "card", label: "Cartão (pagamento)" }, { value: "chat", label: "Conversa (atendimento)" }]} />
                <TextField label="Título" value={item.title} onChange={(v) => u({ title: v })} maxLength={50} />
                <TextField label="Texto" value={item.text} onChange={(v) => u({ text: v })} maxLength={80} />
              </>
            )}
          />
        </Group>
      );
    case "product-carousel":
      return (
        <Group title="Carrossel de produtos">
          {visibility}
          <TextField label="Título" value={section.title} onChange={(v) => update({ ...section, title: v })} maxLength={60} />
          <ProductPicker label="Produtos" value={section.productIds} onChange={(v) => update({ ...section, productIds: v })} products={products} />
          <CarouselFields value={section.carousel} onChange={(carousel) => update({ ...section, carousel })} />
        </Group>
      );
    case "testimonials":
      return (
        <Group title="Depoimentos">
          {visibility}
          <TextField label="Título" value={section.title} onChange={(v) => update({ ...section, title: v })} maxLength={60} />
          <RangeField label="Troca automática" value={section.autoplayMs} min={0} max={15000} step={500} onChange={(v) => update({ ...section, autoplayMs: v })} format={(v) => (v ? `a cada ${(v / 1000).toLocaleString("pt-BR")}s` : "desligada")} />
          <ListEditor
            items={section.items}
            onChange={(items) => update({ ...section, items })}
            title={(i) => i.name}
            maxItems={12}
            create={() => ({ quote: "Escreva aqui o depoimento.", name: "Nome do cliente", role: "Cliente", initials: "NC" })}
            addLabel="Adicionar depoimento"
            render={(item, u) => (
              <>
                <TextArea label="Depoimento" value={item.quote} onChange={(v) => u({ quote: v })} rows={3} maxLength={300} />
                <TextField label="Nome" value={item.name} onChange={(v) => u({ name: v, initials: v.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") })} maxLength={40} />
                <TextField label="Descrição" value={item.role} onChange={(v) => u({ role: v })} maxLength={40} />
              </>
            )}
          />
        </Group>
      );
  }
}

/* ---------------- Páginas da loja ---------------- */

export function CatalogPanel({ config, set }: Ctx) {
  const c = config.pages.catalog;
  const upd = (patch: Partial<typeof c>) => set({ ...config, pages: { ...config.pages, catalog: { ...c, ...patch } } });
  const f = (patch: Partial<typeof c.filters>) => upd({ filters: { ...c.filters, ...patch } });
  return (
    <>
      <Group title="Página da loja">
        <Toggle label="Página da loja ativa" checked={c.enabled} onChange={(v) => upd({ enabled: v })} hint="Desligada, a lista com filtros sai do site e do menu inferior do celular." />
        <TextField label="Título" value={c.title} onChange={(v) => upd({ title: v })} maxLength={40} />
        <ImageField label="Imagem do topo" value={c.bannerImage} onChange={(v) => upd({ bannerImage: v })} hint="Sem imagem, o topo fica com fundo escuro liso." />
        <Toggle label="Atalhos de categoria abaixo do topo" checked={c.quickCategories} onChange={(v) => upd({ quickCategories: v })} />
        <SelectField label="Produtos por página" value={String(c.pageSize)} onChange={(v) => upd({ pageSize: Number(v) })} options={["6", "8", "9", "12", "16", "20", "24"].map((n) => ({ value: n, label: n }))} />
      </Group>
      <Group title="Barra lateral de filtros">
        <Segmented label="Posição" value={c.sidebar} onChange={(v) => upd({ sidebar: v })} options={[{ value: "left", label: "Esquerda" }, { value: "right", label: "Direita" }, { value: "none", label: "Sem barra" }]} />
        {c.sidebar !== "none" && (
          <>
            <Toggle label="Buscar na lista" checked={c.filters.search} onChange={(v) => f({ search: v })} />
            <Toggle label="Categorias" checked={c.filters.categories} onChange={(v) => f({ categories: v })} />
            <Toggle label="Faixa de preço" checked={c.filters.price} onChange={(v) => f({ price: v })} />
            <Toggle label="Marcas" checked={c.filters.brands} onChange={(v) => f({ brands: v })} />
            <Toggle label="Avaliação" checked={c.filters.rating} onChange={(v) => f({ rating: v })} />
            <Toggle label="Só em promoção" checked={c.filters.sale} onChange={(v) => f({ sale: v })} />
          </>
        )}
      </Group>
    </>
  );
}

export function ProductPanel({ config, set }: Ctx) {
  const p = config.pages.product;
  const upd = (patch: Partial<typeof p>) => set({ ...config, pages: { ...config.pages, product: { ...p, ...patch } } });
  return (
    <>
      <Group title="Preço e compra">
        <Toggle label="Parcelamento (10x sem juros)" checked={p.installments} onChange={(v) => upd({ installments: v })} />
        <Toggle label="Preço no Pix" checked={p.pixPrice} onChange={(v) => upd({ pixPrice: v })} />
        <Toggle label="Contagem regressiva da oferta" checked={p.countdown} onChange={(v) => upd({ countdown: v })} />
        <Toggle label="Opções (sabor, tamanho…)" checked={p.variants} onChange={(v) => upd({ variants: v })} />
        <Toggle label="Aviso “Restam poucas unidades”" checked={p.stockAlert} onChange={(v) => upd({ stockAlert: v })} />
        <Toggle label="Botão de dúvidas no WhatsApp" checked={p.whatsappButton} onChange={(v) => upd({ whatsappButton: v })} />
        <Toggle label="Cálculo de frete" checked={p.shipping} onChange={(v) => upd({ shipping: v })} />
        <Toggle label="Selos de confiança" checked={p.trustBadges} onChange={(v) => upd({ trustBadges: v })} />
        <Toggle label="Barra fixa de compra ao rolar" checked={p.stickyBar} onChange={(v) => upd({ stickyBar: v })} />
      </Group>
      <Group title="Blocos abaixo do produto">
        <Toggle label="Compre junto" checked={p.buyTogether} onChange={(v) => upd({ buyTogether: v })} />
        {p.buyTogether && <TextField label="Título do compre junto" value={p.buyTogetherTitle} onChange={(v) => upd({ buyTogetherTitle: v })} maxLength={60} />}
        <Toggle label="Abas (descrição, tabela, avaliações)" checked={p.tabs} onChange={(v) => upd({ tabs: v })} />
        {p.tabs && <Toggle label="Aba de avaliações" checked={p.reviews} onChange={(v) => upd({ reviews: v })} />}
        <Toggle label="Produtos relacionados" checked={p.related} onChange={(v) => upd({ related: v })} />
        {p.related && <TextField label="Título dos relacionados" value={p.relatedTitle} onChange={(v) => upd({ relatedTitle: v })} maxLength={60} />}
      </Group>
    </>
  );
}

export function CheckoutPanel({ config, set }: Ctx) {
  const c = config.pages.checkout;
  const upd = (patch: Partial<typeof c>) => set({ ...config, pages: { ...config.pages, checkout: { ...c, ...patch } } });
  const cart = config.pages.cart;
  const updCart = (patch: Partial<typeof cart>) => set({ ...config, pages: { ...config.pages, cart: { ...cart, ...patch } } });
  const enabledMethods = [c.pix, c.card, c.boleto].filter(Boolean).length;
  return (
    <>
      <Group title="Carrinho lateral">
        <Toggle label="Barra de frete grátis" checked={cart.freeShippingBar} onChange={(v) => updCart({ freeShippingBar: v })} />
        {cart.freeShippingBar && (
          <TextField
            label="Frete grátis a partir de (R$)"
            value={(config.freeShippingCents / 100).toString()}
            onChange={(v) => {
              const n = Number(v.replace(",", "."));
              if (Number.isFinite(n) && n >= 0) set({ ...config, freeShippingCents: Math.round(n * 100) });
            }}
          />
        )}
        <TextArea label="Aviso abaixo do subtotal" value={cart.note} onChange={(v) => updCart({ note: v })} rows={2} maxLength={200} />
      </Group>
      <Group title="Formas de pagamento mostradas" description="Isto muda só a aparência. As formas que a loja realmente aceita continuam nas configurações de pagamento do catálogo.">
        <Toggle label="Pix" checked={c.pix} onChange={(v) => (v || enabledMethods > 1) && upd({ pix: v })} />
        {c.pix && <RangeField label="Desconto no Pix" value={c.pixDiscountPercent} min={0} max={20} onChange={(v) => upd({ pixDiscountPercent: v })} format={(v) => `${v}%`} />}
        <Toggle label="Cartão" checked={c.card} onChange={(v) => (v || enabledMethods > 1) && upd({ card: v })} />
        <Toggle label="Boleto" checked={c.boleto} onChange={(v) => (v || enabledMethods > 1) && upd({ boleto: v })} />
      </Group>
      <Group title="Elementos do checkout">
        <Toggle label="Campo de cupom" checked={c.coupon} onChange={(v) => upd({ coupon: v })} />
        <Toggle label="Oferta extra antes do pagamento" checked={c.orderBump} onChange={(v) => upd({ orderBump: v })} />
        <Toggle label="Selos de confiança" checked={c.trustBadges} onChange={(v) => upd({ trustBadges: v })} />
        <Toggle label="Depoimento ao lado do resumo" checked={c.testimonial} onChange={(v) => upd({ testimonial: v })} />
      </Group>
    </>
  );
}

/* ---------------- Páginas extras ---------------- */

export function PagesPanel({ config, set, open }: Ctx) {
  const pages = config.customPages;
  const add = () => {
    const base = "nova-pagina";
    let slug = base;
    let n = 2;
    while (pages.some((p) => p.slug === slug)) slug = `${base}-${n++}`;
    const page: StorefrontProCustomPage = { id: newId("pg"), slug, title: "Nova página", content: "Escreva aqui o conteúdo da página.", enabled: true };
    set({ ...config, customPages: [...pages, page] });
    open(`custom:${page.id}`);
  };
  return (
    <Group title="Páginas extras" description="Sobre nós, políticas, trocas… Depois coloque o link no menu ou no rodapé.">
      <ul className="space-y-1.5">
        {pages.map((p) => (
          <li key={p.id} className={`flex items-center gap-0.5 rounded-lg border bg-white py-1 pl-1 pr-1 ${p.enabled ? "border-slate-200" : "border-dashed border-slate-200 opacity-60"}`}>
            <button type="button" onClick={() => open(`custom:${p.id}`)} className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] text-slate-700 hover:bg-slate-50">
              <span className="truncate">{p.title}</span>
              <span className="truncate text-[11px] text-slate-400">/{p.slug}</span>
              <ChevronRight className="ml-auto size-3.5 shrink-0 text-slate-300" />
            </button>
            <IconButton label={p.enabled ? "Ocultar do site" : "Mostrar no site"} onClick={() => set({ ...config, customPages: pages.map((x) => (x.id === p.id ? { ...x, enabled: !x.enabled } : x)) })}>
              {p.enabled ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
            </IconButton>
            <IconButton label="Excluir" onClick={() => { if (window.confirm(`Excluir a página "${p.title}"?`)) set({ ...config, customPages: pages.filter((x) => x.id !== p.id) }); }}><Trash2 className="size-3.5" /></IconButton>
          </li>
        ))}
      </ul>
      <button type="button" onClick={add} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 py-2 text-[12px] font-medium text-slate-500 hover:border-sky-400 hover:text-sky-600">
        <Plus className="size-3.5" /> Nova página
      </button>
    </Group>
  );
}

export function CustomPagePanel({ ctx, pageId }: { ctx: Ctx; pageId: string }) {
  const { config, set } = ctx;
  const page = config.customPages.find((p) => p.id === pageId);
  if (!page) return <p className="p-4 text-[13px] text-slate-500">Esta página foi excluída.</p>;
  const upd = (patch: Partial<StorefrontProCustomPage>) => set({ ...config, customPages: config.customPages.map((p) => (p.id === pageId ? { ...p, ...patch } : p)) });
  const slugTaken = (slug: string) => config.customPages.some((p) => p.id !== pageId && p.slug === slug);
  return (
    <Group title="Página">
      <Toggle label="Página visível no site" checked={page.enabled} onChange={(v) => upd({ enabled: v })} />
      <TextField label="Título" value={page.title} onChange={(v) => upd({ title: v })} maxLength={80} />
      <TextField
        label="Endereço"
        value={page.slug}
        onChange={(v) => {
          const slug = slugify(v) || page.slug;
          if (!slugTaken(slug)) upd({ slug });
        }}
        hint={`Link da página: /pagina/${page.slug}. Se mudar, atualize os links do menu e do rodapé.`}
      />
      <TextArea
        label="Conteúdo"
        value={page.content}
        onChange={(v) => upd({ content: v })}
        rows={14}
        maxLength={12000}
        hint="Linha começando com ## vira subtítulo. Linha começando com - vira tópico."
      />
    </Group>
  );
}

/* ---------------- Rodapé ---------------- */

const contactTypes: Array<{ value: StorefrontProFooterContact["type"]; label: string }> = [
  { value: "whatsapp", label: "WhatsApp" },
  { value: "phone", label: "Telefone" },
  { value: "email", label: "E-mail" },
  { value: "address", label: "Endereço" },
  { value: "hours", label: "Horário" },
  { value: "text", label: "Outro texto" },
];

const networks: Array<{ value: StorefrontProSocial["network"]; label: string }> = [
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "tiktok", label: "TikTok" },
  { value: "youtube", label: "YouTube" },
  { value: "x", label: "X (Twitter)" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "pinterest", label: "Pinterest" },
];

export function FooterPanel({ config, set, links }: Ctx) {
  const f = config.footer;
  const upd = (patch: Partial<typeof f>) => set({ ...config, footer: { ...f, ...patch } });
  return (
    <>
      <Group title="Geral">
        <Toggle label="Mostrar rodapé" checked={f.enabled} onChange={(v) => upd({ enabled: v })} />
        <ColorField label="Cor de fundo" value={f.background} onChange={(v) => upd({ background: v })} />
      </Group>
      {f.enabled && (
        <>
          <Group title="Sobre a loja">
            <Toggle label="Mostrar logotipo" checked={f.showLogo} onChange={(v) => upd({ showLogo: v })} />
            <TextArea label="Texto sobre a loja" value={f.about} onChange={(v) => upd({ about: v })} rows={3} maxLength={400} hint="Deixe vazio para não mostrar." />
          </Group>
          <Group title="Cadastro para ofertas">
            <Toggle label="Mostrar campo de e-mail" checked={f.newsletter.enabled} onChange={(v) => upd({ newsletter: { ...f.newsletter, enabled: v } })} />
            {f.newsletter.enabled && (
              <>
                <TextField label="Título" value={f.newsletter.title} onChange={(v) => upd({ newsletter: { ...f.newsletter, title: v } })} maxLength={60} />
                <TextField label="Texto dentro do campo" value={f.newsletter.placeholder} onChange={(v) => upd({ newsletter: { ...f.newsletter, placeholder: v } })} maxLength={50} />
                <TextField label="Texto do botão" value={f.newsletter.buttonLabel} onChange={(v) => upd({ newsletter: { ...f.newsletter, buttonLabel: v } })} maxLength={20} />
              </>
            )}
          </Group>
          <Group title="Contatos" description="Mostre só o que quiser. Contato vazio ou oculto não aparece.">
            <TextField label="Título da coluna" value={f.contactsTitle} onChange={(v) => upd({ contactsTitle: v })} maxLength={40} />
            <ListEditor<StorefrontProFooterContact>
              items={f.contacts}
              onChange={(contacts) => upd({ contacts })}
              title={(c) => `${c.label}: ${c.value || "—"}`}
              create={() => ({ id: newId("c"), type: "phone", label: "Telefone", value: "" })}
              addLabel="Adicionar contato"
              maxItems={10}
              empty="Nenhum contato. A coluna de contatos não aparece."
              render={(c, u) => (
                <>
                  <SelectField label="Tipo" value={c.type} onChange={(v) => u({ type: v, label: contactTypes.find((t) => t.value === v)?.label ?? c.label })} options={contactTypes} />
                  <TextField label="Nome exibido" value={c.label} onChange={(v) => u({ label: v })} maxLength={30} />
                  <TextField
                    label={c.type === "email" ? "E-mail" : c.type === "whatsapp" || c.type === "phone" ? "Número" : "Texto"}
                    value={c.value}
                    onChange={(v) => u({ value: v })}
                    maxLength={160}
                    hint={c.type === "whatsapp" ? "Com DDD. O clique abre a conversa no WhatsApp." : c.type === "phone" ? "Com DDD. No celular, o clique liga." : undefined}
                  />
                </>
              )}
            />
          </Group>
          <Group title="Redes sociais">
            <ListEditor<StorefrontProSocial>
              items={f.socials}
              onChange={(socials) => upd({ socials })}
              title={(s) => networks.find((n) => n.value === s.network)?.label ?? s.network}
              create={() => ({ id: newId("so"), network: "instagram", url: "https://instagram.com/" })}
              addLabel="Adicionar rede social"
              maxItems={7}
              empty="Nenhuma rede social."
              render={(s, u) => (
                <>
                  <SelectField label="Rede" value={s.network} onChange={(v) => u({ network: v })} options={networks} />
                  <TextField label="Endereço do perfil" value={s.url} onChange={(v) => u({ url: v })} placeholder="https://" maxLength={200} />
                </>
              )}
            />
          </Group>
          <Group title="Colunas de links">
            <ListEditor
              items={f.columns}
              onChange={(columns) => upd({ columns })}
              title={(c) => c.title}
              create={() => ({ title: "Nova coluna", links: [{ label: "Novo link", href: "/loja" }] })}
              addLabel="Adicionar coluna"
              maxItems={4}
              empty="Nenhuma coluna de links."
              render={(col, u) => (
                <>
                  <TextField label="Título" value={col.title} onChange={(v) => u({ title: v })} maxLength={40} />
                  <ListEditor
                    items={col.links}
                    onChange={(l) => u({ links: l })}
                    title={(l) => l.label}
                    create={() => ({ label: "Novo link", href: "/loja" })}
                    addLabel="Adicionar link"
                    maxItems={10}
                    render={(l, ul) => (
                      <>
                        <TextField label="Texto" value={l.label} onChange={(v) => ul({ label: v })} maxLength={50} />
                        <LinkField value={l.href} onChange={(v) => ul({ href: v })} options={links} />
                      </>
                    )}
                  />
                </>
              )}
            />
          </Group>
          <Group title="Faixa final">
            <TextField label="Direitos autorais" value={f.copyright} onChange={(v) => upd({ copyright: v })} maxLength={160} />
            <TextField label="Texto legal (CNPJ, razão social…)" value={f.legalText} onChange={(v) => upd({ legalText: v })} placeholder="Opcional" maxLength={240} />
            <Toggle label="Selos de pagamento" checked={f.showPaymentBadges} onChange={(v) => upd({ showPaymentBadges: v })} />
            {f.showPaymentBadges && <StringList label="Selos" items={f.paymentBadges} onChange={(paymentBadges) => upd({ paymentBadges })} addLabel="Adicionar selo" placeholder="Ex.: Pix" />}
          </Group>
        </>
      )}
    </>
  );
}

/* ---------------- Botões flutuantes ---------------- */

export function FloatingPanel({ config, set, agents }: Ctx) {
  const w = config.whatsapp;
  const upd = (patch: Partial<typeof w>) => set({ ...config, whatsapp: { ...w, ...patch } });
  const header = (patch: Partial<StorefrontProConfig["header"]>) => set({ ...config, header: { ...config.header, ...patch } });
  return (
    <>
      {agents ? (
        <Group title="Atendimento pelo WhatsApp" description="A loja tem um só botão de atendimento: o do agente escolhido. Ele conversa com o cliente na loja e leva para o WhatsApp dele.">
          {agents.length === 0 ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] leading-5 text-amber-900">
              Nenhum agente com WhatsApp cadastrado nesta empresa. Cadastre um em <a href="/dashboard/whatsapp" className="font-semibold underline">Agentes</a> e volte aqui para escolher.
            </p>
          ) : (
            <div role="radiogroup" aria-label="Agente da loja" className="space-y-2">
              {agents.map((agent) => {
                const digits = (agent.phone ?? "").replace(/\D/g, "");
                const active = w.enabled && (w.agentId ? w.agentId === agent.id : Boolean(digits) && digits === w.phone.replace(/\D/g, ""));
                return (
                  <button
                    key={agent.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => upd({ enabled: true, agentId: agent.id, agentName: agent.name.slice(0, 30), phone: (agent.phone ?? "").replace(/\D/g, "").slice(0, 20) })}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${active ? "border-blue-500 bg-blue-50 ring-2 ring-blue-500/15" : "border-slate-200 bg-white hover:border-slate-300"}`}
                  >
                    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {agent.avatarUrl ? <img src={agent.avatarUrl} alt="" className="size-full object-cover" /> : agent.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-slate-800">{agent.name}</span>
                      <span className="block truncate text-[11px] text-slate-500">{agent.phone ? formatPhone(agent.phone) : "Sem número"} · {agent.connected ? "WhatsApp conectado" : "WhatsApp desconectado"}</span>
                      <span className={`mt-1 inline-flex rounded-full px-1.5 py-px text-[10px] font-semibold ${agent.storefrontEnabled ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{agent.storefrontEnabled ? "Atende na loja · continua a conversa do WhatsApp" : "Atendimento na loja desligado"}</span>
                    </span>
                    <span className={`size-4 shrink-0 rounded-full border-2 ${active ? "border-blue-600 bg-blue-600 shadow-[inset_0_0_0_2px_white]" : "border-slate-300"}`} />
                  </button>
                );
              })}
              <button
                type="button"
                role="radio"
                aria-checked={!w.enabled}
                onClick={() => upd({ enabled: false, agentId: "" })}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-[13px] transition ${!w.enabled ? "border-blue-500 bg-blue-50 font-semibold text-slate-800" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}
              >
                Sem botão de WhatsApp
                <span className={`size-4 shrink-0 rounded-full border-2 ${!w.enabled ? "border-blue-600 bg-blue-600 shadow-[inset_0_0_0_2px_white]" : "border-slate-300"}`} />
              </button>
            </div>
          )}
          {(() => {
            const chosen = agents.find((agent) => agent.id === w.agentId);
            return w.enabled && chosen && !chosen.storefrontEnabled ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] leading-5 text-amber-900">
                {chosen.name} está com o atendimento na loja desligado; a loja mostra só o botão simples de WhatsApp. Para ele conversar na loja e continuar o atendimento do WhatsApp, ligue <strong>Atender na loja e nos produtos</strong> em <a href="/dashboard/whatsapp" className="font-semibold underline">Agentes</a>.
              </p>
            ) : null;
          })()}
          {w.enabled && agents.length > 0 && (
            <>
              <TextField label="Frase do balão" value={w.greeting} onChange={(v) => upd({ greeting: v })} maxLength={50} hint="Aparece quando o assistente do agente não está disponível e a loja mostra o botão simples." />
              <RangeField label="Balão aparece a cada" value={w.bubbleEverySeconds} min={6} max={60} onChange={(v) => upd({ bubbleEverySeconds: v })} format={(v) => `${v}s`} />
            </>
          )}
        </Group>
      ) : (
        <Group title="Botão do WhatsApp">
          <Toggle label="Mostrar botão flutuante" checked={w.enabled} onChange={(v) => upd({ enabled: v })} />
          {w.enabled && (
            <>
              <TextField label="Número do WhatsApp" value={w.phone} onChange={(v) => upd({ phone: v })} placeholder="(11) 90000-0000" maxLength={20} hint="Com DDD. O botão abre a conversa com esse número." />
              <TextField label="Nome de quem atende" value={w.agentName} onChange={(v) => upd({ agentName: v })} maxLength={30} />
              <TextField label="Frase do balão" value={w.greeting} onChange={(v) => upd({ greeting: v })} maxLength={50} />
              <RangeField label="Balão aparece a cada" value={w.bubbleEverySeconds} min={6} max={60} onChange={(v) => upd({ bubbleEverySeconds: v })} format={(v) => `${v}s`} />
            </>
          )}
        </Group>
      )}
      <Group title="Outros">
        <Toggle label="Botão de voltar ao topo" checked={config.header.backToTop} onChange={(v) => header({ backToTop: v })} />
        <Toggle label="Barra de atalhos no celular" checked={config.header.mobileBottomBar} onChange={(v) => header({ mobileBottomBar: v })} hint="Início, Loja, Favoritos, Carrinho e Conta, fixos no rodapé do celular." />
      </Group>
    </>
  );
}

export type PanelCtx = Ctx;

function formatPhone(digits: string) {
  const d = digits.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digits;
}
