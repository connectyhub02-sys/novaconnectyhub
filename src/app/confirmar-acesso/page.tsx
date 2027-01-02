import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SecondStepCard } from "@/components/auth/second-step-card";
import { needsSecondStep, secondStepDestination } from "@/lib/auth/second-step";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Confirmar acesso | ConnectyHub", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const target = secondStepDestination(typeof next === "string" ? next : null);
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login");
  if (!await needsSecondStep(client, user)) redirect(target);
  return <SecondStepCard next={target} />;
}
