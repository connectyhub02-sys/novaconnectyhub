import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { listWhatsappPublishingOverview, numberName } from "@/lib/social/whatsapp-delivery";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
function client(instances: unknown[], agents: unknown[]) {
  return { from: (table: string) => { const q: Record<string, unknown> = {}; for (const m of ["select", "eq", "in", "order", "limit", "contains"]) q[m] = () => q;
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: table === "whatsapp_instances" ? instances : table === "agent_registry" ? agents : [], error: null }).then(ok); return q; } } as never;
}
const row = (n: number, agent: number, phone: string, metadata = {}) => ({ id: `w${n}`, organization_id: "org", display_name: "empresa-atendimento-acc83d76", phone_number: phone, status: "connected", instance_token_encrypted: "x", metadata: { agent_id: id(agent), ...metadata } });

it("shows who answers on each number, with the WhatsApp picture first", async () => {
  const { instances } = await listWhatsappPublishingOverview(client([row(1, 1, "5547900000001", { profile_image_url: "https://pps.whatsapp.net/a.jpg" }), row(2, 2, "5547900000002")],
    [{ id: id(1), name: "Eliane", persona_name: "Eliane", avatar_url: "https://img.test/eliane.jpg" }, { id: id(2), name: "Agente 2", persona_name: "Magno", avatar_url: null }]), "org");
  expect(instances.map(i => i.label)).toEqual(["Eliane", "Magno"]);
  expect(instances[0].photos).toEqual(["https://pps.whatsapp.net/a.jpg", "https://img.test/eliane.jpg"]);
  expect(instances[1].photos).toEqual([]);
});
it("adds the phone when the same agent answers on two numbers", async () => {
  const { instances } = await listWhatsappPublishingOverview(client([row(1, 1, "5547900000001"), row(2, 1, "5547900000002")], [{ id: id(1), name: "Eliane", persona_name: null, avatar_url: null }]), "org");
  expect(instances.map(i => i.label)).toEqual(["Eliane (5547900000001)", "Eliane (5547900000002)"]);
});
it("never shows the technical code of the connection", () => {
  expect(numberName({ display_name: "empresa-atendimento-acc83d76", phone_number: "1", metadata: {} })).toBe("WhatsApp conectado");
  expect(numberName({ display_name: "Loja Centro", phone_number: "1", metadata: null })).toBe("Loja Centro");
});
