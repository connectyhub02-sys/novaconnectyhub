import { officialAccess, OfficialAccessError } from "@/lib/meta/whatsapp-auth";
import { readTemplateLibrary, createLibraryTemplate } from "@/lib/meta/template-library-service";
import { PreviewError } from "@/lib/meta/template-library-policy";
export const runtime = "nodejs";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
function failure(error: unknown) {
  if (error instanceof OfficialAccessError || error instanceof PreviewError) return json({ error: error.message, uncertain: error instanceof PreviewError && error.uncertain }, error.status);
  return json({ error: "Não foi possível consultar a biblioteca. Confira a conexão da conta e tente novamente." }, 503);
}
export async function GET(request: Request) {
  try { const auth = await officialAccess(request); return json(await readTemplateLibrary(auth, new URL(request.url).searchParams)); }
  catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  try { const auth = await officialAccess(request); return json(await createLibraryTemplate(auth, new URL(request.url).searchParams.get("sender") || "", await request.json(), "panel"), 201); }
  catch (error) { return failure(error); }
}
