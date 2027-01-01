import { describe, expect, it } from "vitest";
import { groupPanelNavigation, matchesMenuSearch, panelContextLinks, panelDockHrefs, sidebarActiveHref, sidebarNavigation } from "@/lib/ui/panel-navigation";

describe("panel navigation", () => {
  it("matches accents, case and the attendance alias", () => {
    expect(matchesMenuSearch("Ferramentas", { label: "Integrações", href: "/dashboard/integracoes" }, " INTEGRACOES ")).toBe(true);
    expect(matchesMenuSearch("Operação", { label: "WhatsApp Interno", href: "/admin/whatsapp/atendimento" }, "atender")).toBe(true);
  });
  it("retains exactly the authorized routes and metadata, including unknown routes", () => {
    const items = [{ label: "Integrações", href: "/dashboard/integracoes", comingSoon: true }, { label: "Future", href: "/new-route", comingSoon: false }];
    const grouped = groupPanelNavigation([{ label: "Original", items }], "client");
    expect(grouped.flatMap(section => section.items).map(({href,comingSoon})=>({href,comingSoon})).sort((a,b) => a.href.localeCompare(b.href))).toEqual(items.map(({href,comingSoon})=>({href,comingSoon})).sort((a,b) => a.href.localeCompare(b.href)));
    expect(groupPanelNavigation([], "admin")).toEqual([]);
  });
  it("puts conversations under attendance, with provider-independent groups and legacy search names", () => {
    const group = groupPanelNavigation([{label:"Meta",items:[{href:"/dashboard/chat-meta",label:"Chat Meta oficial"},{href:"/dashboard/meta/atendimento",label:"Direct"}]}], "client");
    expect(group).toHaveLength(1); expect(group[0].label).toBe("Atendimento");
    expect(matchesMenuSearch("Vendas", {href:"/dashboard/produtos",label:"Afiliados"},"afiliados")).toBe(true);
    expect(panelContextLinks("/dashboard/chat-meta", "client")?.items).toHaveLength(6);
  });
  it("keeps WhatsApp Business as a tab of Atendimento, out of the sidebar", () => {
    const href = "/dashboard/whatsapp-business";
    expect(sidebarNavigation([{label:"Conta", items:[{href:"/dashboard/atendimento"},{href},{href:"/dashboard/integracoes"}]}], "client")[0].items).toEqual([{href:"/dashboard/atendimento"},{href:"/dashboard/integracoes"}]);
    expect(panelContextLinks("/dashboard/integracoes","client")).toBeNull();
    expect(panelContextLinks(href,"client")?.items.map(link => link.href)).toContain("/dashboard/atendimento");
    expect(sidebarActiveHref("/admin/whatsapp-business","admin")).toBe("/admin/whatsapp/atendimento");
    expect(sidebarActiveHref(href,"client")).toBe("/dashboard/atendimento");
  });
  it("keeps channel tabs with a direct official WhatsApp entry in admin", () => {
    for (const href of ["/dashboard/atendimento", "/admin/whatsapp/atendimento"]) {
      for (const channel of ["WhatsApp", "Direct", "Messenger"]) {
        expect(matchesMenuSearch("Atendimento", {href, label:"Atendimento"}, channel)).toBe(true);
      }
    }
    const client=[{label:"Atendimento",items:[{href:"/dashboard/whatsapp",label:"Agentes"},{href:"/dashboard/atendimento",label:"Atendimento"},{href:"/dashboard/chat-meta",label:"WhatsApp oficial"},{href:"/dashboard/meta/atendimento",label:"Direct"}]}];
    expect(sidebarNavigation(client,"client").flatMap(s=>s.items).map(i=>i.href)).toEqual(["/dashboard/whatsapp","/dashboard/atendimento"]);
    const admin=[{label:"Operação",items:[{href:"/admin/whatsapp/atendimento",label:"Atendimento"},{href:"/admin/meta",label:"WhatsApp oficial"},{href:"/admin/meta/atendimento",label:"Direct"},{href:"/admin/setores",label:"Setores"}]}];
    // Setores is created from the internal agent form, so it leaves the admin sidebar too.
    expect(sidebarNavigation(admin,"admin").flatMap(s=>s.items).map(i=>i.href)).toEqual(["/admin/whatsapp/atendimento"]);
    expect(sidebarActiveHref("/admin/meta","admin")).toBe("/admin/whatsapp/atendimento");
    // Início (/admin/operacao/inicio) replaced the platform overview, CEO and approvals entries.
    expect(sidebarNavigation([{label:"Início",items:["/admin","/admin/ceo","/admin/aprovacoes"].map(href=>({href,label:href}))}],"admin")).toEqual([]);
    // Without the main entry, the other channels stay visible instead of disappearing.
    expect(sidebarNavigation([{label:"Atendimento",items:[{href:"/dashboard/chat-meta",label:"WhatsApp oficial"}]}],"client")[0].items).toHaveLength(1);
    expect(sidebarActiveHref("/dashboard/chat-meta","client")).toBe("/dashboard/atendimento");
    expect(sidebarActiveHref("/admin/meta/atendimento","admin")).toBe("/admin/whatsapp/atendimento");
    expect(sidebarActiveHref("/admin/meta/publicacoes","admin")).toBe("/admin/meta/publicacoes");
    // ConnectyHub is a client of its own platform: same Atendimento channels and same Site e buscas tabs.
    expect(panelContextLinks("/admin/whatsapp/atendimento","admin")?.items.map(i=>i.label)).toEqual(panelContextLinks("/dashboard/atendimento","client")?.items.map(i=>i.label));
    expect(panelContextLinks("/admin/meta","admin")?.items.map(i=>i.href)).toEqual(["/admin/whatsapp/atendimento","/admin/meta","/admin/whatsapp/atendimento/visitantes","/admin/whatsapp-business","/admin/whatsapp/atendimento/grupos","/admin/whatsapp/atendimento/desempenho"]);
    // Central Google lives once, in Site e buscas, on both panels.
    expect(panelContextLinks("/admin/conexoes","admin")).toBeNull();
    expect(panelContextLinks("/admin/google","admin")).toMatchObject({label:"Site e buscas"});
    expect(panelContextLinks("/dashboard/google","client")).toMatchObject({label:"Site e buscas"});
    expect(sidebarActiveHref("/admin/google","admin")).toBe("/admin/analytics");
    expect(sidebarActiveHref("/dashboard/google","client")).toBe("/dashboard/analytics");
    expect(sidebarActiveHref("/admin/meta/social","admin")).toBe("/admin/conexoes");
  });
  it("keeps account pages out of the client sidebar, as tabs of Minha conta, with Minhas compras kept", () => {
    const conta=[{label:"Conta",items:["/dashboard/empresa","/dashboard/integracoes","/dashboard/creditos","/dashboard/planos","/dashboard/meus-produtos","/dashboard/minha-conta"].map(href=>({href,label:href}))}];
    expect(sidebarNavigation(conta,"client").flatMap(s=>s.items).map(i=>i.href)).toEqual(["/dashboard/empresa","/dashboard/integracoes","/dashboard/meus-produtos"]);
    expect(panelContextLinks("/dashboard/creditos","client")?.items.map(i=>i.label)).toEqual(["Minha conta","Plano e faturas","Saldo e consumo"]);
    expect(panelContextLinks("/dashboard/meus-produtos","client")).toBeNull();
    expect(panelContextLinks("/dashboard/integracoes","client")).toBeNull();
    expect(panelContextLinks("/admin/presenca-ias","admin")?.items.map(i=>i.href)).toEqual(["/admin/analytics","/admin/seo","/admin/google","/admin/presenca-ias"]);
    expect(sidebarActiveHref("/admin/presenca-ias","admin")).toBe("/admin/analytics");
    expect(panelContextLinks("/dashboard/seo","client")?.items.map(i=>i.href)).toEqual(["/dashboard/analytics","/dashboard/seo","/dashboard/google"]);
    const growth=[{label:"Anúncios e resultados",items:["/dashboard/google","/dashboard/analytics","/dashboard/seo","/dashboard/redes-sociais/publicacoes"].map(href=>({href,label:href}))}];
    expect(sidebarNavigation(growth,"client").flatMap(s=>s.items).map(i=>i.href)).toEqual(["/dashboard/analytics","/dashboard/redes-sociais/publicacoes"]);
    expect(sidebarNavigation([{label:"Conta",items:[{href:"/dashboard/meus-produtos",label:"Compras"}]}],"admin")).toEqual([]);
  });
  it("keeps restricted navigation restricted and merges only the existing maintenance alias", () => {
    const restricted=[{href:"/dashboard/meus-produtos",label:"Compras"},{href:"/dashboard/planos",label:"Plano"}];
    expect(groupPanelNavigation([{label:"Conta",items:restricted}],"client").flatMap(s=>s.items).map(i=>i.href)).toEqual(restricted.map(i=>i.href));
    const admin=groupPanelNavigation([{label:"Sistema",items:[{href:"/admin/configuracoes",label:"Config"},{href:"/admin/maintenance",label:"Manutenção"}]}],"admin");
    expect(admin[0].items.map(x=>x.href)).toEqual(["/admin/maintenance"]);
    expect(panelDockHrefs("admin")).toContain("/admin/infrastructure");
    expect(panelDockHrefs("client")).toContain("/dashboard/whatsapp");
  });
  it("shows one Redes sociais entry and keeps the other social areas reachable as tabs", () => {
    for (const mode of ["admin", "client"] as const) {
      const base = mode === "admin" ? "/admin/redes-sociais" : "/dashboard/redes-sociais";
      const items = ["desempenho", "publicacoes", "calendario", "biblioteca", "contas"].map(area => ({ href: `${base}/${area}`, label: area }));
      const grouped = groupPanelNavigation([{ label: "Redes sociais", items }], mode);
      expect(grouped.map(g => g.label)).toEqual(["Redes sociais"]);
      expect(grouped[0].items.find(i => i.href.endsWith("/contas"))?.label).toBe("Contas conectadas");
      expect(sidebarNavigation(grouped, mode).flatMap(s => s.items).map(i => i.href)).toEqual([`${base}/desempenho`]);
      for (const area of ["publicacoes", "calendario", "biblioteca", "contas"]) expect(sidebarActiveHref(`${base}/${area}`, mode)).toBe(mode === "admin" && area === "contas" ? "/admin/conexoes" : `${base}/desempenho`);
    }
  });
});
