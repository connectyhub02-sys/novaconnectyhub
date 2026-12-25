import type { Metadata } from "next";
import { connection } from "next/server";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { AiPresenceConsole } from "@/components/connectyhub-os/ai-presence-console";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { PageHeader } from "@/components/connectyhub-os/panel-primitives";
import { loadAiPresence } from "@/lib/ai-presence/store";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const metadata: Metadata = { title: "Presença nas IAs | ConnectyHub", robots: { index: false, follow: false } };
export default async function AiPresencePage() {
  await connection();
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return <AccessDenied />;
  const data = await loadAiPresence(createServiceClient()).catch(() => null);
  return <ConnectyShell mode="admin" activeHref="/admin/presenca-ias" isPlatformAdmin userLabel={workspace.profile.email ?? "Administrador"}>
    <PageHeader eyebrow="Divulgação" title="Presença nas IAs" description="O que o ChatGPT, o Claude, o Gemini e outras IAs respondem quando alguém procura o que a ConnectyHub faz." />
    {data ? <AiPresenceConsole data={data} /> : <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Não foi possível carregar os dados agora. Atualize a página em alguns instantes.</p>}
  </ConnectyShell>;
}
