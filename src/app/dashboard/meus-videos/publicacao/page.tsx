import { redirect } from "next/navigation";

// Preserve company validation on bookmarks and previous checkout returns.
export default async function Page({ searchParams }: { searchParams: Promise<{ company?: string }> }) {
  const { company } = await searchParams;
  const query = company ? "?company=" + encodeURIComponent(company) : "";
  redirect("/dashboard/meus-produtos/assinatura-publicacao" + query);
}
