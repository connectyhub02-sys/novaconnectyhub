import {redirect,notFound} from 'next/navigation';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {createServiceClient} from '@/lib/supabase/service';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {PublishingServiceOffer} from '@/components/connectyhub-os/publishing-service-offer';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{company?:string}>}){
 const w=await getCurrentWorkspace({allowRestricted:true});if(!w)redirect('/login?next=/dashboard/meus-produtos/assinatura-publicacao');
 const client=createServiceClient(),id=(await searchParams).company??w.organization?.id;
 if(!id||!/^[0-9a-f-]{36}$/i.test(id)||id!==w.organization?.id)notFound();
 const allowed=await assertOrganicPublishingAccess(client,id).then(()=>true).catch(()=>false);
 const destination=allowed?'/dashboard/redes-sociais/publicacoes':'/dashboard/planos';
 const company=await client.from('organizations').select('id,name').eq('id',id).eq('owner_id',w.user.id).maybeSingle();
 if(company.error)throw Error('Não foi possível conferir a empresa.');
 if(!company.data)redirect(destination);
 const subscriptions=await client.from('organization_subscriptions').select('id,status,current_period_end').eq('organization_id',id).eq('plan_code','social_publishing').order('created_at',{ascending:false});
 if(subscriptions.error)throw Error('Não foi possível consultar as assinaturas.');
 if(!subscriptions.data.length)redirect(destination);
 return <div className="min-h-screen bg-slate-50 p-4 sm:p-8"><PublishingServiceOffer companyName={company.data.name} subscriptions={subscriptions.data} allowed={allowed}/></div>;
}
