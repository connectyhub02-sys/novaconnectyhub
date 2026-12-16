import 'server-only';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {createServiceClient} from '@/lib/supabase/service';
import {isSameOriginRequest} from '@/lib/security/same-origin-request';

export const organizationIdPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export async function developmentAccess(request: Request) {
  const w = await getCurrentWorkspace();
  const deny = (status:number,error:string) => Response.json({error},{status,headers:{'Cache-Control':'private, no-store'}});
  if(!w?.profile.isPlatformAdmin) return deny(w ? 403 : 401,'Acesso exclusivo da administração da plataforma.');
  if(request.method!=='GET' && !isSameOriginRequest(request)) return deny(403,'Origem inválida.');
  const org=new URL(request.url).searchParams.get('empresa');
  if(!org || !organizationIdPattern.test(org)) return deny(400,'Selecione a empresa.');
  const client=createServiceClient();
  const {data,error}=await client.from('organizations').select('id').eq('id',org).maybeSingle();
  if(error || !data) return deny(error ? 503 : 404,'Empresa indisponível.');
  return {client,org,w};
}
