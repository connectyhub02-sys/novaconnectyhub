// Shared by server redirects and client navigation. This map grants no access.
export const operationRoutes: Readonly<Record<string, string>> = {
  "/dashboard": "/admin/operacao/inicio",
  "/dashboard/whatsapp": "/admin/whatsapp/agentes",
  "/dashboard/ligacoes": "/admin/whatsapp/ligacoes",
  "/dashboard/atendimento": "/admin/whatsapp/atendimento",
  "/dashboard/atendimento/visitantes": "/admin/whatsapp/atendimento/visitantes",
  "/dashboard/atendimento/grupos": "/admin/whatsapp/atendimento/grupos",
  "/dashboard/atendimento/desempenho": "/admin/whatsapp/atendimento/desempenho",
  "/dashboard/chat-meta": "/admin/meta",
  "/dashboard/integracoes": "/admin/conexoes",
  "/dashboard/whatsapp-business": "/admin/whatsapp-business",
  "/dashboard/criativos": "/admin/criativos",
  "/dashboard/trafego/meta-ads": "/admin/trafego/meta-ads",
  "/dashboard/trafego/google-ads": "/admin/trafego/google-ads",
  "/dashboard/trafego/tiktok-ads": "/admin/trafego/tiktok-ads",
  "/dashboard/analytics": "/admin/analytics",
  "/dashboard/seo": "/admin/seo",
  "/dashboard/google": "/admin/google",
  "/dashboard/campanhas-comerciais": "/admin/operacao/campanhas-comerciais",
  ...Object.fromEntries(["desempenho", "publicacoes", "biblioteca", "calendario", "contas"].map(area =>
    ["/dashboard/redes-sociais/" + area, "/admin/redes-sociais/" + area])),
  ...Object.fromEntries(["agenda", "links", "loja", "loja-editor", "automacoes",
    "voz", "consultas", "infraestrutura", "meus-produtos", "minha-conta", "creditos", "planos"].map(area =>
    ["/dashboard/" + area, "/admin/operacao/" + area])),
};

const clientRoutes = new Map(Object.entries(operationRoutes).map(([client, admin]) => [admin, client]));
export function clientPresentationPath(href: string) {
  const path = href.split(/[?#]/)[0];
  return clientRoutes.get(path) ?? path;
}

export function operationHref(path: string) {
  const route = operationRoutes[path];
  if (!route) throw new Error("Defina a ferramenta da sede para " + path);
  return route;
}

// Preserve filters and deep links from controls inside shared pages. Never forward an arbitrary path.
export function operationRedirect(path: string) {
  if (path === "/dashboard") return "/admin";
  // The platform has no Empresa page: who attends is in Agentes.
  if (path === "/dashboard/empresa") return "/admin/whatsapp/agentes";
  if (operationRoutes[path]) return operationRoutes[path];
  const detail = path.match(/^\/dashboard\/(meus-produtos|minha-conta\/faturas)\/([a-f0-9-]{36})$/i);
  return detail ? "/admin/operacao/" + detail[1] + "/" + detail[2] : "/admin";
}
