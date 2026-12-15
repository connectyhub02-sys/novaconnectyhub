import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

export type OrkesioWebhookHealthRow = {
  instanceId: string;
  name: string;
  phone: string | null;
  connected: boolean;
  hasSignedWebhook: boolean;
  healthStatus: string | null;
  lastEventAt: string | null;
  eventsReceived: number;
  signatureFailures: number;
  failCount: number | null;
  inboxStatus: { status: string; reason: string | null; bannedUntil: string | null } | null;
};

export async function loadOrkesioWebhookHealth(client: SupabaseClient): Promise<OrkesioWebhookHealthRow[]> {
  const [{ data: instances }, { data: hooks }] = await Promise.all([
    client.from("whatsapp_instances").select("id, display_name, phone_number, status, metadata")
      .not("instance_token_encrypted", "is", null).order("display_name").limit(200),
    client.from("orkesio_webhooks").select("whatsapp_instance_id, health, last_event_at, events_received, signature_failures"),
  ]);
  const byInstance = new Map((hooks ?? []).map((hook) => [hook.whatsapp_instance_id as string, hook]));
  return (instances ?? []).map((instance) => {
    const hook = byInstance.get(instance.id as string);
    const health = (hook?.health ?? null) as { status?: string; fail_count?: number } | null;
    const inbox = ((instance.metadata ?? {}) as Record<string, unknown>).orkesio_inbox_status as OrkesioWebhookHealthRow["inboxStatus"] | undefined;
    return {
      instanceId: instance.id as string,
      name: (instance.display_name as string | null) ?? "Número sem nome",
      phone: (instance.phone_number as string | null) ?? null,
      connected: instance.status === "connected",
      hasSignedWebhook: Boolean(hook),
      healthStatus: health?.status ?? null,
      lastEventAt: (hook?.last_event_at as string | null) ?? null,
      eventsReceived: Number(hook?.events_received ?? 0),
      signatureFailures: Number(hook?.signature_failures ?? 0),
      failCount: typeof health?.fail_count === "number" ? health.fail_count : null,
      inboxStatus: inbox ?? null,
    };
  });
}
