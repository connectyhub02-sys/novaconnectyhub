/** Temporary app-review grant. Only trusted Auth app_metadata can provision it. */
export function readLinkedinReviewAccess(user: { app_metadata?: Record<string, unknown> }, now = Date.now()) {
  const value = user.app_metadata?.linkedin_review;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const organizationId = record.organization_id;
  const expiry = typeof record.expires_at === 'string' ? Date.parse(record.expires_at) : NaN;
  // A malformed grant must not fall back to unrestricted customer access.
  return { organizationId: typeof organizationId === 'string' ? organizationId : '',
    active: typeof organizationId === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(organizationId) && Number.isFinite(expiry) && expiry > now };
}

export function isLinkedinReviewPath(path: string, method: string) {
  const pages = ['/dashboard/redes-sociais/publicacoes', '/dashboard/redes-sociais/contas', '/dashboard/redes-sociais/calendario', '/dashboard/redes-sociais/biblioteca'];
  if (pages.includes(path)) return method === 'GET' || method === 'HEAD';
  if (path === '/api/dashboard/social/linkedin/callback') return method === 'GET';
  if (['/api/dashboard/social/content', '/api/dashboard/social/insights', '/api/dashboard/social/groups'].includes(path)) return method === 'GET';
  if (['/api/dashboard/social/publishing', '/api/dashboard/social/uploads'].includes(path)) return method === 'GET' || method === 'POST';
  return path === '/api/dashboard/social/linkedin' && method === 'POST';
}

export function linkedinReviewPublishingAllowed(body: { action?: string; draft?: { targets?: unknown } }, upload: boolean) {
  if (upload) return true;
  if (body.action === 'save') return Array.isArray(body.draft?.targets) && body.draft.targets.length === 1 && body.draft.targets[0] === 'linkedin';
  return ['review', 'check', 'approve', 'cancel', 'retention'].includes(body.action ?? '');
}
