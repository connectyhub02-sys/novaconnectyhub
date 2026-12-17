import {notFound,redirect} from 'next/navigation';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {createServiceClient} from '@/lib/supabase/service';
import {assertOrganicPublishingAccess} from '@/lib/meta/organic-publishing-access';
import {ConnectyShell} from '@/components/connectyhub-os/connecty-shell';
import {VideoServicePublish} from '@/components/connectyhub-os/video-service-publish';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{asset?:string}>}){
 const w=await getCurrentWorkspace({allowRestricted:true});if(!w)redirect('/login?next=/dashboard/meus-videos');
 const {asset}=await searchParams;if(!asset||!/^[0-9a-f-]{36}$/i.test(asset))notFound();const client=createServiceClient();
 const a=await client.from('video_service_assets').select('id,job_id,name').eq('id',asset).eq('role','final').eq('state','ready').single();if(a.error)notFound();
 const j=await client.from('video_service_jobs').select('id,organization_id').eq('id',a.data.job_id).eq('buyer_id',w.user.id).single();if(j.error)notFound();
 const allowed=await assertOrganicPublishingAccess(client,j.data.organization_id).then(()=>true).catch(()=>false);
 return <ConnectyShell mode="client" activeHref="/dashboard/meus-produtos" userLabel={w.profile.fullName??undefined}><div className="p-6"><VideoServicePublish assetId={asset} jobId={j.data.id} name={a.data.name} companyId={j.data.organization_id} allowed={allowed}/></div></ConnectyShell>;
}
