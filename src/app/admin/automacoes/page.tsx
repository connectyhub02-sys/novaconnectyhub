import {internalSocialCompany, internalAgentMetadata} from "@/lib/meta/social-scope";
import {createServiceClient} from "@/lib/supabase/service";
import {SocialAutomationArea} from "@/components/connectyhub-os/social-automation-area";
import type { Metadata } from "next";
import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { PlatformAutomationsCenter } from "@/components/connectyhub-os/platform-automations-center";
import { getPlatformAutomationsCatalog } from "@/lib/automations/platform-automations";
import { getCurrentWorkspace } from "@/lib/supabase/profile";

export const metadata: Metadata = {
  title: "Automacoes | ConnectyHub",
  description: "Fluxos de follow-up, mensagens de billing e automacoes comerciais da ConnectyHub.",
};

export default async function AdminAutomacoesPage() {
  await connection();
  const workspace = await getCurrentWorkspace();

  if (!workspace?.profile.isPlatformAdmin) {
    return <AccessDenied />;
  }

  const catalog = await getPlatformAutomationsCatalog();

  const client = createServiceClient();
  const companyId = await internalSocialCompany(client);
  const agents = await client.from("agent_registry").select("id,name,persona_name,status,role_title")
    .eq("scope","platform").is("organization_id",null).contains("metadata",internalAgentMetadata).neq("status","archived");
  const social = companyId && !agents.error
    ? <SocialAutomationArea companyId={companyId} internal agents={(agents.data ?? []).map(a=>({
        companyId,id:a.id,name:a.name,personaName:a.persona_name || a.name,status:a.status,roleTitle:a.role_title || "",
      }))}/>
    : <p role="status">Não foi possível carregar as automações sociais.</p>;
  return <PlatformAutomationsCenter social={social} catalog={catalog} userLabel={workspace.profile.email ?? "CEO_HUMAN_ADM"} />;
}
