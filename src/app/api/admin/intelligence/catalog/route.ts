import {NextResponse} from 'next/server';
import {requirePlatformAdmin} from '@/lib/supabase/admin-auth';
import {createServiceClient} from '@/lib/supabase/service';
import {isSameOriginRequest} from '@/lib/security/same-origin-request';
import {readJson} from '@/lib/intelligence/access';
import {getManagedCatalog} from '@/lib/intelligence/managed-catalog';
export const dynamic='force-dynamic';
export async function GET(){
 const auth=await requirePlatformAdmin();if(auth instanceof NextResponse)return auth;
 try{const {products,observedAt}=await getManagedCatalog();return NextResponse.json({products,observedAt},{headers:{'Cache-Control':'no-store'}});}
 catch{return NextResponse.json({error:'Não foi possível carregar os serviços.'},{status:503});}
}
export async function POST(request:Request){
 const auth=await requirePlatformAdmin();if(auth instanceof NextResponse)return auth;
 if(!isSameOriginRequest(request))return NextResponse.json({error:'Origem não autorizada.'},{status:403});
 try{
  const body=await readJson(request),{products,services}=await getManagedCatalog();
  const product=products.find(p=>p.key===body.key);
  if(!product||![body.saleBrl,body.targetMargin].every(n=>typeof n==='number'&&Number.isFinite(n))||![body.cost,body.operationalCost].every(n=>n===null||typeof n==='number'&&Number.isFinite(n)))return NextResponse.json({error:'Confira os valores do serviço.'},{status:400});
  // Supplier mapping is server-owned, never trusted from a submitted form.
  const value={key:product.key,serviceCode:product.serviceCode,providerId:services.find(s=>s.code===product.serviceCode)?.provider??null,
   cost:body.cost,operationalCost:body.operationalCost,saleBrl:body.saleBrl,targetMargin:body.targetMargin,
   updatedAt:body.updatedAt??null,rateUpdatedAt:body.rateUpdatedAt??null,policyUpdatedAt:body.policyUpdatedAt??null};
  const {error}=await createServiceClient().rpc('admin_save_intelligence_product',{p_actor:auth.userId,p_value:value});
  if(error)return NextResponse.json({error:error.message.includes('CONFLICT')?'Este serviço mudou em outra tela. Atualize antes de salvar.':error.message.includes('FREE_COST')?'Validações locais e fontes gratuitas têm custo externo zero. Informe despesas em custo operacional.':'Confira preço, custos e margem. Preço de venda deve ser maior que zero.'},{status:error.message.includes('CONFLICT')?409:400});
  return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}});
 }catch{return NextResponse.json({error:'Não foi possível salvar o serviço.'},{status:503});}
}
