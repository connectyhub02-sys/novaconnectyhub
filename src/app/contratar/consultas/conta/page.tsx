import { redirect } from 'next/navigation';
import { AuthCard } from '@/components/auth/auth-card';
import { getAuthenticatedUser } from '@/lib/supabase/auth';
import { isSupabaseAuthConfigured } from '@/lib/supabase/env';
import { INTELLIGENCE_PLANS } from '@/lib/intelligence/catalog';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }: { searchParams: Promise<{plan?: string}> }) {
  const { plan } = await searchParams;
  const selected = INTELLIGENCE_PLANS.find(p => p.code === plan) ?? INTELLIGENCE_PLANS[0];
  const next = `/dashboard/consultas?checkout=${selected.code}`;
  if (await getAuthenticatedUser()) redirect(next);
  return <AuthCard mode="signup" purpose="intelligence" nextPath={next} supabaseConfigured={isSupabaseAuthConfigured()}/>;
}
