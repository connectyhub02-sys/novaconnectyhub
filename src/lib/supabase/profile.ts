import "server-only";
import { assertContractAccess } from "@/lib/billing/contract-access";
import {loadAcceptedCustomTerms} from "@/lib/billing/custom-contracts";

import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { readAuthUserAvatarUrl } from "@/lib/account/profile-avatar-sync";
import { isSupabaseAuthConfigured } from "./env";
import { actingAdmin, actingUser } from "./acting-admin";
import { createClient } from "./server";
import { createServiceClient } from "./service";
import { isAccountSignupComplete } from "@/lib/account/signup-completion";
import { grantTrialCredits, scheduleTrialConversionMessages, TRIAL_PLAN_CODE } from "@/lib/billing/trial";
import { sendTrialStartedNotification } from "@/lib/billing/trial-notifications";
import { readMetaReviewAccess } from "@/lib/auth/meta-review-access";
import { readLinkedinReviewAccess } from "@/lib/auth/linkedin-review-access";
import { createInitialCompany } from "@/lib/account/initial-company";
import { getAdminAssistedAccess } from "@/lib/admin-assisted-access";

export type CurrentProfile = {
  id: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  companyName: string | null;
  avatarUrl: string | null;
  trialWhatsappOptIn: boolean;
  trialWhatsappOptInAt: string | null;
  isPlatformAdmin: boolean;
};

export type CurrentOrganization = {
  featureOverrides?: Record<string,boolean>;
  id: string;
  name: string;
  slug: string | null;
  role: string;
  planCode: string;
  status: string;
};

export type CurrentWorkspace = {
  user: User;
  profile: CurrentProfile;
  /** Empresa em que o painel está trabalhando (a escolhida no seletor do menu). */
  organization: CurrentOrganization | null;
  /** Empresa principal da conta: plano, faturas, créditos, compras e acesso assistido. */
  accountOrganization: CurrentOrganization | null;
};

/** Cookie com a empresa escolhida no seletor do menu. Só vale se o usuário for membro dela. */
export const SELECTED_COMPANY_COOKIE = "connecty_company";

type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  company_name: string | null;
  trial_whatsapp_opt_in: boolean | null;
  trial_whatsapp_opt_in_at: string | null;
  is_platform_admin: boolean | null;
};

type LegacyProfileRow = Omit<ProfileRow, "trial_whatsapp_opt_in" | "trial_whatsapp_opt_in_at">;

type OrganizationMembershipRow = {
  role: string;
  organizations: {
    id: string;
    name: string;
    slug: string | null;
    plan_code: string;
    status: string;
  } | Array<{
    id: string;
    name: string;
    slug: string | null;
    plan_code: string;
    status: string;
  }> | null;
};

type OwnedOrganizationRow = {
  id: string;
  name: string;
  slug: string | null;
  plan_code: string;
  status: string;
  created_at: string | null;
};

/**
 * account: true devolve sempre a empresa principal da conta (cobrança, créditos, plano, compras).
 * Sem ela, organization é a empresa escolhida no seletor do menu.
 */
export async function getCurrentWorkspace(options: { allowRestricted?: boolean; account?: boolean } = {}): Promise<CurrentWorkspace | null> {
  if (!isSupabaseAuthConfigured()) {
    return null;
  }

  const user = actingAdmin() ? await actingUser() : await signedInUser();

  if (!user) {
    return null;
  }

  const profile = await getOrCreateProfile(user);
  const accountOrganization = await getPrimaryOrganization(user.id);
  const review = readMetaReviewAccess(user);
  const linkedinReview = readLinkedinReviewAccess(user);
  if (linkedinReview && (!linkedinReview.active || review || accountOrganization?.id !== linkedinReview.organizationId || profile.isPlatformAdmin)) return null;
  if (review && (!review.active || accountOrganization?.id !== review.organizationId || profile.isPlatformAdmin)) return null;
  // Administradores e a conta de avaliação da Meta ficam sempre na empresa principal.
  const organization = options.account || review || linkedinReview || profile.isPlatformAdmin || !accountOrganization
    ? accountOrganization
    : await getSelectedOrganization(user.id, accountOrganization);
  if (organization && !profile.isPlatformAdmin && !options.allowRestricted) await assertContractAccess(organization.id);
  if(organization&&!options.allowRestricted&&organization.planCode!=="internal"){
    const terms=await loadAcceptedCustomTerms(createServiceClient(),organization.id);
    if(terms)organization.featureOverrides=terms.features;
  }

  return {
    user,
    profile,
    organization,
    accountOrganization: accountOrganization && organization && accountOrganization.id === organization.id ? organization : accountOrganization,
  };
}

