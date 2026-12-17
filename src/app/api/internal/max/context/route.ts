import {maxControlActions,maxPriceActions} from '@/lib/max-internal';
import {maxReport} from '@/lib/max-reports';
import {signedRequest,matchesProof,maxContext,parseMaxOperation} from '@/lib/max-internal';
import {createServiceClient} from '@/lib/supabase/service';
export const runtime='nodejs';
export const dynamic='force-dynamic';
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
      .select('id').maybeSingle();
    if(!receipt)return denied();
    if(!proof.operation){
      return Response.json(maxContext(proof.id,now,device.operations_enabled===true),{headers});
    }
    if(!device.operations_enabled)return denied();
    const size=Number(request.headers.get('content-length'));
    if(!Number.isInteger(size)||size<1||size>110000)return denied();
    const input=parseMaxOperation(await request.text(),proof.operation);
    if(!input)return denied();
    const {data,error:failure}=['dashboard','seo','analytics'].includes(input.action)
      ? {data:await maxReport(input.action,input.query),error:null}
      : await client.rpc(maxControlActions.includes(input.action)?'max_internal_control':
        maxPriceActions.includes(input.action)?'max_internal_prices':'max_internal_operation',{
      p_device:proof.id,p_stamp:proof.stamp,p_input:input
    });
    if(failure||!data)throw Error('Operação indisponível');
    return Response.json({schema:2,device:proof.id,observedAt:now.toISOString(),
      scope:'platform.operations',action:input.action,result:data},{headers});
  }catch{return Response.json({error:'Conexão indisponível.'},{status:503,headers})}
}
