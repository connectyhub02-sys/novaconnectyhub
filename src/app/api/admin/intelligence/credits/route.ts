import {NextResponse} from 'next/server';
import {requirePlatformAdmin} from '@/lib/supabase/admin-auth';
import {createServiceClient} from '@/lib/supabase/service';
import {isSameOriginRequest} from '@/lib/security/same-origin-request';
import {getIntelligenceWalletSummary} from '@/lib/intelligence/wallet';
export const dynamic='force-dynamic';
const uuid=(v:unknown)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export async function GET(request:Request){
 const auth=await requirePlatformAdmin();if(auth instanceof NextResponse)return auth;
 const org=new URL(request.url).searchParams.get('organizationId');if(!uuid(org))return NextResponse.json({error:'Empresa inválida.'},{status:400});
 try{return NextResponse.json(await getIntelligenceWalletSummary(org!),{headers:{'Cache-Control':'no-store'}});}catch{return NextResponse.json({error:'Não foi possível consultar o saldo.'},{status:503});}
}
export async function POST(request:Request){
 const auth=await requirePlatformAdmin();if(auth instanceof NextResponse)return auth;
 if(!isSameOriginRequest(request))return NextResponse.json({error:'Origem não autorizada.'},{status:403});
 const body=await request.json().catch(()=>null);
 if(!body||body.action!=='grant_consultation_credits'||!uuid(body.organizationId)||!uuid(body.requestId)||typeof body.amountCredits!=='number'||!Number.isFinite(body.amountCredits)||body.amountCredits<=0||body.amountCredits>1_000_000_000||typeof body.reason!=='string'||body.reason.trim().length<3||body.reason.trim().length>1000)return NextResponse.json({error:'Informe empresa, quantidade positiva e motivo (3 a 1.000 caracteres).'},{status:400});
 const {data,error}=await createServiceClient().rpc('admin_grant_intelligence_credits',{p_org:body.organizationId,p_actor:auth.userId,p_amount:body.amountCredits,p_request:body.requestId,p_reason:body.reason.trim()});
 if(error){const conflict=error.message==='INTELLIGENCE_IDEMPOTENCY_CONFLICT';return NextResponse.json({error:conflict?'Esta operação já foi usada com outros valores. Reabra o controle para enviar uma nova concessão.':'Não foi possível conceder os créditos. Confira a empresa e os dados informados.'},{status:conflict?409:400});}
 return NextResponse.json({ok:true,message:'Créditos de Consulta enviados. A carteira de IA e as configurações dos agentes foram preservadas.',metadata:data},{headers:{'Cache-Control':'no-store'}});
}
