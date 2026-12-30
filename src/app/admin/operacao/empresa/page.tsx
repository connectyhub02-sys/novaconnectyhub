import { redirect } from "next/navigation";

// Old links: companies belong to client accounts only.
export default function OfficeCompanyPage() {
  redirect("/admin/whatsapp/agentes");
}
