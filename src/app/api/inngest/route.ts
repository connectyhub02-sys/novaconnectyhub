import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { functions } from "@/lib/inngest/functions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Self-hosted VPS: the resumable upload worker has bounded long-running decoding.
// Streaming keeps intermediaries alive; it does not replace the worker deadlines.
export const maxDuration = 1200;

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions,
  servePath: "/api/inngest",
  serveOrigin: process.env.NEXT_PUBLIC_APP_URL,
  streaming: process.env.SOCIAL_LARGE_UPLOADS_ENABLED === 'true',
});
