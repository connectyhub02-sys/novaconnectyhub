import type { Metadata } from "next";
import {OrkesioWebhookHealth} from "@/components/connectyhub-os/orkesio-webhook-health";
import {loadOrkesioWebhookHealth} from "@/lib/orkesio/webhook-health";
import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { ConnectyHubApiConsole } from "@/components/connectyhub-os/connectyhub-api-console";
import { notFound } from "next/navigation";
import { organizationIdPattern } from "@/lib/development-access";
import { ClientApiConsole } from "@/components/connectyhub-os/client-api-console";
import { getAdminGatewayState, getClientGatewayState } from "@/lib/connectyhub-api/gateway";
import { getMcpAdminState } from "@/lib/connectyhub-api/mcp-control";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = {
  title: "API WhatsApp | ConnectyHub",
  description: "Painel admin para revenda e controle da API WhatsApp ConnectyHub.",
};

export default async function AdminApiWhatsappPage({searchParams}:{searchParams: Promise<{empresa?:string;projeto?:string;aba?:string}>}) {
  await connection();
  const workspace = await getCurrentWorkspace();

  if (!workspace?.profile.isPlatformAdmin) {
    return <AccessDenied />;
  }

  const { empresa, projeto, aba } = await searchParams;
  if (empresa !== undefined) {
    if (typeof empresa !== "string" || !organizationIdPattern.test(empresa)) notFound();
    const client = createServiceClient();
    const {data:org} = await client.from("organizations").select("id,name,slug,owner_id").eq("id",empresa).maybeSingle();
    if (!org) notFound();
    const [state, owner] = await Promise.all([
      getClientGatewayState({organizationId: org.id, client}),
      client.from("profiles").select("full_name,email").eq("id",org.owner_id).maybeSingle(),
    ]);
    if (projeto !== undefined) {
      if (!state.clients.some(c=>c.id===projeto)) notFound();
      state.activeClientId=projeto;
    }
    return <ClientApiConsole key={org.id+":"+state.activeClientId+":"+aba} initialKeys={aba==="chaves"} state={state} canManage isPlatformAdmin
      adminOrganization={org.id} workspaceName={org.name} userLabel={workspace.profile.email ?? "Admin"}
      ownerLabel={[owner.data?.full_name,owner.data?.email,org.slug].filter(Boolean).join(" · ")} />;
  }

  const [state, mcp, health] = await Promise.all([getAdminGatewayState(), getMcpAdminState(createServiceClient()).catch(() => null),loadOrkesioWebhookHealth(createServiceClient()).catch(()=>null)]);

  return <ConnectyHubApiConsole health={health?<OrkesioWebhookHealth rows={health}/>:<p>Diagnóstico indisponível.</p>} state={state} mcp={mcp} userLabel={workspace.profile.email ?? "CEO_HUMAN_ADM"} />;
}
