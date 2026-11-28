import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { platformGoogleReaderAccount, platformGoogleReadToken } from "@/lib/analytics/platform-analytics";
import { analyticsExplorer } from "@/lib/analytics/analytics-explorer";
import { platformGoogleConnection } from "@/lib/analytics/platform-google-connection";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
export async function GET(request: Request) {
  const workspace = await getCurrentWorkspace();
  if (!workspace?.profile.isPlatformAdmin) return json({ error: "Acesso restrito ao administrador." }, 403);
  try {
    const own = await platformGoogleConnection("analytics.readonly");
    const account = own ? null : await platformGoogleReaderAccount();
    if (!own && !account) return json({ error: "A leitura do Analytics da ConnectyHub ainda não está configurada." }, 422);
    const propertyId = own?.propertyId || process.env.GOOGLE_ANALYTICS_PROPERTY_ID?.trim() || "478860449";
    const token = own?.token || await platformGoogleReadToken(account!);
    const report = await analyticsExplorer(token, propertyId, new URL(request.url).searchParams, ["www.connectyhub.com.br", "connectyhub.com.br"]);
    return json({ report, propertyId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    return json({ error: /^(Escolha|Consulte|Página inválida|Relatório|O Google|Limite temporário|Selecione)/.test(message) ? message : "Não foi possível consultar o Analytics. Confira a conexão de leitura." }, 422);
  }
}
