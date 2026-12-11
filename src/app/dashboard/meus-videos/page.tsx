import {redirect} from 'next/navigation';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {ConnectyShell} from '@/components/connectyhub-os/connecty-shell';
import {VideoServiceConsole} from '@/components/connectyhub-os/video-service-console';
export const dynamic='force-dynamic';
export const metadata={title:'Meus vídeos | ConnectyHub',robots:{index:false,follow:false}};
export default async function Page(){const w=await getCurrentWorkspace({allowRestricted:true});if(!w)redirect('/login?next=/dashboard/meus-videos');return <ConnectyShell mode="client" activeHref="/dashboard/meus-videos" userLabel={w.profile.fullName??undefined}><VideoServiceConsole/></ConnectyShell>;}
