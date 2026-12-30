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

it("shows the current agent name in the leads and conversations after a rename", async () => {
  const code = (await import("node:fs")).readFileSync("src/lib/client-os/leads-crm.ts", "utf8");
  // Wherever the registry is known, the copy kept with the connection comes last.
  expect(code).not.toMatch(/agent_name\)[^;]*\?\? readString\(agent\?\.persona_name\)/);
  expect(code.match(/= readString\(agent\?\.persona_name\)/g)?.length).toBeGreaterThanOrEqual(2);
});
