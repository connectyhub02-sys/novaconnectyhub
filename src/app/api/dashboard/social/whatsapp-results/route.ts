import {NextResponse,type NextRequest} from 'next/server';
import {socialAccess} from '@/lib/social/access';
import {socialFailure} from '@/lib/social/oauth';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {whatsappPostResults} from '@/lib/social/whatsapp-posts';

/** What one publication got in each Status, group and channel, with the votes and the answers. */
export async function GET(request:NextRequest){try{
  const query=request.nextUrl.searchParams,shell=query.get('shell');
  if(shell!=='admin'&&shell!=='client')throw Error('Painel inválido.');
  const a=await socialAccess(shell,query.get('companyId'));
  await assertOrganicPublishingAccess(a.client,a.organizationId);
  return NextResponse.json(await whatsappPostResults(a.client,a.organizationId,query.get('id')??''),{headers:{'Cache-Control':'private, no-store'}});
}catch(error){return socialFailure(error)}}
