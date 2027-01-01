import type { Metadata } from "next";
import { connection } from "next/server";
import { AttendanceAreaPage } from "@/components/connectyhub-os/attendance-area-page";

export const metadata: Metadata = { title: "Desempenho do atendimento | ConnectyHub", description: "Leads captados, atendimentos da IA e da equipe, mensagens e o resultado das automações." };

export default async function Page() {
  await connection();
  return <AttendanceAreaPage shell="client" area="desempenho" />;
}
