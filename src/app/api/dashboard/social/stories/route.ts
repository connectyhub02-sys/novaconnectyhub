import {NextResponse,type NextRequest} from 'next/server';
import {socialAccess} from '@/lib/social/access';
import {socialFailure} from '@/lib/social/oauth';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {storiesOnAir} from '@/lib/social/stories';

/** Stories and Status on the air now, with what was read of each one. Opening it asks nothing to the networks. */
export async function GET(request:NextRequest){try{
  const query=request.nextUrl.searchParams,shell=query.get('shell');
  if(shell!=='admin'&&shell!=='client')throw Error('Painel inválido.');
  const a=await socialAccess(shell,query.get('companyId'));
  await assertOrganicPublishingAccess(a.client,a.organizationId);
  return NextResponse.json({stories:await storiesOnAir(a.client,a.organizationId)},{headers:{'Cache-Control':'private, no-store'}});
}catch(error){return socialFailure(error)}}
