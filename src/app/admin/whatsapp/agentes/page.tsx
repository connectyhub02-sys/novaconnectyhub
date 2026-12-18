import type { Metadata } from "next";
import { AdminWhatsappAgentsConsole } from "@/components/connectyhub-os/admin-whatsapp-agents-console";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { getCurrentWorkspace } from "@/lib/supabase/profile";

export const metadata: Metadata = {
  title: "Agentes WhatsApp | ConnectyHub",
};

export default async function AdminWhatsappAgentsPage() {
  const workspace = await getCurrentWorkspace();

  if (!workspace?.profile.isPlatformAdmin) {
    return <AccessDenied />;
  }

  return <AdminWhatsappAgentsConsole />;
}
