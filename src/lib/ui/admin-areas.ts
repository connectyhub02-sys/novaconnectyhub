// Menu grouping only. The page and service must still authorize every operation.
export const operationsHome = "/admin/operacao/inicio";
const internalRoutes = [
  "/admin/operacao", "/admin/conexoes", "/admin/agentes", "/admin/whatsapp", "/admin/whatsapp-business",
  "/admin/inteligencia", "/admin/conteudo", "/admin/criativos", "/admin/redes-sociais",
  "/admin/meta", "/admin/trafego", "/admin/google", "/admin/analytics", "/admin/seo", "/admin/presenca-ias",
  "/admin/produtos-connectyhub", "/admin/campanhas-comerciais",
  "/admin/reunioes", "/admin/contratos", "/admin/leads", "/admin/aprovacoes",
  "/admin/ceo", "/admin/setores",
];

export function isOwnOperation(path: string) {
  const route = path.split(/[?#]/)[0];
  return internalRoutes.some(base => route === base || route.startsWith(base + "/"));
}
