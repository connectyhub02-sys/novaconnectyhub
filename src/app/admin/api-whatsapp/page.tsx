import type { Metadata } from "next";
import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { ConnectyHubApiConsole } from "@/components/connectyhub-os/connectyhub-api-console";
import { getAdminGatewayState } from "@/lib/connectyhub-api/gateway";
import { getMcpAdminState } from "@/lib/connectyhub-api/mcp-control";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = {
  title: "API WhatsApp | ConnectyHub",
  description: "Painel admin para revenda e controle da API WhatsApp ConnectyHub.",
};

export default async function AdminApiWhatsappPage() {
  await connection();
  const workspace = await getCurrentWorkspace();

  if (!workspace?.profile.isPlatformAdmin) {
    return <AccessDenied />;
  }

  const [state, mcp] = await Promise.all([getAdminGatewayState(), getMcpAdminState(createServiceClient()).catch(() => null)]);

  return <ConnectyHubApiConsole state={state} mcp={mcp} userLabel={workspace.profile.email ?? "CEO_HUMAN_ADM"} />;
}