async function signedInUser() {
  const { data: { user }, error } = await (await createClient()).auth.getUser();
  return error ? null : user;
}

/** Empresa escolhida no menu, conferindo que o usuário é membro e que ela está ativa. */
async function getSelectedOrganization(userId: string, fallback: CurrentOrganization): Promise<CurrentOrganization> {
  const selectedId = (await cookies()).get(SELECTED_COMPANY_COOKIE)?.value;
  if (!selectedId || selectedId === fallback.id || !/^[0-9a-f-]{36}$/i.test(selectedId)) return fallback;
  const supabase = await createWorkspaceDataClient();
  const { data } = await supabase
    .from("organization_members")
    .select("role, organizations(id, name, slug, plan_code, status)")
    .eq("user_id", userId)
    .eq("organization_id", selectedId)
    .maybeSingle<OrganizationMembershipRow>();
  const organization = data ? readMembershipOrganization(data.organizations) : null;
  if (!data || !organization || organization.plan_code === "internal" || ["archived", "blocked", "cancelled", "canceled"].includes(organization.status)) return fallback;
  return { id: organization.id, name: organization.name, slug: organization.slug, planCode: organization.plan_code, status: organization.status, role: data.role };
}

export async function ensureStarterOrganization() {
  if (!isSupabaseAuthConfigured()) {
    return null;
  }

  const workspace = await getCurrentWorkspace({ allowRestricted: true, account: true });

  if (!workspace) {
    return null;
  }

  // Opening support must not silently provision a trial or send onboarding messages.
  // The operator can inspect the account and explicitly create its workspace.
  if (!workspace.organization && await getAdminAssistedAccess(workspace)) {
    return null;
  }

  const supabase = await createWorkspaceDataClient();
  const signupComplete = workspace.profile.isPlatformAdmin
    || await isAccountSignupComplete({ userId: workspace.user.id, client: supabase }).catch(() => false);

  if (workspace.organization) {
    if (!workspace.profile.isPlatformAdmin && workspace.organization.planCode === TRIAL_PLAN_CODE && workspace.organization.status !== "trial_expired" && signupComplete) {
      if (workspace.organization.status === "trial_pending") {
        await supabase
          .from("organizations")
          .update({ status: "trial", updated_at: new Date().toISOString() })
          .eq("id", workspace.organization.id);
      }

      await ensureTrialSetup({
        organizationId: workspace.organization.id,
        userId: workspace.user.id,
        optIn: workspace.profile.trialWhatsappOptIn,
        client: supabase,
      });
    }

    return workspace.organization;
  }

  if (workspace.profile.isPlatformAdmin) {
    return null;
  }

  const existingOrganization = await findExistingOwnedOrganization(supabase, workspace.user.id);

  if (existingOrganization) {
    await ensureOwnerMembership({
      client: supabase,
      organizationId: existingOrganization.id,
      userId: workspace.user.id,
    });

    if (existingOrganization.plan_code === TRIAL_PLAN_CODE && existingOrganization.status !== "trial_expired" && signupComplete) {
      if (existingOrganization.status === "trial_pending") {
        await supabase
          .from("organizations")
          .update({ status: "trial", updated_at: new Date().toISOString() })
          .eq("id", existingOrganization.id);
        existingOrganization.status = "trial";
      }

      await ensureTrialSetup({
        organizationId: existingOrganization.id,
        userId: workspace.user.id,
        optIn: workspace.profile.trialWhatsappOptIn,
        client: supabase,
      });
    }

    return mapOwnedOrganization(existingOrganization);
  }

  if (!signupComplete) {
    return null;
  }

  if (workspace.user.user_metadata?.signup_intent === "intelligence_service") {
    const result = await supabase.rpc("ensure_intelligence_workspace", { p_user: workspace.user.id });
    if (result.error) throw new Error("Não foi possível preparar a conta de consultas.");
    return result.data ? mapOwnedOrganization(result.data) : null;
  }

  if (workspace.user.user_metadata?.signup_intent === "video_service") {
    const result = await supabase.rpc("ensure_video_service_workspace", { p_user: workspace.user.id });
    if (result.error) throw new Error("Não foi possível preparar a conta de serviços.");
    return result.data ? mapOwnedOrganization(result.data) : null;
  }

  const starterOrganization = await createInitialCompany({
    client: supabase, userId: workspace.user.id, automatic: true,
  });
  if (!starterOrganization) return null;
  // Trial provisioning is atomic in the first-company RPC. No personal-name fallback.
  if (starterOrganization.status === "trial") {
    await ensureTrialSetup({ organizationId: starterOrganization.id, userId: workspace.user.id,
      optIn: workspace.profile.trialWhatsappOptIn, client: supabase });
  }
  return mapOwnedOrganization(starterOrganization);
}

