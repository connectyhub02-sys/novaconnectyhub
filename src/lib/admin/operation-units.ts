import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { actingAdmin } from "@/lib/supabase/acting-admin";
import { createServiceClient } from "@/lib/supabase/service";

/**
 * Companies of the ConnectyHub itself (Mentoria and other products). They hang from the
 * head office contract (billing_organization_id), keep the internal plan and are the only
 * organizations an administrator can switch the operation to. Customers are never units.
 */
export const HEAD_OFFICE_SLUG = "connectyhub-platform-whatsapp";
export const OPERATION_UNIT_COOKIE = "connecty_operation_unit";

export type OperationUnit = { id: string; name: string; slug: string; status: string; plan_code: string; created_at: string;
  metadata: Record<string, unknown> | null; head: boolean };

const fields = "id,name,slug,status,plan_code,created_at,metadata,billing_organization_id";

export const getHeadOfficeRow = cache(async () => {
  const { data, error } = await createServiceClient().from("organizations").select(fields)
    .eq("slug", HEAD_OFFICE_SLUG).eq("plan_code", "internal").eq("status", "active").single();
  if (error || !data || data.slug !== HEAD_OFFICE_SLUG) throw new Error("Operação interna da ConnectyHub indisponível.");
  return { ...data, head: true } as OperationUnit;
});

export const listOperationUnits = cache(async (): Promise<OperationUnit[]> => {
  const head = await getHeadOfficeRow();
  const { data } = await createServiceClient().from("organizations").select(fields)
    .eq("billing_organization_id", head.id).eq("plan_code", "internal").eq("status", "active").order("created_at");
  return [head, ...(data ?? []).filter(o => o.id !== head.id).map(o => ({ ...o, head: false }) as OperationUnit)];
});

/** The unit chosen in the admin switcher, validated against the list. Defaults to the head office. */
export const selectedOperationUnit = cache(async (): Promise<OperationUnit> => {
  const units = await listOperationUnits();
  const acting = actingAdmin();
  if (acting) {
    const unit = acting.unitId ? units.find(u => u.id === acting.unitId) : units[0];
    if (!unit) throw new Error("Empresa fora da operação da ConnectyHub.");
    return unit;
  }
  const chosen = (await cookies()).get(OPERATION_UNIT_COOKIE)?.value;
  return units.find(u => u.id === chosen) ?? units[0];
});

export async function isOperationUnit(id: string) {
  return (await listOperationUnits()).some(u => u.id === id);
}

export async function createOperationUnit(name: string) {
  const clean = name.replace(/\s+/g, " ").trim().slice(0, 80);
  if (clean.length < 2) throw new Error("Informe o nome da empresa.");
  const head = await getHeadOfficeRow();
  const units = await listOperationUnits();
  const same = units.find(u => u.name.toLowerCase() === clean.toLowerCase());
  if (same) return same;
  const client = createServiceClient();
  const { data: owner } = await client.from("organizations").select("owner_id").eq("id", head.id).single();
  const slug = "connectyhub-" + (clean.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 36) || "empresa") + "-" + randomUUID().slice(0, 6);
  const { data, error } = await client.from("organizations").insert({
    name: clean, slug, owner_id: owner?.owner_id ?? null, billing_organization_id: head.id, plan_code: "internal", status: "active",
    metadata: { operation_unit: true },
  }).select(fields).single();
  if (error || !data) throw new Error("Não foi possível criar a empresa agora.");
  return { ...data, head: false } as OperationUnit;
}
