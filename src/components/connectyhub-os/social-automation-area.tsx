"use client";
import { MetaCommentAutomations } from "./meta-comment-automations";
import { MetaSocialInbox } from "./meta-social-inbox";
import type {ClientAutomationAgent} from "./client-whatsapp-automation-studio";

export function SocialAutomationArea({companyId,agents,section,internal=false}:{
  companyId:string; agents:ClientAutomationAgent[]; section:string; internal?:boolean;
}) {
  return <>
    {section==="comentarios" && <MetaSocialInbox admin={internal} discussions/>}
    <div hidden={section!=="respostas" && section!=="direct"}>
      <MetaCommentAutomations companyId={companyId} agents={agents} internal={internal} followUpOnly={section==="direct"}/>
    </div>
  </>;
}
