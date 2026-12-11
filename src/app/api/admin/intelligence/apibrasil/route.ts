import {getApiBrasilAccount} from '@/lib/intelligence/providers/apibrasil-account';
import {NextResponse} from 'next/server';
import {requirePlatformAdmin} from '@/lib/supabase/admin-auth';
import {isSameOriginRequest} from '@/lib/security/same-origin-request';
import {getApiBrasilPortfolio,refreshApiBrasilPortfolio} from '@/lib/intelligence/apibrasil-store';
import {diagnoseApiBrasil} from '@/lib/intelligence/providers/apibrasil-diagnostics';
import {createServiceClient} from '@/lib/supabase/service';
import {getConsultationCatalog} from '@/lib/intelligence/availability';
export const dynamic='force-dynamic';
export async function GET(){
 const auth=await requirePlatformAdmin();if(auth instanceof NextResponse)return auth;
 try{const [snapshot,services]=await Promise.all([getApiBrasilPortfolio(),getConsultationCatalog()]);return NextResponse.json({...snapshot,services:services.filter(s=>s.provider.startsWith('apibrasil_')).map(s=>({code:s.code,executable:s.executable,credits:s.baseCredits}))},{headers:{'Cache-Control':'no-store'}});}catch{return NextResponse.json({error:'Não foi possível carregar o catálogo APIBrasil.'},{status:503});}
}
export async function POST(request:Request){
 const auth=await requirePlatformAdmin();if(auth instanceof NextResponse)return auth;
 if(!isSameOriginRequest(request))return NextResponse.json({error:'Origem não autorizada.'},{status:403});
 const body=await request.json().catch(()=>null);
 if(!['sync','diagnose','account'].includes(body?.action))return NextResponse.json({error:'Ação inválida.'},{status:400});
 try{
  const {error}=await createServiceClient().rpc('take_intelligence_rate',{p_key:auth.userId,p_limit:5});if(error)return NextResponse.json({error:'Aguarde um minuto antes de repetir a verificação.'},{status:429});
  if(body?.action==='account')return NextResponse.json({account:await getApiBrasilAccount(undefined,true)},{headers:{'Cache-Control':'no-store'}});
  if(body?.action==='sync')return NextResponse.json(await refreshApiBrasilPortfolio(auth.userId),{headers:{'Cache-Control':'no-store'}});
  if(body?.action==='diagnose')return NextResponse.json(await diagnoseApiBrasil(auth.userId,typeof body.serviceCode==='string'?body.serviceCode:undefined),{headers:{'Cache-Control':'no-store'}});
  return NextResponse.json({error:'Ação inválida.'},{status:400});
 }catch{return NextResponse.json({error:'Não foi possível concluir a verificação. Confira a credencial e a conta do fornecedor. Serviços não foram ativados.'},{status:503});}
}
