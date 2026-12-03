import {VideoServiceBuilder} from '@/components/connectyhub-os/video-service-builder';
import {createServiceClient} from '@/lib/supabase/service';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {videoSelection} from '@/lib/video-services/policy';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string>>}){
 const params=await searchParams;let selection;try{selection=videoSelection(params);}catch{selection=videoSelection({});}
 const [workspace,settings]=await Promise.all([getCurrentWorkspace({allowRestricted:true}),createServiceClient().from('video_service_settings').select('*').eq('id',true).single()]);
 if(settings.error)throw Error('Oferta temporariamente indisponível.');
 return <main className="min-h-screen bg-slate-100 px-4 py-10"><p className="mx-auto mb-6 max-w-3xl font-semibold text-slate-900">ConnectyHub · Vídeos</p><VideoServiceBuilder settings={settings.data} authenticated={Boolean(workspace)} initialEdit={selection.edit} initialClone={selection.clone} initialMode={selection.mode}/></main>;
}
