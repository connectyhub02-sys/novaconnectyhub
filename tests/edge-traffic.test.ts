import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { aggregateEdgeEntries, classifyEdgeRequest, decideEdgeBlocks, edgeLimits, ipMatches, isAttackPath, isInternalTraffic, parseEdgeLogLine, type EdgeLogEntry } from "@/lib/security/edge-traffic";

const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36";
const entry = (patch: Partial<EdgeLogEntry>): EdgeLogEntry => ({ at: Date.parse("2026-12-15T12:00:10Z"), ip: "189.8.102.76", method: "GET", host: "www.connectyhub.com.br", path: "/", status: 200, userAgent: chrome, ...patch });
const home = () => ({ country: "BR", city: "Balneário Camboriú", network_org: "Claro NXT", datacenter: false });

describe("traffic guard", () => {
  it("reads Caddy access lines without the query string", () => {
    const parsed = parseEdgeLogLine(JSON.stringify({ ts: 1797326285.8, status: 404, request: { client_ip: "45.138.12.19", method: "get", host: "13.140.34.227:80", uri: "/.env?x=1", headers: { "User-Agent": ["curl/8"] } } }));
    expect(parsed).toMatchObject({ ip: "45.138.12.19", method: "GET", host: "13.140.34.227", path: "/.env", status: 404, userAgent: "curl/8" });
    expect(parseEdgeLogLine("not json")).toBeNull();
  });
  it("recognizes scanning paths but not the platform's own pages", () => {
    for (const path of ["/.env", "/.git/HEAD", "/wp-login.php", "/boaform/admin/formLogin", "/owa/auth/x", "/RDWeb/Pages", "/cgi-bin/authLogin.cgi", "/vendor/phpunit/x", "/(X(A))/:x"]) expect(isAttackPath(path)).toBe(true);
    for (const path of ["/", "/loja/macedo-dias", "/_next/static/chunks/app.js", "/api/track", "/auth/v1/token", "/dashboard/atendimento/visitantes", "/admin/seguranca"]) expect(isAttackPath(path)).toBe(false);
  });
  it("separates people, verified crawlers, fake crawlers, cloud servers and tools", () => {
    expect(classifyEdgeRequest({ path: "/", userAgent: chrome }, "Claro NXT", false)).toBe("pessoa");
    expect(classifyEdgeRequest({ path: "/", userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1)" }, "Google LLC", true)).toBe("robo_conhecido");
    expect(classifyEdgeRequest({ path: "/", userAgent: "facebookexternalhit/1.1" }, "Some Hosting Ltd", true)).toBe("automacao");
    expect(classifyEdgeRequest({ path: "/", userAgent: chrome }, "Shenzhen Tencent Computer Systems", true)).toBe("servidor");
    expect(classifyEdgeRequest({ path: "/", userAgent: "nemesiis-go" }, null, false)).toBe("automacao");
    expect(classifyEdgeRequest({ path: "/", userAgent: "" }, null, false)).toBe("automacao");
    expect(classifyEdgeRequest({ path: "/.env", userAgent: chrome }, "Claro NXT", false)).toBe("ataque");
  });
  it("blocks attackers, floods and login brute force, never allowlisted IPs or verified crawlers", () => {
    const minutes = aggregateEdgeEntries([
      entry({ ip: "45.1.1.1", path: "/.env", userAgent: "curl/8" }),
      ...Array.from({ length: edgeLimits.floodPerMinute + 5 }, (_, i) => entry({ ip: "45.2.2.2", path: `/loja/x/${i}` })),
      ...Array.from({ length: edgeLimits.floodPerMinute + 5 }, () => entry({ ip: "45.3.3.3", path: "/_next/static/chunks/a.js" })),
      ...Array.from({ length: edgeLimits.loginPostsPerMinute + 1 }, () => entry({ ip: "45.4.4.4", method: "POST", path: "/auth/v1/token" })),
      entry({ ip: "127.0.0.1", path: "/wp-login.php" }),
      entry({ ip: "189.8.102.76", path: "/loja/x" }),
    ], home);
    const decisions = decideEdgeBlocks(minutes, { isAllowed: ip => ipMatches(ip, "127.0.0.1"), activeBlocks: new Set(), recentBlockCount: ip => (ip === "45.1.1.1" ? 2 : 0) });
    const byIp = Object.fromEntries(decisions.map(item => [item.ip, item]));
    expect(byIp["45.1.1.1"]).toMatchObject({ hours: 24 * 30 });
    expect(byIp["45.1.1.1"].reason).toContain("/.env");
    expect(byIp["45.2.2.2"]).toMatchObject({ hours: 1 });
    expect(byIp["45.3.3.3"]).toBeUndefined();
    expect(byIp["45.4.4.4"].reason).toContain("login");
    expect(byIp["127.0.0.1"]).toBeUndefined();
    expect(byIp["189.8.102.76"]).toBeUndefined();
  });
  it("ignores the server talking to itself", () => {
    expect(isInternalTraffic("172.30.0.2")).toBe(true);
    expect(isInternalTraffic("13.140.34.227")).toBe(true);
    expect(isInternalTraffic("189.8.102.76")).toBe(false);
  });
  it("matches IPv4 ranges", () => {
    expect(ipMatches("172.19.0.5", "172.16.0.0/12")).toBe(true);
    expect(ipMatches("172.32.0.5", "172.16.0.0/12")).toBe(false);
    expect(ipMatches("::1", "::1")).toBe(true);
  });
});
