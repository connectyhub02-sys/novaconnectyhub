import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { loadAuthUserAvatarState, syncAuthUserWhatsappAvatar } from "@/lib/account/profile-avatar-sync";
import { findWhatsappAvatar } from "@/lib/account/whatsapp-avatar";
import { decryptCredentialValue } from "@/lib/security/credentials-crypto";
import { loadUazapiCredentials, type UazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";

type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  phone_normalized: string | null;
  phone_whatsapp_exists: boolean | null;
};

type BillingSettingsRow = {
  billing_whatsapp_agent_id: string | null;
};

type WhatsappInstanceRow = {
  id: string;
  status: string | null;
  instance_token_encrypted: string | null;
};

type WhatsappLookupTransport = {
  credentials: UazapiCredentials;
  token: string;
  instance: WhatsappInstanceRow;
};

export type AdminUserWhatsappAvatarResult = {
  userId: string;
  phone: string | null;
  phoneNormalized: string | null;
  phoneWhatsappExists: boolean | null;
  avatarUrl: string | null;
  avatarSource: string | null;
  avatarSyncedAt: string | null;
  avatarSyncStatus: "synced" | "not_found";
  message: string;
};

export async function syncAdminUserWhatsappAvatar(input: {
  client: SupabaseClient;
  userId: string;
  actorId: string;
}): Promise<AdminUserWhatsappAvatarResult> {
  const profile = await loadProfile(input.client, input.userId);
  const phoneNormalized = normalizeBrazilPhone(profile.phone_normalized ?? profile.phone);

  if (!phoneNormalized) {
    throw new Error("Este usuario ainda nao possui WhatsApp salvo no cadastro.");
  }

  const transport = await loadWhatsappLookupTransport(input.client);
  const image = await findWhatsappAvatar((path, body) => callUazapi(transport.credentials, path, { token: transport.token, body }), phoneNormalized);
  const syncedAt = new Date().toISOString();
  const avatarUrl = await syncAuthUserWhatsappAvatar({ client: input.client, userId: input.userId, image, syncedAt });

  if (image && !avatarUrl) {
    throw new Error("Nao foi possivel salvar a foto no perfil.");
  }

  const current = await loadAuthUserAvatarState(input.client, input.userId);

  if (image) {
    await input.client
      .from("profiles")
      .update({
        phone_whatsapp_exists: true,
        phone_whatsapp_checked_at: syncedAt,
        updated_at: syncedAt,
      })
      .eq("id", input.userId);
  }

  await input.client.from("maintenance_audit_logs").insert({
    actor_id: input.actorId,
    event_type: image ? "profile.whatsapp_avatar_synced" : "profile.whatsapp_avatar_not_found",
    target_table: "profiles",
    target_id: input.userId,
    metadata: {
      phonePreview: formatPhonePreview(phoneNormalized),
      whatsappInstanceId: transport.instance.id,
      source: image?.source ?? null,
    },
  });

  return {
    userId: input.userId,
    phone: profile.phone,
    phoneNormalized,
    phoneWhatsappExists: image ? true : profile.phone_whatsapp_exists,
    avatarUrl,
    avatarSource: current?.avatarSource ?? null,
    avatarSyncedAt: image ? syncedAt : null,
    avatarSyncStatus: image ? "synced" : "not_found",
    message: image
      ? "Foto do WhatsApp sincronizada no perfil do cliente."
      : "Nao encontramos uma foto publica para este WhatsApp. As iniciais continuam como fallback.",
  };
}

async function loadProfile(client: SupabaseClient, userId: string) {
  const { data, error } = await client
    .from("profiles")
    .select("id, email, full_name, phone, phone_normalized, phone_whatsapp_exists")
    .eq("id", userId)
    .maybeSingle<ProfileRow>();

  if (error) {
    throw new Error(`Nao foi possivel carregar o perfil: ${error.message}`);
  }

  if (!data) {
    throw new Error("Perfil do usuario nao encontrado.");
  }

  return data;
}

async function loadWhatsappLookupTransport(client: SupabaseClient): Promise<WhatsappLookupTransport> {
  const [credentials, settings] = await Promise.all([
    loadUazapiCredentials(client),
    loadBillingSettings(client),
  ]);
  const preferredInstance = settings?.billing_whatsapp_agent_id
    ? await loadPlatformWhatsappInstance(client, settings.billing_whatsapp_agent_id)
    : null;
  const instance = preferredInstance ?? await loadPlatformWhatsappInstance(client, null);

  if (!instance?.instance_token_encrypted || instance.status !== "connected") {
    throw new Error("Conecte um WhatsApp interno da ConnectyHub para buscar fotos dos clientes.");
  }

  const token = decryptCredentialValue(instance.instance_token_encrypted);

  return { credentials, token, instance };
}

async function loadBillingSettings(client: SupabaseClient) {
  const { data, error } = await client
    .from("platform_billing_settings")
    .select("billing_whatsapp_agent_id")
    .eq("setting_key", "default")
    .maybeSingle<BillingSettingsRow>();

  if (error) {
    throw new Error(`Nao foi possivel carregar configuracao de billing: ${error.message}`);
  }

  return data ?? null;
}

async function loadPlatformWhatsappInstance(client: SupabaseClient, agentId: string | null) {
  let query = client
    .from("whatsapp_instances")
    .select("id, status, instance_token_encrypted")
    .eq("provider", "uazapi")
    .eq("status", "connected")
    .contains("metadata", { admin_whatsapp: true, platform_whatsapp: true })
    .order("updated_at", { ascending: false })
    .limit(1);

  if (agentId) {
    query = query.contains("metadata", { agent_id: agentId });
  }

  const { data, error } = await query.maybeSingle<WhatsappInstanceRow>();

  if (error) {
    throw new Error(`Nao foi possivel carregar WhatsApp interno: ${error.message}`);
  }

  return data ?? null;
}

async function callUazapi(
  credentials: UazapiCredentials,
  path: string,
  options: {
    body: unknown;
    token: string;
  },
) {
  const response = await fetch(`${credentials.baseUrl}${path}`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      token: options.token,
    },
    body: JSON.stringify(options.body),
    cache: "no-store",
  });
  const data = await readResponse(response);

  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

async function readResponse(response: Response) {
  const text = await response.text().catch(() => "");

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function normalizeBrazilPhone(value: string | null | undefined) {
  let digits = String(value ?? "").replace(/\D/g, "");

  if (!digits) {
    return null;
  }

  if ((digits.length === 10 || digits.length === 11) && !digits.startsWith("55")) {
    digits = `55${digits}`;
  }

  return digits.startsWith("55") && (digits.length === 12 || digits.length === 13) ? digits : null;
}

function formatPhonePreview(phoneNormalized: string) {
  return `${phoneNormalized.slice(0, 4)}****${phoneNormalized.slice(-4)}`;
}
