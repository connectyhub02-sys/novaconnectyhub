import type { SupabaseClient, User } from "@supabase/supabase-js";

export const SECOND_STEP_PATH = "/confirmar-acesso";

/** Reachable with only the password: the confirmation itself, leaving, and the recovery link. */
const openWhileWaiting = new Set([SECOND_STEP_PATH, "/auth/signout", "/api/account/nova-senha"]);

export function waitsForSecondStep(pathname: string) {
  if (openWhileWaiting.has(pathname)) return false;
  return /^\/(admin|dashboard|api)(\/|$)/.test(pathname) || ["/login", "/cadastro", "/iniciar"].includes(pathname);
}

/** Level written in the signed token. Call only after getUser() has validated that same token. */
export function tokenLevel(accessToken: string | null | undefined) {
  try {
    const claims = JSON.parse(atob(String(accessToken).split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return claims.aal === "aal2" ? "aal2" : "aal1";
  } catch { return "aal1"; }
}

/** True when the account has an authenticator and this session only typed the password (or used Google). */
export async function needsSecondStep(client: SupabaseClient, user: Pick<User, "factors">) {
  if (!user.factors?.some(factor => factor.status === "verified")) return false;
  const { data } = await client.auth.getSession();
  return tokenLevel(data.session?.access_token) !== "aal2";
}

export function secondStepDestination(next: string | null | undefined) {
  return next && /^\/(admin|dashboard)(\/|\?|$)/.test(next) && !/[\\\r\n]/.test(next) ? next : "/admin";
}
