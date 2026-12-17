import { redirect } from "next/navigation";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { VideoServiceConsole } from "@/components/connectyhub-os/video-service-console";
import { socialPath } from "@/lib/social/policy";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pedidos anteriores de vídeo | ConnectyHub" };

export default async function Page() {
  const workspace = await getCurrentWorkspace({ allowRestricted: true });
  if (!workspace?.profile.isPlatformAdmin) redirect("/login?next=/admin/producao-videos");
  const { data, error } = await createServiceClient()
    .from("video_service_purchases").select("id").limit(1);
  if (error) throw Error("Não foi possível verificar os pedidos anteriores.");
  if (!data.length) redirect(socialPath("admin"));
  return (
    <ConnectyShell mode="admin" isPlatformAdmin activeHref="/admin">
      <VideoServiceConsole admin />
    </ConnectyShell>
  );
}
