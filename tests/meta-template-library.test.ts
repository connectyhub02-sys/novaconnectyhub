import { beforeEach, describe, expect, it, vi } from "vitest";
import { assertLocalRequest, creationPayload, supportedTemplate, PreviewError, type LibraryTemplate } from "../src/lib/meta/template-library-policy";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ provider: vi.fn(), library: vi.fn(), templates: vi.fn(), create: vi.fn(), insert: vi.fn() }));
vi.mock("../src/lib/meta/template-library-provider", () => ({ provider: mocks.provider }));
import { createLibraryTemplate } from "../src/lib/meta/template-library-service";
const template: LibraryTemplate = { id: "12345", name: "order_confirmation_1", body: "Olá {{1}}", language: "pt_BR", category: "UTILITY", buttons: [{ type: "URL", text: "Ver pedido" }, { type: "PHONE_NUMBER", text: "Ligar" }] };
const input = { name: "pedido_teste", libraryName: template.name, language: template.language, buttons: [{ url: "https://example.com/pedido/{{1}}", example: "https://example.com/pedido/123" }, { phone: "+5548999999999" }] };
describe("Library creation boundary", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.provider.mockResolvedValue({ library: mocks.library, templates: mocks.templates, create: mocks.create }); mocks.library.mockResolvedValue({ data: [template] }); mocks.templates.mockResolvedValue({ data: [] }); mocks.create.mockResolvedValue({ id: "54321", status: "PENDING", category: "UTILITY" }); mocks.insert.mockResolvedValue({ error: null }); });
  it("keeps canonical content and only submits supported library fields", () => {
    const payload = creationPayload(template, { ...input, category: "MARKETING", text: "spoofed", library_template_name: "spoofed" });
    expect(payload).toMatchObject({ category: "UTILITY", library_template_name: template.name, language: "pt_BR", library_template_button_inputs: [{ type: "URL", url: { base_url: input.buttons[0].url, url_suffix_example: input.buttons[0].example } }, { type: "PHONE_NUMBER", phone_number: "+5548999999999" }] });
    expect(payload).not.toHaveProperty("text");
  });
  it.each(["javascript:alert(1)", "http://example.com", "https://user:password@example.com", "https://example.com/{{2}}", "https://example.com/{{1}}/suffix"])("rejects invalid button URL %s", url => { expect(() => creationPayload(template, { ...input, buttons: [{ url }, input.buttons[1]] })).toThrow(); });
  it("rejects a mismatched dynamic example and missing phone", () => { expect(() => creationPayload(template, { ...input, buttons: [{ ...input.buttons[0], example: "https://evil.example/123" }, input.buttons[1]] })).toThrow(); expect(() => creationPayload(template, { ...input, buttons: input.buttons.slice(0, 1) })).toThrow(); });
  it("does not silently downgrade OTP, media or Flows into text", () => {
    for (const patch of [{ category: "AUTHENTICATION" }, { header_param_types: ["DOCUMENT"] }, { buttons: [{ type: "FLOW", text: "Form" }] }]) expect(supportedTemplate({ ...template, ...patch })).toBeTruthy();
  });
  it("rejects cross-origin writes and DNS-rebinding hosts", () => {
    expect(() => assertLocalRequest(new Request("http://localhost:3087/api/meta", { method: "POST", headers: { host: "localhost:3087", origin: "https://evil.example" } }))).toThrow();
    expect(() => assertLocalRequest(new Request("http://evil.example:3087/api/meta", { headers: { host: "evil.example:3087" } }))).toThrow();
    expect(() => assertLocalRequest(new Request("http://localhost:3087/api/meta", { method: "POST", headers: { host: "localhost:3087", origin: "http://localhost:3087" } }))).not.toThrow();
  });
  const client = { from: () => ({ insert: mocks.insert }) };
  const auth = { client: client as never, organizationId: "authorized-org", actorId: "real-operator" };
  it("re-reads the selected official template, scopes its connection and preserves real PENDING", async () => {
    const result = await createLibraryTemplate(auth, "98765", input, "localhost_preview");
    expect(mocks.provider).toHaveBeenCalledWith(client, "authorized-org", "98765");
    expect(mocks.library).toHaveBeenCalledWith({ name: template.name, language: "pt_BR" });
    expect(result.status).toBe("PENDING");
    expect(mocks.insert.mock.calls[0][0]).toMatchObject({ actor_id: "real-operator", target_id: "authorized-org", metadata: { phone_number_id: "98765", source: "localhost_preview" } });
    expect(mocks.insert.mock.invocationCallOrder[0]).toBeLessThan(mocks.create.mock.invocationCallOrder[0]);
  });
  it("does not create on duplicate name, missing canonical model or failed audit", async () => {
    mocks.templates.mockResolvedValue({ data: [{ name: input.name }] });
    await expect(createLibraryTemplate(auth, "98765", input, "panel")).rejects.toThrow(/Já existe/);
    mocks.templates.mockResolvedValue({ data: [] }); mocks.library.mockResolvedValue({ data: [] });
    await expect(createLibraryTemplate(auth, "98765", input, "panel")).rejects.toThrow(/disponível/);
    mocks.library.mockResolvedValue({ data: [template] }); mocks.insert.mockResolvedValue({ error: {} });
    await expect(createLibraryTemplate(auth, "98765", input, "panel")).rejects.toThrow(/registrar/);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("does not retry an uncertain POST and reconciles the next attempt by name", async () => {
    mocks.create.mockRejectedValue(new PreviewError("uncertain", 502, true));
    await expect(createLibraryTemplate(auth, "98765", input, "panel")).rejects.toMatchObject({ uncertain: true });
    mocks.templates.mockResolvedValue({ data: [{ name: input.name }] });
    await expect(createLibraryTemplate(auth, "98765", input, "panel")).rejects.toThrow(/Já existe/);
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });
  it("preserves provider success when the supplementary audit fails", async () => {
    mocks.insert.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: {} });
    expect(await createLibraryTemplate(auth, "98765", input, "panel")).toMatchObject({ status: "PENDING", auditPending: true });
  });
});
