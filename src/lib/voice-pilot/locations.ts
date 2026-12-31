export const googleTools = {
  drive: {
    title: "Google Drive",
    parent: "Contas conectadas",
    client: "/dashboard/integracoes",
    admin: "/admin/conexoes",
    slug: "drive",
  },
  contacts: {
    title: "Google Contatos",
    parent: "Atendimento",
    client: "/dashboard/atendimento",
    admin: "/admin/whatsapp/atendimento",
    slug: "contatos",
  },
  meet: {
    title: "Reuniões realizadas",
    parent: "Agenda",
    client: "/dashboard/agenda",
    admin: "/admin/operacao/agenda",
    slug: "pos-reuniao",
  },
} as const;
export type GoogleTool = keyof typeof googleTools;
export const googleCards = { drive: "google-drive", contacts: "google-contatos", meet: "google-agenda", calendar: "google-agenda" } as const;

export function googleHubPath(tool: keyof typeof googleCards, admin: boolean) {
  return (admin ? googleTools.drive.admin : googleTools.drive.client) + "#" + googleCards[tool];
}
export function googlePath(tool: GoogleTool, admin: boolean) {
  const entry = googleTools[tool];
  return (admin ? entry.admin : entry.client) + "/" + entry.slug;
}
