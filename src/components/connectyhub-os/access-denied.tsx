import { redirect } from "next/navigation";

export function AccessDenied(): never {
  redirect("/dashboard");
}
