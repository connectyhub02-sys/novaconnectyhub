import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { OfficialApiDocs, OfficialDocsNavigation } from "@/components/connectyhub-os/official-api-docs";
import { officialApiGuide, officialOpenApi } from "@/lib/connectyhub-api/official-documentation";
import {
  metaBase, metaSections, officialEndpoints, pendingAreas, whatsappBase,
} from "@/lib/connectyhub-api/official-reference";

describe("public Meta documentation", () => {
  const rows = metaSections.flatMap(section => section.routes);
  it("covers every implemented Meta method, including the distinct actions behind dynamic segments", () => {
    const actions: Record<string, string[]> = {
      "/publishing/posts/{id}/{action}": ["approve", "archive", "publish"],
      "/whatsapp/campaigns/{id}/{action}": ["start", "pause", "cancel"],
      "/lead-forms/{formId}/{action}": ["enable", "import"],
    };
    const root = "src/app/api/v1/meta";
    const implemented = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter(file => file.endsWith("route.ts"))
      .flatMap(file => {
        const path = "/" + file.replaceAll("\\", "/").replace(/\/route\.ts$/, "").replace(/\[(\w+)\]/g, "{$1}");
        const source = readFileSync(root + "/" + file, "utf8");
        return Array.from(source.matchAll(/export (?:async )?function (GET|POST|DELETE|PATCH|PUT)\(/g))
          .flatMap(([, method]) => (actions[path] ?? [""]).map(action => method + " " + path.replace("{action}", action)));
      });
    expect(rows.map(([method, path]) => method + " " + path).sort()).toEqual(implemented.sort());
  });

  it("keeps the HTML, Markdown and OpenAPI aligned across both bases, including /connections", () => {
    const html = renderToStaticMarkup(<OfficialApiDocs selected="oficial" />);
    const nav = renderToStaticMarkup(<OfficialDocsNavigation selected="oficial" />);
    for (const [, id] of nav.matchAll(/href="#([^"]+)"/g)) expect(html).toContain('id="' + id + '"');
    const entries = [
      ...rows.map(([method, path, scope]) => ({ method, path, scope, base: metaBase })),
      ...officialEndpoints.map(([method, path, , scope]) => ({ method, path, scope, base: whatsappBase })),
    ];
    const spec = Object.entries(officialOpenApi.paths).flatMap(([path, item]) => {
      const server = (item.servers as { url: string }[] | undefined) ?? officialOpenApi.servers;
      return Object.keys(item).filter(key => key !== "servers").map(method => method.toUpperCase() + " " + server[0].url + path);
    });
    expect(spec.sort()).toEqual(entries.map(row => row.method + " " + row.base + row.path).sort());
    for (const { method, path, scope } of entries) {
      expect(officialApiGuide).toContain(method + " " + path + " (" + scope + ")");
      expect(html).toContain(">" + path + "</code>");
      expect(html).toContain(">" + scope + "</code>");
    }
    for (const area of pendingAreas) {
      expect(html).toContain(area.status);
      expect(officialApiGuide).toContain(area.status);
    }
    expect(html).toContain("/api/mcp");
    expect(officialApiGuide).toContain("tools/list");
    expect(officialApiGuide).not.toContain("Não há MCP");
  });
});

it("documents both network permissions and partial access", () => {
  for (const field of ["network_access","read_insights","instagram_manage_insights","daily_sum","net_followers"]) {
    expect(officialApiGuide).toContain(field);
    expect(JSON.stringify(officialOpenApi)).toContain(field);
  }
  for (const network of ["instagram","facebook"]) {
    expect(officialApiGuide).toContain("/insights?network="+network);
    expect(officialApiGuide).toContain("/insights/posts?network="+network);
  }
});
