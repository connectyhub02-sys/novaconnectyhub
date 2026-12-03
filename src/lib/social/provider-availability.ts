import 'server-only';
import type { SocialProvider } from './policy';

/** Provider approval and paid API activation are separate from possessing credentials. */
export function socialProviderAvailability(provider: SocialProvider, organizationId: string) {
  if (provider === 'youtube' || provider === 'tiktok') return {enabled:true,reason:null};
  const prefix=provider.toUpperCase();
  const pilot=(process.env[`${prefix}_OAUTH_ORGANIZATIONS`]??'').split(',').map(v=>v.trim()).includes(organizationId);
  const enabled=process.env[`${prefix}_OAUTH_ENABLED`]==='true'||pilot;
  const funded=provider!=='x'||process.env.X_API_CONSUMPTION_ENABLED==='true';
  return {enabled:enabled&&funded,reason:!funded?'X aguarda saldo e autorização de consumo da API.':!enabled?'Integração preparada; aguardando aprovação da rede e liberação para esta empresa.':null};
}
