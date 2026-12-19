import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { schoolRoles } from "@/lib/admin/agent-school";
import { skills } from "@/lib/client-os/team";
import { catalogLevels, catalogPlans, type CatalogLevel, type CatalogPlan } from "@/lib/agent-catalog/roles";

export type CatalogOffer = {
  id: string; roleId: string; roleName: string; sector: string; operational: boolean; level: CatalogLevel;
  forSale: boolean; priceBrlMonth: number | null; minPlan: CatalogPlan; monthlyCreditCap: number; dailyTaskLimit: number;
  description: string; updatedAt: string;
};
export type CatalogPackage = {
  id: string; slug: string; name: string; description: string; roleIds: string[]; level: CatalogLevel; forSale: boolean;
  priceBrlMonth: number | null; minPlan: CatalogPlan; monthlyCreditCap: number; operational: boolean; updatedAt: string;
};

const levels = catalogLevels.map((l) => l.id) as CatalogLevel[];
const plans = catalogPlans.map((p) => p.id) as CatalogPlan[];
const planRank = (plan: CatalogPlan) => plans.indexOf(plan);
const higher = (a: CatalogPlan, b: CatalogPlan) => planRank(a) >= planRank(b) ? a : b;
const roleById = new Map(schoolRoles.map((r) => [r.id, r]));

/**
 * Defaults protect small accounts: the base office role starts at the plan where it already exists,
 * higher levels need higher plans, and new agency roles start at Pro. All of it is editable.
 */
function defaults(roleId: string, level: CatalogLevel) {
  const base = (skills.find((s) => s.id === roleId)?.from ?? "pro") as CatalogPlan;
  const minPlan = level === "junior" ? base : level === "pleno" ? higher(base, "pro") : "scale";
  const cap = { junior: 100, pleno: 300, senior: 800 }[level];
  const daily = { junior: 5, pleno: 15, senior: 40 }[level];
  return { min_plan: minPlan, monthly_credit_cap: cap, daily_task_limit: daily };
}

const num = (v: unknown) => v === null || v === undefined || v === "" ? null : Number(v);

function toOffer(row: Record<string, unknown>): CatalogOffer {
  const role = roleById.get(String(row.role_id));
  return {
    id: String(row.id), roleId: String(row.role_id), roleName: role?.name ?? String(row.role_id), sector: role?.sector ?? "",
    operational: role?.operational ?? false, level: row.level as CatalogLevel, forSale: row.for_sale === true,
    priceBrlMonth: num(row.price_brl_month), minPlan: row.min_plan as CatalogPlan, monthlyCreditCap: Number(row.monthly_credit_cap) || 0,
    dailyTaskLimit: Number(row.daily_task_limit) || 0, description: String(row.description ?? ""), updatedAt: String(row.updated_at),
  };
}
function toPackage(row: Record<string, unknown>): CatalogPackage {
  const roleIds = Array.isArray(row.role_ids) ? row.role_ids.map(String) : [];
  return {
    id: String(row.id), slug: String(row.slug), name: String(row.name), description: String(row.description ?? ""), roleIds,
    level: row.level as CatalogLevel, forSale: row.for_sale === true, priceBrlMonth: num(row.price_brl_month),
    minPlan: row.min_plan as CatalogPlan, monthlyCreditCap: Number(row.monthly_credit_cap) || 0,
    operational: roleIds.every((id) => roleById.get(id)?.operational === true), updatedAt: String(row.updated_at),
  };
}

const offerFields = "id,role_id,level,for_sale,price_brl_month,min_plan,monthly_credit_cap,daily_task_limit,description,updated_at";
const packageFields = "id,slug,name,description,role_ids,level,for_sale,price_brl_month,min_plan,monthly_credit_cap,updated_at";

/** Every School role has an offer per level; new roles appear on their own, not for sale. */
export async function listCatalog(client: SupabaseClient) {
  const seed = schoolRoles.flatMap((role) => levels.map((level) => ({ role_id: role.id, level, ...defaults(role.id, level) })));
  const seeded = await client.from("agent_catalog_offers").upsert(seed, { onConflict: "role_id,level", ignoreDuplicates: true });
  if (seeded.error) throw new Error("Não foi possível preparar o catálogo.");
  const [offers, packages] = await Promise.all([
    client.from("agent_catalog_offers").select(offerFields).order("role_id").limit(1000),
    client.from("agent_catalog_packages").select(packageFields).order("sort_order").limit(100),
  ]);
  if (offers.error || packages.error) throw new Error("Não foi possível ler o catálogo.");
  const order = new Map(schoolRoles.map((r, i) => [r.id, i]));
  return {
    offers: (offers.data ?? []).filter((r) => roleById.has(String(r.role_id))).map(toOffer)
      .sort((a, b) => (order.get(a.roleId)! - order.get(b.roleId)!) || levels.indexOf(a.level) - levels.indexOf(b.level)),
    packages: (packages.data ?? []).map(toPackage),
  };
}

