import type { NextRequest } from "next/server";
import { handleOrkesioWebhook } from "@/lib/orkesio/webhook-handler";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

type Context = { params: Promise<{ instanceId: string }> };

/** Signed (Standard Webhooks) Orkesio deliveries, one URL per WhatsApp number. */
export async function POST(request: NextRequest, context: Context) {
  const { instanceId } = await context.params;
  const rawBody = await request.text();
  if (rawBody.length > 2_000_000) return Response.json({ ok: false, error: "Corpo grande demais." }, { status: 413 });
  const result = await handleOrkesioWebhook(createServiceClient(), { instanceId, rawBody, headers: request.headers });
  return Response.json(result.body, { status: result.status });
}

export async function GET() {
  return Response.json({ ok: true, service: "connectyhub-orkesio-webhook", authentication: "standard_webhooks_signature" });
}