async function findExistingOwnedOrganization(
  client: Awaited<ReturnType<typeof createWorkspaceDataClient>>,
  userId: string,
) {
  const { data } = await client
    .from("organizations")
    .select("id, name, slug, plan_code, status, created_at")
    .eq("owner_id", userId)
    .order("created_at", { ascending: true })
    .limit(50);

  const organizations = ((data ?? []) as OwnedOrganizationRow[])
    .filter((organization) => organization.plan_code !== "internal");

  return organizations.find((organization) => !isInactiveOrganizationStatus(organization.status))
    ?? null;
}

async function ensureOwnerMembership(input: {
  client: Awaited<ReturnType<typeof createWorkspaceDataClient>>;
  organizationId: string;
  userId: string;
}) {
  const { data } = await input.client
    .from("organization_members")
    .select("organization_id")
    .eq("organization_id", input.organizationId)
    .eq("user_id", input.userId)
    .maybeSingle<{ organization_id: string }>();

  if (data) {
    return;
  }

  const { error } = await input.client.from("organization_members").insert({
    organization_id: input.organizationId,
    user_id: input.userId,
    role: "owner",
  });

  if (error && error.code !== "23505") {
    throw new Error(`Nao foi possivel vincular o usuario ao workspace: ${error.message}`);
  }
}

function mapOwnedOrganization(organization: OwnedOrganizationRow): CurrentOrganization {
  return {
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    planCode: organization.plan_code,
    status: organization.status,
    role: "owner",
  };
}

async function getOrCreateProfile(user: User): Promise<CurrentProfile> {
  const supabase = await createWorkspaceDataClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, phone, company_name, trial_whatsapp_opt_in, trial_whatsapp_opt_in_at, is_platform_admin")
    .eq("id", user.id)
    .maybeSingle<ProfileRow>();

  if (data) {
    return mapProfile(data, user);
  }

  if (error) {
    const { data: legacyData } = await supabase
      .from("profiles")
      .select("id, email, full_name, phone, company_name, is_platform_admin")
      .eq("id", user.id)
      .maybeSingle<LegacyProfileRow>();

    if (legacyData) {
      return mapLegacyProfile(legacyData, user);
    }
  }

  const metadata = user.user_metadata ?? {};
  const { data: inserted, error: insertError } = await supabase
    .from("profiles")
    .insert({
      id: user.id,
      email: user.email,
      full_name: typeof metadata.full_name === "string" ? metadata.full_name : null,
      phone: typeof metadata.phone === "string" ? metadata.phone : null,
      company_name: typeof metadata.company_name === "string" ? metadata.company_name : null,
      trial_whatsapp_opt_in: readBoolean(metadata.trial_whatsapp_opt_in),
      trial_whatsapp_opt_in_at: typeof metadata.trial_whatsapp_opt_in_at === "string" ? metadata.trial_whatsapp_opt_in_at : null,
      trial_whatsapp_opt_in_source: typeof metadata.trial_whatsapp_opt_in_source === "string" ? metadata.trial_whatsapp_opt_in_source : null,
    })
    .select("id, email, full_name, phone, company_name, trial_whatsapp_opt_in, trial_whatsapp_opt_in_at, is_platform_admin")
    .single<ProfileRow>();

  if (!inserted && insertError) {
    const { data: legacyInserted } = await supabase
      .from("profiles")
      .insert({
        id: user.id,
        email: user.email,
        full_name: typeof metadata.full_name === "string" ? metadata.full_name : null,
        phone: typeof metadata.phone === "string" ? metadata.phone : null,
        company_name: typeof metadata.company_name === "string" ? metadata.company_name : null,
      })
      .select("id, email, full_name, phone, company_name, is_platform_admin")
      .single<LegacyProfileRow>();

    if (legacyInserted) {
      return mapLegacyProfile(legacyInserted, user);
    }
  }

  return inserted
    ? mapProfile(inserted, user)
    : {
        id: user.id,
        email: user.email ?? null,
        fullName: null,
        phone: null,
        companyName: null,
        avatarUrl: readAvatarUrl(user),
        trialWhatsappOptIn: readBoolean(metadata.trial_whatsapp_opt_in),
        trialWhatsappOptInAt: typeof metadata.trial_whatsapp_opt_in_at === "string" ? metadata.trial_whatsapp_opt_in_at : null,
        isPlatformAdmin: false,
      };
}

