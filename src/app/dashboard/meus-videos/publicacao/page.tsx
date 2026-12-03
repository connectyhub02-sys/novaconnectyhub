import {redirect,notFound} from 'next/navigation';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {createServiceClient} from '@/lib/supabase/service';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {PublishingServiceOffer} from '@/components/connectyhub-os/publishing-service-offer';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{company?:string}>}){
 const w=await getCurrentWorkspace({allowRestricted:true});if(!w)redirect('/login?next=/dashboard/meus-videos/publicacao');
 const client=createServiceClient(),id=(await searchParams).company??w.organization?.id;
 if(!id||!/^[0-9a-f-]{36}$/i.test(id)||id!==w.organization?.id)notFound();
 const company=await client.from('organizations').select('id,name').eq('id',id).eq('owner_id',w.user.id).single();if(company.error)notFound();
 const [cfg,subscriptions,allowed]=await Promise.all([client.from('video_service_settings').select('*').eq('id',true).single(),client.from('organization_subscriptions').select('id,status,current_period_end').eq('organization_id',id).eq('plan_code','social_publishing').order('created_at',{ascending:false}),assertOrganicPublishingAccess(client,id).then(()=>true).catch(()=>false)]);
 if(cfg.error||subscriptions.error)throw Error('Não foi possível consultar a oferta.');
 return <div className="min-h-screen bg-slate-50 p-4 sm:p-8"><PublishingServiceOffer companyId={id} companyName={company.data.name} price={Number(cfg.data.publishing_price)} terms={cfg.data.publishing_terms} enabled={cfg.data.publishing_enabled} subscriptions={subscriptions.data} allowed={allowed}/></div>;
}