function readCommercial(input: Record<string, unknown>) {
  const price = input.priceBrlMonth === null || input.priceBrlMonth === "" || input.priceBrlMonth === undefined ? null : Number(input.priceBrlMonth);
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 100000)) throw new Error("Preço inválido.");
  const minPlan = input.minPlan as CatalogPlan;
  if (!plans.includes(minPlan)) throw new Error("Plano mínimo inválido.");
  const cap = Number(input.monthlyCreditCap);
  if (!Number.isFinite(cap) || cap < 0 || cap > 1000000) throw new Error("Teto de créditos inválido.");
  const forSale = input.forSale === true;
  if (forSale && price === null) throw new Error("Defina o preço antes de colocar à venda.");
  if (forSale && cap <= 0) throw new Error("Defina o teto mensal de créditos antes de colocar à venda. Ele protege a carteira do cliente.");
  return { price_brl_month: price === null ? null : Math.round(price * 100) / 100, min_plan: minPlan, monthly_credit_cap: cap, for_sale: forSale };
}

export async function saveOffer(client: SupabaseClient, input: Record<string, unknown>, userId: string | null) {
  const role = roleById.get(String(input.roleId ?? ""));
  const level = input.level as CatalogLevel;
  if (!role || !levels.includes(level)) throw new Error("Função ou nível inexistente.");
  const commercial = readCommercial(input);
  if (commercial.for_sale && !role.operational) throw new Error(`${role.name} ainda está em preparação e não pode ser vendido.`);
  const daily = Number(input.dailyTaskLimit);
  if (!Number.isInteger(daily) || daily < 0 || daily > 10000) throw new Error("Limite diário inválido.");
  const description = typeof input.description === "string" ? input.description.trim().slice(0, 600) : "";
  const { data, error } = await client.from("agent_catalog_offers").upsert({
    role_id: role.id, level, ...commercial, daily_task_limit: daily, description, updated_by: userId, updated_at: new Date().toISOString(),
  }, { onConflict: "role_id,level" }).select(offerFields).single();
  if (error || !data) throw new Error("Não foi possível salvar a oferta.");
  return toOffer(data);
}

export async function savePackage(client: SupabaseClient, input: Record<string, unknown>, userId: string | null) {
  const slug = String(input.slug ?? "");
  const current = await client.from("agent_catalog_packages").select(packageFields).eq("slug", slug).maybeSingle();
  if (current.error || !current.data) throw new Error("Pacote inexistente.");
  const roleIds = Array.isArray(input.roleIds) ? [...new Set(input.roleIds.map(String))] : toPackage(current.data).roleIds;
  if (!roleIds.length || roleIds.length > 12 || roleIds.some((id) => !roleById.has(id))) throw new Error("Funções do pacote inválidas.");
  const level = (input.level ?? current.data.level) as CatalogLevel;
  if (!levels.includes(level)) throw new Error("Nível inválido.");
  const commercial = readCommercial(input);
  const notReady = roleIds.filter((id) => !roleById.get(id)!.operational).map((id) => roleById.get(id)!.name);
  if (commercial.for_sale && notReady.length) throw new Error(`Ainda em preparação: ${notReady.join(", ")}. O pacote não pode ser vendido.`);
  const name = typeof input.name === "string" && input.name.trim().length >= 2 ? input.name.trim().slice(0, 80) : String(current.data.name);
  const description = typeof input.description === "string" ? input.description.trim().slice(0, 600) : String(current.data.description ?? "");
  const { data, error } = await client.from("agent_catalog_packages").update({
    name, description, role_ids: roleIds, level, ...commercial, updated_by: userId, updated_at: new Date().toISOString(),
  }).eq("slug", slug).select(packageFields).single();
  if (error || !data) throw new Error("Não foi possível salvar o pacote.");
  return toPackage(data);
}
