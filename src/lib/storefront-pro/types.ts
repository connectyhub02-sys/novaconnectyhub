import type { FoodCompositionPolicy } from "@/lib/sales-catalog/food-composition";
// Configuração do modelo de loja "Vitrine Pro".
// A loja é uma lista ordenada de seções; cada seção pode ser ligada/desligada
// e tem suas próprias opções. Menus, tema e textos ficam no mesmo objeto, para
// que o editor do painel grave tudo de uma vez.

export type StorefrontProCarouselOptions = {
  /** Itens visíveis por largura de tela. */
  perView: { mobile: number; tablet: number; desktop: number };
  /** Intervalo da troca automática em milissegundos; 0 desliga. */
  autoplayMs: number;
  arrows: boolean;
  dots: boolean;
  loop: boolean;
};

export type StorefrontProProductBadge = "sale" | "featured" | "new" | null;

export type StorefrontProProduct = {
  id: string;
  name: string;
  brand: string;
  category: string;
  priceCents: number;
  compareAtCents: number | null;
  rating: number;
  reviews: number;
  badge: StorefrontProProductBadge;
  /** Arte vetorial (só nos produtos da demonstração). */
  art?: StorefrontProProductArt;
  /** Fim da oferta (ISO) para a contagem regressiva. */
  offerEndsAt?: string | null;

  /* Campos dos produtos reais do catálogo. */
  /** Produto real: a loja não mostra avaliações, estoque ou textos de exemplo. */
  live?: boolean;
  imageUrls?: string[];
  description?: string;
  /** Texto do preço quando não há valor fixo ("Sob consulta", "Monte para ver o preço"). */
  priceLabel?: string | null;
  stockLabel?: string | null;
  fulfillmentLabel?: string | null;
  /** Quando existe, comprar leva para a página completa do produto (montagem, agenda, sem checkout). */
  purchaseUrl?: string | null;
  purchaseLabel?: string | null;
  /** Pizzarias, lanches e combos: o cliente monta cada unidade (tamanho, sabores, adicionais) dentro da loja. */
  foodComposition?: FoodCompositionPolicy | null;
};

export type StorefrontProProductArt = {
  shape: "tub" | "bottle" | "jar" | "box" | "shaker";
  color: string;
  accent: string;
  label: string;
};

/**
 * Destino de um link. Caminhos internos reconhecidos:
 * "/" início · "/loja" loja · "/ofertas" · "/categoria/<nome>" · "/marca/<nome>"
 * "/produto/<id>" · "/pagina/<slug>" · "/checkout". Também aceita https://, mailto:, tel: e "#".
 */
export type StorefrontProLink = { label: string; href: string; hidden?: boolean };

export type StorefrontProMenuItem = {
  id: string;
  label: string;
  href: string;
  hidden?: boolean;
  /** Colunas de submenu (mega menu). Uma coluna = um título + links. */
  columns?: Array<{ title: string; hidden?: boolean; links: StorefrontProLink[] }>;
  /** Banner opcional dentro do mega menu. */
  promo?: { image: string; title: string; href: string } | null;
};

export type StorefrontProHeroSlide = {
  id: string;
  image: string;
  /** Imagem específica para celular (opcional). */
  mobileImage?: string | null;
  eyebrow?: string | null;
  title: string;
  subtitle?: string | null;
  buttonLabel?: string | null;
  buttonHref?: string | null;
  align: "left" | "center" | "right";
  overlay: number; // 0 a 0.8
  hidden?: boolean;
};

export type StorefrontProBanner = {
  id: string;
  image: string;
  title: string;
  subtitle?: string | null;
  buttonLabel?: string | null;
  href: string;
  hidden?: boolean;
};

export type StorefrontProSection =
  | { id: string; type: "hero"; enabled: boolean; slides: StorefrontProHeroSlide[]; autoplayMs: number; height: { desktop: number; mobile: number }; transition: "slide" | "fade" }
  | { id: string; type: "ticker"; enabled: boolean; items: string[]; speedSeconds: number; background: string; color: string }
  | { id: string; type: "category-banners"; enabled: boolean; banners: StorefrontProBanner[] }
  | {
      id: string;
      type: "featured-with-sidebar";
      enabled: boolean;
      title: string;
      tabs: Array<{ label: string; productIds: string[] }>;
      carousel: StorefrontProCarouselOptions;
      sidebar: {
        dealTitle: string;
        dealProductIds: string[];
        dealAutoplayMs: number;
        topRatedTitle: string;
        topRatedProductIds: string[];
        verticalBanner: StorefrontProBanner | null;
      };
      wideBanner: StorefrontProBanner | null;
      gridTitle: string;
      gridProductIds: string[];
    }
  | { id: string; type: "features"; enabled: boolean; items: Array<{ icon: "truck" | "refresh" | "map" | "shield" | "card" | "chat"; title: string; text: string; hidden?: boolean }> }
  | { id: string; type: "product-carousel"; enabled: boolean; title: string; productIds: string[]; carousel: StorefrontProCarouselOptions }
  | {
      id: string;
      type: "testimonials";
      enabled: boolean;
      title: string;
      autoplayMs: number;
      items: Array<{ quote: string; name: string; role: string; initials: string; hidden?: boolean }>;
    };

