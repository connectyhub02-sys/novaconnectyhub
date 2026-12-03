import {redirect} from 'next/navigation';
import {AuthCard} from '@/components/auth/auth-card';
import {getAuthenticatedUser} from '@/lib/supabase/auth';
import {isSupabaseAuthConfigured} from '@/lib/supabase/env';
import {videoSelection} from '@/lib/video-services/policy';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string>>}){
 let s;try{s=videoSelection(await searchParams);}catch{s=videoSelection({});}const next=`/contratar/videos?edit=${s.edit}&clone=${s.clone}&mode=${s.mode}`;
 if(await getAuthenticatedUser())redirect(next);
 return <AuthCard mode="signup" purpose="video" nextPath={next} supabaseConfigured={isSupabaseAuthConfigured()}/>;
}
