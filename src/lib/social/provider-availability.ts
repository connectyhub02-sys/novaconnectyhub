import 'server-only';
import { socialCommentScopes, type SocialProvider } from './policy';

/** Provider approval and paid API activation are separate from possessing credentials. */
export function socialProviderAvailability(provider: SocialProvider, organizationId: string) {
  if (provider === 'youtube') return {enabled:true,reason:null};
  // Fail closed even if a global flag or a customer pilot is added accidentally.
  if (provider === 'x' && (!process.env.X_ADMIN_ORGANIZATION_ID || organizationId !== process.env.X_ADMIN_ORGANIZATION_ID)) {
    return {enabled:false,reason:'X é exclusivo da operação administrativa da ConnectyHub.'};
  }
  const prefix=provider.toUpperCase();
  const pilot=(process.env[`${prefix}_OAUTH_ORGANIZATIONS`]??'').split(',').map(v=>v.trim()).includes(organizationId);
  const enabled=process.env[`${prefix}_OAUTH_ENABLED`]==='true'||pilot;
  const funded=provider!=='x'||process.env.X_API_CONSUMPTION_ENABLED==='true';
  return {...(provider==='tiktok' && enabled && process.env.TIKTOK_DIRECT_POST_AUDITED!=='true' ? {privateOnlyUntilAudit:true} : {}),enabled:enabled&&funded,reason:!funded?'X aguarda saldo e autorização de consumo da API.':!enabled?'Em breve: aguardando aprovação da rede para conectar e publicar por esta empresa.':null};
}

/** Comments need a permission of their own. *_COMMENTS_ENABLED=true after the network approves it;
 * *_COMMENTS_ORGANIZATIONS names the company that records the demonstration before that. */
export function socialCommentsEnabled(provider: SocialProvider, organizationId?: string) {
  if (!socialCommentScopes[provider]) return false;
  const prefix = provider.toUpperCase();
  return process.env[`${prefix}_COMMENTS_ENABLED`] === 'true'
    || Boolean(organizationId && (process.env[`${prefix}_COMMENTS_ORGANIZATIONS`] ?? '').split(',').map(v => v.trim()).includes(organizationId));
}

/** TikTok refuses every post of an app it has not audited unless the whole account is private (28/12/2026). LinkedIn gives an app under review so few daily calls that publishing stops halfway (HTTP 429, 27/12/2026). Until the
 * approvals (TIKTOK_DIRECT_POST_AUDITED=true, LINKEDIN_OAUTH_ENABLED=true) nothing goes there, except from the companies each
 * network uses to review us. The connection stays, so posts and numbers keep being read. */
export function socialPostingPause(provider: string, organizationId: string): string | null {
  const rule = provider === 'linkedin' ? { name: 'LinkedIn', approved: process.env.LINKEDIN_OAUTH_ENABLED, companies: process.env.LINKEDIN_POSTING_ORGANIZATIONS }
    : provider === 'tiktok' ? { name: 'TikTok', approved: process.env.TIKTOK_DIRECT_POST_AUDITED, companies: process.env.TIKTOK_POSTING_ORGANIZATIONS } : null;
  if (!rule || rule.approved === 'true' || (rule.companies ?? '').split(',').map(v => v.trim()).includes(organizationId)) return null;
  return `O ${rule.name} está fora das postagens pelo painel até aprovar o nosso aplicativo. As métricas continuam.`;
}