export type StorefrontProSectionType = StorefrontProSection["type"];

export type StorefrontProTheme = {
  primary: string;
  primaryText: string;
  heading: string;
  text: string;
  muted: string;
  surface: string;
  pageBackground: string;
  /** Imagem de fundo atrás da caixa (opcional). */
  pageBackgroundImage: string | null;
  layout: "boxed" | "full";
  containerWidth: number;
  radius: number;
  font: "geist" | "system" | "serif";
};

export type StorefrontProFooterContact = {
  id: string;
  type: "whatsapp" | "phone" | "email" | "address" | "hours" | "text";
  label: string;
  value: string;
  hidden?: boolean;
};

export type StorefrontProSocial = {
  id: string;
  network: "instagram" | "facebook" | "tiktok" | "youtube" | "x" | "linkedin" | "pinterest";
  url: string;
  hidden?: boolean;
};

export type StorefrontProCustomPage = {
  id: string;
  slug: string;
  title: string;
  /** Texto simples: linhas com "## " viram subtítulos e "- " viram tópicos. */
  content: string;
  enabled: boolean;
};

export type StorefrontProPages = {
  catalog: {
    enabled: boolean;
    title: string;
    bannerImage: string | null;
    sidebar: "left" | "right" | "none";
    pageSize: number;
    quickCategories: boolean;
    filters: { search: boolean; categories: boolean; price: boolean; brands: boolean; rating: boolean; sale: boolean };
  };
  product: {
    countdown: boolean;
    installments: boolean;
    pixPrice: boolean;
    variants: boolean;
    stockAlert: boolean;
    whatsappButton: boolean;
    shipping: boolean;
    trustBadges: boolean;
    buyTogether: boolean;
    buyTogetherTitle: string;
    tabs: boolean;
    reviews: boolean;
    related: boolean;
    relatedTitle: string;
    stickyBar: boolean;
  };
  cart: { freeShippingBar: boolean; note: string };
  checkout: { orderBump: boolean; coupon: boolean; testimonial: boolean; trustBadges: boolean; pix: boolean; card: boolean; boleto: boolean; pixDiscountPercent: number };
};

export type StorefrontProConfig = {
  storeName: string;
  logoText: string;
  logoSubtitle: string;
  logoMark: string;
  /** Imagem do logotipo (opcional); quando existe, substitui o logo em texto. */
  logoImage: string | null;
  topBar: { enabled: boolean; text: string; background: string; color: string };
  searchPlaceholder: string;
  header: {
    sticky: boolean;
    search: boolean;
    account: boolean;
    wishlist: boolean;
    cart: boolean;
    recentlyViewed: boolean;
    mobileBottomBar: boolean;
    backToTop: boolean;
  };
  menu: StorefrontProMenuItem[];
  theme: StorefrontProTheme;
  sections: StorefrontProSection[];
  freeShippingCents: number;
  /** agentId: agente da empresa que atende a loja (vazio = nenhum escolhido). */
  whatsapp: { enabled: boolean; agentName: string; greeting: string; bubbleEverySeconds: number; phone: string; agentId: string };
  pages: StorefrontProPages;
  customPages: StorefrontProCustomPage[];
  footer: {
    enabled: boolean;
    showLogo: boolean;
    about: string;
    background: string;
    newsletter: { enabled: boolean; title: string; placeholder: string; buttonLabel: string };
    contactsTitle: string;
    contacts: StorefrontProFooterContact[];
    socials: StorefrontProSocial[];
    columns: Array<{ title: string; hidden?: boolean; links: StorefrontProLink[] }>;
    copyright: string;
    legalText: string;
    showPaymentBadges: boolean;
    paymentBadges: string[];
  };
};
