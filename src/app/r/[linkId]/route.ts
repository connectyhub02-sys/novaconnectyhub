import { NextResponse, type NextRequest } from "next/server";
import { randomInt } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { appendStoreHandoffCode, createStoreHandoffCode } from "@/lib/push/store-handoff-code";
import { loadPlatformWhatsappOrganizationId, recordStoreWhatsappHandoff } from "@/lib/push/store-visitor";
import { createOrganizationTrackingToken } from "@/lib/tracking/organization-attribution";
import { appendLeadTrackingParams, applyTrackedLinkUtm, getPublicAppUrl } from "@/lib/tracking/tracked-links";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type JsonRecord = Record<string, unknown>;

type LinkMemoryRow = {
  id: string;
  organization_id: string | null;
  title: string;
  content: string;
  metadata: JsonRecord | null;
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ linkId: string }> },
) {
  const { linkId } = await context.params;
  const safeLinkId = typeof linkId === "string" ? linkId.trim() : "";

  if (!safeLinkId) {
    return NextResponse.redirect(getPublicAppUrl());
  }

  const client = createServiceClient();
  const { data: link, error } = await client
    .from("intelligence_memory")
    .select("id, organization_id, title, content, metadata")
    .eq("id", safeLinkId)
    .contains("tags", ["tracked_link_button"])
    .maybeSingle<LinkMemoryRow>();

  if (error || !link) {
    return NextResponse.redirect(getPublicAppUrl());
  }

  const metadata = readRecord(link.metadata) ?? {};
  const slug = readString(metadata.slug) ?? link.id.slice(0, 8);
  // A payment link already belongs to a lead/order. A stale query string must
  // not attribute that checkout click to a different CRM record.
  const leadId = readString(metadata.lead_id) ?? request.nextUrl.searchParams.get("lead_id");
  const leadPhone = readString(metadata.lead_phone) ?? request.nextUrl.searchParams.get("lead_phone");
  const conversationId = readString(metadata.conversation_id) ?? request.nextUrl.searchParams.get("conversation_id");
  const agentId = request.nextUrl.searchParams.get("agent_id")
    ?? readString(metadata.agent_id)
    ?? readString(metadata.whatsapp_agent_id)
    ?? readString(metadata.producer_agent_id);
  const orderId = readString(metadata.order_id) ?? request.nextUrl.searchParams.get("order_id");
  const paymentSessionId = readString(metadata.payment_session_id) ?? request.nextUrl.searchParams.get("payment_session_id");
  const paymentMethod = normalizePaymentMethod(request.nextUrl.searchParams.get("payment_method") ?? request.nextUrl.searchParams.get("method"));
  const trackingToken = createPublicTrackingToken(link.organization_id);
  const utmUrl = applyTrackedLinkUtm(link.content, {
    campaign: link.organization_id ? `company_${link.organization_id.slice(0, 8)}` : "company",
    content: slug,
  });
  const finalUrl = shouldAppendPublicTracking(utmUrl)
    ? appendLeadTrackingParams(utmUrl, {
        organizationId: link.organization_id,
        trackingToken,
        leadId,
        leadPhone,
        conversationId,
        agentId,
        orderId,
        paymentSessionId,
        trackingLinkId: link.id,
        trackingSource: "tracked_link_button",
      })
    : utmUrl;
  const cookieTracking = extractCookieTracking(request);
  const isPreviewBotEarly = isLinkPreviewBotRequest(request);
  // A visitor going from a page to WhatsApp carries a short code; when the message arrives, the
  // conversation joins the same lead file as this browsing (pages, notices, GPS).
  const handoffUrl = !isPreviewBotEarly && !leadId && cookieTracking.visitor_cookie_id
    ? await tagWhatsappHandoff(client, finalUrl, { linkOrganizationId: link.organization_id, visitorId: cookieTracking.visitor_cookie_id, sessionId: cookieTracking.session_cookie_id, pagePath: `/r/${link.id}` }).catch(() => finalUrl)
    : finalUrl;
  const finalCheckoutUrl = appendCheckoutPaymentMethod(handoffUrl, paymentMethod);
  const tracking = extractTrackingData(request);
  const currentClicks = readNumber(metadata.click_count) ?? 0;
  const isPreviewBot = isLinkPreviewBotRequest(request);
  const eventScope = link.organization_id ? "organization" : "platform";

  if (!isPreviewBot) {
    await Promise.all([
      client.from("intelligence_events").insert({
        scope: eventScope,
        organization_id: link.organization_id,
        source_type: "tracked_link_button",
        source_id: link.id,
        event_type: "tracked_link.clicked",
        title: `Lead clicou: ${link.title}`,
        summary: leadPhone ? `Clique vindo do WhatsApp ${leadPhone}.` : "Clique vindo de link rastreado do WhatsApp.",
        confidence: 1,
        visibility: eventScope,
        tags: ["tracked_link_click", "whatsapp_agent", "lead_tracking"],
        payload: {
          label: link.title,
          target_url: link.content,
          final_url: finalCheckoutUrl,
          lead_id: leadId,
          lead_phone: leadPhone,
          conversation_id: conversationId,
          agent_id: agentId,
          order_id: orderId,
          payment_session_id: paymentSessionId,
          payment_method: paymentMethod,
          tracking_link_id: link.id,
          tracking_source: "tracked_link_button",
          items: Array.isArray(metadata.items) ? metadata.items : null,
          ...cookieTracking,
          query: Object.fromEntries(request.nextUrl.searchParams.entries()),
          ...tracking,
        },
      }),
      client
        .from("intelligence_memory")
        .update({
          metadata: {
            ...metadata,
            click_count: currentClicks + 1,
            last_clicked_at: new Date().toISOString(),
            last_agent_id: agentId,
          },
        })
        .eq("id", link.id),
    ]);
  }

  return NextResponse.redirect(finalCheckoutUrl);
}

