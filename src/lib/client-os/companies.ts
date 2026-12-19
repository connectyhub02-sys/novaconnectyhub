import "server-only";
import { assertCanCreateCompany } from "@/lib/billing/contract-capacity";
import { assertContractAccess } from "@/lib/billing/contract-access";
import {loadAcceptedCustomTerms} from "@/lib/billing/custom-contracts";

import type { SupabaseClient } from "@supabase/supabase-js";

import { createServiceClient } from "@/lib/supabase/service";
import { createInitialCompany } from "@/lib/account/initial-company";

export type ClientCompany = {
  planLabel?: string;
  featureOverrides?:Record<string,boolean>;
  id: string;
  name: string;
  slug: string | null;
  brandLogoUrl: string | null;
  brandLogoAlt: string | null;
  planCode: string;
  status: string;
  role: string;
  createdAt: string | null;
};

type JsonRecord = Record<string, unknown>;

type OrganizationRow = {
  id: string;
  name: string;
  slug: string | null;
  plan_code: string;
  status: string;
  metadata?: JsonRecord | null;
  created_at: string | null;
};

type MembershipRow = {
  role: string;
  organizations: OrganizationRow | OrganizationRow[] | null;
};

const maxCompanyNameLength = 120;
const clientCompanySlugPrefix = "empresa-cliente-";
const organizationSelect = "id, name, slug, plan_code, status, metadata, created_at";
const organizationMembershipSelect = `role, organizations(${organizationSelect})`;

