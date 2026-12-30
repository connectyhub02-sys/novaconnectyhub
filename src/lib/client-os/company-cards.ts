import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readBusinessActivity } from "@/lib/client-os/business-activity";
import { describeAnswer, visibleQuestions, type Answers } from "@/lib/company-profile/questions";
import { readCompanyProfile, withPlace } from "@/lib/company-profile/server";
import { listOrganizationLocations } from "@/lib/company-locations/server";
import { readWhatsappInstanceProfileImageUrl } from "@/lib/whatsapp/instance-profile-image";
import type { ClientCompany } from "./companies";

/** The short facts shown on each company of the Empresa page. */
export type CompanyCard = { companyId: string; place: string | null; hours: string | null; sells: string | null; phone: string | null; photoUrl: string | null; setup: "done" | "started" | "none" };

export async function readCompanyCards(client: SupabaseClient, companies: readonly ClientCompany[]): Promise<CompanyCard[]> {
  const ids = companies.map(company => company.id);
  if (!ids.length) return [];
  const { data: instances } = await client.from("whatsapp_instances").select("organization_id,status,phone_number,metadata,updated_at")
    .in("organization_id", ids).neq("status", "archived").order("updated_at", { ascending: false });
  return Promise.all(companies.map(async company => {
    // One company with trouble must not hide the others.
    const [profile, locations] = await Promise.all([readCompanyProfile(client, company.id).catch(() => null), listOrganizationLocations(client, company.id).catch(() => [])]);
    const main = locations.find(row => row.isPrimary) ?? locations[0];
    const activity = readBusinessActivity(company.businessActivity), answers: Answers = withPlace(profile?.answers ?? {}, locations);
    const say = (id: string) => {
      const question = activity ? visibleQuestions(activity, answers).find(item => item.id === id) : undefined, value = answers[id];
      return question && value !== undefined && value !== null ? describeAnswer(question, value) : null;
    };
    const own = (instances ?? []).filter(row => row.organization_id === company.id);
    const instance = own.find(row => row.status === "connected") ?? own[0];
    return {
      companyId: company.id,
      place: !main ? null : main.serviceMode === "no_fixed_location" ? "Sem endereço fixo" : [main.city, main.region].filter(Boolean).join(", ") || main.address,
      hours: say("hours"),
      sells: say("sells_where") ?? (answers.delivery === "sim" ? "Faz entrega" : answers.delivery === "nao" ? "Não faz entrega" : null),
      phone: instance?.status === "connected" && typeof instance.phone_number === "string" ? instance.phone_number : null,
      photoUrl: readWhatsappInstanceProfileImageUrl(instance?.metadata) ?? null,
      setup: profile?.finished_at ? "done" : profile && Object.keys(profile.answers ?? {}).length ? "started" : "none",
    } satisfies CompanyCard;
  }));
}
