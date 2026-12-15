"use client";
import {useState} from "react";
import { MetaCommentAutomations } from "./meta-comment-automations";
import { MetaSocialInbox } from "./meta-social-inbox";
import type {ClientAutomationAgent} from "./client-whatsapp-automation-studio";

export function SocialAutomationArea({companyId,agents,internal=false}:{
  companyId:string; agents:ClientAutomationAgent[]; internal?:boolean;
}) {
  const [open,setOpen]=useState(false);
  return <section id="comentarios" className="my-4 scroll-mt-24 space-y-3">
    <MetaCommentAutomations key={companyId} companyId={companyId} agents={agents} internal={internal}/>
    <details className="rounded-xl border border-slate-200 bg-white p-4" onToggle={event=>setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer text-sm font-semibold text-slate-800">Comentários recebidos, revisões e respostas por publicação</summary>
      {open && <div className="mt-4"><MetaSocialInbox key={companyId} admin={internal} discussions/></div>}
    </details>
  </section>;
}