async function getPrimaryOrganization(userId: string): Promise<CurrentOrganization | null> {
  const supabase = await createWorkspaceDataClient();
  const { data } = await supabase
    .from("organization_members")
    .select("role, organizations(id, name, slug, plan_code, status)")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(50)
    .returns<OrganizationMembershipRow[]>();

  const membership = (data ?? []).find((row) => {
    const organization = readMembershipOrganization(row.organizations);
    return Boolean(organization);
  });
  const organization = membership ? readMembershipOrganization(membership.organizations) : null;

  if (!membership || !organization) {
    return null;
  }

  return {
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    planCode: organization.plan_code,
    status: organization.status,
    role: membership.role,
  };
}

function readMembershipOrganization(organization: OrganizationMembershipRow["organizations"]) {
  return Array.isArray(organization) ? organization[0] ?? null : organization;
}

function mapProfile(row: ProfileRow, user: User): CurrentProfile {
  return {
    id: row.id,
    email: row.email ?? user.email ?? null,
    fullName: row.full_name,
    phone: row.phone,
    companyName: row.company_name,
    avatarUrl: readAvatarUrl(user),
    trialWhatsappOptIn: Boolean(row.trial_whatsapp_opt_in),
    trialWhatsappOptInAt: row.trial_whatsapp_opt_in_at,
    isPlatformAdmin: Boolean(row.is_platform_admin),
  };
}

function mapLegacyProfile(row: LegacyProfileRow, user: User): CurrentProfile {
  return mapProfile({
    ...row,
    trial_whatsapp_opt_in: readBoolean(user.user_metadata?.trial_whatsapp_opt_in),
    trial_whatsapp_opt_in_at: typeof user.user_metadata?.trial_whatsapp_opt_in_at === "string"
      ? user.user_metadata.trial_whatsapp_opt_in_at
      : null,
  }, user);
}

async function ensureTrialSetup(input: {
  organizationId: string;
  userId: string;
  optIn: boolean;
  client: Awaited<ReturnType<typeof createWorkspaceDataClient>>;
}) {
  try {
    await grantTrialCredits({
      organizationId: input.organizationId,
      userId: input.userId,
      externalReference: `trial:${input.organizationId}`,
      client: input.client,
    });
  } catch (error) {
    console.warn("Nao foi possivel preparar creditos de teste.", error);
    return;
  }

  await scheduleTrialConversionMessages({
    organizationId: input.organizationId,
    userId: input.userId,
    optIn: input.optIn,
    client: input.client,
  }).catch(() => 0);

  if (input.optIn) {
    await sendTrialStartedNotification({
      organizationId: input.organizationId,
      client: input.client,
    }).catch(() => null);
  }
}

function readAvatarUrl(user: User) {
  return readAuthUserAvatarUrl(user);
}

function readBoolean(value: unknown) {
  return value === true || value === "true";
}

function isInactiveOrganizationStatus(status: string | null | undefined) {
  return ["archived", "blocked", "cancelled", "canceled"].includes(status ?? "");
}

async function createWorkspaceDataClient() {
  try {
    return createServiceClient();
  } catch {
    return createClient();
  }
}
