import type { LucideIcon } from "lucide-react";
import { AudioLines, BadgeCheck, BadgePercent, BarChart3, BookOpen, Bot, BrainCircuit, Building2, CalendarClock, CalendarDays, CalendarRange, ChartPie, CircleDollarSign, ClipboardList, Coins, Cpu, CreditCard, FileSearch, FileSignature, Globe, Handshake, Images, KeyRound, LayoutDashboard, Link2, Megaphone, MessageCircle, Mic, MousePointerClick, PlaySquare, PlugZap, Receipt, ScanSearch, Search, Server, Share2, ShieldAlert, ShieldCheck, ShoppingBag, Store, Tag, Users, Wrench, Zap } from "lucide-react";
import { AdsLogo, adsBrandOf } from "@/components/brand/ads-brand";
import { MetaLogo } from "@/components/brand/meta-logo";
import { clientPresentationPath } from "@/lib/ui/operation-routes";
import { panelGroupToneForHref } from "@/lib/ui/panel-theme";
import { SocialBrandMark, type SocialBrand } from "./social-brand-marks";

/** Um ícone próprio por destino, para nenhum item do menu repetir o desenho do vizinho. */
const navIconByPath: Record<string, LucideIcon> = {
  "/dashboard": LayoutDashboard, "/dashboard/empresa": Building2, "/dashboard/integracoes": Link2, "/dashboard/meus-produtos": Receipt,
  "/dashboard/creditos": Coins, "/dashboard/planos": BadgeCheck, "/dashboard/minha-conta": CreditCard,
  "/dashboard/whatsapp": Bot, "/dashboard/atendimento": MessageCircle, "/dashboard/agenda": CalendarDays,
  "/dashboard/links": ClipboardList, "/dashboard/loja": Store, "/dashboard/campanhas-comerciais": BadgePercent, "/dashboard/produtos": Handshake, "/dashboard/produtos-connectyhub": ShoppingBag,
  "/dashboard/redes-sociais/desempenho": Share2, "/dashboard/redes-sociais/publicacoes": CalendarRange, "/dashboard/redes-sociais/calendario": CalendarRange, "/dashboard/redes-sociais/biblioteca": Images,
  "/dashboard/trafego/meta-ads": Megaphone, "/dashboard/trafego/google-ads": MousePointerClick, "/dashboard/trafego/tiktok-ads": PlaySquare, "/dashboard/google": Globe,
  "/dashboard/analytics": BarChart3, "/dashboard/seo": Search, "/dashboard/automacoes": Zap,
  "/dashboard/infraestrutura": Server, "/dashboard/voz": AudioLines, "/dashboard/consultas": FileSearch,
  "/admin/conexoes": Link2, "/admin/trafego": ChartPie, "/admin/reunioes": CalendarClock,
  "/admin/clientes": Users, "/admin/clientes/integracoes": PlugZap, "/admin/contratos": FileSignature, "/admin/campanhas-comerciais": Tag,
  "/admin/compliance-produtos": ShieldCheck, "/admin/planos": BadgeCheck, "/admin/financeiro": CircleDollarSign,
  "/admin/max": Cpu, "/admin/desenvolvedores": KeyRound, "/admin/documentacao": BookOpen, "/admin/api-ia": BrainCircuit, "/admin/api-consultas": ScanSearch, "/admin/voz": Mic,
  "/admin/infrastructure": Server, "/admin/maintenance": Wrench, "/admin/seguranca": ShieldAlert,
};
/** Entries about one platform wear its own logo. */
const platformByPath: Record<string, SocialBrand> = { "/admin/api-whatsapp": "whatsapp", "/admin/clientes/whatsapp": "whatsapp", "/dashboard/google": "google", "/admin/google": "google" };

/** One pattern for every menu entry: a white tile with a colourful mark, like the logos of the ad platforms. */
export function MenuIcon({ href, icon, large = false }: { href: string; icon: LucideIcon; large?: boolean }) {
  const size = large ? 22 : 18, ads = adsBrandOf(href), platform = platformByPath[href], Icon = navIconByPath[clientPresentationPath(href)] ?? navIconByPath[href] ?? icon;
  return <span className="ch-menu-mark" data-large={large || undefined} style={{ color: panelGroupToneForHref(href).color }}>
    {ads ? <AdsLogo brand={ads} size={size}/>
      : href === "/admin/meta" || href.endsWith("/api-oficial") ? <MetaLogo size={size}/>
      : platform ? <SocialBrandMark brand={platform} size={size}/>
      : <Icon size={size - 1} strokeWidth={2.2} aria-hidden="true"/>}
  </span>;
}
