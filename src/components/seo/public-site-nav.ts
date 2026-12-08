// Shared by the home and public pages, including their mobile menus.
export const publicSiteNavItems = [
  { href: "/#inicio", label: "Início", key: "home" },
  { href: "/#teste-turing", label: "Teste", key: "home" },
  { href: "/#ferramentas", label: "Ferramentas", key: "home" },
  { href: "/#como-funciona", label: "Como funciona", key: "home" },
  { href: "/#planos", label: "Planos", key: "home" },
  { href: "/solucoes", label: "Soluções", key: "solutions" },
  { href: "/docs/api", label: "API", key: "api" },
  { href: "/#faq", label: "FAQ", key: "home" },
] as const;

export const solutionNavItems = [
  { href: "/solucoes-personalizadas", label: "Desenvolvimento sob medida", description: "Software pensado para o seu negócio", key: "custom" },
  { href: "/solucoes/producao-de-videos", label: "Produção e edição de vídeos", description: "Sua próxima ideia, pronta para dar play", key: "video" },
  { href: "/consultas-e-pesquisa", label: "Consultas e Pesquisa", description: "Validações, dados cadastrais, pesquisa web e API", key: "intelligence" },
] as const;
