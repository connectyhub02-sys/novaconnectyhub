import { NextResponse, type NextRequest } from 'next/server';
import { socialAccess } from '@/lib/social/access';
import { socialFailure } from '@/lib/social/oauth';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { validatePublicWriteRequest } from '@/lib/security/public-request-guard';
import { boundedBytes } from '@/lib/social/media';
import { assertOrganicPublishingAccess } from '@/lib/meta/organic-publishing-access';
import { confirmContentGroup, confirmManyGroups, readContentGroups } from '@/lib/social/content-groups';
import { changeListChoices, readListChoices } from '@/lib/social/list-choices';
import { socialNetworkVisible } from '@/lib/social/policy';
import { parseContentReferences } from '@/lib/social/content-groups-model';
import { readMetaReviewAccess } from '@/lib/auth/meta-review-access';
export async function GET(request: NextRequest) {
  try {
    const q=request.nextUrl.searchParams,shell=q.get('shell');
    if(shell!=='admin'&&shell!=='client') throw Error('Painel inválido.');
    const a=await socialAccess(shell,q.get('companyId'),false,'facebook'); await assertOrganicPublishingAccess(a.client,a.organizationId);
    const [saved,choices]=await Promise.all([readContentGroups(a.client,a.organizationId),readListChoices(a.client,a.organizationId)]);
    const groups=saved.filter(g=>g.members.every(m=>socialNetworkVisible(m.network)));
    return NextResponse.json({groups:readMetaReviewAccess(a.workspace.user)?groups.filter(g=>g.members.every(m=>m.network==='facebook'||m.network==='instagram')):groups,...choices},{headers:{'Cache-Control':'private, no-store'}});
  } catch(e) {return socialFailure(e);}
}
export async function POST(request: NextRequest) {
  if(!isSameOriginRequest(request)) return NextResponse.json({error:'Origem não autorizada.'},{status:403});
  const guard=validatePublicWriteRequest({headers:request.headers,requestUrl:request.url,routeKey:'social-groups',maxPayloadBytes:24000,rateLimit:{limit:30,windowMs:60000}});
  if(!guard.ok)return NextResponse.json({error:guard.message},{status:guard.status});
  try {
    if(!request.body)throw Error('Informe as publicações.');
    const b=JSON.parse((await boundedBytes(request.body,24000)).toString());
    if(b.shell!=='admin'&&b.shell!=='client')throw Error('Painel inválido.');
    const a=await socialAccess(b.shell,b.companyId,true); await assertOrganicPublishingAccess(a.client,a.organizationId);
    const visible=(network:string)=>socialNetworkVisible(network)&&(!readMetaReviewAccess(a.workspace.user)||network==='facebook'||network==='instagram');
    if(b.action==='group'||b.action==='edit'){
      if(!parseContentReferences(b.members).every(m=>visible(m.network))||(b.action==='edit'&&!parseContentReferences(b.expected).every(m=>visible(m.network))))throw Error('Rede indisponível neste painel.');
    }
    if(b.action==='hide'||b.action==='show'||b.action==='different'){
      await changeListChoices(a.client,a.organizationId,a.workspace.user.id,b.action,b.keys);
      return NextResponse.json(await readListChoices(a.client,a.organizationId),{headers:{'Cache-Control':'private, no-store'}});
    }
    if(b.action==='group-many'){
      if(!Array.isArray(b.items)||!b.items.length||b.items.length>12)throw Error('Junte no máximo 12 conteúdos por vez.');
      const items=b.items.map((i:{members?:unknown;id?:unknown;expected?:unknown})=>{
        const members=parseContentReferences(i?.members),edit=typeof i?.id==='string'?{id:i.id,expected:i.expected}:undefined;
        if(!members.every(m=>visible(m.network)))throw Error('Rede indisponível neste painel.');
        return {members,edit};
      });
      const result=await confirmManyGroups(a.client,a.organizationId,a.workspace.user.id,items);
      return NextResponse.json({...result,groups:(await readContentGroups(a.client,a.organizationId)).filter(g=>g.members.every(m=>visible(m.network)))},{headers:{'Cache-Control':'private, no-store'}});
    }
    let savedGroupId:string|null=null;
    if(b.action==='group') savedGroupId=await confirmContentGroup(a.client,a.organizationId,a.workspace.user.id,b.members);
    else if(b.action==='edit'&&typeof b.id==='string') savedGroupId=await confirmContentGroup(a.client,a.organizationId,a.workspace.user.id,b.members,{id:b.id,expected:b.expected});
    else if(b.action==='ungroup'&&typeof b.id==='string'&&/^[a-f0-9-]{36}$/i.test(b.id)) {
      const existing=(await readContentGroups(a.client,a.organizationId)).find(g=>g.id===b.id);
      if(!existing||!existing.members.every(m=>visible(m.network)))throw Error('Grupo indisponível neste painel.');
      const r=await a.client.from('social_content_groups').delete().eq('organization_id',a.organizationId).eq('id',b.id);
      if(r.error)throw Error('Não foi possível desfazer o agrupamento.');
    } else throw Error('Ação inválida.');
    return NextResponse.json({savedGroupId,groups:(await readContentGroups(a.client,a.organizationId)).filter(g=>g.members.every(m=>visible(m.network)))},{headers:{'Cache-Control':'private, no-store'}});
  } catch(e){return socialFailure(e);}
}
