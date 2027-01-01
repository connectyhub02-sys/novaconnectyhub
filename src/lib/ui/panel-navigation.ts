import { clientPresentationPath, operationHref, operationRoutes } from "./operation-routes";
export type PanelMode = "admin" | "client";
type NavigationDefinition = { group: string; label: string; aliases: string };
/** Task ownership is explicit; providers and URL spelling do not decide the menu group. */
export const panelNavigation: Record<string, NavigationDefinition> = {
  "/admin/criativos": { group: "Redes sociais", label: "Estúdio de criativos", aliases: "Design banner carrossel artes imagens" },
  "/admin/google": { group: "Divulgação", label: "Central Google", aliases: "Google Site Kit Analytics Search Console Ads Merchant Center Shopping AdSense Tag Manager PageSpeed" },
  "/dashboard/google": { group: "Anúncios e resultados", label: "Central Google", aliases: "Google Site Kit Analytics Search Console Ads Merchant Center Shopping AdSense Tag Manager PageSpeed" },
  "/admin/conexoes": { group: "Operação", label: "Conexões", aliases: "Contas conectadas integrações próprias Meta Instagram Facebook TikTok YouTube Google Bing" },
  "/admin/trafego/tiktok-ads": { group: "Divulgação", label: "TikTok Ads", aliases: "TikTok campanhas anúncios vídeos tráfego pago" },
  "/dashboard/trafego/tiktok-ads": { group: "Anúncios e resultados", label: "TikTok Ads", aliases: "TikTok campanhas anúncios vídeos tráfego pago" },
  "/dashboard/trafego/google-ads": { group: "Anúncios e resultados", label: "Google Ads", aliases: "Google campanhas anúncios tráfego pago Search Console" },
  "/dashboard/analytics": { group: "Anúncios e resultados", label: "Site e buscas", aliases: "GA4 Analytics visitas visitantes sessões origens" },
  "/dashboard/seo": { group: "Anúncios e resultados", label: "Busca orgânica", aliases: "Google Search Console Bing SEO indexação sitemap" },
  "/admin/analytics": { group: "Divulgação", label: "Analytics do site", aliases: "Google Analytics GA4 visitas visitantes" },
  "/admin/seo": { group: "Divulgação", label: "Busca orgânica", aliases: "SEO Google Search Console indexação sitemap Bing" },
  "/admin/presenca-ias": { group: "Divulgação", label: "Presença nas IAs", aliases: "ChatGPT Claude Gemini Perplexity Copilot inteligência artificial recomenda ConnectyHub concorrentes robôs" },
  "/admin": {
    "group": "Início",
    "label": "Início",
    "aliases": "Dashboard Operação"
  },
  "/admin/whatsapp/agentes": { group: "Atendimento", label: "Agentes WhatsApp", aliases: "Atendentes internos WhatsApp QR Code configurar agente" },
  "/admin/whatsapp-business": { group: "Operação", label: "WhatsApp Business", aliases: "Atendimento bloqueados limites Perfil comercial respostas rápidas proteção" },
  "/admin/meta/social": { group: "Operação", label: "Instagram e Facebook", aliases: "Meta contas conectadas" },
  "/admin/agentes": {
    "group": "Operação",
    "label": "Agentes de sistema",
    "aliases": "Agentes Operação"
  },
  "/admin/whatsapp/atendimento/visitantes": {
    "group": "Atendimento",
    "label": "Visitantes da loja",
    "aliases": "Leads frios visitantes site painel acessos"
  },
  "/admin/whatsapp/atendimento": {
    "group": "Atendimento",
    "label": "Conversas",
    "aliases": "WhatsApp Interno Operação Instagram Direct Facebook Messenger"
  },
  "/admin/inteligencia": {
    "group": "Operação",
    "label": "Memória e eventos",
    "aliases": "Inteligencia Operação"
  },
  "/admin/conteudo": {
    "group": "Divulgação",
    "label": "Criação com IA",
    "aliases": "Criativos IA Operação"
  },
  "/admin/setores": {
    "group": "Operação",
    "label": "Setores",
    "aliases": "Setores Operação"
  },
  "/admin/ceo": {
    "group": "Início",
    "label": "Resumo executivo",
    "aliases": "CEO IA Operação"
  },
  "/admin/aprovacoes": {
    "group": "Início",
    "label": "Pendências e aprovações",
    "aliases": "Aprovações Operação"
  },
  "/admin/redes-sociais/desempenho": { group: "Redes sociais", label: "Redes sociais", aliases: "Desempenho resultados métricas alcance visualizações seguidores engajamento curtidas análise orgânica Instagram Facebook YouTube TikTok publicações postar" },
  "/admin/redes-sociais/publicacoes": {
    "group": "Redes sociais",
    "label": "Publicações",
    "aliases": "Publicações Redes sociais"
  },
  "/admin/redes-sociais/calendario": {
    "group": "Redes sociais",
    "label": "Calendário de posts",
    "aliases": "Calendário de posts Redes sociais"
  },
  "/admin/redes-sociais/biblioteca": {
    "group": "Redes sociais",
    "label": "Biblioteca de mídias",
    "aliases": "Biblioteca de mídias Redes sociais"
  },
  "/admin/redes-sociais/contas": {
    "group": "Redes sociais",
    "label": "Contas conectadas",
    "aliases": "Conexões sociais Contas conectadas Redes sociais YouTube TikTok Instagram Facebook"
  },
  "/admin/trafego/meta-ads": {
    "group": "Divulgação",
    "label": "Meta Ads",
    "aliases": "Meta Ads Meta e tráfego"
  },
  "/admin/meta": {
    "group": "Atendimento",
    "label": "WhatsApp oficial · Meta",
    "aliases": "Meta e WhatsApp oficial Meta e tráfego"
  },
  "/admin/trafego/google-ads": {
    "group": "Divulgação",
    "label": "Google Ads",
    "aliases": "Google Ads Meta e tráfego"
  },
  "/admin/trafego": {
    "group": "Divulgação",
    "label": "Resultados de divulgação",
    "aliases": "Visao Geral Meta e tráfego"
  },
  "/admin/clientes": {
    "group": "Clientes",
    "label": "Clientes",
    "aliases": "Clientes Clientes"
  },
  "/admin/leads": {
    "group": "Operação",
    "label": "CRM dos nossos leads",
    "aliases": "CRM leads atendimento interno ConnectyHub"
  },
  "/dashboard/meus-produtos": {
    "group": "Conta",
    "label": "Minhas compras",
    "aliases": "Meus produtos biblioteca compras"
  },
  "/admin/planos": {
    "group": "Financeiro",
    "label": "Plano e faturas",
    "aliases": "Planos Clientes"
  },
  "/admin/contratos": {
    "group": "Comercial",
    "label": "Contratos personalizados",
    "aliases": "Contratos personalizados Clientes"
  },
  "/admin/reunioes": {
    "group": "Comercial",
    "label": "Reuniões de projetos",
    "aliases": "Reuniões de projetos Clientes"
  },
  "/admin/campanhas-comerciais": {
    "group": "Comercial",
    "label": "Ofertas da plataforma",
    "aliases": "Campanhas comerciais Clientes"
  },
  "/admin/produtos-connectyhub": {
    "group": "Comercial",
    "label": "Produtos ConnectyHub",
    "aliases": "Produtos CH Clientes"
  },
  "/admin/compliance-produtos": {
    "group": "Comercial",
    "label": "Revisão de produtos",
    "aliases": "Compliance Produtos Clientes"
  },
  "/admin/clientes/whatsapp": {
    "group": "Clientes",
    "label": "Suporte WhatsApp",
    "aliases": "WhatsApp Clientes Clientes"
  },
  "/admin/clientes/integracoes": {
    "group": "Clientes",
    "label": "Conexões dos clientes",
    "aliases": "Integracoes Clientes"
  },
  "/admin/max": { group:"Desenvolvimento",label:"Max interno",aliases:"Identidade empresarial dispositivo CTO conexão privada" },
  "/admin/skills": { group:"Desenvolvimento",label:"Central de skills",aliases:"Equipe digital agentes especialistas escritório" },
  "/dashboard/criativos": { group:"Redes sociais",label:"Estúdio de criativos",aliases:"Arte post banner carrossel fotos imagens" },
  "/admin/desenvolvedores": { group:"Desenvolvimento",label:"Projetos e chaves",aliases:"Chaves API MCP consultas IA voz empresas" },
  "/admin/documentacao": { group:"Desenvolvimento",label:"Documentação interna",aliases:"OpenAPI docs guias integração" },
  "/admin/api-oficial": { group:"Desenvolvimento",label:"API oficial Meta",aliases:"WhatsApp Meta MCP" },
  "/admin/api-whatsapp": {
    "group": "Desenvolvimento",
    "label": "API WhatsApp",
    "aliases": "API WhatsApp APIs e serviços"
  },
  "/admin/api-ia": {
    "group": "Desenvolvimento",
    "label": "API de IA",
    "aliases": "API de AI APIs e serviços"
  },
  "/admin/api-consultas": {
    group: "Desenvolvimento",
    label: "API de Consultas",
    aliases: "Pesquisa Consultas e Pesquisa CPF CNPJ CEP qualificação de leads inteligência verificação dados",
  },
  "/admin/voz": {
    "group": "Desenvolvimento",
    "label": "API de Voz e Áudio",
    "aliases": "Estúdio de Voz e Áudio APIs e serviços"
  },
  "/admin/infrastructure": {
    "group": "Sistema",
    "label": "Infraestrutura",
    "aliases": "Infraestrutura Sistema"
  },
  "/admin/maintenance": {
    "group": "Sistema",
    "label": "Configurações e manutenção",
    "aliases": "Manutenção Sistema"
  },
  "/admin/seguranca": {
    "group": "Sistema",
    "label": "Segurança do tráfego",
    "aliases": "Segurança Firewall Bloqueio IP Ataques Robôs Tráfego Compliance"
  },
  "/admin/financeiro": {
    "group": "Financeiro",
    "label": "Financeiro",
    "aliases": "Financeiro Sistema"
  },
  "/admin/configuracoes": {
    "group": "Sistema",
    "label": "Configurações e manutenção",
    "aliases": "Configurações Sistema"
  },
  "/dashboard": {
    "group": "Início",
    "label": "Início",
    "aliases": "Dashboard Vendas"
  },
  "/dashboard/empresa": {
    "group": "Conta",
    "label": "Empresa",
    "aliases": "Minha Empresa Vendas"
  },
  "/dashboard/whatsapp": {
    "group": "Atendimento",
    "label": "Agentes",
    "aliases": "Agentes Vendas"
  },
  "/dashboard/whatsapp-business": {
    "group": "Conta",
    "label": "WhatsApp Business",
    "aliases": "Perfil comercial respostas rápidas bloqueados bloquear contato proteção proxy limites WhatsApp Business"
  },
  "/dashboard/atendimento": {
    "group": "Atendimento",
    "label": "Atendimento",
    "aliases": "Atendimento Vendas WhatsApp Instagram Direct Facebook Messenger"
  },
  "/dashboard/ligacoes": { group: "Atendimento", label: "Ligações", aliases: "telefone voz chamadas retornos SDR WhatsApp" },
  "/dashboard/agenda": {
    "group": "Atendimento",
    "label": "Agenda",
    "aliases": "Agenda Vendas"
  },
  "/dashboard/redes-sociais/desempenho": { group: "Redes sociais", label: "Redes sociais", aliases: "Desempenho resultados métricas alcance visualizações seguidores engajamento curtidas análise orgânica Instagram Facebook YouTube TikTok publicações postar" },
  "/dashboard/redes-sociais/publicacoes": {
    "group": "Redes sociais",
    "label": "Publicações",
    "aliases": "Publicações Redes sociais"
  },
  "/dashboard/redes-sociais/calendario": {
    "group": "Redes sociais",
    "label": "Calendário de posts",
    "aliases": "Calendário de posts Redes sociais"
  },
  "/dashboard/atendimento/grupos": { group: "Atendimento", label: "Automações em grupos, canais e Status", aliases: "WhatsApp rotinas postagens enquete sala de dúvidas automação tráfego ao vivo" },
  "/dashboard/atendimento/desempenho": { group: "Atendimento", label: "Desempenho do atendimento", aliases: "resultados métricas leads captados atendimentos mensagens enviadas rotinas análise dashboard" },
  "/admin/whatsapp/atendimento/grupos": { group: "Atendimento", label: "Automações em grupos, canais e Status", aliases: "WhatsApp rotinas postagens enquete sala de dúvidas automação tráfego ao vivo" },
  "/admin/whatsapp/atendimento/desempenho": { group: "Atendimento", label: "Desempenho do atendimento", aliases: "resultados métricas leads captados atendimentos mensagens enviadas rotinas análise dashboard" },
  "/dashboard/redes-sociais/biblioteca": {
    "group": "Redes sociais",
    "label": "Biblioteca de mídias",
    "aliases": "Biblioteca de mídias Redes sociais"
  },
  "/dashboard/redes-sociais/contas": {
    "group": "Redes sociais",
    "label": "Contas conectadas",
    "aliases": "Contas conectadas Redes sociais"
  },
  "/dashboard/meta": {
    "group": "Conta",
    "label": "Conexão Meta",
    "aliases": "Central Meta Meta"
  },
  "/dashboard/trafego/meta-ads": {
    "group": "Anúncios e resultados",
    "label": "Meta Ads",
    "aliases": "Meta Ads Meta"
  },
  "/dashboard/chat-meta": {
    "group": "Atendimento",
    "label": "WhatsApp oficial",
    "aliases": "Chat Meta oficial Meta"
  },
  "/dashboard/atendimento/visitantes": {
    "group": "Atendimento",
    "label": "Visitantes da loja",
    "aliases": "Leads frios visitantes site loja acessos"
  },
  "/dashboard/meta/atendimento": {
    "group": "Atendimento",
    "label": "Direct e Messenger",
    "aliases": "Direct e Messenger Meta"
  },
  "/dashboard/links": {
    "group": "Vendas",
    "label": "Catálogo e pedidos",
    "aliases": "Catálogo de Vendas Crescimento"
  },
  "/dashboard/loja": {
    "group": "Vendas",
    "label": "Página da loja",
    "aliases": "Loja Loja online landing page site vitrine editor da loja Crescimento"
  },
  "/dashboard/campanhas-comerciais": {
    "group": "Vendas",
    "label": "Ofertas e benefícios",
    "aliases": "Campanhas e benefícios Crescimento"
  },
  "/dashboard/automacoes": {
    "group": "Automações",
    "label": "Automações",
    "aliases": "Automações Crescimento comentários Instagram Facebook WhatsApp avisos de pedidos retomadas"
  },
  "/dashboard/produtos-connectyhub": {
    "group": "Vendas",
    "label": "Produtos ConnectyHub",
    "aliases": "Comprar cursos métodos eventos serviços da ConnectyHub loja vitrine"
  },
  "/dashboard/produtos": {
    "group": "Vendas",
    "label": "Afiliados",
    "aliases": "Afiliados ConnectyHub produtos para revender revenda comissão afiliação"
  },
  "/dashboard/integracoes": {
    "group": "Conta",
    "label": "Contas conectadas",
    "aliases": "Conexões Integrações Crescimento Redes sociais"
  },
  "/dashboard/infraestrutura": {
    "group": "Conta",
    "label": "Meus projetos",
    "aliases": "Minha infraestrutura Crescimento"
  },
  "/dashboard/consultas": { group: "Ferramentas de IA", label: "Consultas e pesquisa", aliases: "consultas CPF CNPJ CEP pesquisa dados créditos de consulta" },
  "/dashboard/voz": {
    "group": "Ferramentas de IA",
    "label": "Voz e áudio",
    "aliases": "Estúdio de Voz e Áudio AI Crescimento"
  },
  "/dashboard/creditos": {
    "group": "Conta",
    "label": "Saldo e consumo",
    "aliases": "Saldo e créditos Créditos e recargas Créditos de IA Saldo WhatsApp oficial Meta API mensagens Crescimento"
  },
  "/dashboard/planos": {
    "group": "Conta",
    "label": "Plano e faturas",
    "aliases": "Planos cobrança cartão nota fiscal pagamento Crescimento"
  },
  "/dashboard/minha-conta": {
    "group": "Conta",
    "label": "Minha conta",
    "aliases": "Dados e cobrança perfil senha foto WhatsApp Crescimento"
  },
  "/admin/meta/atendimento": {
    "group": "Operação",
    "label": "Direct e comentários",
    "aliases": "Instagram Messenger Facebook atendimento Meta"
  }
};

