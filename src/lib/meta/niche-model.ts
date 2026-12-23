/** "Pizzaria e delivery" → "Pizzaria"; "Outra atividade / atendimento geral" → "Outra atividade". */
export function nicheKeyword(label: string) {
  return label.split(/ e | \/ |,/)[0].trim();
}

/* ---------- Meta's public Ad Library. Opens on facebook.com; we never scrape it. ---------- */
export const libraryMedia = { all: "Todos os formatos", image: "Só imagens", video: "Só vídeos" } as const;
export const libraryPlaces = { all: "Facebook e Instagram", instagram: "Só Instagram", facebook: "Só Facebook" } as const;
export type LibraryFilters = { media?: keyof typeof libraryMedia; place?: keyof typeof libraryPlaces; exact?: boolean };
/** Active ads in Brazil with this keyword, the most seen first. */
export function adLibraryUrl(q: string, country = "BR", f: LibraryFilters = {}) {
  return `https://www.facebook.com/ads/library/?${new URLSearchParams({ active_status: "active", ad_type: "all", country, q: q.slice(0, 80), search_type: f.exact ? "keyword_exact_phrase" : "keyword_unordered",
    media_type: f.media ?? "all", ...(f.place && f.place !== "all" ? { "publisher_platforms[0]": f.place } : {}), "sort_data[mode]": "total_impressions", "sort_data[direction]": "desc" })}`;
}
/** Ad Library page of one advertiser's Page. */
export function adLibraryPageUrl(pageId: string, country = "BR") {
  if (!/^\d{3,30}$/.test(pageId)) throw Error("Página inválida.");
  return `https://www.facebook.com/ads/library/?${new URLSearchParams({ active_status: "active", ad_type: "all", country, view_all_page_id: pageId, search_type: "page", media_type: "all" })}`;
}

/* ---------- Meta interests of each activity. Meta has no interest called "Empresa de software", so we look for the subjects its customers follow.
   "Words>Name" means: search these words, accept this name. ---------- */
