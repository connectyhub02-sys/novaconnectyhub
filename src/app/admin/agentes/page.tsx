import { redirect } from "next/navigation";

// The WhatsApp attendants are the only agents of the head office.
export default function AdminAgentesPage() {
  redirect("/admin/whatsapp/agentes");
}