export function normalizeMenuSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}
export function matchesMenuSearch(section: string, item: { href: string; label: string }, query: string) {
  const aliases = [panelNavigation[item.href]?.aliases, panelNavigation[clientPresentationPath(item.href)]?.aliases].join(" ");
  const attendance = ["/dashboard/atendimento", "/admin/whatsapp/atendimento", "/dashboard/chat-meta", "/admin/meta", "/dashboard/meta/atendimento", "/admin/meta/atendimento"].includes(item.href) ? "atender atendimento conversas inbox whatsapp interno" : "";
  return normalizeMenuSearch(`${section} ${item.label} ${item.href} ${aliases} ${attendance}`).includes(normalizeMenuSearch(query));
}
/** Only regroup links supplied by the authorized shell, retaining gates and metadata. */
export function groupPanelNavigation<T extends { href: string; label: string }>(sections: { label: string; items: T[] }[], mode: PanelMode) {
  const groups = new Map<string, T[]>();
  const all=sections.flatMap(s=>s.items);
  for (const item of all) {
    // Both existing URLs remain valid; one visible editor when both aliases are present.
    if(item.href==="/admin/configuracoes" && all.some(x=>x.href==="/admin/maintenance")) continue;
    const definition=panelNavigation[item.href];
    const group=definition?.group ?? (mode==="admin"?"Sistema":"Conta");
    groups.set(group,[...(groups.get(group)??[]),{...item,label:definition?.label??item.label}]);
  }
  const order=mode==="admin"?["Início","Atendimento","Operação","Clientes","Redes sociais","Comercial","Divulgação","Financeiro","Desenvolvimento","Sistema","Conta"]:["Início","Conta","Atendimento","Vendas","Redes sociais","Anúncios e resultados","Automações","Ferramentas de IA"];
  return order.filter(label=>groups.has(label)).map(label=>({label,items:groups.get(label)!}));
}