function createPublicTrackingToken(organizationId: string | null) {
  const secret = process.env.TRACKING_PUBLIC_TOKEN_SECRET;

  if (!organizationId || !secret) {
    return null;
  }

  return createOrganizationTrackingToken(organizationId, secret);
}

function shouldAppendPublicTracking(rawUrl: string) {
  try {
    const target = new URL(rawUrl);
    const app = new URL(getPublicAppUrl());
    const normalizeHost = (host: string) => host.toLowerCase().replace(/^www\./, "");
    return target.protocol === app.protocol && normalizeHost(target.host) === normalizeHost(app.host);
  } catch {
    return false;
  }
}

function isLinkPreviewBotRequest(request: NextRequest) {
  if (request.method === "HEAD") return true;
  const purpose = (request.headers.get("purpose") ?? request.headers.get("sec-purpose") ?? "").toLowerCase();
  if (purpose.includes("prefetch") || purpose.includes("preview")) return true;
  const ua = request.headers.get("user-agent") ?? "";
  return /\b(WhatsApp|facebookexternalhit|Facebot|Slackbot|TelegramBot|Discordbot|Twitterbot|LinkedInBot|Googlebot|bingbot|Applebot|Preview|Crawler|Spider|HeadlessChrome)\b/i.test(ua);
}

function normalizePaymentMethod(value: string | null) {
  const normalized = value?.trim().toLowerCase();

  if (normalized === "card" || normalized === "cartao" || normalized === "cartão") return "card";
  if (normalized === "pix") return "pix";

  return null;
}

function appendCheckoutPaymentMethod(rawUrl: string, method: "card" | "pix" | null) {
  if (!method) return rawUrl;

  try {
    const url = new URL(rawUrl);
    url.searchParams.set("payment_method", method);
    return url.toString();
  } catch {
    return rawUrl;
  }
}

function extractCookieTracking(request: NextRequest) {
  return {
    visitor_cookie_id: readCookieValue(request, "connecty_visitor_id"),
    session_cookie_id: readCookieValue(request, "connecty_session_id"),
    first_touch: readJsonCookie(request, "connecty_first_touch"),
    last_touch: readJsonCookie(request, "connecty_last_touch"),
    attribution: readJsonCookie(request, "connecty_utm"),
  };
}

function readCookieValue(request: NextRequest, name: string) {
  const value = request.cookies.get(name)?.value;

  if (!value) {
    return null;
  }

  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function readJsonCookie(request: NextRequest, name: string): JsonRecord | null {
  const value = readCookieValue(request, name);

  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(value);
    return readRecord(parsed);
  } catch {
    return null;
  }
}

function extractTrackingData(request: NextRequest) {
  const userAgent = request.headers.get("user-agent") ?? "";
  const parsed = parseUserAgent(userAgent);

  return {
    ip_address: getIpAddress(request),
    user_agent: userAgent,
    referrer: request.headers.get("referer"),
    city: getDecodedHeader(request, ["x-vercel-ip-city", "cf-ipcity"]),
    region: getDecodedHeader(request, ["x-vercel-ip-country-region", "cf-region"]),
    country: getDecodedHeader(request, ["x-vercel-ip-country", "cf-ipcountry"]),
    device_type: parsed.deviceType,
    browser: parsed.browser,
    os: parsed.os,
  };
}

function getIpAddress(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("cf-connecting-ip") || request.headers.get("x-real-ip");
}

function getDecodedHeader(request: NextRequest, keys: string[]) {
  for (const key of keys) {
    const value = request.headers.get(key);

    if (value) {
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }

  return null;
}

function parseUserAgent(userAgent: string) {
  const value = userAgent.toLowerCase();
  const deviceType = /tablet|ipad/i.test(userAgent)
    ? "tablet"
    : /mobile|android|iphone|ipod/i.test(userAgent)
      ? "mobile"
      : "desktop";
  const browser = value.includes("edg/")
    ? "edge"
    : value.includes("chrome/")
      ? "chrome"
      : value.includes("firefox/")
        ? "firefox"
        : value.includes("safari/")
          ? "safari"
          : "unknown";
  const os = value.includes("android")
    ? "android"
    : value.includes("iphone") || value.includes("ipad") || value.includes("ios")
      ? "ios"
      : value.includes("windows")
        ? "windows"
        : value.includes("mac os")
          ? "macos"
          : value.includes("linux")
            ? "linux"
            : "unknown";

  return { deviceType, browser, os };
}

function readRecord(value: unknown): JsonRecord | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as JsonRecord) : null;
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

async function tagWhatsappHandoff(client: ReturnType<typeof createServiceClient>, url: string, input: { linkOrganizationId: string | null; visitorId: string; sessionId: string | null; pagePath: string }) {
  let target: URL;
  try { target = new URL(url); } catch { return url; }
  if (!/^(wa\.me|api\.whatsapp\.com)$/i.test(target.hostname)) return url;
  const organizationId = input.linkOrganizationId ?? await loadPlatformWhatsappOrganizationId(client);
  if (!organizationId) return url;
  const code = createStoreHandoffCode(max => randomInt(max));
  await recordStoreWhatsappHandoff(client, { organizationId, code, visitorId: input.visitorId, sessionId: input.sessionId, pagePath: input.pagePath, productId: null });
  target.searchParams.set("text", appendStoreHandoffCode(target.searchParams.get("text") || "Olá!", code));
  return target.toString();
}
