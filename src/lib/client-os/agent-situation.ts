import { normalizeWhatsappBehaviorSettings } from "@/lib/whatsapp/agent-behavior";

/** What the agent is really doing now. The registry status only says that its text was edited, so it is not shown to clients. */
export type AgentSituation = "attending" | "off" | "disconnected";

export function agentSituation(instance: { status?: string | null; metadata?: Record<string, unknown> | null } | null | undefined): AgentSituation {
  if (instance?.status !== "connected") return "disconnected";
  return normalizeWhatsappBehaviorSettings(instance.metadata?.behavior_config).agentEnabled ? "attending" : "off";
}

export const agentSituationLabels: Record<AgentSituation, string> = { attending: "Atendendo", off: "Desligado", disconnected: "WhatsApp desconectado" };
