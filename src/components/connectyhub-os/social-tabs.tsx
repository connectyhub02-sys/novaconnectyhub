import Link from "next/link";
import { CalendarRange, Images, Link2, MessageCircle, Share2, TrendingUp, type LucideIcon } from "lucide-react";

const socialTabIcons: Record<string, [LucideIcon, string]> = { desempenho: [TrendingUp, "#2563eb"], publicacoes: [Share2, "#db2777"], whatsapp: [MessageCircle, "#16a34a"], calendario: [CalendarRange, "#ea580c"], biblioteca: [Images, "#7c3aed"], contas: [Link2, "#0891b2"] };
/** Top tabs of Redes sociais. All of them fit on the phone: no side scrolling. */
export function SocialTabs({ items, active }: { items: { key: string; label: string; href: string }[]; active: string }) {
  return <nav aria-label="Redes sociais" className="mb-3 flex justify-between gap-x-2 border-b border-slate-200 sm:justify-start sm:gap-x-5">{items.map(item => { const [Icon, color] = socialTabIcons[item.key]; return <Link key={item.key} href={item.href} aria-current={active === item.key ? "page" : undefined} className={`-mb-px inline-flex shrink-0 flex-col items-center gap-0.5 whitespace-nowrap border-b-2 px-1 pb-1.5 text-xs font-medium sm:flex-row sm:gap-1.5 sm:pb-2.5 sm:pt-1 sm:text-sm transition ${active === item.key ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-blue-600"}`}><Icon size={16} strokeWidth={2.25} aria-hidden="true" style={{ color }} /><span className="sm:hidden">{({desempenho:"Desempenho",publicacoes:"Posts",whatsapp:"WhatsApp",calendario:"Agenda",biblioteca:"Mídias",contas:"Contas"} as Record<string,string>)[item.key]}</span><span className="hidden sm:inline">{item.label}</span></Link>; })}</nav>;
}
