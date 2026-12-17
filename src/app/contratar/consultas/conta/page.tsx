import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { isSupabaseAuthConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export default async function Page() {
  const next = "/dashboard/consultas?tab=creditos";
  if (await getAuthenticatedUser()) redirect(next);
  return <AuthCard mode="signup" purpose="intelligence" nextPath={next} supabaseConfigured={isSupabaseAuthConfigured()} />;
}
