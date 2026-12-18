import type { Metadata } from "next";
import { WhatsappBusinessWorkspace } from "@/components/connectyhub-os/whatsapp-business-workspace";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "WhatsApp Business | ConnectyHub",
  description: "Perfil comercial, respostas rápidas, bloqueios e proteção do seu número de WhatsApp.",
};

type PageProps = { searchParams?: Promise<{ n?: string; aba?: string; ok?: string; erro?: string; uf?: string }> };

export default async function WhatsappBusinessPage({ searchParams }: PageProps) {
  return <WhatsappBusinessWorkspace admin={false} searchParams={searchParams} />;
}
