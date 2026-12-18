import Link from "next/link";
import { TeamDesk } from "@/components/connectyhub-os/team-desk";
import { notFound } from "next/navigation";
import { Building2, ChevronDown, Code2, FlaskConical, Handshake, Headset, Images, Library, Megaphone, Network, Server, ShieldCheck, ShoppingBag, Sparkles, Wallet, Workflow } from "lucide-react";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { getInternalRoster } from "@/lib/admin/operation-roster";
import { internalDepartments, operationTools, plannedSeats } from "@/lib/admin/operation-model";
import { skills } from "@/lib/client-os/team";

export const dynamic = "force-dynamic";
export const metadata = {title:"Nossa operação | ConnectyHub"};
const sectors: Record<string,[typeof Building2,string]> = {
  management:[Building2,"bg-blue-50 text-blue-700"], support:[Headset,"bg-teal-50 text-teal-700"],
  sales:[ShoppingBag,"bg-amber-50 text-amber-800"], social:[Images,"bg-pink-50 text-pink-700"],
  ads:[Megaphone,"bg-violet-50 text-violet-700"], automation:[Workflow,"bg-cyan-50 text-cyan-800"],
  tools:[Sparkles,"bg-indigo-50 text-indigo-700"], engineering:[Code2,"bg-sky-50 text-sky-700"],
  infra:[Server,"bg-slate-100 text-slate-700"], finance:[Wallet,"bg-emerald-50 text-emerald-700"],
  quality:[ShieldCheck,"bg-teal-50 text-teal-700"], success:[Handshake,"bg-orange-50 text-orange-700"],
  research:[FlaskConical,"bg-purple-50 text-purple-700"],
};
const actions = [
  ["Agentes WhatsApp","/admin/whatsapp/agentes",Headset],
  ["Conversas","/admin/whatsapp/atendimento",Handshake],
  ["Estúdio de voz","/admin/operacao/voz",Headset],
  ["Montar criativo","/admin/criativos",Images],
  ["Biblioteca","/admin/redes-sociais/biblioteca",Library],
  ["Publicações","/admin/redes-sociais/publicacoes",Megaphone],
  ["Central de skills","/admin/skills",Network],
] as const;

export default async function OperationsPage() {
  const access=await requirePlatformAdmin();
  if (access instanceof Response) notFound();
  const workspace=await getMetaWorkspace();
  if (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode!=="internal") notFound();
  const staff=await getInternalRoster(workspace.organization.id);
  return <div className="mx-auto max-w-6xl space-y-5 text-slate-900">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs font-semibold text-blue-700">ConnectyHub Tower · Operações no 29º andar · Diretoria no 30º</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">Nosso escritório</h1></div>
      <Link href="/admin/conexoes" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium">Contas conectadas</Link>
    </header>
    <div className="flex flex-wrap gap-2">
      {actions.map(([label, href, Icon],i)=><Link key={href} href={href} prefetch={false}
        className={"inline-flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium "+(i===0?"bg-blue-700 text-white":"border border-slate-200 bg-white hover:bg-blue-50")}>
        <Icon size={16}/>{label}</Link>)}
    </div>
    <TeamDesk companyId={workspace.organization.id} shell="admin"/>
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Atendentes internos{staff && " · "+staff.length}</h2>
        <Link href="/admin/whatsapp/agentes" className="text-sm font-medium text-blue-700">Gerenciar agentes</Link>
      </div>
      {staff?.length ? <ul className="mt-3 grid max-h-52 gap-3 overflow-auto sm:grid-cols-2 lg:grid-cols-3">
        {staff.map(a=><li className="flex min-w-0 items-center gap-2" key={a.id}>
          <span className="rounded-xl bg-teal-50 p-2 text-teal-700"><Headset size={17}/></span>
          <div className="min-w-0"><p className="truncate text-sm font-medium">{a.name}</p><p className="text-xs text-slate-600">{a.paused && "Pausado · "}{a.channel}</p></div></li>)}
      </ul> : <p className="mt-2 text-sm text-slate-600">{staff ? "Nenhum atendente cadastrado." : "Não foi possível consultar os atendentes."}</p>}
    </section>
    <section>
      <h2 className="font-semibold">Setores da sede</h2>
      <p className="mb-3 text-sm text-slate-600">{internalDepartments.length} setores · {plannedSeats} posições planejadas. Abra um setor para consultar as funções e ferramentas.</p>
      <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
        {internalDepartments.map(d=>{
          const [Icon,tone]=sectors[d.id];
          const tasks=skills.filter(s=>s.sector===d.id);
          return <details key={d.id} className="group rounded-xl border border-slate-200 bg-white px-4">
            <summary className="flex cursor-pointer list-none items-center gap-3 py-3">
              <span className={"rounded-lg p-2 "+tone}><Icon size={17}/></span>
              <span className="text-sm font-semibold">{d.name}<span className="block text-xs font-normal text-slate-600">{d.floor}º andar · {d.capacity} {d.capacity===1?"posição":"posições"}</span></span>
              <ChevronDown size={15} className="ml-auto group-open:rotate-180"/>
            </summary>
            <div className="space-y-3 border-t border-slate-100 py-3 text-sm">
              <p className="text-slate-600">{d.positions.join(" · ")}</p>
              {!tasks.length && <p className="text-xs text-slate-500">Skills internas em planejamento</p>}
              {tasks.map(s=>{
                const tool=operationTools[s.id];
                return <div key={s.id}>{tool.href ? <Link href={tool.href} prefetch={false} className="font-medium text-blue-700">{s.title} ↗</Link> : <strong>{s.title}</strong>}
                  <p className="mt-0.5 text-xs text-slate-600">{tool.note}</p></div>;
              })}
            </div>
          </details>;
        })}
      </div>
    </section>
  </div>;
}
