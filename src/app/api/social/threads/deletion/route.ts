import {NextResponse,type NextRequest} from 'next/server';
import {createServiceClient} from '@/lib/supabase/service';
import {loadSocialConfig} from '@/lib/social/providers';
import {getAppBaseUrl} from '@/lib/client-os/guided-oauth';
import {verifySocialSignedRequest,socialDeletionReceipt,verifySocialDeletionReceipt} from '@/lib/social/signed-request';
const noStore={'Cache-Control':'no-store','Referrer-Policy':'no-referrer'};

export async function POST(request:NextRequest) {
 try{
  if(Number(request.headers.get('content-length')??0)>16384)return NextResponse.json({error:'Payload too large'},{status:413,headers:noStore});
  const raw=await request.text();if(raw.length>16384)return NextResponse.json({error:'Payload too large'},{status:413,headers:noStore});
  const client=createServiceClient(),config=await loadSocialConfig('threads',client);
  if(!config)return NextResponse.json({error:'Unavailable'},{status:503,headers:noStore});
  const subject=verifySocialSignedRequest(new URLSearchParams(raw).get('signed_request')??'',config.clientSecret);
  const removed=await client.from('social_connections').delete().eq('provider','threads').contains('accounts',[{id:subject.userId}]);
  if(removed.error)return NextResponse.json({error:'Retry later'},{status:503,headers:noStore});
  const receipt=socialDeletionReceipt(config.clientSecret),url=new URL('/api/social/threads/deletion',getAppBaseUrl());
  url.searchParams.set('receipt',receipt.receipt);
  return NextResponse.json({url:url.toString(),confirmation_code:receipt.code},{headers:noStore});
 }catch{return NextResponse.json({error:'Invalid request'},{status:400,headers:noStore});}
}
export async function GET(request:NextRequest) {
 try{
  const config=await loadSocialConfig('threads',createServiceClient());
  if(!config)throw Error('Unavailable');
  const receipt=verifySocialDeletionReceipt(request.nextUrl.searchParams.get('receipt')??'',config.clientSecret);
  return new NextResponse(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Exclusão de dados Threads</title><h1>Exclusão concluída</h1><p>Os dados da conexão Threads foram removidos da ConnectyHub. Publicações na própria rede não são apagadas por esta solicitação.</p><p>Protocolo: ${receipt.code}</p><p>Concluído em: ${new Date(receipt.completedAt).toISOString()}</p></html>`,{headers:{...noStore,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"}});
 }catch{return NextResponse.json({error:'Recibo inválido ou expirado. Consulte a política de privacidade para solicitar atendimento.'},{status:400,headers:noStore});}
}
