import { NextResponse, type NextRequest } from 'next/server';
import { socialAccess } from '@/lib/social/access';
import { socialFailure } from '@/lib/social/oauth';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { boundedBytes } from '@/lib/social/media';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { confirmContentGroup, readContentGroups } from '@/lib/social/content-groups';
import { readMetaReviewAccess } from '@/lib/auth/meta-review-access';
export async function GET(request: NextRequest) {
  try {
    const q=request.nextUrl.searchParams,shell=q.get('shell');
    if(shell!=='admin'&&shell!=='client') throw Error('Painel inválido.');
    const a=await socialAccess(shell,q.get('companyId'),false,'facebook'); await assertOrganicPublishingAccess(a.client,a.organizationId);
    const groups=await readContentGroups(a.client,a.organizationId);
    return NextResponse.json({groups:readMetaReviewAccess(a.workspace.user)?groups.filter(g=>g.members.every(m=>m.network==='facebook'||m.network==='instagram')):groups},{headers:{'Cache-Control':'private, no-store'}});
  } catch(e) {return socialFailure(e);}
}
export async function POST(request: NextRequest) {
  if(!isSameOriginRequest(request)) return NextResponse.json({error:'Origem não autorizada.'},{status:403});
  const guard=validatePublicWriteRequest({headers:request.headers,requestUrl:request.url,routeKey:'social-groups',maxPayloadBytes:4000,rateLimit:{limit:10,windowMs:60000}});
  if(!guard.ok)return NextResponse.json({error:guard.message},{status:guard.status});
  try {
    if(!request.body)throw Error('Informe as publicações.');
    const b=JSON.parse((await boundedBytes(request.body,4000)).toString());
    if(b.shell!=='admin'&&b.shell!=='client')throw Error('Painel inválido.');
    const a=await socialAccess(b.shell,b.companyId,true); await assertOrganicPublishingAccess(a.client,a.organizationId);
    if(b.action==='group') await confirmContentGroup(a.client,a.organizationId,a.workspace.user.id,b.members);
    else if(b.action==='ungroup'&&typeof b.id==='string'&&/^[a-f0-9-]{36}$/i.test(b.id)) {
      const r=await a.client.from('social_content_groups').delete().eq('organization_id',a.organizationId).eq('id',b.id);
      if(r.error)throw Error('Não foi possível desfazer o agrupamento.');
    } else throw Error('Ação inválida.');
    return NextResponse.json({groups:await readContentGroups(a.client,a.organizationId)},{headers:{'Cache-Control':'private, no-store'}});
  } catch(e){return socialFailure(e);}
}
