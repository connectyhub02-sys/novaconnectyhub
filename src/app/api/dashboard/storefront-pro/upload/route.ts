import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { requireClientCompanyAccess } from "@/lib/client-os/companies";
import { resolveDashboardCompanyId, statusForDashboardCompanyScopeError } from "@/lib/client-os/dashboard-route-scope";
import { loadR2Config, putR2Object } from "@/lib/storage/r2";
import { assertStorageUploadAllowed, recordOrganizationStorageUsage } from "@/lib/storage/quotas";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";

// Editor da loja: envia uma imagem do computador (banner, logo, foto de página) e devolve o endereço público.

export const dynamic = "force-dynamic";

const maxBytes = 8 * 1024 * 1024;
const allowed = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/gif", "gif"],
]);

export async function POST(request: NextRequest) {
  const workspace = await getCurrentWorkspace();
  if (!workspace) return NextResponse.json({ error: "Sessão obrigatória." }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Escolha uma imagem." }, { status: 400 });
  const extension = allowed.get(file.type);
  if (!extension) return NextResponse.json({ error: "Use uma imagem JPG, PNG, WEBP ou GIF." }, { status: 400 });
  if (file.size <= 0 || file.size > maxBytes) return NextResponse.json({ error: "A imagem precisa ter até 8 MB." }, { status: 400 });

  try {
    const client = createServiceClient();
    const companyId = resolveDashboardCompanyId({ workspace, missingMessage: "Cadastre uma empresa antes de editar a loja." });
    const company = await requireClientCompanyAccess({ userId: workspace.user.id, companyId, client });
    await assertStorageUploadAllowed({
      client,
      organizationId: company.id,
      category: "other",
      files: [{ fileName: file.name, contentType: file.type, sizeBytes: file.size }],
    });
    const config = await loadR2Config(client);
    if (!config.ok) return NextResponse.json({ error: config.error }, { status: 503 });

    const objectKey = `organizations/${company.id}/storefront/${Date.now()}-${randomUUID()}.${extension}`;
    const upload = await putR2Object(config.config, objectKey, new Uint8Array(await file.arrayBuffer()), file.type);
    if (!upload.ok) return NextResponse.json({ error: upload.error }, { status: 502 });

    await recordOrganizationStorageUsage({
      client,
      organizationId: company.id,
      category: "other",
      bytes: upload.bytesSize,
      metadata: { object_key: objectKey, content_type: file.type, source: "storefront_pro_editor" },
    });
    return NextResponse.json({ url: upload.publicUrl }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Não foi possível enviar a imagem.";
    return NextResponse.json({ error: message }, { status: statusForDashboardCompanyScopeError(error, 400) });
  }
}
