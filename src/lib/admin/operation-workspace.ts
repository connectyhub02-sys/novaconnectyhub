import "server-only";
import { cache } from "react";
import { getCurrentWorkspace, type CurrentWorkspace } from "@/lib/supabase/profile";
import { selectedOperationUnit } from "@/lib/admin/operation-units";
import { listClientCompanies, requireClientCompanyAccess, type ClientCompany } from "@/lib/client-os/companies";

// Resolve the operator from the authenticated request. No tenant identifier from
// the URL, body or first membership can select it. Administrators work in the head
// office or in one of its own units (Mentoria and other ConnectyHub companies),
// chosen in the admin switcher and validated against the head office contract.
const headOffice = cache(async (): Promise<ClientCompany> => {
  const data = await selectedOperationUnit();
  return {
    id: data.id, name: data.name, slug: data.slug, status: data.status, planCode: data.plan_code,
    role: "owner", createdAt: data.created_at, brandLogoUrl: (data.metadata?.brand_logo_url as string | undefined) ?? null,
    brandLogoAlt: (data.metadata?.brand_logo_alt as string | undefined) ?? data.name,
  };
});

const session = cache(async (account: boolean, allowRestricted: boolean) => {
  const w = await getCurrentWorkspace({ account, allowRestricted });
  if (!w?.profile?.isPlatformAdmin) return w;
  const organization = await headOffice();
  return { ...w, organization, accountOrganization: organization };
});

export function getOperationWorkspace(options: {account?: boolean; allowRestricted?: boolean} = {}): Promise<CurrentWorkspace | null> {
  return session(!!options.account, !!options.allowRestricted);
}

async function ownCompany(userId: string) {
  const workspace = await getOperationWorkspace();
  if (!workspace || workspace.user.id !== userId) throw new Error("Sessão inválida.");
  return workspace.profile?.isPlatformAdmin ? headOffice() : null;
}

export async function requireHeadOffice(userId: string, companyId: string) {
  const office = await ownCompany(userId);
  if (!office || office.id !== companyId) throw new Error("Acesso restrito à sede.");
  return office;
}

export async function listOperationCompanies(...args: Parameters<typeof listClientCompanies>) {
  const company = await ownCompany(args[0]);
  return company ? [company] : listClientCompanies(...args);
}

export async function requireOperationCompanyAccess(input: Parameters<typeof requireClientCompanyAccess>[0]) {
  const company = await ownCompany(input.userId);
  if (!company) return requireClientCompanyAccess(input);
  if (company.id !== input.companyId) throw new Error("Empresa fora da operação da ConnectyHub.");
  return company;
}
