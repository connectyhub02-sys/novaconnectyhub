import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, afterAll, expect, it, vi } from "vitest";
import ConsultationApiPage from "@/app/admin/api-consultas/page";
import { panelNavigation } from "@/lib/ui/panel-navigation";

const session = vi.hoisted(() => ({ admin: true, from: vi.fn() }));
vi.mock("@/lib/supabase/profile", () => ({
  getCurrentWorkspace: async () => ({ profile: { isPlatformAdmin: session.admin } }),
}));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: () => ({ from: session.from }) }));

const pages: { table:string; eq:ReturnType<typeof vi.fn>; range:ReturnType<typeof vi.fn> }[] = [];
beforeEach(() => {
  vi.stubGlobal("React",React);
  session.admin=true;
  pages.length=0;
  session.from.mockReset().mockImplementation((table:string) => {
    const query = {
      table, count:0, data:[], error:null, select:vi.fn().mockReturnThis(), eq:vi.fn().mockReturnThis(),
      gte:vi.fn().mockReturnThis(), is:vi.fn().mockReturnThis(), or:vi.fn().mockReturnThis(),
      in:vi.fn().mockReturnThis(), contains:vi.fn().mockReturnThis(), order:vi.fn().mockReturnThis(),
      range:vi.fn().mockReturnThis(),
    };
    pages.push(query);
    return query;
  });
});
afterAll(()=>vi.unstubAllGlobals());
async function render(params:Record<string,string>={}) {
  return renderToStaticMarkup(await ConsultationApiPage({ searchParams: Promise.resolve(params) }));
}
it("requires platform admin before reading the dashboard",async()=>{
  session.admin=false;
  await expect(render()).rejects.toMatchObject({ digest: expect.stringMatching(/^NEXT_REDIRECT;replace;\/dashboard;307;/) });
  expect(session.from).not.toHaveBeenCalled();
});
it("defaults to the API alone with direct private access to credentials and docs",async()=>{
  const html=await render();
  expect(panelNavigation["/admin/api-consultas"].group).toBe("Desenvolvimento");
  expect(html).toContain("/admin/desenvolvedores?recurso=consultas");
  expect(html).toContain("/admin/documentacao#consultas");
  expect(html).toContain("Nenhuma consulta neste período");
  for(const row of pages.filter(p=>p.table==="intelligence_requests"))expect(row.eq).toHaveBeenCalledWith("channel","api");
  expect(pages[0].range).toHaveBeenCalledWith(0,5);
});
it("filters agent checks for both history and counters, with bounded pages",async()=>{
  const html=await render({canal:"agent",dias:"7",pagina:"2"});
  for(const row of pages.filter(p=>p.table==="intelligence_requests"))expect(row.eq).toHaveBeenCalledWith("channel","agent");
  expect(pages[0].range).toHaveBeenCalledWith(6,11);
  expect(html).toContain("canal=agent&amp;dias=7&amp;pagina=1");
});
