import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { GET } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/account/signup-completion", () => ({}));
vi.mock("@/lib/client-os/companies", () => ({}));
vi.mock("@/lib/storage/quotas", () => ({}));
vi.mock("@/lib/supabase/profile", () => ({ getCurrentWorkspace: vi.fn() }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: vi.fn() }));
vi.mock("@/lib/storage/r2", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/storage/r2")>(),
  loadR2Config: async () => ({ ok: true, config: { publicUrl: "https://assets.example" } }),
}));

const read = (id = "b") => GET(new NextRequest("http://localhost/api/dashboard/companies/logo?companyId=" + id));
function mockLogo(url: string) {
  const database = {
    from: () => database, select: () => database, eq: () => database,
    maybeSingle: async () => ({ data: { metadata: { brand_logo_url: url } } }),
  };
  vi.mocked(createServiceClient).mockReturnValue(database as never);
}

describe("marca no escritório do cliente", () => {
  beforeEach(() => {
    vi.mocked(getCurrentWorkspace).mockResolvedValue({ organization: { id: "b" } } as never);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("abc", {
      headers: { "content-type": "image/png", "content-length": "3" },
    })));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });
  it("exige sessão e a empresa atual", async () => {
    vi.mocked(getCurrentWorkspace).mockResolvedValueOnce(null);
    expect((await read()).status).toBe(401);
    expect((await read("a")).status).toBe(403);
    expect(createServiceClient).not.toHaveBeenCalled();
  });
  it.each([
    "https://assets.example/organizations/a/branding/logo.png",
    "https://other.example/organizations/b/branding/logo.png",
    "https://assets.example/organizations/b/branding/page.html",
  ])("ignora origem ou arquivo indevido %s", async url => {
    mockLogo(url);
    expect((await read()).status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("serve a marca cadastrada sem cache compartilhado", async () => {
    const url = "https://assets.example/organizations/b/branding/123-abc.png";
    mockLogo(url);
    const result = await read();
    expect(fetch).toHaveBeenCalledWith(url, expect.objectContaining({ redirect: "error" }));
    expect(result.status).toBe(200);
    expect(result.headers.get("cache-control")).toBe("private, no-store");
    expect(await result.text()).toBe("abc");
  });
});
