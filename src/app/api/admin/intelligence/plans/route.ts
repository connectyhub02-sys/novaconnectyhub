import {NextResponse} from 'next/server';
import {requirePlatformAdmin} from '@/lib/supabase/admin-auth';
import {createServiceClient} from '@/lib/supabase/service';
import {isSameOriginRequest} from '@/lib/security/same-origin-request';
import {getConsultationPlans,getConsultationRates} from '@/lib/intelligence/commercial';
import {getConsultationCatalog} from '@/lib/intelligence/availability';
import {INTELLIGENCE_SERVICES} from '@/lib/intelligence/catalog';
export const dynamic='force-dynamic';
export async function GET(){
 const auth=await requirePlatformAdmin();if(auth instanceof NextResponse)return auth;
 try {const client=createServiceClient();const [plans,rates,catalog,policies]=await Promise.all([getConsultationPlans(client,true),getConsultationRates(client),getConsultationCatalog(client),client.from('intelligence_supplier_policies').select('provider_id,cost_per_request_brl,billing_model')]);
 if(policies.error)throw policies.error;
 return NextResponse.json({plans,services:catalog.map(s=>({...s,rate:rates.find(r=>r.service_code===s.code),initialPriceBrl:INTELLIGENCE_SERVICES.find(v=>v.code===s.code)!.basePriceBrl,providerCost:s.provider==='local'?0:policies.data.find(p=>p.provider_id===s.provider)?.cost_per_request_brl??null})),commercialEnabled:process.env.INTELLIGENCE_COMMERCIAL_ENABLED==='true'},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({error:'Não foi possível carregar a configuração de consultas.'},{status:503});}
}
export async function POST(request:Request){
 const auth=await requirePlatformAdmin();if(auth instanceof NextResponse)return auth;
 if(!isSameOriginRequest(request))return NextResponse.json({error:'Origem não autorizada.'},{status:403});
 const body=await request.json().catch(()=>null);
 if(!body||!['plan','rate'].includes(body.action)||!body.value||typeof body.value!=='object')return NextResponse.json({error:'Configuração inválida.'},{status:400});
 const codes=body.action==='plan'?body.value.serviceCodes:[body.value.code];
 if(!Array.isArray(codes)||codes.some((code:unknown)=>!INTELLIGENCE_SERVICES.some(s=>s.code===code)))return NextResponse.json({error:'Selecione serviços do catálogo atual.'},{status:400});
 if(body.action==='plan'&&body.value.status==='active'){
  try{const catalog=await getConsultationCatalog();const selected=Array.isArray(body.value.serviceCodes)?body.value.serviceCodes:[];
   if(catalog.some(s=>selected.includes(s.code)&&s.requiresPaidActivation&&!s.executable))return NextResponse.json({error:'Salve como rascunho: serviços pagos exigem contratação, custos, credenciais e homologação antes de ativar o pacote.'},{status:400});
  }catch{return NextResponse.json({error:'Não foi possível conferir a disponibilidade dos serviços.'},{status:503});}
 }
 const {data,error}=await createServiceClient().rpc(body.action==='plan'?'admin_save_intelligence_plan':'admin_save_intelligence_rate',{p_actor:auth.userId,p_value:body.value,p_expected:body.expectedUpdatedAt??null});
 if(error)return NextResponse.json({error:error.message.includes('APIBRASIL_')?'Preço insuficiente para a margem de lançamento. Use pelo menos R$ 0,01 por crédito, desconto de até 10% e a tarifa mínima sugerida para APIBrasil.':error.message.includes('CONFLICT')?'Esta configuração foi alterada em outra tela. Atualize antes de salvar.':'Confira os campos, os serviços selecionados e os valores informados.'},{status:error.message.includes('CONFLICT')?409:400});
 return NextResponse.json({ok:true,result:data},{headers:{'Cache-Control':'no-store'}});
}
