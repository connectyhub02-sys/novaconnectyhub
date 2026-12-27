import {after,NextResponse,type NextRequest} from 'next/server';
import {socialAccess} from '@/lib/social/access';
import {socialFailure} from '@/lib/social/oauth';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {joinCopies,requestSync,storedContent,syncAccount} from '@/lib/social/content-sync';
import {requestStats,syncStats} from '@/lib/social/performance-sync';
import {isSyncNetwork} from '@/lib/social/sync-model';
import {socialNetworkVisible,type SocialShell} from '@/lib/social/policy';
import {isSameOriginRequest} from '@/lib/security/same-origin-request';
import {validatePublicWriteRequest} from '@/lib/security/public-request-guard';

const headers={'Cache-Control':'private, no-store'};
/** What the panel already knows about the connected profiles, without asking any network. */
export async function GET(request:NextRequest){try{
  const query=request.nextUrl.searchParams,shell=query.get('shell');
  if(shell!=='admin'&&shell!=='client')throw Error('Painel inválido.');
  const a=await socialAccess(shell,query.get('companyId'));
  await assertOrganicPublishingAccess(a.client,a.organizationId);
  return NextResponse.json(await storedContent(a.client,a.organizationId,n=>socialNetworkVisible(n,shell)),{headers});
}catch(error){return socialFailure(error)}}
/** Looks for new posts now. It only reads the networks: nothing is published, changed or deleted there. */
export async function POST(request:NextRequest){
  if(!isSameOriginRequest(request))return NextResponse.json({error:'Origem não autorizada.'},{status:403});
  const guard=validatePublicWriteRequest({headers:request.headers,requestUrl:request.url,routeKey:'social-sync',maxPayloadBytes:1024,rateLimit:{limit:10,windowMs:60000}});
  if(!guard.ok)return NextResponse.json({error:guard.message},{status:guard.status});
  try{
    const body=await request.json() as {shell?:SocialShell;companyId?:string;network?:unknown};
    if(body.shell!=='admin'&&body.shell!=='client')throw Error('Painel inválido.');
    if(body.network!==undefined&&!isSyncNetwork(body.network))throw Error('Rede inválida.');
    const shell=body.shell,a=await socialAccess(shell,body.companyId,false,body.network);
    await assertOrganicPublishingAccess(a.client,a.organizationId);
    const networks=(await requestSync(a.client,a.organizationId,body.network?[body.network]:undefined,true)).filter(n=>socialNetworkVisible(n,shell));
    // Posts first, then their numbers: a post found now already comes with its results.
    after(async()=>{await requestStats(a.client,a.organizationId,networks,true).catch(()=>undefined);
      const read=networks.map(n=>syncAccount(a.client,a.organizationId,n).catch(()=>undefined));
      await Promise.all([Promise.all(read).then(()=>joinCopies(a.client,a.organizationId)),...networks.map(async(n,i)=>{await read[i];await syncStats(a.client,a.organizationId,n,true).catch(()=>undefined);})]);});
    return NextResponse.json({networks},{headers});
  }catch(error){return socialFailure(error)}
}
