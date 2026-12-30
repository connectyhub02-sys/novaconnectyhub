import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const r2 = vi.hoisted(() => ({ put: vi.fn(), remove: vi.fn() }));
vi.mock("@/lib/storage/r2", () => ({
  loadR2Config: async () => ({ ok: true, config: {} }),
  putR2Object: r2.put,
  deleteR2Object: r2.remove,
}));

import { shouldAttemptWhatsappAvatarSync, syncAuthUserWhatsappAvatar } from "@/lib/account/profile-avatar-sync";
import { findWhatsappAvatar } from "@/lib/account/whatsapp-avatar";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]);
const temporary = "https://pps.whatsapp.net/v/antiga.jpg";

function auth(metadata: Record<string, unknown>) {
  const update = vi.fn(async (...input: [string, { user_metadata: Record<string, unknown> }]) => { void input; return { data: {}, error: null }; });
  const user = { id: "u1", user_metadata: metadata, app_metadata: {}, identities: [], aud: "", created_at: "" };
  return { client: { auth: { admin: { getUserById: async () => ({ data: { user }, error: null }), updateUserById: update } } } as never, update };
}
const image = (hash: string) => ({ bytes: jpeg, contentType: "image/jpeg", extension: "jpg", hash, source: "chat_details" });

beforeEach(() => {
  r2.put.mockReset().mockImplementation(async (_config, key: string) => ({ ok: true, publicUrl: `https://midia.exemplo/${key}`, objectKey: key }));
  r2.remove.mockReset().mockResolvedValue({ ok: true });
});
afterEach(() => vi.unstubAllGlobals());

describe("foto do WhatsApp na conta", () => {
  it("descarta o link vencido e usa a próxima foto que realmente abre", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => url.includes("viva") ? new Response(jpeg) : new Response("", { status: 403 })));
    const call = vi.fn(async (path: string, body: Record<string, unknown>) => ({ ok: true, data: { image: path === "/chat/details" && body.preview ? "https://pps.whatsapp.net/viva.jpg" : temporary } }));
    const found = await findWhatsappAvatar(call, "5547999990000");
    expect(found?.source).toBe("chat_details_preview");
    expect(found?.extension).toBe("jpg");
  });

  it("guarda a nossa cópia e troca o link temporário", async () => {
    const { client, update } = auth({ avatar_url: temporary, avatar_source: "whatsapp_profile", whatsapp_avatar_url: temporary });
    await syncAuthUserWhatsappAvatar({ client, userId: "u1", image: image("a".repeat(64)) });
    const saved = update.mock.calls[0][1].user_metadata;
    expect(saved.avatar_url).toMatch(/^https:\/\/midia\.exemplo\/profiles\/avatars\/u1\/whatsapp-a+\.jpg$/);
    expect(saved.avatar_source).toBe("whatsapp_profile");
  });

  it("não troca a foto que a pessoa escolheu", async () => {
    const { client, update } = auth({ avatar_url: "https://midia.exemplo/minha.jpg", avatar_source: "manual_upload" });
    await syncAuthUserWhatsappAvatar({ client, userId: "u1", image: image("b".repeat(64)) });
    expect(update.mock.calls[0][1].user_metadata).not.toHaveProperty("avatar_url");
  });

  it("volta para as iniciais quando só existe um link que vence", async () => {
    const { client, update } = auth({ avatar_url: temporary, avatar_source: "whatsapp_profile", whatsapp_avatar_url: temporary });
    await syncAuthUserWhatsappAvatar({ client, userId: "u1", image: null });
    expect(update.mock.calls[0][1].user_metadata).toMatchObject({ avatar_url: null, whatsapp_avatar_url: null });
    expect(r2.put).not.toHaveBeenCalled();
  });

  it("não envia de novo a mesma foto", async () => {
    const hash = "c".repeat(64), url = "https://midia.exemplo/profiles/avatars/u1/whatsapp-c.jpg";
    const { client } = auth({ avatar_url: url, avatar_source: "whatsapp_profile", whatsapp_avatar_url: url, whatsapp_avatar_key: "profiles/avatars/u1/whatsapp-c.jpg", whatsapp_avatar_hash: hash });
    await syncAuthUserWhatsappAvatar({ client, userId: "u1", image: image(hash) });
    expect(r2.put).not.toHaveBeenCalled();
    expect(r2.remove).not.toHaveBeenCalled();
  });

  it("tenta outra vez enquanto a foto salva ainda for o link temporário", () => {
    const now = new Date().toISOString();
    const base = { whatsapp_avatar_status: "synced", whatsapp_avatar_synced_at: now };
    expect(shouldAttemptWhatsappAvatarSync({ ...base, whatsapp_avatar_url: temporary })).toBe(true);
    expect(shouldAttemptWhatsappAvatarSync({ ...base, whatsapp_avatar_url: "https://midia.exemplo/a.jpg" })).toBe(false);
  });
});
