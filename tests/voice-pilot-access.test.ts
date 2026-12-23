import { it, expect, vi, afterEach } from "vitest";
import { pilotScope } from "@/lib/voice-pilot/access";
import { pilotGoogleToken } from "@/lib/voice-pilot/google-auth";
const mocks = vi.hoisted(() => ({ workspace: vi.fn(), client: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/admin/operation-workspace", () => ({
  getOperationWorkspace: mocks.workspace,
}));
vi.mock("@/lib/supabase/service", () => ({
  createServiceClient: mocks.client,
}));
vi.mock("@/lib/security/credentials-crypto", () => ({
  decryptCredentialValue: () => "fake",
}));
vi.mock("@/lib/client-os/guided-oauth", () => ({
  loadGoogleGuidedOAuthConfig: () => ({
    clientId: "fake",
    clientSecret: "fake",
  }),
}));
vi.mock("@/lib/automations/agenda-google-api", () => ({}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("desligado por padrão, sem acesso para clientes, filiais ou contas inativas", async () => {
  vi.stubEnv("CONNECTY_VOICE_PILOT", "");
  expect(await pilotScope()).toBeNull();
  expect(mocks.workspace).not.toHaveBeenCalled();
  vi.stubEnv("CONNECTY_VOICE_PILOT", "internal");
  const org = {
    id: "hq",
    slug: "connectyhub-platform-whatsapp",
    planCode: "internal",
    status: "active",
  };
  for (const [admin, changes] of [
    [false, {}],
    [true, { status: "disabled" }],
    [true, { slug: "cliente" }],
    [true, { planCode: "pro" }],
  ] as const) {
    mocks.workspace.mockResolvedValueOnce({
      profile: { isPlatformAdmin: admin },
      organization: { ...org, ...changes },
      user: { id: "user" },
    });
    expect(await pilotScope()).toBeNull();
  }
  expect(mocks.client).not.toHaveBeenCalled();
  mocks.workspace.mockResolvedValueOnce({
    profile: { isPlatformAdmin: true },
    organization: org,
    user: { id: "user" },
  });
  expect(await pilotScope()).toMatchObject({ org: "hq", user: "user" });
});
it("libera a empresa selecionada para o cliente e reserva os espaços internos à administração", async () => {
  vi.stubEnv("CONNECTY_VOICE_PILOT", "all");
  for (const [admin, planCode, status, expected] of [
    [false, "pro", "active", true],
    [false, "trial", "trial", true],
    [false, "internal", "active", false],
    [false, "pro", "archived", false],
    [true, "internal", "active", true],
    [true, "pro", "active", false],
  ] as const) {
    mocks.workspace.mockResolvedValueOnce({
      profile: { isPlatformAdmin: admin },
      organization: { id: "selected", slug: "selected", planCode, status },
      user: { id: "one" },
    });
    const s = await pilotScope();
    expect(!!s).toBe(expected);
    if (s) expect(s.org).toEqual("selected");
  }
});
it("recusa token de outras integrações antes de entregar ao Picker", async () => {
  const q = {
    select() {
      return this;
    },
    eq() {
      return this;
    },
    single() {
      return { data: { refresh_encrypted: "fake", account: "teste" } };
    },
  };
  const scope = { db: { from: () => q }, user: "user", org: "org" } as never;
  const drive = "https://www.googleapis.com/auth/drive.file";
  const read = (s: string) => {
    vi.stubGlobal("fetch", async () =>
      Response.json({ access_token: "test", scope: s }),
    );
    return pilotGoogleToken(scope, "drive");
  };
  await expect(
    read(drive + " https://www.googleapis.com/auth/calendar"),
  ).rejects.toThrow("authorization");
  await expect(read("openid email")).rejects.toThrow("authorization");
  await expect(read("openid email " + drive)).resolves.toMatchObject({
    account: "teste",
  });
});
