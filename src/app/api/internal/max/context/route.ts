import {signedRequest,matchesProof,maxContext} from '@/lib/max-internal';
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
      .select('public_modulus,actor_id').eq('id',proof.id).is('revoked_at',null)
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
    return Response.json(maxContext(proof.id,now),{headers});
  }catch{return Response.json({error:'Conexão indisponível.'},{status:503,headers})}
}
