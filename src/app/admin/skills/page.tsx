import { notFound } from "next/navigation";
import { requirePlatformAdmin } from "@/lib/supabase/admin-auth";
import { SkillDirectory } from "@/components/connectyhub-os/skill-directory";

export const dynamic = "force-dynamic";
export const metadata = { title: "Central de skills | ConnectyHub" };

export default async function SkillsPage() {
  const access = await requirePlatformAdmin();
  if (access instanceof Response) notFound();
  return <SkillDirectory />;
}