const subjects = {
  food: ["Pizza", "Hambúrguer", "Restaurantes", "Restaurantes de fast-food"],
  pharmacy: ["Cosméticos", "Suplementos>Vitaminas e suplementos nutricionais", "Alimentação saudável", "Bem-estar"],
  fashion: ["Roupas femininas", "Vestuário", "Acessórios de moda", "Compras na internet"],
  beauty: ["Cosméticos", "Salões de beleza", "Spas", "Beleza"],
  barber: ["Salões de beleza", "Cabeleireiro>Cuidados com o cabelo", "Penteado", "Barba"],
  fitness: ["Condicionamento físico", "Musculação", "Academia (fitness)", "Treino de força"],
  home: ["Reforma residencial", "Construção", "Decoração", "Faça você mesmo"],
  electric: ["Reforma residencial", "Engenharia elétrica", "Energia solar", "Construção"],
  plumbing: ["Encanamento", "Reforma residencial", "Construção", "Faça você mesmo"],
  cooling: ["Sistema de aquecimento, ventilação e ar-condicionado", "Eletrodomésticos", "Reforma residencial"],
  courses: ["Educação a distância>Ensino à distância", "Cursos", "Ensino médio", "Idioma inglês"],
  homes: ["Imóveis", "Propriedade de imóveis", "Hipotecas", "Imobiliária>Desenvolvimento imobiliário"],
  cars: ["Automóveis", "SUVs", "mecânico de automóveis"],
  shop: ["Compras na internet", "Comércio eletrônico", "Vestuário"],
  law: ["Advogado", "Negócios", "Pequenas e médias empresas", "Direito tributário"],
  business: ["Pequenas e médias empresas", "Empreendedorismo", "Contabilidade", "Negócios"],
  dental: ["escova de dentes", "Beleza", "Bem-estar", "Cosméticos"],
  design: ["Arquitetura", "Design de interiores", "Decoração", "Reforma residencial"],
  insurance: ["Seguros", "Seguro de vida", "Automóveis", "Imóveis"],
  mind: ["Psicologia", "Bem-estar", "Motivação"],
  nutrition: ["Alimentação saudável", "Nutrição humana", "Condicionamento físico", "Suplementos>Vitaminas e suplementos nutricionais"],
  photo: ["Fotografia", "Fotografia de casamento", "Cerimônias de casamento"],
  marketing: ["Marketing digital", "Publicidade online", "Pequenas e médias empresas", "Empreendedorismo"],
  software: ["Software", "Inteligência artificial", "Pequenas e médias empresas", "CRM>Gestão de relacionamento com o cliente", "Marketing digital"],
} as const;
const byActivity: Record<string, keyof typeof subjects> = {
  pizzaria_delivery: "food", restaurante_lanchonete: "food", farmacia: "pharmacy", moda_varejo: "fashion", estetica_clinica: "beauty", esteticista: "beauty", barbearia_salao: "barber", barbeiro: "barber",
  academia_suplementos: "fitness", personal_trainer: "fitness", loja_suplementos: "fitness", servicos_locais: "home", eletricista: "electric", empresa_eletrica: "electric", encanador: "plumbing", empresa_hidraulica: "plumbing",
  tecnico_ar_condicionado: "cooling", empresa_climatizacao: "cooling", educacao_cursos: "courses", professor_particular: "courses", imobiliaria: "homes", corretor_imoveis: "homes", autopecas: "cars", oficina_mecanica: "cars", mecanico: "cars", revenda_veiculos: "cars",
  ecommerce: "shop", advogado: "law", escritorio_advocacia: "law", contador: "business", escritorio_contabilidade: "business", dentista: "dental", clinica_odontologica: "dental", arquiteto: "design", escritorio_arquitetura: "design",
  corretor_seguros: "insurance", corretora_seguros: "insurance", psicologo: "mind", clinica_psicologia: "mind", nutricionista: "nutrition", fotografo: "photo", agencia_marketing: "marketing", empresa_software: "software",
};
/** Words people type that Meta knows by another name. */
const typedWords: [RegExp, keyof typeof subjects][] = [
  [/\b(ia|inteligencia artificial|chatbots?|robos?|automac\w*|software|sistemas?|saas|aplicativos?|crm|agentes?)\b/, "software"], [/\b(pizza\w*|hamburg\w*|lanch\w*|restaurant\w*|delivery|comida|marmit\w*|acai|doce\w*|confeit\w*)\b/, "food"],
  [/\b(farmac\w*|drogari\w*|remedio\w*)\b/, "pharmacy"], [/\b(roupas?|moda|calcad\w*|sapat\w*|bolsas?|joias?|semijoias?)\b/, "fashion"], [/\b(estetic\w*|depilac\w*|botox|sobrancelha\w*|unhas?|spa|massag\w*)\b/, "beauty"],
  [/\b(barb\w*|cabel\w*|salao)\b/, "barber"], [/\b(academ\w*|crossfit|pilates|personal|suplement\w*|whey|treino\w*)\b/, "fitness"], [/\b(eletric\w*|solar)\b/, "electric"], [/\b(encanador\w*|desentup\w*|hidraul\w*)\b/, "plumbing"],
  [/\b(ar.condicionado|climatiz\w*|refriger\w*)\b/, "cooling"], [/\b(cursos?|escolas?|aulas?|ingles|professor\w*|concurso\w*)\b/, "courses"], [/\b(imove\w*|imobili\w*|corretor de imoveis|casas?|apartament\w*|terreno\w*|lote\w*)\b/, "homes"],
  [/\b(carros?|autom\w*vel|automove\w*|veicul\w*|motos?|oficina\w*|mecanic\w*|autopec\w*|pneus?)\b/, "cars"], [/\b(loja virtual|e.?commerce|loja online)\b/, "shop"], [/\b(advoga\w*|advocacia|juridic\w*)\b/, "law"],
  [/\b(contad\w*|contab\w*|mei|consultor\w*)\b/, "business"], [/\b(dentist\w*|odonto\w*|implantes?|aparelho dental)\b/, "dental"], [/\b(arquitet\w*|interiores|moveis planejados|marcenar\w*|decorac\w*)\b/, "design"],
  [/\b(seguros?|consorcio\w*|planos? de saude)\b/, "insurance"], [/\b(psicolog\w*|terap\w*)\b/, "mind"], [/\b(nutri\w*|emagrec\w*|dieta\w*)\b/, "nutrition"], [/\b(fotograf\w*|casament\w*|filmag\w*)\b/, "photo"],
  [/\b(marketing|agencias?|trafego|social media|publicidade)\b/, "marketing"], [/\b(reforma\w*|constru\w*|pedreiro\w*|pintor\w*|manutenc\w*)\b/, "home"],
];
const plain = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** What to look for at Meta: the typed words first, then the subjects of the activity. */
export function interestSubjects(niche: string, activity?: string | null): string[] {
  const words = plain(niche), group = (activity && byActivity[activity]) || typedWords.find(([r]) => r.test(words))?.[1];
  return [...new Set([...(activity ? [] : [niche]), ...(group ? subjects[group] : [])])].slice(0, 6);
}
export const subjectQuery = (subject: string) => subject.split(">")[0];
/** Meta answers a search with loose matches ("Lei" brings "Leitura"): only accept a name that begins with the whole subject. */
export function sameSubject(subject: string, name: string) {
  const s = plain(subject.split(">").at(-1)!), n = plain(name);
  return n === s || (n.startsWith(s) && !/[a-z0-9]/.test(n[s.length]));
}
