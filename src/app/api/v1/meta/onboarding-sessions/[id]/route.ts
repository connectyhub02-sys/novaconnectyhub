import { GatewayHttpError } from "@/lib/connectyhub-api/gateway";
import { metaEndpoint } from "@/lib/connectyhub-api/meta-guard";
import { publicOnboardingSession, readOnboardingSession } from "@/lib/connectyhub-api/meta-onboarding";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return metaEndpoint(request, { family: "connections", scope: "meta:read", operation: "onboarding_sessions.get", write: false }, async (context) => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new GatewayHttpError(404, "onboarding_not_found", "Link não encontrado.");
    const session = await readOnboardingSession(context.auth.client, { clientId: context.auth.apiClient.id, id });
    if (!session) throw new GatewayHttpError(404, "onboarding_not_found", "Link não encontrado.");
    return publicOnboardingSession(session);
  });
}
