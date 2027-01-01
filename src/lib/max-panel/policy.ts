/**
 * What Max may do with each action of the panel. The rule of the owner (2026-12-25): full control, but money,
 * deletion and live campaigns always ask at the moment. An action nobody classified asks too, so a new screen
 * works for Max on the day it is published without ever starting to spend by itself.
 */
export type Level = "read" | "free" | "confirm" | "blocked";
type Body = Record<string, unknown>;
type Rule = { read?: string[]; free?: string[]; confirm?: string[]; when?: (action: string, body: Body, method: string) => Level | null };

/** Keys, logins, cards and Max's own access. Not even with a yes: the owner does these on the screen. */
const closedRoutes = [
  /^\/api\/admin\/(credentials|connectyhub-api|integrations|infrastructure|ops|desenvolvedores)(\/|$)/,
  /^\/api\/admin\/users\/(access-link|assisted-access)(\/|$)/,
  /^\/api\/dashboard\/account\/security(\/|$)/,
  /^\/api\/dashboard\/(connectyhub-api|official-api|infrastructure|voice)(\/|$)/,
  /^\/api\/dashboard\/billing\/(checkout|payment-methods|subscriptions|plan-intent)(\/|$)/,
  /^\/api\/dashboard\/integrations\/(credentials|oauth|webhooks)(\/|$)/,
  /^\/api\/dashboard\/integrations\/meta\/whatsapp\/signup(\/|$)/,
  /\/(connect|callback|file|pagbank-card-session)$/,
];
const closedActions = /credential|secret|oauth|webhook|password|(^|_)key(_|$)|Key$|^(connect|connect_google|picker|change_email|finish|register|save_pagbank_settings|save_asaas_settings|create_client|adopt_instance)$/;

