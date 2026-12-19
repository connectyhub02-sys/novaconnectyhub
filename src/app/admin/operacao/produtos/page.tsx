import { redirect } from "next/navigation";

// ConnectyHub does not affiliate to its own products: they are registered in Produtos ConnectyHub.
export default function OperationPage() {
  redirect("/admin/produtos-connectyhub");
}
