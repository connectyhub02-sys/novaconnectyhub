// Menu grouping only. The page and service must still authorize every operation.
export const operationsHome = "/admin/operacao";
const internalRoutes = [
  operationsHome, "/admin/conexoes", "/admin/agentes", "/admin/whatsapp/atendimento",
  "/admin/inteligencia", "/admin/conteudo", "/admin/criativos", "/admin/redes-sociais",
  "/admin/meta", "/admin/trafego", "/admin/google", "/admin/analytics", "/admin/seo",
  "/admin/produtos-connectyhub", "/admin/campanhas-comerciais",
  "/admin/reunioes", "/admin/contratos", "/admin/leads", "/admin/aprovacoes",
  "/admin/ceo", "/admin/setores",
];

export function isOwnOperation(path: string) {
  const route = path.split(/[?#]/)[0];
  return internalRoutes.some(base => route === base || route.startsWith(base + "/"));
}

export function adminAreaSections<T extends { href: string }>(
  sections: { label: string; items: T[] }[], active: string,
) {
  const own = isOwnOperation(active);
  return sections.map(section=>({
    ...section,
    items: section.items.filter(item=>isOwnOperation(item.href) === own),
  })).filter(section=>section.items.length);
}