const googleReads = ["ideas", "forecast", "ai_quote", "analysis_quote", "check", "duplicate", "rule_preview", "simulate"];
const rules: Record<string, Rule> = {
  "/api/dashboard/agenda": {
    read: ["availability"],
    free: ["set_enabled", "set_store_booking", "set_agent", "set_default_resource", "set_timezone", "set_presence", "set_waitlist", "waitlist_remove", "set_series", "set_charge_hold", "create_resource", "update_resource", "create_resources", "update_resources", "block"],
  },
  "/api/admin/max-agenda": { free: ["add", "reschedule", "cancel", "run", "pause", "resume"] },
  "/api/dashboard/agenda/google": { read: ["connections"], free: ["configure", "retry"] },
  "/api/dashboard/automations": { free: ["set_window", "set_returns", "set_follow_up"] },
  "/api/dashboard/voice-pilot": {
    read: ["status", "live", "calls", "recording", "leads", "connections", "prospects", "linked", "meet", "contacts", "files", "order-status"],
    // The owner asking for the call is already the authorization; Max never places one on his own idea.
    free: ["order"],
    when: (action, b) => action !== "receiver" ? null
      : !b.control && !b.policy ? "read"
      // Turning something off, or ending a call, never spends. Turning on does.
      : !b.policy && (b.control === "hangup" || (b.value === false && b.control !== "muted")) ? "free" : "confirm",
  },
  // Taking a conversation over, giving it back and blocking are undone with one more order. A message is not.
  // The scope keeps it to ConnectyHub's own inbox: a client's conversation asks first.
  "/api/dashboard/conversations/handoff": { when: (_a, b) => b.panelScope === "platform_internal" ? "free" : null },
  "/api/dashboard/whatsapp-business": { free: ["block", "unblock", "reply_create"] },
  // Following a case is free. A lesson changes what the clone Eliane tells customers, so the owner hears it first.
  "/api/admin/suporte": { when: (a, b) => a === "update" && !b.lesson ? "free" : null },
  "/api/dashboard/voice-agents": { free: ["sync"] },
  "/api/dashboard/meta-campaign-control": { read: ["preview"], free: ["pause"] },
  "/api/dashboard/meta-campaigns": { free: ["prepare", "pause"] },
  "/api/dashboard/meta-ads-manager": { read: ["preview"], free: ["pause", "rename", "duplicate", "report_save", "report_archive"], when: (a, b) => a === "rule_status" && b.enabled === false ? "free" : null },
  "/api/dashboard/meta-ads-tools": { free: ["alerts_save", "alerts_read"] },
  "/api/dashboard/meta-ads-planning": { read: ["estimate"], free: ["preset_save", "preset_archive"] },
  "/api/dashboard/meta-ads-gallery": { free: [""] },
  "/api/dashboard/meta-ads-leads": { read: ["forms", "mcp_connect", "mcp_campaigns", "mcp_opportunities"] },
  "/api/dashboard/meta-campaign-templates": { free: ["", "archive"] },
  "/api/dashboard/meta-form-templates": { free: ["", "archive"] },
  "/api/dashboard/meta-ad-image": { read: ["quote"] },
  "/api/dashboard/meta-ai-templates": { read: ["quote"] },
  "/api/dashboard/tiktok-ads": {
    read: ["ai_quote", "analysis_quote", "check", "rule_preview", "comment_suggest"],
    free: ["draft_save", "draft_archive", "alerts_read", "alerts_save", "report_save"],
    when: (a, b) => (a === "status" && b.status === "PAUSED") || (a === "rule_toggle" && b.enabled !== true) ? "free" : null,
  },
  "/api/dashboard/google-ads": {
    read: googleReads,
    free: ["draft_save", "draft_archive", "template_save", "template_archive", "alerts_read", "alerts_save", "report_save", "rename", "label_apply"],
    when: (a, b) => (a === "status" && b.status === "PAUSED") || (a === "rule_toggle" && b.enabled !== true) ? "free" : null,
  },
  "/api/admin/whatsapp/internal": {
    free: ["", "create_agent", "create_sector_agent", "update_agent_profile", "refresh_status"],
    // Which channels answer on their own is another matter than what she says.
    when: (_a, b) => b.channelConfig !== undefined ? "confirm" : null,
  },
  "/api/admin/whatsapp/internal/knowledge": { free: [""] },
  "/api/admin/whatsapp/internal/links": { free: [""] },
  "/api/admin/whatsapp/internal/channels": { free: ["refresh_groups", "refresh_newsletters", "sync_campaign_tracking", "sync_outbound_insights", "sync_group_intelligence"] },
  "/api/admin/agents/[agentId]/prompt": { free: [""] },
  "/api/admin/whatsapp/agents": { free: ["create_sector", "create_agent"] },
  "/api/admin/presenca-ias": { free: ["report", "pages", "improvement", "status"] },
  "/api/admin/office-skills": { free: [""] },
  "/api/dashboard/social/publishing": {
    read: ["review", "check", "creator"],
    free: ["save", "retention", "republish-source", "republish-check", "republish-cover"],
    // Leaving drafts is preparation; publishing, scheduling and deleting ask.
    when: (a, b) => a === "republish" && b.mode === "draft" ? "free" : null,
  },
  // The code only receives one file. Publishing it is another request, and that one asks.
  "/api/dashboard/social/phone-upload": { free: [""] },
  // Looking for the groups of a number sends nothing.
  "/api/dashboard/social/whatsapp-targets": { free: [""] },
  "/api/dashboard/social/groups": { free: ["group", "edit", "group-many", "hide", "show", "different"] },
  // Deleting on the networks has no way back: it always asks.
  "/api/dashboard/social/remove": { read: ["check"] },
  // A draft is seen by nobody. Changing a product that exists, or putting one on sale, is said first.
  "/api/dashboard/sales-catalog": { read: ["calculate_shipping_quote"], when: (a, b) => !a && b.status === "draft" && !b.itemId ? "free" : null },
  "/api/admin/platform-products": { when: (a, b, m) => m === "POST" && !a && b.status === "draft" && b.marketplaceStatus === "hidden" ? "free" : null },
  // Files that only wait to be used by another request, which asks when it has to.
  "/api/dashboard/integrations/meta/whatsapp/template-media": { free: [""] },
  "/api/dashboard/meta-organic/media": { free: [""] },
  "/api/dashboard/storefront-pro/upload": { free: [""] },
  "/api/dashboard/integrations/meta/whatsapp/lists": { read: ["preview"] },
  // Preparing a mass message sends nothing, and stopping one saves money. Starting always asks.
  "/api/dashboard/integrations/meta/whatsapp": { free: ["", "campaign_prepare", "campaign_update"], when: (a, b) => a === "campaign_action" && b.operation === "pause" ? "free" : null },
};

