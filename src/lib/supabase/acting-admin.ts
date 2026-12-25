import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import type { User } from "@supabase/supabase-js";
import { createServiceClient } from "./service";

/**
 * Max uses the panel's own actions without a browser session. Only the signed door (max-panel/gateway) opens this
 * context, after proving the device and that its owner is still a platform administrator. It lives in this process,
 * for one call: no header, cookie or parameter of a request can create it.
 */
type Acting = { userId: string; unitId?: string };
const slot = Symbol.for("connectyhub.acting-admin");
const shared = globalThis as unknown as Record<symbol, AsyncLocalStorage<Acting> | undefined>;
const storage = (shared[slot] ??= new AsyncLocalStorage<Acting>());

export const actingAdmin = () => storage.getStore() ?? null;
export const runAsAdmin = <T>(who: Acting, work: () => Promise<T>) => storage.run(who, work);

/** The account behind the call, read again each time: a removed administrator stops at once. */
export async function actingUser(): Promise<User | null> {
  const who = actingAdmin();
  if (!who) return null;
  const client = createServiceClient();
  const [account, profile] = await Promise.all([
    client.auth.admin.getUserById(who.userId),
    client.from("profiles").select("is_platform_admin").eq("id", who.userId).maybeSingle<{ is_platform_admin: boolean | null }>(),
  ]);
  return !account.error && profile.data?.is_platform_admin === true ? account.data.user : null;
}
