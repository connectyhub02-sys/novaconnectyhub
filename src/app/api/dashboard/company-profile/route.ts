import { NextResponse, type NextRequest } from "next/server";
import { getCompanyActivity, readBusinessActivity, setCompanyActivity } from "@/lib/client-os/business-activity";
import { getClientAgentsWorkspace } from "@/lib/client-os/agents";
import { currentOrganizationToClientCompany } from "@/lib/client-os/current-company";
import { mapSalesCatalogShippingSettings } from "@/lib/client-os/sales-catalog";
import { listOrganizationLocations } from "@/lib/company-locations/server";
import { companyFacts, nothingLive } from "@/lib/company-profile/facts";
import {
  applyAddressAudience, applyAgendaSetup, cleanAnswers, CompanyProfileError, markCompanyProfile, profileSteps, readCompanyProfile, readLiveSetup,
  saveCompanyAddress, saveCompanyAnswers, suggestAnswers, type LocationInput, type ProfileStep,
} from "@/lib/company-profile/server";
import { describeStoreDelivery } from "@/lib/storefront-pro/delivery-wizard";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const editors = new Set(["owner", "admin"]);
const noStore = { headers: { "Cache-Control": "private, no-store" } };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status, ...noStore });

async function access() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) return { problem: fail("Sessão obrigatória.", 401) };
  const company = workspace.organization;
  if (!company || workspace.profile.isPlatformAdmin) return { problem: fail("Escolha uma empresa.", 400) };
  return { workspace, company, canEdit: editors.has(company.role), client: createServiceClient() };
}

// How the company works: its answers, what is already switched on and what the agent understands from it.
export async function GET(request: NextRequest) {
  const session = await access();
  if ("problem" in session) return session.problem;
  const { workspace, company, canEdit, client } = session;
  try {
    const [profile, chosen, agents] = await Promise.all([
      readCompanyProfile(client, company.id), getCompanyActivity(client, company.id),
      getClientAgentsWorkspace({ userId: workspace.user.id, organizationId: company.id, company: currentOrganizationToClientCompany(company), client }),
    ]);
    const list = agents.agents.map(agent => ({ id: agent.id, name: agent.personaName || agent.name, whatsapp: agent.whatsappStatus }));
    const base = {
      companyId: company.id, companyName: company.name, canEdit, activity: chosen ?? readBusinessActivity(workspace.user.user_metadata?.business_activity),
      profile: profile && { answers: profile.answers, step: profile.step, skipped: profile.skipped, finishedAt: profile.finished_at, dismissedAt: profile.dismissed_at, tour: profile.tour_state },
      agents: list,
    };
    if (request.nextUrl.searchParams.get("summary") === "1") return NextResponse.json({ ...base, profile: base.profile && { ...base.profile, answers: undefined } }, noStore);
    const [live, locations, shipping, person] = await Promise.all([
      readLiveSetup(client, company.id).catch(() => nothingLive), listOrganizationLocations(client, company.id),
      client.from("intelligence_memory").select("id, organization_id, title, content, metadata, created_at, updated_at").eq("scope", "organization").eq("organization_id", company.id)
        .eq("memory_type", "sales_catalog_shipping_settings").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      client.from("profiles").select("full_name,phone").eq("id", workspace.user.id).maybeSingle(),
    ]);
    const main = locations.find(row => row.isPrimary) ?? locations[0] ?? null;
    return NextResponse.json({
      ...base, live,
      suggested: base.activity && !Object.keys(profile?.answers ?? {}).length ? await suggestAnswers(client, company.id, base.activity).catch(() => ({})) : {},
      facts: base.activity ? companyFacts(base.activity, profile?.answers ?? {}, live).slice(1).map(line => line.replace(/^- /, "")) : [],
      location: main && { none: main.serviceMode === "no_fixed_location", cep: main.cep, address: main.address, city: main.city, uf: main.region, marked: main.latitude !== null && main.longitude !== null },
      delivery: describeStoreDelivery(shipping.data ? mapSalesCatalogShippingSettings(shipping.data as never) : null, locations),
      person: { name: person.data?.full_name ?? "", phone: person.data?.phone ?? "" },
    }, noStore);
  } catch (error) { return fail(error instanceof CompanyProfileError ? error.message : "Não foi possível carregar a configuração da empresa.", 500); }
}

export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return fail("Origem recusada.", 403);
  const session = await access();
  if ("problem" in session) return session.problem;
  const { workspace, company, canEdit, client } = session;
  if (!canEdit) return fail("Só o dono ou um administrador da empresa muda estas respostas.", 403);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const step = (value: unknown) => profileSteps.includes(value as ProfileStep) ? value as ProfileStep : null;
  const userId = workspace.user.id;
  // The company on screen, not one chosen meanwhile in another tab.
  if (body?.companyId !== company.id) return fail("A empresa mudou em outra aba. Atualize a página.", 409);
  try {
    if (body.action === "activity") {
      const activity = readBusinessActivity(body.activity);
      if (!activity) return fail("Escolha um ramo de atuação da lista.", 400);
      await setCompanyActivity(client, company.id, activity);
      await saveCompanyAnswers(client, { organizationId: company.id, userId, answers: {}, step: step(body.step) });
    } else if (body.action === "location") {
      await saveCompanyAnswers(client, { organizationId: company.id, userId, answers: {} });
      await saveCompanyAddress(client, { organizationId: company.id, userId, location: (body.location ?? {}) as LocationInput });
    } else if (body.action === "save") {
      const activity = await getCompanyActivity(client, company.id);
      if (!activity) return fail("Escolha primeiro o ramo de atuação.", 400);
      await saveCompanyAnswers(client, { organizationId: company.id, userId, answers: cleanAnswers(activity, body.answers ?? {}), step: step(body.step), skip: step(body.skip) });
    } else if (body.action === "apply") {
      await applyAddressAudience(client, company.id, userId);
      return NextResponse.json({ agenda: await applyAgendaSetup(client, company.id) }, noStore);
    } else if (body.action === "finish" || body.action === "dismiss" || body.action === "tour") {
      await saveCompanyAnswers(client, { organizationId: company.id, userId, answers: {}, step: body.action === "finish" ? "final" : null });
      const now = new Date().toISOString();
      await markCompanyProfile(client, company.id, body.action === "finish" ? { finished_at: now } : body.action === "dismiss" ? { dismissed_at: now } : { tour_state: body.state === "done" ? "done" : "skipped" });
    } else return fail("Ação inválida.", 400);
    return NextResponse.json({ ok: true }, noStore);
  } catch (error) { return fail(error instanceof Error ? error.message : "Não foi possível salvar.", error instanceof CompanyProfileError ? 422 : 400); }
}
