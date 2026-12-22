import { redirect } from "next/navigation";
import { operationsHome } from "@/lib/ui/admin-areas";

// The office lives in the 3D view of Início. Old links and favorites keep working.
export default function OperationsPage() {
  redirect(operationsHome);
}
