"use client";

import type { ClientLeadCrmWorkspace } from "@/lib/client-os/leads-crm";
import { LeadCrmConsole } from "./leads-crm-console";

/**
 * ConnectyHub is a client of its own platform, so its Atendimento is the client's one: channels come
 * from the shell tabs (WhatsApp, WhatsApp oficial, Visitantes) and agents live under "Agentes".
 */
export function AdminWhatsappAtendimentoConsole({
  leadWorkspace,
}: {
  leadWorkspace: ClientLeadCrmWorkspace;
}) {
  return (
    <LeadCrmConsole
      attendanceNotificationHref="/admin/whatsapp/atendimento"
      commerceEnabled={false}
      conversationPanelScope="platform_internal"
      liveEndpoint="/api/admin/whatsapp/attendance/live?scope=platform_internal"
      mode="atendimento"
      workspace={leadWorkspace}
    />
  );
}
