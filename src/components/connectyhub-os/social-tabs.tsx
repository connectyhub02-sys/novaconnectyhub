import Link from "next/link";
import { CalendarRange, Images, Link2, MessageCircle, Share2, TrendingUp, type LucideIcon } from "lucide-react";

const socialTabIcons: Record<string, LucideIcon> = { desempenho: TrendingUp, publicacoes: Share2, whatsapp: MessageCircle, calendario: CalendarRange, biblioteca: Images, contas: Link2 };
/** Top tabs of Redes sociais. All of them fit on the phone: no side scrolling. */
export function SocialTabs({ items, active }: { items: { key: string; label: string; href: string }[]; active: string }) {
  return <nav aria-label="Redes sociais" className="mb-3 flex gap-x-4 border-b border-slate-200 sm:gap-x-5">{items.map(item => { const Icon = socialTabIcons[item.key]; return <Link key={item.key} href={item.href} aria-current={active === item.key ? "page" : undefined} className={`-mb-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-1 pb-3 pt-1 text-sm font-medium transition ${active === item.key ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-blue-600"}`}><Icon size={16} aria-hidden="true" className="hidden sm:block" /><span className="sm:hidden">{({desempenho:"Desempenho",publicacoes:"Posts",whatsapp:"WhatsApp",calendario:"Agenda",biblioteca:"Mídias",contas:"Contas"} as Record<string,string>)[item.key]}</span><span className="hidden sm:inline">{item.label}</span></Link>; })}</nav>;
}
