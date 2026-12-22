import 'server-only';
import type { SocialProvider } from './policy';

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
