import { NextResponse, type NextRequest } from "next/server";
import {
  assertAccountComplete,
  formatAccountCompletionError,
  statusForAccountCompletionError,
} from "@/lib/account/signup-completion";
import { createClientCompany, deleteClientCompany, listClientCompanies, requireClientCompanyAccess, updateClientCompany } from "@/lib/client-os/companies";
import { scheduleTrialConversionMessages } from "@/lib/billing/trial";
import { readCompanyCards } from "@/lib/client-os/company-cards";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { readBusinessActivity, setCompanyActivity } from "@/lib/client-os/business-activity";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request?: NextRequest) {
  const workspace = await getCurrentWorkspace();

  if (!workspace) {
    return NextResponse.json({ error: "Sessao obrigatoria." }, { status: 401 });
  }

  try {
    await assertAccountComplete({ userId: workspace.user.id, client: createServiceClient() });

    const companies = await listClientCompanies(workspace.user.id);
    if (request?.nextUrl.searchParams.get("cards") === "1") {
      return NextResponse.json({ companies, currentId: workspace.organization?.id ?? null, cards: await readCompanyCards(createServiceClient(), companies) });
    }
    return NextResponse.json({ companies });
  } catch (error) {
    return NextResponse.json(formatError(error), { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const workspace = await getCurrentWorkspace();

  if (!workspace) {
    return NextResponse.json({ error: "Sessao obrigatoria." }, { status: 401 });
  }

  const body = await readJson<{ name?: unknown; businessActivity?: unknown }>(request);

  try {
    const client = createServiceClient();
    await assertAccountComplete({ userId: workspace.user.id, client });
    const activity = readBusinessActivity(body?.businessActivity);
    if (!activity) throw new Error("Escolha o ramo de atuação da empresa.");
    const company = await createClientCompany({
      userId: workspace.user.id,
      name: typeof body?.name === "string" ? body.name : "",
    });
    await setCompanyActivity(client, company.id, activity);
    // The free trial starts with the first company, never at the signup.
    if (company.status === "trial") {
      await scheduleTrialConversionMessages({ organizationId: company.id, userId: workspace.user.id, optIn: workspace.profile.trialWhatsappOptIn, client })
        .catch(() => 0);
    }

    return NextResponse.json({ company }, { status: 201 });
  } catch (error) {
    return NextResponse.json(formatError(error), { status: statusForError(error, 400) });
  }
}

export async function PATCH(request: NextRequest) {
  const workspace = await getCurrentWorkspace();

  if (!workspace) {
    return NextResponse.json({ error: "Sessao obrigatoria." }, { status: 401 });
  }

  const body = await readJson<{ companyId?: unknown; name?: unknown; businessActivity?: unknown }>(request);

  try {
    await assertAccountComplete({ userId: workspace.user.id, client: createServiceClient() });

    // Changing only the business activity of a company the user owns or administers.
    if (body?.businessActivity !== undefined && body?.name === undefined) {
      const activity = readBusinessActivity(body.businessActivity);
      if (!activity) throw new Error("Escolha um ramo de atuação da lista.");
      const client = createServiceClient();
      const company = await requireClientCompanyAccess({ userId: workspace.user.id, companyId: typeof body.companyId === "string" ? body.companyId : "", client });
      if (company.role !== "owner" && company.role !== "admin") throw new Error("Só o dono ou um administrador da empresa muda o ramo.");
      await setCompanyActivity(client, company.id, activity);
      return NextResponse.json({ company: { ...company, businessActivity: activity } });
    }

    const company = await updateClientCompany({
      userId: workspace.user.id,
      companyId: typeof body?.companyId === "string" ? body.companyId : "",
      name: typeof body?.name === "string" ? body.name : "",
    });

    return NextResponse.json({ company });
  } catch (error) {
    return NextResponse.json(formatError(error), { status: statusForError(error, 400) });
  }
}

export async function DELETE(request: NextRequest) {
  const workspace = await getCurrentWorkspace();

  if (!workspace) {
    return NextResponse.json({ error: "Sessao obrigatoria." }, { status: 401 });
  }

  const body = await readJson<{ companyId?: unknown }>(request);

  try {
    const company = await deleteClientCompany({
      userId: workspace.user.id,
      companyId: typeof body?.companyId === "string" ? body.companyId : "",
    });

    return NextResponse.json({ deletedCompanyId: company.id });
  } catch (error) {
    return NextResponse.json(formatError(error), { status: statusForError(error, 400) });
  }
}

async function readJson<T>(request: NextRequest): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

function formatError(error: unknown) {
  return formatAccountCompletionError(error);
}

function statusForError(error: unknown, fallback: number) {
  return statusForAccountCompletionError(error, fallback);
}