// These are client purchases and contracted projects. The platform has its own infrastructure.
// Afiliados is the client side of products: the head office registers them in Produtos ConnectyHub.
// Empresa too: only clients keep several companies. Another ConnectyHub business gets its own client account.
const clientOnly = new Set(["/dashboard/empresa", "/dashboard/meus-produtos", "/dashboard/infraestrutura", "/dashboard/produtos", "/dashboard/produtos-connectyhub"]);

/** Build the office menu and command search from the same filtered client tree. */
export function operationNavigation<T extends { href: string; label: string }>(
  client: {label:string; items:T[]}[], admin: {label:string; items:T[]}[],
) {
  const mirrored = groupPanelNavigation(client, "client").map(group => ({
    label: clientSectionLabel(group.label),
    items: group.items.filter(item => !clientOnly.has(item.href))
      .map(item => ({ ...item, label: item.href === "/dashboard/loja" ? "Site e páginas" : item.label, href: operationHref(item.href) })),
  })).filter(group => group.items.length);
  const used = new Set(Object.values(operationRoutes));
  // The first management group tells the client tools and the platform administration apart.
  const own = ["Início", "Operação", "Clientes"], groups = groupPanelNavigation(admin, "admin");
  const management = [{ label: "Administração da plataforma", items: groups.filter(g => own.includes(g.label)).flatMap(g => g.items) },
    ...groups.filter(g => !own.includes(g.label))].map(section => ({
    label: section.label,
    items: section.items.filter(item => !used.has(item.href) && item.href !== "/admin/meta/social")
      .map(item => item.href === "/admin" ? {...item, label: "Visão da plataforma"} : item),
  })).filter(section => section.items.length);
  // This account detail has no standalone sidebar entry.
  const accounts = mirrored.find(section => section.items.some(i => i.href === "/admin/conexoes"));
  const social = admin.flatMap(s => s.items).find(i => i.href === "/admin/meta/social");
  if (accounts && social) accounts.items.push(social);
  // Still a head office pilot: clients do not list it, so there is nothing to mirror. Goes beside Google Ads.
  const tiktok = admin.flatMap(s => s.items).find(i => i.href === "/admin/trafego/tiktok-ads");
  const ads = mirrored.find(section => section.items.some(i => i.href === "/admin/trafego/google-ads"));
  if (ads && tiktok && !ads.items.some(i => i.href === tiktok.href)) ads.items.splice(ads.items.findIndex(i => i.href === "/admin/trafego/google-ads") + 1, 0, tiktok);
  return [...mirrored, ...management];
}

