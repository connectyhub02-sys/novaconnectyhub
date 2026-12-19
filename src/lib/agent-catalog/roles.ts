// Roles of the agent agency that are not part of the base office team of the plans.
// They are formed in the Agent School and offered in the catalog. "operational: false" means the
// runtime does not exist yet: the role can be formed, but it cannot be sold or hired.

export type AgencyRole = { id: string; name: string; sector: string; title: string; operational: boolean };

export const agencyRoles: AgencyRole[] = [
  { id: "trends", name: "Pesquisador de tendências", sector: "research", title: "Pesquisar o que o público busca", operational: false },
  { id: "blog", name: "Redator de blog", sector: "social", title: "Escrever artigos de blog", operational: false },
  { id: "news", name: "Agente de notícias", sector: "social", title: "Publicar notícias do ramo com fonte", operational: false },
  { id: "video", name: "Editor de vídeo", sector: "social", title: "Montar vídeos curtos", operational: false },
  { id: "aeo_geo", name: "Especialista em AEO e GEO", sector: "ads", title: "Aparecer nas respostas de IA", operational: false },
  { id: "opportunities", name: "Caçador de oportunidades", sector: "research", title: "Encontrar empresas com a dor que resolvemos", operational: false },
  { id: "lead_research", name: "Pesquisador de leads", sector: "sales", title: "Montar o perfil do lead", operational: false },
  { id: "sdr", name: "SDR", sector: "sales", title: "Fazer o primeiro contato e agendar", operational: false },
  { id: "registration_check", name: "Verificador de cadastro", sector: "quality", title: "Conferir dados de quem se cadastra", operational: false },
  { id: "customer_success", name: "Customer Success", sector: "success", title: "Acompanhar clientes e evitar cancelamento", operational: false },
  { id: "partnerships", name: "Indicações e parcerias", sector: "sales", title: "Cuidar de indicações e parceiros", operational: false },
  { id: "social_proof", name: "Provas sociais", sector: "social", title: "Transformar resultados em casos", operational: false },
  { id: "community", name: "Comunidade", sector: "social", title: "Responder em comunidades sem spam", operational: false },
];

export const catalogLevels = [
  { id: "junior", label: "Júnior" },
  { id: "pleno", label: "Pleno" },
  { id: "senior", label: "Sênior" },
] as const;
export type CatalogLevel = typeof catalogLevels[number]["id"];

export const catalogPlans = [
  { id: "starter", label: "Start" },
  { id: "pro", label: "Pro" },
  { id: "scale", label: "Scale" },
] as const;
export type CatalogPlan = typeof catalogPlans[number]["id"];
