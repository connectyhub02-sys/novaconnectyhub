import type { Metadata } from "next";
import { connection } from "next/server";
import { isIP } from "node:net";

import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { SecondStepSettings } from "@/components/auth/second-step-settings";
import { EdgeSecurityConsole } from "@/components/connectyhub-os/edge-security-console";
import type { EdgeKind } from "@/lib/security/edge-traffic";
import { edgeKinds, loadEdgeIpFile, loadEdgeOverview } from "@/lib/security/edge-traffic-view";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = {
  title: "Segurança do tráfego | Admin OS",
  description: "Todo o tráfego que chega ao servidor, separado entre pessoas, robôs e ataques, com bloqueio de IP.",
};

export default async function AdminSecurityPage({ searchParams }: { searchParams: Promise<{ h?: string; k?: string; ip?: string }> }) {
  await connection();
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return <AccessDenied />;
  const params = await searchParams;
  const hours = [24, 168, 720].includes(Number(params.h)) ? Number(params.h) : 24;
  const kind = params.k === "bloqueados" ? "bloqueados" : edgeKinds.includes(params.k as EdgeKind) ? params.k as EdgeKind : null;
  const ip = params.ip && isIP(params.ip.trim()) ? params.ip.trim() : null;
  const client = createServiceClient();
  const [overview, file] = await Promise.all([
    loadEdgeOverview(client, { hours, kind }),
    ip ? loadEdgeIpFile(client, ip).then(data => ({ ip, ...data })) : Promise.resolve(null),
  ]);
  return (
    <ConnectyShell
      activeHref="/admin/seguranca"
      isPlatformAdmin
      mode="admin"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? "CEO_HUMAN_ADM"}
    >
      <SecondStepSettings />
      <EdgeSecurityConsole hours={hours} kind={kind} {...overview} file={file} />
    </ConnectyShell>
  );
}