export function clientSectionLabel(label:string) {
  return label === "Conta" ? "Meu escritório" : label === "Redes sociais" ? "Social Media" : label;
}

export function panelDockHrefs(mode: PanelMode) {
  return mode === "admin" ? ["/admin", "/admin/clientes", "/admin/whatsapp/atendimento", "/admin/infrastructure"] : ["/dashboard", "/dashboard/atendimento", "/dashboard/links", "/dashboard/whatsapp"];
}

export type AttendanceChannelIcon = "whatsapp" | "whatsapp-official" | "meta-direct" | "visitors" | "settings" | "automations" | "performance";
export type PanelContextLink = { href: string; label: string; icon?: AttendanceChannelIcon };
/** Attendance channels live as tabs inside Atendimento; the first one is the sidebar entry. */
/** ConnectyHub is a client of its own platform: the head office gets the same channels, at its own routes. */
export function attendanceChannels(mode: PanelMode): PanelContextLink[] {
  const channels: PanelContextLink[] = [
    { href: "/dashboard/atendimento", label: "WhatsApp, Direct e Messenger", icon: "whatsapp" },
    { href: "/dashboard/chat-meta", label: "WhatsApp oficial", icon: "whatsapp-official" },
    { href: "/dashboard/atendimento/visitantes", label: "Visitantes da loja", icon: "visitors" },
    { href: "/dashboard/whatsapp-business", label: "WhatsApp Business", icon: "settings" },
    { href: "/dashboard/atendimento/grupos", label: "Grupos, canais e Status", icon: "automations" },
    { href: "/dashboard/atendimento/desempenho", label: "Desempenho", icon: "performance" },
  ];
  return mode === "admin" ? channels.map(channel => ({ ...channel, href: operationHref(channel.href) })) : channels;
}
/** Account pages open from Minha conta (identity menu, credits chip) and its tabs, not the sidebar. */
export const clientAccountTabs: PanelContextLink[] = [
  { href: "/dashboard/minha-conta", label: "Minha conta" },
  { href: "/dashboard/planos", label: "Plano e faturas" },
  { href: "/dashboard/creditos", label: "Saldo e consumo" },
];
/** Visitas (Analytics), Busca orgânica e a Central Google são abas de um item só no menu: "Site e buscas". */
export const clientSiteTabs: PanelContextLink[] = [
  { href: "/dashboard/analytics", label: "Visitas do site" },
  { href: "/dashboard/seo", label: "Busca orgânica" },
  { href: "/dashboard/google", label: "Central Google" },
];
/** Admin pages kept reachable (search, Início cards, direct links) but out of the sidebar. */
export const adminSidebarHidden = ["/admin", "/admin/agentes", "/dashboard/meus-produtos", "/admin/ceo", "/admin/inteligencia", "/admin/conteudo", "/admin/aprovacoes", "/admin/setores", "/admin/meta", "/admin/meta/social", "/admin/google", "/admin/seo", "/admin/presenca-ias", ...clientAccountTabs.map(t => operationHref(t.href))];
/** Social areas live as tabs inside Publicações; the first one is the sidebar entry. */
export function socialAreaHrefs(mode: PanelMode) {
  const base = mode === "admin" ? "/admin/redes-sociais" : "/dashboard/redes-sociais";
  return ["desempenho", "publicacoes", "calendario", "biblioteca", "contas"].map(area => `${base}/${area}`);
}
/** Sidebar shows one Atendimento and one Redes sociais entry; the other areas stay reachable by tabs and by search. */
export function sidebarNavigation<T extends { href: string }>(sections: { label: string; items: T[] }[], mode: PanelMode) {
  const [primary, ...secondary] = attendanceChannels(mode).map(c => c.href);
  // Admin: Início already summarizes executive view and approvals; sectors are created with internal agents.
  const hidden = new Set<string>(mode === "client" ? [...clientAccountTabs.map(t => t.href), "/dashboard/seo", "/dashboard/google"] : adminSidebarHidden);
  hidden.add(`/${mode === "admin" ? "admin" : "dashboard"}/meta/atendimento`);
  if (sections.some(s => s.items.some(i => i.href === primary))) secondary.forEach(h => hidden.add(h));
  const social = socialAreaHrefs(mode), socialEntry = social.find(h => sections.some(s => s.items.some(i => i.href === h)));
  if (socialEntry) social.filter(h => h !== socialEntry).forEach(h => hidden.add(h));
  return sections.map(s => ({ ...s, items: s.items.filter(i => !hidden.has(i.href)) })).filter(s => s.items.length);
}
/** The sidebar entry to highlight: any attendance channel highlights Atendimento. */
export function sidebarActiveHref(active: string, mode: PanelMode) {
  if (mode === "admin" && active === "/admin/redes-sociais/contas") return "/admin/conexoes";
  const social = socialAreaHrefs(mode);
  if (social.includes(active)) return social[0];
  if (mode === "client" && ["/dashboard/seo", "/dashboard/google"].includes(active)) return "/dashboard/analytics";
  if (mode === "admin" && active === "/admin/meta/social") return "/admin/conexoes";
  if (mode === "admin" && ["/admin/seo", "/admin/google", "/admin/presenca-ias"].includes(active)) return "/admin/analytics";
  if (mode === "admin" && active === "/admin/operacao/loja-editor") return "/admin/operacao/loja";
  const channels = attendanceChannels(mode).map(c => c.href);
  // Exact match only: /admin/meta/publicacoes is not an attendance channel.
  return channels.includes(active) || active === (mode === "admin" ? "/admin/meta/atendimento" : "/dashboard/meta/atendimento") ? channels[0] : active;
}