export const isClosedRoute = (route: string) => closedRoutes.some(r => r.test(route));

export function decide(route: string, method: string, action: string, body: Body = {}): Level {
  if (isClosedRoute(route) || closedActions.test(action)) return "blocked";
  if (method === "GET") return "read";
  // People and their history are never erased from here.
  if (method === "DELETE") return route === "/api/admin/users" ? "blocked" : "confirm";
  const rule = rules[route];
  if (!rule) return "confirm";
  const special = rule.when?.(action, body, method);
  if (special) return special;
  if (rule.read?.includes(action)) return "read";
  return rule.free?.includes(action) ? "free" : "confirm";
}

const secretField = /secret|password|senha|encrypted|credential|api_?key|private_?key|cvv|card_?number|(access|refresh|instance|auth|bearer|webhook|session|id)_?token$/i;
const secretText = /\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]+|\bEAA[A-Za-z0-9]{30,}|\bAIza[\w-]{30,}|\bya29\.[\w-]{20,}|\b(?:sk|pk|rk|ghp|gho|xoxb|sbp)[-_][\w-]{16,}|-----BEGIN [A-Z ]+-----/;
/** A request must not carry a key or a password, not even one dictated by mistake. */
export function carriesSecret(value: unknown): boolean {
  if (typeof value === "string") return secretText.test(value);
  if (Array.isArray(value)) return value.some(carriesSecret);
  if (!value || typeof value !== "object") return false;
  return Object.entries(value).some(([k, v]) => (secretField.test(k) && typeof v === "string" && v !== "") || carriesSecret(v));
}
/** What reaches Max never has keys, and links lose their temporary signature. */
export function withoutSecrets(value: unknown): unknown {
  if (typeof value === "string") {
    if (value.startsWith("data:")) return "[arquivo]";
    return secretText.test(value) ? "[protegido]" : value.replace(/([?&](?:token|sig|signature|access_token|x-amz-[a-z-]+)=)[^&\s"]+/gi, "$1…");
  }
  if (Array.isArray(value)) return value.map(withoutSecrets);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, secretField.test(k) && typeof v === "string" && v ? "[protegido]" : withoutSecrets(v)]));
}

/** Answers can have hundreds of rows. Shrinks step by step and says what was left out; `pick` opens one part in full. */
export function compact(value: unknown, budget = 14000): unknown {
  const steps: [number, number][] = [[60, 4000], [25, 1200], [12, 400], [6, 160], [3, 80], [1, 40]];
  const cut = (v: unknown, items: number, chars: number): unknown => {
    if (typeof v === "string") return v.length > chars ? `${v.slice(0, chars)}… (+${v.length - chars} letras)` : v;
    if (Array.isArray(v)) return v.length > items ? [...v.slice(0, items).map(x => cut(x, items, chars)), `… (+${v.length - items} itens)`] : v.map(x => cut(x, items, chars));
    if (!v || typeof v !== "object") return v;
    return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== undefined).map(([k, x]) => [k, cut(x, items, chars)]));
  };
  if (JSON.stringify(value ?? null).length <= budget) return value;
  for (const [items, chars] of steps) {
    const small = cut(value, items, chars);
    if (JSON.stringify(small).length <= budget) return small;
  }
  return { grande: true, partes: value && typeof value === "object" ? Object.keys(value).slice(0, 80) : [], dica: "Use pick com o nome de uma parte." };
}
export function pickPart(value: unknown, path: string) {
  let at: unknown = value;
  for (const key of path.split(".").filter(Boolean)) {
    if (!at || typeof at !== "object" || !Object.hasOwn(at, key)) throw Error(`Não existe "${path}" nessa resposta.`);
    at = (at as Record<string, unknown>)[key];
  }
  return at;
}
