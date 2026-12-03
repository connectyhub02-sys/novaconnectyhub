import {redirect} from 'next/navigation';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {ConnectyShell} from '@/components/connectyhub-os/connecty-shell';
import {VideoServiceConsole} from '@/components/connectyhub-os/video-service-console';
export const dynamic='force-dynamic';
export default async function Page(){const w=await getCurrentWorkspace({allowRestricted:true});if(!w?.profile.isPlatformAdmin)redirect('/login?next=/admin/producao-videos');return <ConnectyShell mode="admin" isPlatformAdmin activeHref="/admin/producao-videos"><VideoServiceConsole admin/></ConnectyShell>;}
