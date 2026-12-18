import { departments } from "./office";

export const officePlans = ["starter", "pro", "scale"] as const;
export type OfficePlan = (typeof officePlans)[number];
export const planNames = { starter: "Start", pro: "Pro", scale: "Scale" };
export function teamTier(code: string | null): OfficePlan | null {
  if (code === "trial") return "starter";
  if (code === "internal") return "scale";
  return officePlans.find(p => p === code) ?? null;
}
export const teamSectors = [{ id: "management", name: "Administração" }, ...departments] as const;
type Sector = typeof teamSectors[number]["id"];
export type Skill = {
  id: string;
  sector: Sector;
  specialist: string;
  from: OfficePlan;
  title: string;
  steps: string;
  cost: string;
  href: string | null;
  partners?: string;
  version: string;
};

// This catalog describes the product. Authorization and spending stay with each service.
export const skills: Skill[] = [
  { id:"coordination", sector:"management", specialist:"Max · CTO", from:"starter", title:"Coordenar a equipe", steps:"Descrever o pedido, conferir a função sugerida e preparar a tarefa para revisão no escritório. O responsável abre a ferramenta e confere o resultado.", cost:"Preparar uma tarefa não consome créditos.", href:null, version:"1.0", partners:"Todos os setores" },
  { id:"support", sector:"support", specialist:"Atendente de WhatsApp", from:"starter", title:"Atender clientes", steps:"Usar as instruções do atendente cadastrado, responder pelo canal conectado e encaminhar casos ao responsável.", cost:"Respostas de IA usam saldo. O canal pode ter cobrança própria.", href:"/dashboard/whatsapp", version:"1.0" },
  { id:"orders", sector:"sales", specialist:"Gestor de vendas", from:"starter", title:"Acompanhar pedidos", steps:"Consultar o catálogo, conferir o pedido e verificar a situação do pagamento.", cost:"Consulta do painel sem uso de IA.", href:"/dashboard/links", version:"1.0" },
  { id:"catalog", sector:"sales", specialist:"Gestor de catálogo", from:"scale", title:"Preparar o catálogo", steps:"Organizar produtos, revisar preços, imagens e estoque antes de disponibilizar a oferta.", cost:"Edição manual sem uso de IA.", href:"/dashboard/links", version:"1.0" },
  { id:"publish", sector:"social", specialist:"Social Media", from:"starter", title:"Planejar publicações", steps:"Selecionar as mídias, conferir destinos e legenda e agendar após revisão.", cost:"Publicação sujeita às regras do plano. Sugestões de IA podem consumir saldo.", href:"/dashboard/redes-sociais/publicacoes", version:"1.0" },
  { id:"design", sector:"social", specialist:"Especialista em criativos", from:"scale", title:"Montar peças visuais", steps:"Combinar texto, cores e fotos enviadas em um post, banner ou carrossel. Se houver um modelo autorizado, consultar a reserva e confirmar a criação do fundo. Exportar a arte ou salvar na biblioteca para revisão.", cost:"Montagem sem créditos de IA. A geração de imagens usa créditos de IA. Salvar arquivos usa armazenamento.", href:"/dashboard/criativos", partners:"Social Media e gestor de Meta Ads", version:"1.1" },
  { id:"results", sector:"ads", specialist:"Analista de resultados", from:"starter", title:"Conferir resultados", steps:"Conferir os indicadores de atendimento e vendas da empresa no painel inicial.", cost:"Leitura sem uso de IA.", href:"/dashboard", version:"1.0" },
  { id:"meta", sector:"ads", specialist:"Gestor de Meta Ads", from:"pro", title:"Analisar campanhas da Meta", steps:"Selecionar a conta autorizada, comparar investimento e conversões e revisar recomendações. A leitura não ativa anúncios.", cost:"Análise com IA usa créditos. A veiculação é cobrada pela Meta.", href:"/dashboard/trafego/meta-ads", version:"1.0" },
  { id:"google", sector:"ads", specialist:"Gestor de Google Ads", from:"pro", title:"Acompanhar o Google Ads", steps:"Selecionar a conta conectada e consultar o desempenho no período.", cost:"Relatórios sem IA. Mídia cobrada pelo Google.", href:"/dashboard/trafego/google-ads", version:"1.0" },
  { id:"seo", sector:"ads", specialist:"Especialista em SEO", from:"pro", title:"Revisar busca orgânica", steps:"Conferir a propriedade conectada, os termos de pesquisa e as páginas de destino.", cost:"Leitura sem uso de IA.", href:"/dashboard/seo", version:"1.0" },
  { id:"flows", sector:"automation", specialist:"Gestor de automações", from:"starter", title:"Organizar rotinas", steps:"Configurar o evento, revisar as condições e conferir as ações antes de ativar o fluxo.", cost:"Ações de IA e serviços pagos seguem suas tarifas.", href:"/dashboard/automacoes", version:"1.0" },
  { id:"tools", sector:"tools", specialist:"Especialista em IA", from:"starter", title:"Consultar dados", steps:"Escolher a consulta, verificar a tarifa e revisar os dados antes de confirmar.", cost:"Saldo de consultas em reais, separado da IA e fora do teste gratuito.", href:"/dashboard/consultas", version:"1.0" },
  { id:"audio", sector:"tools", specialist:"Especialista em voz e áudio", from:"scale", title:"Produzir áudio", steps:"Escolher a modalidade e a voz autorizada, conferir o texto e revisar a geração.", cost:"Consome créditos conforme modalidade e duração.", href:"/dashboard/voz", version:"1.0" },
  { id:"growth", sector:"ads", specialist:"Estrategista de crescimento", from:"scale", title:"Preparar proposta de campanha", steps:"Usar o criativo aprovado, informar objetivo e verba e revisar a proposta no estúdio da Meta. Ativação requer uma etapa separada.", cost:"A geração usa créditos de IA. Verba de mídia separada.", href:"/dashboard/trafego/meta-ads", partners:"Especialista em criativos e gestor de Meta Ads", version:"1.0" },
];

export function skillsFor(tier: OfficePlan | null) {
  return tier ? skills.filter(s => officePlans.indexOf(s.from) <= officePlans.indexOf(tier)) : [];
}
export function teamCapacity(tier: OfficePlan, limit: number) {
  const roles = new Set(skillsFor(tier).filter(s => s.sector !== "support").map(s => s.specialist));
  return roles.size + limit;
}
export function canDesign(plan: string | null, state: string, overrides?: Record<string, boolean>) {
  return (state === "paid_active" || state === "paid_no_credits") &&
    (overrides?.creative_studio ?? (plan === "internal" || officePlans.some(code=>code===plan)));
}
