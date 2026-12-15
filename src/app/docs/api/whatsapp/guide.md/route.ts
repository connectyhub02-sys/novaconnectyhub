import { whatsappApiGuide } from "@/lib/connectyhub-api/whatsapp-guide";
export const dynamic = "force-static";
export function GET() {
  return new Response(whatsappApiGuide, { headers: { "Content-Type": "text/markdown; charset=utf-8", "X-Content-Type-Options": "nosniff" } });
}
