import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/auth";

export default async function Page() {
  redirect(await getAuthenticatedUser() ? "/dashboard/consultas?tab=creditos" : "/contratar/consultas/conta");
}
