import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccessDenied } from "@/components/connectyhub-os/access-denied";
import { getCurrentWorkspace } from "@/lib/supabase/profile";

export const metadata: Metadata = {
  title: "CRM Leads | Admin OS",
  description: "CRM administrativo de leads da ConnectyHub com conversas, qualificacao e rastreamento.",
};

export default async function AdminLeadsPage() {
  const workspace = await getCurrentWorkspace();

  if (!workspace?.profile.isPlatformAdmin) {
    return <AccessDenied />;
  }

  redirect("/admin/whatsapp/atendimento");
}
