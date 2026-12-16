import { metaEndpoint, metaInput } from "@/lib/connectyhub-api/meta-guard";
import { parseOnboardingRequest } from "@/lib/connectyhub-api/meta-api-policy";
import { createOnboardingSession } from "@/lib/connectyhub-api/meta-onboarding";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Creates a hosted link the company opens to connect Facebook, Instagram and ads (meta_assets) or a
 * WhatsApp number. The link is shown once; follow the result with GET /onboarding-sessions/{id}.
 */
export function POST(request: Request) {
  return metaEndpoint(request, { family: "connections", scope: "meta:connect", operation: "onboarding_sessions.create", write: true }, async (context, body) => ({
    body: await createOnboardingSession(context.auth, metaInput(() => parseOnboardingRequest(body))),
    status: 201,
  }));
}
