import "server-only";
import {googlePath} from "./locations";
import { NextResponse } from "next/server";
import {
  encryptCredentialValue,
  decryptCredentialValue,
} from "@/lib/security/credentials-crypto";
import {
  buildGoogleAuthorizationUrl,
  exchangeGoogleAuthorizationCode,
  loadGoogleGuidedOAuthConfig,
  getAppBaseUrl,
} from "@/lib/client-os/guided-oauth";
import { googleRequest } from "@/lib/automations/agenda-google-api";
import { pilotScope, pilotPath, type Scope } from "./access";

export const scopes = {
  contacts: "contacts.readonly",
  drive: "drive.file",
  meet: "meetings.space.readonly",
} as const;
export type Product = keyof typeof scopes;
const permission = (name: Product) =>
  "https://www.googleapis.com/auth/" + scopes[name];
function scoped(raw: unknown, product: Product) {
  if (typeof raw !== "string") return false;
  const grants = raw.trim().split(/\s+/);
  const allowed = [
    permission(product),
    "email",
    "openid",
    "https://www.googleapis.com/auth/userinfo.email",
  ];
  return (
    grants.includes(permission(product)) &&
    grants.every((x) => allowed.includes(x))
  );
}

export async function connectGoogle(
  { db, org, user }: Scope,
  product: Product,
) {
  const state = crypto.randomUUID();
  const config = await loadGoogleGuidedOAuthConfig({ client: db });
  const { error } = await db
    .from("pilot_oauth_states")
    .insert({ user_id: user, organization_id: org, state, product });
  if (error) throw Error("storage");
  const url = new URL(
    buildGoogleAuthorizationUrl({
      state: "pilot_" + state,
      config: { ...config, scopes: ["openid", "email", permission(product)] },
    }),
  );
  url.searchParams.set("include_granted_scopes", "false");
  url.searchParams.set("prompt", "select_account consent");
  return { url: url.href };
}

export async function finishPilotGoogle(state: string, code: string | null) {
  const scope = await pilotScope();
  if (!scope) return new NextResponse(null, { status: 404 });
  const { db, org, user } = scope;
  const back = new URL(pilotPath(scope.profile.isPlatformAdmin), getAppBaseUrl());
  try {
    const pending = await db
      .from("pilot_oauth_states")
      .delete()
      .eq("user_id", user)
      .eq("organization_id", org)
      .eq("state", state.slice(6))
      .gt("expires_at", new Date().toISOString())
      .select("product")
      .single();
    if (!pending.data) throw Error("state");
    back.pathname=googlePath(pending.data.product,scope.profile.isPlatformAdmin);
    if (!code) throw Error("state");
    const product = pending.data.product as Product;
    const token = await exchangeGoogleAuthorizationCode({
      code,
      config: await loadGoogleGuidedOAuthConfig({ client: db }),
    });
    if (
      !scoped(token.scope, product) ||
      !token.access_token ||
      !token.refresh_token
    )
      throw Error("permission");
    const { data } = await googleRequest<{
      email: string;
      verified_email: boolean;
    }>("https://www.googleapis.com/oauth2/v2/userinfo", token.access_token);
    if (!data?.verified_email || !data.email) throw Error("identity");
    const saved = await db
      .from("pilot_google_links")
      .upsert(
        {
          user_id: user,
          organization_id: org,
          product,
          account: data.email,
          linked_at: new Date().toISOString(),
          refresh_encrypted: encryptCredentialValue(token.refresh_token),
        },
        { onConflict: "organization_id,user_id,product" },
      );
    if (saved.error) throw Error("storage");
    back.searchParams.set("google", product);
  } catch (e) {
    // Reason only: never the code, the tokens or the account.
    console.error("google_connection_failed", back.pathname, e instanceof Error ? e.message : "unknown");
    back.searchParams.set("google", "error");
  }
  return NextResponse.redirect(back);
}

export async function pilotGoogleToken(
  { db, org, user }: Scope,
  product: Product,
) {
  const { data } = await db
    .from("pilot_google_links")
    .select("refresh_encrypted,account")
    .eq("user_id", user)
    .eq("organization_id", org)
    .eq("product", product)
    .single();
  if (!data) throw Error("authorization");
  const config = await loadGoogleGuidedOAuthConfig({ client: db });
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      grant_type: "refresh_token",
      refresh_token: decryptCredentialValue(data.refresh_encrypted),
    }),
  });
  const result = await r.json();
  if (!r.ok || !result.access_token || !scoped(result.scope, product))
    throw Error("authorization");
  return { token: String(result.access_token), account: String(data.account) };
}
