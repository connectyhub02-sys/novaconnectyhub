import type { Metadata } from "next";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { redirect } from "next/navigation";
import { getCurrentWorkspace } from "@/lib/supabase/profile";

export const metadata: Metadata = {
  title: "Admin OS | ConnectyHub",
  description: "Painel administrativo interno da ConnectyHub para clientes, agentes, tokens, manutencao e auditoria.",
};

export default async function AdminPage() {
  const workspace = await getCurrentWorkspace();

  if (!workspace?.profile.isPlatformAdmin) {
    return <AccessDenied />;
  }

  // One home for the whole administration: our office, the head office and the platform.
  redirect("/admin/operacao/inicio");
}
