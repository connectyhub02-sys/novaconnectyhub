import { beforeEach, describe, expect, it } from "vitest";
import { chooseProviderBaseUrl, deriveTwinProviderBaseUrl, providerBrandOf, resetProviderHealthCache } from "@/lib/orkesio/base-url";

describe("URL do Orkesio com reserva", () => {
  beforeEach(() => resetProviderHealthCache());

  it("deduz o par de endereços do mesmo servidor", () => {
    expect(deriveTwinProviderBaseUrl("https://connectyhub.orkesio.dev/")).toBe("https://connectyhub.uazapi.com");
    expect(deriveTwinProviderBaseUrl("https://connectyhub.uazapi.com")).toBe("https://connectyhub.orkesio.dev");
    expect(deriveTwinProviderBaseUrl("https://outro.exemplo.com")).toBeNull();
    expect(providerBrandOf("https://connectyhub.orkesio.dev")).toBe("orkesio");
  });

  it("usa a principal enquanto ela responde", async () => {
    const r = await chooseProviderBaseUrl({ primary: "https://a.orkesio.dev", fallback: "https://a.uazapi.com", probe: async () => true, now: 1 });
    expect(r).toEqual({ baseUrl: "https://a.orkesio.dev", usingFallback: false });
  });

  it("passa para a reserva quando a principal cai, e guarda o resultado", async () => {
    let calls = 0;
    const probe = async (url: string) => { calls += 1; return url.includes("uazapi"); };
    const first = await chooseProviderBaseUrl({ primary: "https://a.orkesio.dev", fallback: "https://a.uazapi.com", probe, now: 1000 });
    expect(first).toEqual({ baseUrl: "https://a.uazapi.com", usingFallback: true });
    await chooseProviderBaseUrl({ primary: "https://a.orkesio.dev", fallback: "https://a.uazapi.com", probe, now: 2000 });
    expect(calls).toBe(2);
  });

  it("se as duas caem, fica na principal", async () => {
    const r = await chooseProviderBaseUrl({ primary: "https://a.orkesio.dev", fallback: "https://a.uazapi.com", probe: async () => false, now: 1 });
    expect(r.baseUrl).toBe("https://a.orkesio.dev");
  });
});
