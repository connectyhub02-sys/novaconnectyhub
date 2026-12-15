"use server";

import { revalidatePath } from "next/cache";
import { isIP } from "node:net";

import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

const pagePath = "/admin/seguranca";

async function requireAdmin() {
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) throw new Error("Acesso negado.");
  return workspace.profile.id as string;
}

function readIp(formData: FormData, allowRange = false) {
  const value = String(formData.get("ip") ?? "").trim();
  if (isIP(value)) return value;
  if (allowRange) {
    const [base, bits] = value.split("/");
    if (isIP(base) === 4 && /^\d{1,2}$/.test(bits ?? "") && Number(bits) >= 8 && Number(bits) <= 32) return value;
  }
  throw new Error("IP inválido.");
}

export async function blockEdgeIp(formData: FormData) {
  const adminId = await requireAdmin();
  const ip = readIp(formData);
  const hours = Number(formData.get("hours") ?? 24);
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300) || "Bloqueio manual pelo admin";
  const client = createServiceClient();
  const { data: allowed } = await client.from("edge_ip_allowlist").select("ip").eq("ip", ip).maybeSingle();
  if (allowed) throw new Error("Este IP está na lista de liberados. Tire da lista antes de bloquear.");
  await client.from("edge_ip_blocks").update({ lifted_at: new Date().toISOString(), lifted_by: adminId }).eq("ip", ip).is("lifted_at", null);
  const { error } = await client.from("edge_ip_blocks").insert({
    ip, reason, source: "manual", created_by: adminId,
    expires_at: hours > 0 ? new Date(Date.now() + hours * 3_600_000).toISOString() : null,
  });
  if (error) throw new Error(error.message);
  revalidatePath(pagePath);
}

export async function unblockEdgeIp(formData: FormData) {
  const adminId = await requireAdmin();
  const ip = readIp(formData);
  const { error } = await createServiceClient().from("edge_ip_blocks")
    .update({ lifted_at: new Date().toISOString(), lifted_by: adminId }).eq("ip", ip).is("lifted_at", null);
  if (error) throw new Error(error.message);
  revalidatePath(pagePath);
}

export async function allowEdgeIp(formData: FormData) {
  const adminId = await requireAdmin();
  const ip = readIp(formData, true);
  const label = String(formData.get("label") ?? "").trim().slice(0, 120) || "Liberado pelo admin";
  const client = createServiceClient();
  const { error } = await client.from("edge_ip_allowlist").upsert({ ip, label, created_by: adminId });
  if (error) throw new Error(error.message);
  await client.from("edge_ip_blocks").update({ lifted_at: new Date().toISOString(), lifted_by: adminId }).eq("ip", ip).is("lifted_at", null);
  revalidatePath(pagePath);
}

export async function removeEdgeAllow(formData: FormData) {
  await requireAdmin();
  const ip = readIp(formData, true);
  if (["127.0.0.1", "::1", "13.140.34.227", "172.16.0.0/12"].includes(ip)) throw new Error("Este IP é do próprio servidor e não pode sair da lista.");
  const { error } = await createServiceClient().from("edge_ip_allowlist").delete().eq("ip", ip);
  if (error) throw new Error(error.message);
  revalidatePath(pagePath);
}
