import type { Metadata } from "next";
import { connection } from "next/server";
import { AttendanceAreaPage } from "@/components/connectyhub-os/attendance-area-page";

export const metadata: Metadata = { title: "Automações em grupos, canais e Status | ConnectyHub", description: "O que as automações fazem nos grupos, canais e Status do WhatsApp, ao vivo." };

export default async function Page() {
  await connection();
  return <AttendanceAreaPage shell="client" area="grupos" />;
}
