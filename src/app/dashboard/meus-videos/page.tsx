import { redirect } from "next/navigation";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { VideoServiceConsole } from "@/components/connectyhub-os/video-service-console";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pedidos anteriores de vídeo | ConnectyHub", robots: { index: false, follow: false } };

export default async function Page() {
  const workspace = await getCurrentWorkspace({ allowRestricted: true });
  if (!workspace) redirect("/login?next=/dashboard/meus-videos");
  const { data, error } = await createServiceClient()
    .from("video_service_purchases").select("id").eq("buyer_id", workspace.user.id).limit(1);
  if (error) throw Error("Não foi possível verificar seus pedidos anteriores.");
  if (!data.length) redirect("/dashboard/meus-produtos");
  return (
    <ConnectyShell mode="client" activeHref="/dashboard/meus-produtos" userLabel={workspace.profile.fullName ?? undefined}>
      <VideoServiceConsole />
    </ConnectyShell>
  );
}
