import { redirect } from "next/navigation";

// System agents now live in Nosso escritório, created from skills and coordinated by Max.
export default function AdminAgentesPage() {
  redirect("/admin/operacao");
}
