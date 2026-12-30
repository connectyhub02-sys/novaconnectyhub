import { expect, it, vi } from "vitest";
import { agentSituation } from "@/lib/client-os/agent-situation";
import { currentRoleTitle } from "@/lib/client-os/agents";

vi.mock("server-only", () => ({}));

it("tells what the agent is really doing, not that its text was edited", () => {
  expect(agentSituation({ status: "connected", metadata: { behavior_config: { agentEnabled: true } } })).toBe("attending");
  expect(agentSituation({ status: "connected", metadata: { behavior_config: { agentEnabled: false } } })).toBe("off");
  expect(agentSituation({ status: "disconnected", metadata: { behavior_config: { agentEnabled: true } } })).toBe("disconnected");
  expect(agentSituation(null)).toBe("disconnected");
});

it("keeps the agent title in step with the activity, and a title typed by the person as it is", () => {
  expect(currentRoleTitle("Assistente de outra atividade / atendimento geral", { templateId: "pizzaria_delivery" })).toBe("Assistente de pizzaria e delivery");
  expect(currentRoleTitle("Gerente de vendas", { templateId: "pizzaria_delivery" })).toBe("Gerente de vendas");
});