export async function listClientCompanies(
  userId: string,
  client: SupabaseClient = createServiceClient(),
): Promise<ClientCompany[]> {
  const { data, error } = await client
    .from("organization_members")
    .select(organizationMembershipSelect)
    .eq("user_id", userId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Nao foi possivel carregar as empresas: ${error.message}`);
  }

  return ((data ?? []) as MembershipRow[])
    .map((row) => mapCompany(row))
    .filter((company): company is ClientCompany => Boolean(company))
    .filter((company) => isClientWorkspaceCompany(company));
}

export async function createClientCompany(input: {
  userId: string;
  name: string;
  client?: SupabaseClient;
}) {
  const client = input.client ?? createServiceClient();
  const { data: memberships, error: scopeError } = await client.from("organization_members").select("organization_id").eq("user_id", input.userId).order("created_at").limit(1);
  if (scopeError) throw new Error("Não foi possível verificar as empresas da conta.");
  if (!memberships?.[0]) {
    const first = await createInitialCompany({ userId: input.userId, name: input.name, automatic: false, client });
    if (!first) throw new Error("Não foi possível criar a primeira empresa.");
    return { id: first.id, name: first.name, slug: first.slug, planCode: first.plan_code,
      status: first.status, createdAt: first.created_at, role: "owner", brandLogoUrl: null, brandLogoAlt: first.name } satisfies ClientCompany;
  }
  const contract = await assertContractAccess(memberships[0].organization_id, client);
  const name = normalizeCompanyName(input.name);
  const existingCompany = await findExistingClientCompanyByName({
    client,
    name,
    userId: input.userId,
  });

  if (existingCompany) {
    return existingCompany;
  }
  await assertCanCreateCompany(memberships[0].organization_id, client);

  const { data: organization, error: organizationError } = await client
    .from("organizations")
    .insert({
      name,
      slug: createCompanySlug(name),
      owner_id: input.userId,
      billing_organization_id: contract.billing_organization_id,
      plan_code: contract.plan_code,
      status: "active",
    })
    .select(organizationSelect)
    .single<OrganizationRow>();

  if (organizationError || !organization) {
    throw new Error(organizationError?.message ?? "Nao foi possivel cadastrar a empresa.");
  }

  const { error: memberError } = await client.from("organization_members").insert({
    organization_id: organization.id,
    user_id: input.userId,
    role: "owner",
  });

  if (memberError) {
    throw new Error(`Empresa criada, mas nao foi possivel vincular o usuario: ${memberError.message}`);
  }


  return {
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    brandLogoUrl: readString(readRecord(organization.metadata).brand_logo_url),
    brandLogoAlt: readString(readRecord(organization.metadata).brand_logo_alt) ?? organization.name,
    planCode: organization.plan_code,
    status: organization.status,
    role: "owner",
    createdAt: organization.created_at,
  } satisfies ClientCompany;
}

async function findExistingClientCompanyByName(input: {
  client: SupabaseClient;
  name: string;
  userId: string;
}) {
  const companies = await listClientCompanies(input.userId, input.client);
  const normalizedName = normalizeCompanyNameForComparison(input.name);

  return companies.find((company) => normalizeCompanyNameForComparison(company.name) === normalizedName) ?? null;
}

export async function deleteClientCompany(input: {
  userId: string;
  companyId: string;
  client?: SupabaseClient;
}) {
  const client = input.client ?? createServiceClient();
  const company = await requireClientCompanyAccess({
    userId: input.userId,
    companyId: input.companyId,
    client,
  });
  const linkedAgentsCount = await countLinkedCompanyAgents(client, company.id);

  if (linkedAgentsCount > 0) {
    throw new Error(linkedAgentsCount === 1
      ? "Esta empresa possui 1 agente vinculado. Exclua ou mova o agente para outra empresa antes de excluir."
      : `Esta empresa possui ${linkedAgentsCount} agentes vinculados. Exclua ou mova os agentes para outra empresa antes de excluir.`);
  }

  const { data, error } = await client
    .from("organizations")
    .update({ status: "archived", updated_at: new Date().toISOString() })
    .eq("id", company.id)
    .eq("owner_id", input.userId)
    .select(organizationSelect)
    .maybeSingle<OrganizationRow>();

  if (error) {
    throw new Error(`Nao foi possivel excluir a empresa: ${error.message}`);
  }

  if (!data) {
    throw new Error("Somente o dono da empresa pode excluir este cadastro.");
  }

  return company;
}

export async function updateClientCompany(input: {
  userId: string;
  companyId: string;
  name: string;
  client?: SupabaseClient;
}) {
  const client = input.client ?? createServiceClient();
  const company = await requireClientCompanyAccess({
    userId: input.userId,
    companyId: input.companyId,
    client,
  });

  const name = normalizeCompanyName(input.name);

  const { data, error } = await client
    .from("organizations")
    .update({ name, updated_at: new Date().toISOString() })
    .eq("id", company.id)
    .eq("owner_id", input.userId)
    .select(organizationSelect)
    .maybeSingle<OrganizationRow>();

  if (error) {
    throw new Error(`Nao foi possivel atualizar a empresa: ${error.message}`);
  }

  if (!data) {
    throw new Error("Somente o dono da empresa pode editar este cadastro.");
  }

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    brandLogoUrl: readString(readRecord(data.metadata).brand_logo_url),
    brandLogoAlt: readString(readRecord(data.metadata).brand_logo_alt) ?? data.name,
    planCode: data.plan_code,
    status: data.status,
    role: company.role,
    createdAt: data.created_at,
  } satisfies ClientCompany;
}

export async function requireClientCompanyAccess(input: {
  publishing?: boolean;
  userId: string;
  companyId: string;
  client?: SupabaseClient;
}) {
  const client = input.client ?? createServiceClient();
  const { data, error } = await client
    .from("organization_members")
    .select(organizationMembershipSelect)
    .eq("user_id", input.userId)
    .eq("organization_id", input.companyId)
    .maybeSingle<MembershipRow>();

  if (error) {
    throw new Error(`Nao foi possivel validar a empresa: ${error.message}`);
  }

  return validateCompany(data, client, input.publishing);
}

// Only for an authenticated managed key. Never grants a dashboard session or membership.
export async function managedMetaCompany(client: SupabaseClient, id: string, publishing?: boolean) {
  const { data, error } = await client.from("organizations").select(organizationSelect).eq("id",id).eq("status","active").maybeSingle<OrganizationRow>();
  if (error || !data) throw new Error("Empresa indisponível.");
  return validateCompany({ role:"admin", organizations:data }, client, publishing);
}

async function validateCompany(data: MembershipRow | null, client: SupabaseClient, publishing?: boolean) {
  const company = data ? mapCompany(data) : null;

  if (!company || !isClientWorkspaceCompany(company)) {
    throw new Error("Escolha uma empresa vinculada a sua conta.");
  }

  if(publishing){const {assertPublishingContract}=await import("@/lib/billing/publishing-service-access");await assertPublishingContract(company.id,client);}
  else await assertContractAccess(company.id, client);
  const terms=await loadAcceptedCustomTerms(client,company.id);
  if(terms)company.featureOverrides=terms.features;
  return company;
}

async function countLinkedCompanyAgents(client: SupabaseClient, companyId: string) {
  const { count, error } = await client
    .from("agent_registry")
    .select("id", { count: "exact", head: true })
    .eq("scope", "organization")
    .eq("organization_id", companyId)
    .neq("status", "archived")
    // O agente global é criado sozinho ao abrir Agentes e não aparece para o cliente,
    // então não pode impedir a exclusão da empresa.
    .neq("agent_code", "agente-whatsapp-global");

  if (error) {
    throw new Error(`Nao foi possivel validar agentes vinculados: ${error.message}`);
  }

  return count ?? 0;
}

function mapCompany(row: MembershipRow): ClientCompany | null {
  const organization = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;

  if (!organization) {
    return null;
  }

  return {
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    brandLogoUrl: readString(readRecord(organization.metadata).brand_logo_url),
    brandLogoAlt: readString(readRecord(organization.metadata).brand_logo_alt) ?? organization.name,
    planCode: organization.plan_code,
    status: organization.status,
    role: row.role,
    createdAt: organization.created_at,
  } satisfies ClientCompany;
}

function normalizeCompanyName(value: string) {
  const name = value.trim().replace(/\s+/g, " ");

  if (name.length < 2) {
    throw new Error("Informe o nome da empresa.");
  }

  if (name.length > maxCompanyNameLength) {
    throw new Error(`O nome da empresa pode ter no maximo ${maxCompanyNameLength} caracteres.`);
  }

  return name;
}

function createCompanySlug(value: string) {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42);

  return `${clientCompanySlugPrefix}${slug || "empresa"}-${Date.now().toString(36)}`;
}

function isClientWorkspaceCompany(company: ClientCompany) {
  return company.planCode !== "internal" && !isInactiveCompanyStatus(company.status);
}

function isInactiveCompanyStatus(status: string | null | undefined) {
  return ["archived", "blocked", "cancelled", "canceled"].includes(status ?? "");
}

function normalizeCompanyNameForComparison(value: string) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function readRecord(value: unknown): JsonRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
