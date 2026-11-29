import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { isSupabaseAuthConfigured } from "@/lib/supabase/env";

const title = "Teste grátis de agentes de IA para WhatsApp | ConnectyHub";
const description = "Crie sua conta na ConnectyHub e experimente agentes de IA para WhatsApp, CRM e automações. Organize o atendimento e acompanhe as conversas da sua empresa.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/cadastro" },
  openGraph: {
    title,
    description,
    url: "/cadastro",
    siteName: "ConnectyHub",
    locale: "pt_BR",
    type: "website",
    images: ["/opengraph-image"],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/opengraph-image"],
  },
};

export default async function CadastroPage() {
  const user = await getAuthenticatedUser();

  if (user) {
    redirect("/dashboard");
  }

  return <AuthCard mode="signup" nextPath="/dashboard" supabaseConfigured={isSupabaseAuthConfigured()} />;
}
