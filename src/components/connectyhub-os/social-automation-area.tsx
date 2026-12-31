"use client";
import Link from "next/link";
import { ArrowRight, MessagesSquare } from "lucide-react";
import { MetaCommentAutomations } from "./meta-comment-automations";
import { socialPath } from "@/lib/social/policy";
import type {ClientAutomationAgent} from "./client-whatsapp-automation-studio";

export function SocialAutomationArea({companyId,agents,section,internal=false}:{
  companyId:string; agents:ClientAutomationAgent[]; section:string; internal?:boolean;
}) {
  return <>
    {section==="comentarios" && <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-900">
      <MessagesSquare size={22} className="shrink-0 text-cyan-600"/>
      <p className="min-w-0 flex-1 basis-56">Os comentários de todas as redes ficam juntos em <b>Redes sociais, Comentários</b>: caixa de entrada, resposta automática e comentário com automação.</p>
      <Link href={socialPath(internal?"admin":"client","comentarios")} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-[13px] font-medium text-white hover:bg-blue-700">Abrir Comentários<ArrowRight size={15}/></Link>
    </div>}
    <div hidden={section!=="direct"}>
      <MetaCommentAutomations companyId={companyId} agents={agents} internal={internal} followUpOnly/>
    </div>
  </>;
}
