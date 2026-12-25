import { afterEach, expect, it, vi } from "vitest";
import { commerceDatabase } from "./helpers/commerce-database";
import { POST } from "@/app/api/dashboard/voice-pilot/route";
const f = vi.hoisted(() => ({ scope: vi.fn(), inbox: vi.fn(), call: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/voice-pilot/access", () => ({ pilotScope: f.scope, managesVoice: async ({ db, org, user, profile }: { db: { from: (t: string) => never }; org: string; user: string; profile: { isPlatformAdmin: boolean } }) => profile?.isPlatformAdmin || ["owner", "admin"].includes((await (db.from("organization_members") as never as { select: (s: string) => { match: (m: object) => { maybeSingle: () => Promise<{ data?: { role: string } }> } } }).select("role").match({ organization_id: org, user_id: user }).maybeSingle()).data?.role ?? "") }));
vi.mock("@/lib/voice-pilot/receiver-view", async () => {
  const { voiceStatus } = await import("@/lib/voice-pilot/line-control");
  return { receiverView: async (_db: unknown, _org: string, _line: string, c: Parameters<typeof voiceStatus>[0]) => voiceStatus(c) };
});
vi.mock("@/lib/voice-pilot/google-auth", () => ({}));
vi.mock("@/lib/client-os/guided-oauth", () => ({
  getAppBaseUrl: () => "https://test.example",
}));
vi.mock("@/lib/orkesio/client", () => ({
  loadOrkesioInbox: f.inbox,
  callOrkesio: f.call,
}));
afterEach(() => vi.clearAllMocks());
const one = "a130e16c-f705-46ee-8818-21f9718aa9ac";
const two = "16553fc8-8b79-4afe-a922-dd8c607dea83";
const post = (line: string, company = "A", origin = "https://test.example") =>
  POST(
    new Request("https://test.example/api/dashboard/voice-pilot", {
      method: "POST",
      headers: {
        origin,
        "content-type": "application/json",
        "x-company": company,
      },
      body: JSON.stringify({ action: "calls", line }),
    }),
  );
it("bloqueia troca de empresa em outra aba, origem externa e sessão ausente antes da consulta", async () => {
  f.scope.mockResolvedValueOnce(null).mockResolvedValue({ org: "A" });
  expect((await post(one)).status).toBe(404);
  expect((await post(one, "B")).status).toBe(409);
  expect((await post(one, "A", "https://other.example")).status).toBe(403);
  expect(f.inbox).not.toHaveBeenCalled();
});
it("Contas conectadas lê apenas as contas do usuário na empresa, sem chamadas ou reservas", async () => {
  const connections = [
    { product: "meet", account: "meet@example.org", linked_at: "2026-12-22" },
  ];
  const match = vi.fn().mockResolvedValue({ data: connections });
  const select = vi.fn(() => ({ match }));
  const from = vi.fn(() => ({ select }));
  f.scope.mockResolvedValue({ org: "A", user: "U", db: { from } });
  const read = (company: string) =>
    POST(
      new Request("https://test.example/api/dashboard/voice-pilot", {
        method: "POST",
        headers: {
          origin: "https://test.example",
          "content-type": "application/json",
          "x-company": company,
        },
        body: JSON.stringify({ action: "connections" }),
      }),
    );
  expect((await read("B")).status).toBe(409);
  expect(from).not.toHaveBeenCalled();
  const result = await read("A");
  expect(result.headers.get("cache-control")).toBe("no-store");
  expect(await result.json()).toEqual({ connections });
  expect(from).toHaveBeenCalledExactlyOnceWith("pilot_google_links");
  expect(select).toHaveBeenCalledWith("product,account,linked_at");
  expect(match).toHaveBeenCalledWith({ organization_id: "A", user_id: "U" });
  expect(f.inbox).not.toHaveBeenCalled();
  expect(f.call).not.toHaveBeenCalled();
});
it("controles de voz são administrativos, não autorizam novas pessoas e encerram só a sessão atual", async () => {
  const config = {
    session_id: one,
    changed_at: "version",
    authorized_phone: "554700001111",
    enabled: true,
    receive: true,
    remaining: 1,
    worker_status: "active",
    heartbeat_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 60000).toISOString(),
  };
  const where = vi.fn(() => ({
    select: () => ({ single: () => ({ data: { line_id: two } }) }),
  }));
  const update = vi.fn(() => ({ match: where }));
  const match = vi.fn(() => ({ maybeSingle: () => ({ data: config }) }));
  const from = vi.fn(() => ({ select: () => ({ match }), update }));
  const scope = {
    profile: { isPlatformAdmin: false },
    org: "A",
    user: "U",
    db: { from },
  };
  f.scope.mockResolvedValue(scope);
  const run = (body: object) =>
    POST(
      new Request("https://test.example/api/dashboard/voice-pilot", {
        method: "POST",
        headers: {
          origin: "https://test.example",
          "content-type": "application/json",
          "x-company": "A",
        },
        body: JSON.stringify({ action: "receiver", line: two, ...body }),
      }),
    );
  // Quem não administra a empresa enxerga a linha, mas não muda nada.
  expect((await run({})).ok).toBe(true);
  expect((await run({ control: "enabled", revision: "version", value: true })).ok).toBe(false);
  expect(update).not.toHaveBeenCalled();
  scope.profile.isPlatformAdmin = true;
  expect((await run({ control: "authorized_phone", value: true })).ok).toBe(
    false,
  );
  const current = await (await run({})).json();
  expect(current.receiver.ending).toBe("1111");
  expect(current.receiver.authorized_phone).toBeUndefined();
  expect(match).toHaveBeenCalledWith({ organization_id: "A", line_id: two });
  const hangup = {
    control: "hangup",
    session: one,
    revision: "version",
    value: true,
  };
  expect((await run({ ...hangup, session: two })).ok).toBe(false);
  expect((await run({ ...hangup, revision: "stale" })).ok).toBe(false);
  expect(update).not.toHaveBeenCalled();
  expect((await run({ control: "renew", revision: "version", value: true })).ok).toBe(false);
  expect(update).not.toHaveBeenCalled();
  expect((await run(hangup)).ok).toBe(true);
  expect(update).toHaveBeenCalledWith(
    expect.objectContaining({ stop_session: one }),
  );
  expect(where).toHaveBeenCalledWith({
    organization_id: "A",
    line_id: two,
    changed_at: "version",
    session_id: one,
  });
  expect(f.call).not.toHaveBeenCalled();
});
it("só consulta a linha conectada da empresa atual", async () => {
  const db = {
    from(name: string) {
      if (name === "voice_sdr_events") {
        const q = { select: () => q, match: () => q, gt: () => q, order: () => q, limit: () => ({ data: [{ kind: "incoming", seconds: 42, created_at: "2026-12-23T15:00:05Z" }] }) };
        return q;
      }
      expect(name).toBe("whatsapp_instances");
      const where: Record<string, string> = {};
      return {
        select() {
          return this;
        },
        eq(k: string, v: string) {
          where[k] = v;
          return this;
        },
        single() {
          expect(where.organization_id).toBe("A");
          expect(where.status).toBe("connected");
          return { data: where.id === one ? { id: one } : null };
        },
      };
    },
  };
  f.scope.mockResolvedValue({ org: "A", user: "U", db });
  expect((await post(two)).status).toBe(409);
  expect(f.inbox).not.toHaveBeenCalled();
  f.inbox.mockResolvedValue({});
  f.call.mockResolvedValue({
    messages: [
      {
        id: "one",
        category: "call",
        direction: "out",
        chat_id: "12345@lid",
        result: "ended",
      },
      {
        id: "two",
        category: "call",
        direction: "in",
        chat_id: "5511999991111@s.whatsapp.net",
        result: "answered",
        duration_seconds: 97,
      },
      {
        id: "measured",
        category: "call",
        direction: "in",
        chat_id: "5511999991111@s.whatsapp.net",
        result: "answered",
        sent_at: "2026-12-23T15:00:00Z",
      },
      {
        id: "three",
        category: "call",
        direction: "out",
        chat_id: "5511999991111@s.whatsapp.net",
        result: "missed",
        duration_seconds: 0,
      },
    ],
  });
  const result = await post(one);
  expect(await result.json()).toMatchObject({
    calls: [
      { seconds: null, ending: "", result: "ended" },
      { seconds: 97, ending: "1111" },
      { seconds: 42 },
      { seconds: 0 },
    ],
  });
  expect(f.inbox).toHaveBeenCalledWith(db, one, "A");
  expect(f.call).toHaveBeenCalledOnce();
});

it("a empresa cliente liga a voz só no próprio número, que nasce desligado", async () => {
  const member = (role: string) => ({ organization_id: "A", user_id: "U", role });
  const { client, tables } = commerceDatabase({
    whatsapp_instances: [{ id: one, organization_id: "A", status: "connected" }, { id: two, organization_id: "B", status: "connected" }],
    voice_line_controls: [], organization_members: [member("owner")],
  }) as never as { client: never; tables: Record<string, Array<Record<string, unknown>>> };
  f.scope.mockResolvedValue({ profile: { isPlatformAdmin: false }, org: "A", user: "U", db: client });
  const run = (body: object) => POST(new Request("https://test.example/api/dashboard/voice-pilot", { method: "POST",
    headers: { origin: "https://test.example", "content-type": "application/json", "x-company": "A" }, body: JSON.stringify({ action: "receiver", ...body }) }));
  expect((await run({ line: two })).ok).toBe(false);
  expect(tables.voice_line_controls).toHaveLength(0);
  const first = await (await run({ line: one })).json();
  expect(first.receiver).toMatchObject({ enabled: false, live: true, receive: false, outbound: false, callbacks: false });
  await run({ line: one });
  expect(tables.voice_line_controls).toHaveLength(1);
  const on = { line: one, control: "enabled", value: true };
  tables.voice_line_controls[0].changed_at = "v1";
  tables.organization_members[0].role = "member";
  expect((await run({ ...on, revision: "v1" })).ok).toBe(false);
  tables.organization_members[0].role = "owner";
  expect((await run({ ...on, revision: "v1" })).ok).toBe(true);
  expect(tables.voice_line_controls[0].enabled).toBe(true);
});
