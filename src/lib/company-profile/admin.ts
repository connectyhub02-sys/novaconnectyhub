import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readBusinessActivity } from "@/lib/client-os/business-activity";
import { getAgentPromptTemplate } from "@/lib/whatsapp/agent-prompt-templates";
import type { JourneyStep } from "./journey";
import { activeAnswers, activityQuestions, describeAnswer, type Answers } from "./questions";

export type AdminCompanyProfile = {
  id: string; name: string; owner: string | null; phone: string | null; activity: string | null; city: string | null;
  step: JourneyStep; skipped: string[]; startedAt: string; updatedAt: string; finishedAt: string | null;
  whatsapp: boolean; agentOn: boolean; agenda: boolean;
  answers: Array<{ id: string; ask: string; value: string }>;
};

type Rows = { data: unknown; error: { message: string } | null };
/** PostgREST returns at most 1000 rows per request. */
async function all<T>(page: (from: number, to: number) => PromiseLike<Rows>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await page(from, from + 999);
    if (error) throw new Error("Não foi possível carregar as respostas dos clientes.");
    rows.push(...(data ?? []) as T[]);
    if (((data ?? []) as T[]).length < 1000) return rows;
  }
}

type ProfileRow = { organization_id: string; answers: Answers; step: JourneyStep; skipped: string[]; started_at: string; updated_at: string; finished_at: string | null };

export async function listCompanyProfiles(client: SupabaseClient): Promise<AdminCompanyProfile[]> {
  const profiles = await all<ProfileRow>((a, b) => client.from("company_profiles").select("organization_id,answers,step,skipped,started_at,updated_at,finished_at").order("updated_at", { ascending: false }).order("organization_id").range(a, b));
  const ids = profiles.map(row => row.organization_id), found = new Map<string, AdminCompanyProfile>();
  for (let at = 0; at < ids.length; at += 100) {
    const chunk = ids.slice(at, at + 100);
    const [companies, members, places, instances, agenda] = await Promise.all([
      client.from("organizations").select("id,name,business_activity").in("id", chunk),
      client.from("organization_members").select("organization_id,user_id").eq("role", "owner").in("organization_id", chunk),
      client.from("organization_locations").select("organization_id,city").eq("is_primary", true).in("organization_id", chunk),
      client.from("whatsapp_instances").select("organization_id,status,metadata").neq("status", "archived").in("organization_id", chunk),
      client.from("customer_agenda_settings").select("organization_id,enabled").in("organization_id", chunk),
    ]);
    if (companies.error) throw new Error("Não foi possível carregar as empresas.");
    const userIds = [...new Set((members.data ?? []).map(row => row.user_id as string))];
    const people = userIds.length ? await client.from("profiles").select("id,full_name,phone").in("id", userIds) : { data: [] };
    const person = new Map((people.data ?? []).map(row => [row.id as string, row as { full_name: string | null; phone: string | null }]));
    const owner = new Map((members.data ?? []).map(row => [row.organization_id as string, person.get(row.user_id as string)]));
    const city = new Map((places.data ?? []).map(row => [row.organization_id as string, row.city as string | null]));
    const on = new Set((agenda.data ?? []).filter(row => row.enabled).map(row => row.organization_id as string));
    for (const company of companies.data ?? []) {
      const profile = profiles.find(row => row.organization_id === company.id)!, activity = readBusinessActivity(company.business_activity);
      const lines = (instances.data ?? []).filter(row => row.organization_id === company.id && row.status === "connected");
      const kept = activity ? activeAnswers(activity, profile.answers ?? {}) : {};
      found.set(company.id, {
        id: company.id, name: company.name, owner: owner.get(company.id)?.full_name ?? null, phone: owner.get(company.id)?.phone ?? null,
        activity: activity ? getAgentPromptTemplate(activity).label : null, city: city.get(company.id) ?? null,
        step: profile.step, skipped: profile.skipped ?? [], startedAt: profile.started_at, updatedAt: profile.updated_at, finishedAt: profile.finished_at,
        whatsapp: lines.length > 0, agentOn: lines.some(row => (row.metadata as { behavior_config?: { agentEnabled?: boolean } } | null)?.behavior_config?.agentEnabled === true), agenda: on.has(company.id),
        answers: activity ? activityQuestions(activity).filter(question => kept[question.id] !== undefined).map(question => ({ id: question.id, ask: question.ask, value: describeAnswer(question, kept[question.id]!) })) : [],
      });
    }
  }
  return ids.flatMap(id => found.get(id) ?? []);
}
