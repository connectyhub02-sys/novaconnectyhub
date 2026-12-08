import {redirect} from 'next/navigation';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {ConnectyShell} from '@/components/connectyhub-os/connecty-shell';
import {IntelligenceAdmin} from '@/components/connectyhub-os/intelligence-admin';
export const dynamic='force-dynamic';
export default async function Page(){const w=await getCurrentWorkspace({allowRestricted:true});if(!w)redirect('/login');if(!w.profile.isPlatformAdmin)redirect('/dashboard/consultas');return <ConnectyShell mode="admin" isPlatformAdmin activeHref="/admin/consultas"><IntelligenceAdmin/></ConnectyShell>;}
