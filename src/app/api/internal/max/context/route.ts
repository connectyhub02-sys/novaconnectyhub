import { isPilotCode, pilotLimits, pilotVersion, publishingBenefit } from "@/lib/billing/commercial-pilot";
import {deviceId,maxAllows,maxAgendaSync,maxPanelUse,maxControlActions,maxPriceActions,maxResources} from '@/lib/max-internal';
import {maxReport} from '@/lib/max-reports';
import {maxAgency} from '@/lib/max-agency';
import {signedRequest,matchesProof,maxContext,parseMaxOperation} from '@/lib/max-internal';
import {createServiceClient} from '@/lib/supabase/service';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=300;
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'};
const denied=()=>Response.json({error:'Acesso negado.'},{status:401,headers});
export async function POST(request:Request){
  const now=new Date();
  const proof=signedRequest(request,now.getTime());
  if(!proof)return denied();
  try{
    const client=createServiceClient();
    const {data:device,error}=await client.from('max_internal_identity')
      .select('public_modulus,actor_id,operations_enabled').eq('id',proof.id).is('revoked_at',null)
      .gt('expires_at',now.toISOString()).maybeSingle();
    if(error||!device||!matchesProof(proof,device.public_modulus))return denied();
    const {data:actor}=await client.from('profiles').select('id').eq('id',device.actor_id)
      .eq('is_platform_admin',true).maybeSingle();
    if(!actor)return denied();
    // Atomic timestamp check also prevents simultaneous reuse of a valid signature.
    const {data:receipt}=await client.from('max_internal_identity')
      .update({last_stamp:proof.stamp,last_seen_at:now.toISOString()})
      .eq('id',proof.id).eq('actor_id',actor.id).eq('public_modulus',device.public_modulus)
      .lt('last_stamp',proof.stamp).is('revoked_at',null).gt('expires_at',now.toISOString())
      .select('id,operations_enabled,full_access,allowed_actions').maybeSingle();
    if(!receipt)return denied();
    if(!proof.operation){
      const context=maxContext(proof.id,now,receipt.operations_enabled===true);
      return Response.json({...context,controls:context.controls.filter(a=>maxAllows(receipt,a)),
        access:receipt.full_access?'full':'custom',allowedActions:receipt.allowed_actions??[],
        ...(!receipt.full_access && receipt.operations_enabled?{policy:"Acesso personalizado. Use apenas as operações permitidas neste dispositivo. O painel assistido exige acesso total."}:{})},{headers});
    }
    if(!receipt.operations_enabled)return denied();
    const size=Number(request.headers.get('content-length'));
    if(!Number.isInteger(size)||size<1||size>110000)return denied();
    const input=parseMaxOperation(await request.text(),proof.operation);
    if(!input)return denied();
    if(input.action===maxAgendaSync){
      if(receipt.full_access!==true)return Response.json({error:'Operação desabilitada neste Max.'},{status:403,headers});
      const result=await (await import('@/lib/max-agenda')).syncMaxAgenda(client,input,proof.id);
      return Response.json({schema:2,device:proof.id,observedAt:now.toISOString(),scope:'platform.operations',action:input.action,result},{headers});
    }
    if(maxPanelUse.includes(input.action)){
      if(receipt.full_access!==true)return Response.json({error:'Operação desabilitada neste Max.'},{status:403,headers});
      const result=await (await import('@/lib/max-panel/gateway')).maxPanelGateway(client,input,actor.id,proof.id);
      return Response.json({schema:2,device:proof.id,observedAt:now.toISOString(),scope:'platform.operations',action:input.action,result},{headers});
    }
    let permission=input.action==='social_confirm'?'social_publish':input.action;
    if(['social_groups','social_scan'].includes(input.action))permission='social_metrics';
    if(input.action==='panel_news')permission='panel_map';
    if(input.action==='social_group_confirm')permission='social_group';
    if(['confirm','confirm_control','confirm_price','receipt','price_receipt','control_receipt'].includes(input.action)){
      if(typeof input.receiptId!=='string'||!deviceId.test(input.receiptId))return denied();
      const {data:original}=await client.from('max_operation_receipts').select('action').eq('id',input.receiptId)
        .eq('device',proof.id).eq('actor',actor.id).maybeSingle();
      if(!original)return denied();
      permission=original.action;
    }
    if(!maxAllows(receipt,permission,input.query))return Response.json({error:'Operação desabilitada neste Max.'},{status:403,headers});
    const planRequest=input.action==='plans'||(input.action==='resources'&&input.query==='plans');
    if(planRequest&&input.organizationId)return denied();
    const {data,error:failure}=input.action==='office'||input.action==='office_prepare'
      ? {data:await (await import('@/lib/client-os/work')).internalOffice(input,actor.id),error:null}
      : input.action==='capacity'
      ? {data:await (await import('@/lib/max-platform')).capacityReport(),error:null}
      : ['social_overview','social_metrics','social_groups','social_scan','social_group','social_group_confirm','social_draft','social_publish','social_confirm'].includes(input.action)
      ? {data:await (await import('@/lib/max-platform')).socialReport(client,actor.id,input),error:null}
      : planRequest
      ? await client.from('billing_plans')
        .select('id,plan_code,name,status,monthly_price_brl,billing_cycle,billing_interval,access_duration_days,offer_kind,included_credits,agent_limit,user_limit,whatsapp_instance_limit,trial_days,first_purchase_discount_percent,annual_discount_percent,overage_credit_price_brl')
        .order('sort_order').order('name')
      : input.action==='resources'&&!input.query
      ? {data:{available:['plans',...Object.keys(maxResources)].filter(k=>maxAllows(receipt,'resources',k))},error:null}
      : ['voice_sdr','agents_watch','meta_ads','meta_campaign','google_ads'].includes(input.action)
      ? {data:await maxAgency(client,input,actor.id),error:null}
      : input.action==='ai_presence'||input.action==='ai_presence_save'
      ? {data:await (await import('@/lib/ai-presence/max')).maxAiPresence(client,input,actor.id),error:null}
      : input.action==='connections'
      ? {data:await (await import('@/lib/max-panel/connections')).maxConnections(client,input.organizationId),error:null}
      : input.action==='support_cases'
      ? {data:await (await import('@/lib/support/cases')).listSupportCases(client,typeof input.query==='string'?input.query:'open'),error:null}
      : input.action==='conversations'
      ? {data:await (await import('@/lib/max-panel/attendance')).maxConversations(client,input),error:null}
      : input.action==='panel_map'||input.action==='panel_news'
      ? {data:await (await import('@/lib/panel-map/releases')).maxPanel(client,input.action,receipt),error:null}
      : ['dashboard','seo','analytics'].includes(input.action)
      ? {data:await maxReport(input.action,input.query,input.organizationId),error:null}
      : await client.rpc(maxControlActions.includes(input.action)?'max_internal_control':
        maxPriceActions.includes(input.action)?'max_internal_prices':'max_internal_operation',{
      p_device:proof.id,p_stamp:proof.stamp,p_input:input
    });
    if(failure||!data)throw Error('Operação indisponível');
    return Response.json({schema:2,device:proof.id,observedAt:now.toISOString(),
      scope:'platform.operations',action:input.action,result:planRequest && Array.isArray(data) ? data.map((plan: {plan_code:string}) =>
        isPilotCode(plan.plan_code) ? {
          ...plan, publishing: publishingBenefit,
          simulation: { ...pilotLimits[plan.plan_code], version:pilotVersion, enforced:false,
            period:plan.plan_code==="trial"?"teste":"mês", note:"Cotas em avaliação. Não anunciar como limites vigentes." },
        } : plan
      ) : data},{headers});
  }catch{return Response.json({error:'Conexão indisponível.'},{status:503,headers})}
}
