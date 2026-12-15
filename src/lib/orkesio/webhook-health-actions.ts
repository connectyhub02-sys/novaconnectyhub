"use server";

import { revalidatePath } from "next/cache";
import { ensureOrkesioWebhooks } from "@/lib/orkesio/webhook-provisioning";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export async function checkOrkesioWebhooksNow() {
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) throw new Error("Acesso negado.");
  await ensureOrkesioWebhooks(createServiceClient());
  revalidatePath("/admin/maintenance");
}
