import 'server-only';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {createServiceClient} from '@/lib/supabase/service';
import {assertAccountComplete} from '@/lib/account/signup-completion';
import {readMetaReviewAccess} from '@/lib/auth/meta-review-access';
export const videoBucket='video-service';
export async function videoAccess(admin=false){
 const workspace=await getCurrentWorkspace({allowRestricted:true});
 if(!workspace||readMetaReviewAccess(workspace.user))throw Error('Sessão obrigatória.');
 if(admin&&!workspace.profile.isPlatformAdmin)throw Error('Acesso administrativo necessário.');
 const client=createServiceClient();
 if(!admin)await assertAccountComplete({userId:workspace.user.id,client});
 return {workspace,client,admin,user:workspace.user.id};
}
export async function videoJob(access:Awaited<ReturnType<typeof videoAccess>>,id:string){
 if(!/^[0-9a-f-]{36}$/i.test(id))throw Error('Pedido inválido.');
 let query=access.client.from('video_service_jobs').select('*').eq('id',id);
 if(!access.admin)query=query.eq('buyer_id',access.user);
 const result=await query.single();if(result.error||!result.data)throw Error('Pedido indisponível.');return result.data;
}
export async function videoOverview(access:Awaited<ReturnType<typeof videoAccess>>){
 let jobsQuery=access.client.from('video_service_jobs').select('*').order('created_at',{ascending:false}).limit(200);
 let purchasesQuery=access.client.from('video_service_purchase_balances').select('*').order('created_at',{ascending:false}).limit(200);
 if(!access.admin){jobsQuery=jobsQuery.eq('buyer_id',access.user);purchasesQuery=purchasesQuery.eq('buyer_id',access.user);}
 else jobsQuery=jobsQuery.neq('state','draft');
 const [jobs,purchases,settings]=await Promise.all([jobsQuery,purchasesQuery,access.client.from('video_service_settings').select('*').eq('id',true).single()]);
 if(jobs.error||purchases.error||settings.error)throw Error('Não foi possível consultar os pedidos.');
 const ids=jobs.data.map(j=>j.id);
 const assets=ids.length?await access.client.from('video_service_assets').select('id,job_id,role,name,size_bytes,state,created_at').in('job_id',ids).eq('state','ready').order('created_at'):{data:[],error:null};
 if(assets.error)throw Error('Não foi possível consultar os materiais.');
 const events=ids.length?await access.client.from('video_service_events').select('id,job_id,event,note,created_at').in('job_id',ids).order('created_at',{ascending:false}).limit(600):{data:[],error:null};
 if(events.error)throw Error('Não foi possível consultar o histórico.');
 let customers: {id:string;full_name:string|null}[]=[];
 if(access.admin&&jobs.data.length){const r=await access.client.from('profiles').select('id,full_name').in('id',[...new Set(jobs.data.map(j=>j.buyer_id))]);if(r.error)throw Error('Não foi possível consultar clientes.');customers=r.data;}
 const subscriptions=purchases.data.length?await access.client.from('organization_subscriptions').select('id,status,current_period_end,next_billing_at').in('id',[...new Set(purchases.data.map(p=>p.subscription_id))]).eq('plan_code','video_recurring'):{data:[],error:null};
 if(subscriptions.error)throw Error('Não foi possível consultar as assinaturas.');
 return {jobs:jobs.data,purchases:purchases.data,assets:assets.data,events:events.data,customers,settings:settings.data,subscriptions:subscriptions.data};
}
