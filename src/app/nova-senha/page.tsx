import type { Metadata } from "next";
import { NewPasswordCard } from "@/components/auth/new-password-card";

export const metadata: Metadata = { title: "Nova senha | ConnectyHub", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Page({ searchParams }: { searchParams: Promise<{ c?: string | string[] }> }) {
  const { c } = await searchParams;
  return <NewPasswordCard code={typeof c === "string" ? c.slice(0, 200) : ""} />;
}
