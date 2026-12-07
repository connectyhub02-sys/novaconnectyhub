import { NextResponse, type NextRequest } from "next/server";
import { officialAccess, OfficialAccessError } from "@/lib/meta/whatsapp-auth";
import { officialConnection } from "@/lib/meta/whatsapp-cloud";
import { imagePreview, readTemplateImage, storeTemplateImage } from "@/lib/meta/template-media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = {"Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"};
async function handle(request: NextRequest) {
  try {
    const auth = await officialAccess(request);
    const sender = request.nextUrl.searchParams.get("sender");
    if (!sender) throw new Error("Selecione o número remetente.");
    const connection = await officialConnection(auth.client, auth.organizationId, sender);
    if (!connection) throw new OfficialAccessError("Número não encontrado nesta conta.", 404);
    if (request.method === "GET") {
      const file = await readTemplateImage(auth.client, connection, request.nextUrl.searchParams.get("id") || "");
      return new Response(await file.arrayBuffer(), {headers: {...headers, "Content-Type": file.type}});
    }
    if (Number(request.headers.get("content-length")) > 6 * 1024 * 1024) throw new Error("Selecione uma imagem de até 5 MB.");
    const file = (await request.formData()).get("file");
    if (!(file instanceof File)) throw new Error("Selecione uma imagem JPG ou PNG.");
    const asset = await storeTemplateImage(auth.client, connection, auth.actorId, file);
    return NextResponse.json({asset: imagePreview(asset, sender, auth.admin)}, {headers});
  } catch (error) {
    return NextResponse.json({error: error instanceof Error ? error.message : "Falha ao carregar imagem."}, {status: error instanceof OfficialAccessError ? error.status : 422, headers});
  }
}
export const GET = handle;
export const POST = handle;
