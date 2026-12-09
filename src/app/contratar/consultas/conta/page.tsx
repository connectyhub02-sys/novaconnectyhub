import { redirect } from 'next/navigation';
import { AuthCard } from '@/components/auth/auth-card';
import { getAuthenticatedUser } from '@/lib/supabase/auth';
import { isSupabaseAuthConfigured } from '@/lib/supabase/env';
import {getConsultationPlans} from '@/lib/intelligence/commercial';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{plan?: string}> }) {
  const { plan } = await searchParams;
  const plans=await getConsultationPlans();if(!plans.length)redirect("/dashboard/consultas");
  const selected = plans.find(p => p.code === plan) ?? plans[0];
  const next = `/dashboard/consultas?checkout=${selected.code}`;
  if (await getAuthenticatedUser()) redirect(next);
  return <AuthCard mode="signup" purpose="intelligence" nextPath={next} supabaseConfigured={isSupabaseAuthConfigured()}/>;
}
