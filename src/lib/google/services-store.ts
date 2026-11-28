import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GoogleService } from "./services-policy";
import { withGoogleServiceDeadline } from "./services-http";
export type ServiceConnection = {
  organization_id: string; service: GoogleService; account_path: string | null;
  config: Record<string, unknown>; automatic: boolean; last_result: Record<string, unknown>;
  last_run_at: string | null; updated_at: string;
};
export async function getServiceConnection(client: SupabaseClient, org: string, service: GoogleService) {
  const r = await client.from("google_service_connections").select("organization_id,service,account_path,config,automatic,last_result,last_run_at,updated_at").eq("organization_id", org).eq("service", service).maybeSingle();
  if (r.error) throw new Error("Não foi possível consultar a configuração do serviço.");
  return r.data as ServiceConnection | null;
}
export async function withServiceLease<T>(client: SupabaseClient, org: string, service: GoogleService, task: (row: ServiceConnection, save: (patch: Partial<ServiceConnection>) => Promise<void>) => Promise<T>) {
  const lease = randomUUID();
  const claimed = await client.rpc("claim_google_service", { p_org: org, p_service: service, p_lease: lease });
  if (claimed.error) throw new Error("Não foi possível reservar esta operação.");
  if (!claimed.data) throw new Error("Já há uma operação em andamento neste serviço. Aguarde a conclusão.");
  try {
    const row = await getServiceConnection(client, org, service);
    if (!row) throw new Error("Configuração indisponível.");
    return await withGoogleServiceDeadline(() => task(row, async patch => {
      const saved = await client.from("google_service_connections").update({ ...patch, updated_at: new Date().toISOString() }).eq("organization_id", org).eq("service", service).eq("lease_id", lease).select("service").maybeSingle();
      if (saved.error || !saved.data) throw new Error("Não foi possível registrar o resultado. Confira o serviço antes de repetir.");
    }));
  } finally {
    await client.from("google_service_connections").update({ lease_id: null, lease_until: null }).eq("organization_id", org).eq("service", service).eq("lease_id", lease);
  }
}
