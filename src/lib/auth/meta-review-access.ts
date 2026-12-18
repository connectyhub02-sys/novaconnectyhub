/** Provisioned only by the service-role Auth API, never user_metadata. */
export function readMetaReviewAccess(user: { app_metadata?: Record<string, unknown> }, now = Date.now()) {
  const value = user.app_metadata?.meta_review;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const organizationId = record.organization_id;
  const expiresAt = typeof record.expires_at === "string" ? Date.parse(record.expires_at) : NaN;
  if (typeof organizationId !== "string" || !/^[a-f0-9-]{36}$/i.test(organizationId)) return null;
  return { organizationId, active: Number.isFinite(expiresAt) && expiresAt > now };
}

export function isMetaReviewPath(path: string) {
  return ["/api/auth/assisted-access/end", "/dashboard/integracoes", "/dashboard/chat-meta", "/api/dashboard/integrations/meta/connect",
    "/api/dashboard/integrations/meta/callback", "/api/dashboard/integrations/meta/whatsapp",
    "/api/dashboard/integrations/meta/whatsapp/signup", "/dashboard/meta/revisao",
    "/api/dashboard/meta-review-agent", "/api/dashboard/agents/channels",
    "/api/dashboard/social-automations", "/api/dashboard/meta-social",
    "/api/dashboard/social-approvals", "/api/dashboard/meta-ads-leads", "/api/dashboard/meta-pixel",
    "/dashboard/trafego-organico", "/dashboard/meta/calendario", "/dashboard/meta/criativos",
    "/dashboard/redes-sociais/publicacoes", "/dashboard/redes-sociais/calendario", "/dashboard/redes-sociais/biblioteca",
    "/dashboard/redes-sociais/contas", "/api/dashboard/social/content", "/api/dashboard/social/insights", "/api/dashboard/social/groups",
    "/api/dashboard/meta-organic", "/api/dashboard/meta-organic/media",
    "/dashboard/trafego/meta-ads", "/api/dashboard/meta-analytics"].includes(path);
}

/** Require both the original grant and a separately configured test workspace. */
export function metaReviewPilot(user: { app_metadata?: Record<string, unknown> }, organizationId?: string) {
  const grant = readMetaReviewAccess(user);
  return Boolean(grant?.active && organizationId && grant.organizationId === organizationId
    && organizationId === process.env.META_REVIEW_TEST_ORGANIZATION);
}

export function metaPilotPath(path: string, method: string) {
  if (path === "/api/dashboard/social/threads") return method === "POST";
  if (path === "/api/dashboard/social/threads/callback") return method === "GET";
  return ["/api/dashboard/social/publishing", "/api/dashboard/social/uploads",
    "/api/dashboard/integrations/meta/whatsapp/measurement"].includes(path) && ["GET", "POST"].includes(method);
}

export function threadsOnly(draft: { targets?: unknown } | null | undefined) {
  return Array.isArray(draft?.targets) && draft.targets.length === 1 && draft.targets[0] === "threads";
}

export function reviewCatalogAction(action: unknown, items: unknown) {
  if (action === "link_catalog") return true;
  return action === "upsert_products" && Array.isArray(items) && items.length === 1
    && typeof items[0]?.id === "string" && /^CH-DEMO-[A-Za-z0-9_-]{1,40}$/.test(items[0].id);
}
