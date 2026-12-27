import { notFound, redirect } from "next/navigation";

/** Old addresses of the Meta area. Each one opens the screen that took its place. */
const moved: Record<string, string> = {
  analise: "/dashboard/redes-sociais/desempenho",
  atendimento: "/dashboard/atendimento",
  calendario: "/dashboard/redes-sociais/calendario",
  criativos: "/dashboard/redes-sociais/biblioteca",
  campanhas: "/dashboard/chat-meta?tab=campaigns",
  agentes: "/dashboard/whatsapp",
  modelos: "/dashboard/chat-meta?tab=models",
};
export default async function MetaArea({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params;
  if (!Object.hasOwn(moved, area)) notFound();
  redirect(moved[area]);
}