export function panelContextLinks(active: string, mode: PanelMode): { label: string; items: PanelContextLink[] } | null {
  const channels=attendanceChannels(mode);
  if (mode === "admin") {
    for (const [label, tabs] of [["Minha conta", clientAccountTabs], ["Site e buscas", clientSiteTabs]] as const) {
      const items: PanelContextLink[] = tabs.map(t => ({ ...t, href: operationHref(t.href) }));
      if (tabs === clientSiteTabs) items.push({ href: "/admin/presenca-ias", label: "Presença nas IAs" });
      if (items.some(link => link.href === active)) return {label, items};
    }
  }
  if(channels.some(x=>x.href===active))return {label:"Canais de atendimento",items:channels};
  if(mode==="client"&&clientAccountTabs.some(x=>x.href===active))return {label:"Minha conta",items:clientAccountTabs};
  if(mode==="client"&&clientSiteTabs.some(x=>x.href===active))return {label:"Site e buscas",items:clientSiteTabs};
  if(mode==="admin"&&["/admin/financeiro","/admin/planos"].includes(active))return {label:"Financeiro",items:[{href:"/admin/financeiro",label:"Visão geral"},{href:"/admin/planos",label:"Planos"},{href:"/admin/operacao/automacoes#financeiro",label:"Cobrança e renovação"}]};
  return null;
}
