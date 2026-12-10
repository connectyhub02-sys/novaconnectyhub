import { NextResponse, type NextRequest } from "next/server";
import { assertBillableAccess, BillingAccessError } from "@/lib/billing/trial";
import { requireClientCompanyAccess } from "@/lib/client-os/companies";
import { resolveDashboardCompanyId, statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
import {
  loadStorefrontProSettings,
  saveStorefrontProSettings,
  setStorefrontEnabled,
  STOREFRONT_PRO_MAX_BYTES,
  StorefrontProConflict,
} from "@/lib/storefront-pro/server";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

// Editor da loja (Vitrine Pro): lê e grava o layout configurado pela empresa.

export const dynamic = "force-dynamic";

async function resolveCompany() {
  const workspace = await getCurrentWorkspace();
  if (!workspace) return { error: NextResponse.json({ error: "Sessão obrigatória." }, { status: 401 }) } as const;
  const client = createServiceClient();
  const companyId = resolveDashboardCompanyId({ workspace, missingMessage: "Cadastre uma empresa antes de editar a loja." });
  const company = await requireClientCompanyAccess({ userId: workspace.user.id, companyId, client });
  return { workspace, client, company } as const;
}

function errorResponse(error: unknown) {
  if (error instanceof StorefrontProConflict) return NextResponse.json({ error: error.message, code: "conflict" }, { status: 409 });
  if (error instanceof BillingAccessError) return NextResponse.json({ error: error.message }, { status: 402 });
  const message = error instanceof Error ? error.message : "Não foi possível concluir a operação.";
  return NextResponse.json({ error: message }, { status: statusForDashboardCompanyScopeError(error, 400) });
}

export async function GET() {
  try {
    const scope = await resolveCompany();
    if ("error" in scope) return scope.error;
    const settings = await loadStorefrontProSettings({ client: scope.client, organizationId: scope.company.id, storeName: scope.company.name });
    return NextResponse.json(settings, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const raw = await request.text();
    if (raw.length > STOREFRONT_PRO_MAX_BYTES) {
      return NextResponse.json({ error: "A configuração ficou grande demais. Remova textos ou itens que não usa." }, { status: 413 });
    }
    const body = (() => {
      try {
        return JSON.parse(raw) as { config?: unknown; revision?: unknown; published?: unknown };
      } catch {
        return null;
      }
    })();
    if (!body || typeof body !== "object" || !body.config) {
      return NextResponse.json({ error: "Envie a configuração da loja." }, { status: 400 });
    }

    const scope = await resolveCompany();
    if ("error" in scope) return scope.error;
    await assertBillableAccess({ organizationId: scope.company.id, client: scope.client });

    const saved = await saveStorefrontProSettings({
      client: scope.client,
      organizationId: scope.company.id,
      userId: scope.workspace.user.id,
      storeName: scope.company.name,
      config: body.config,
      revision: typeof body.revision === "string" ? body.revision : null,
      published: typeof body.published === "boolean" ? body.published : undefined,
    });
    return NextResponse.json(saved, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Liga ou desliga a loja pública (página Loja do painel). */
export async function PATCH(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as { enabled?: unknown } | null;
    if (!body || typeof body.enabled !== "boolean") {
      return NextResponse.json({ error: "Informe se a loja deve ficar ligada." }, { status: 400 });
    }
    const scope = await resolveCompany();
    if ("error" in scope) return scope.error;
    if (body.enabled) await assertBillableAccess({ organizationId: scope.company.id, client: scope.client });
    const result = await setStorefrontEnabled({ client: scope.client, organizationId: scope.company.id, userId: scope.workspace.user.id, enabled: body.enabled });
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}
