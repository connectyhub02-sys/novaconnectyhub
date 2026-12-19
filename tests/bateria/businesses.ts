/** As 33 atividades oferecidas (activity-presets.ts), cada uma como empresa fictícia com pedido já fechado. */
import type { AgentActivityId } from "@/lib/whatsapp/activity-presets";
import { activityDefaultDestination, activityDeliveryProfile } from "@/lib/whatsapp/activity-profile";

type Item = Record<string, unknown> & { id: string; title: string; price: string; tag: string; fulfillment: Record<string, unknown> };
export type Business = {
  id: AgentActivityId; orgName: string; agentName: string; archetype: string; openingRequest: string;
  catalog: Item[]; orderLines: { itemId: string; quantity: number; foodSummary?: string; foodSelection?: Record<string, unknown>; unitCents?: number }[];
  shippingCents: number; shippingMethod: string; address: string; cep: string;
  shippingSettings: Record<string, unknown>; salesCatalogSettings: Record<string, unknown> | null;
  paymentMethods: string[]; agentMetadata: Record<string, unknown>;
  /** Produtos citados nas frases de inclusão/troca (existem no catálogo). */
  addonTitle: string; secondTitle: string;
};

const item = (id: string, title: string, price: string, options: Record<string, unknown> = {}): Item => ({
  id, title, tag: `{{produto_${id}}}`, price, currency: "BRL", status: "active", salesDestination: "connectyhub_checkout",
  inventory: { status: "in_stock", allowBackorder: false }, offer: { salePrice: null }, skus: [], attributes: [],
  fulfillment: { mode: "physical" }, shipping: { profile: "default", weightGrams: 500 }, media: [], description: "", category: "",
  platformProductCode: null, ...options,
});
const service = (id: string, title: string, price: string) => item(id, title, price, { fulfillment: { mode: "digital" }, actionVersion: 1, category: "Serviços" });

const pizzaPolicy = {
  enabled: true, pricing: "highest", localOnly: true,
  sizes: [{ id: "grande", name: "Grande (8 fatias)", active: true, price: "", maxFlavors: 3, portions: 6 }],
  flavors: [
    { id: "calabresa", name: "Calabresa", active: true, prices: { grande: "62,90" }, incompatibleWith: [] },
    { id: "frango-catupiry", name: "Frango com Catupiry", active: true, prices: { grande: "66,90" }, incompatibleWith: [] },
    { id: "portuguesa", name: "Portuguesa", active: true, prices: { grande: "66,90" }, incompatibleWith: [] },
    { id: "quatro-queijos", name: "Quatro Queijos", active: true, prices: { grande: "74,90" }, incompatibleWith: [] },
  ],
  groups: [{ id: "borda", name: "Borda", min: 0, max: 1, scope: "unit", options: [
    { id: "borda-cheddar", name: "Borda de cheddar", active: true, price: "12,00", maxQuantity: 1 },
    { id: "borda-catupiry", name: "Borda de catupiry", active: true, price: "12,00", maxQuantity: 1 }] }],
};
const burgerPolicy = {
  enabled: true, pricing: "fixed", localOnly: true,
  sizes: [{ id: "padrao", name: "Padrão", active: true, price: "32,00", maxFlavors: 1, portions: 1 }],
  flavors: [{ id: "classico", name: "Clássico", active: true, prices: {}, incompatibleWith: [] }, { id: "bacon", name: "Bacon", active: true, prices: {}, incompatibleWith: [] }],
  groups: [{ id: "adicional", name: "Adicionais", min: 0, max: 3, scope: "unit", options: [
    { id: "ovo", name: "Ovo", active: true, price: "3,00", maxQuantity: 2 }, { id: "cheddar", name: "Cheddar extra", active: true, price: "4,00", maxQuantity: 2 }] }],
};

const localShipping = { configured: true, shippingEnabled: false, localPickup: true, localDeliveryEnabled: true,
  localDeliveryZones: [{ id: "centro", name: "Centro e orla", active: true, price: "5,00", districts: ["Centro"], city: "Balneário Camboriú", uf: "SC" }],
  defaultHandlingDays: 0, rules: [] };
const nationalShipping = { configured: true, shippingEnabled: true, localPickup: false, localDeliveryEnabled: false, localDeliveryZones: [], defaultHandlingDays: 1,
  rules: [{ uf: "SP", state: "São Paulo", active: true, price: "19,90", freeShippingThreshold: "299,00", minDays: 2, maxDays: 5, services: [], cepStart: null, cepEnd: null }] };
const noShipping = { configured: false, shippingEnabled: false, localPickup: false, localDeliveryEnabled: false, localDeliveryZones: [], defaultHandlingDays: 0, rules: [] };

type Spec = { org: string; agent: string; opening: string; items: Item[]; lines: Business["orderLines"]; addon: string; second: string };
const specs: Record<AgentActivityId, Spec> = {
  generic_sales: { org: "Loja Exemplo", agent: "Paula", opening: "quero o kit presente", items: [item("kit", "Kit presente", "89,90"), item("cartao", "Cartão personalizado", "9,90"), item("caixa", "Caixa decorada", "19,90")], lines: [{ itemId: "kit", quantity: 1 }], addon: "cartão personalizado", second: "caixa decorada" },
  pizzaria_delivery: { org: "Pizzaria Bella Massa", agent: "Max", opening: "quero uma grande meio calabresa meio frango com catupiry com borda de cheddar",
    items: [item("pizza", "Pizza Salgada", "62,90", { foodComposition: pizzaPolicy, category: "Pizzas" }), item("coca2l", "Coca-Cola 2L", "14,00", { category: "Bebidas" }), item("guarana", "Guaraná 2L", "12,00", { category: "Bebidas" })],
    lines: [{ itemId: "pizza", quantity: 1, unitCents: 7690, foodSummary: "1. Grande (8 fatias): 3/6 Frango com Catupiry + 3/6 Calabresa; 1x Borda de cheddar",
      foodSelection: { sizeId: "grande", flavors: [{ flavorId: "frango-catupiry", portions: 3 }, { flavorId: "calabresa", portions: 3 }], options: [{ groupId: "borda", optionId: "borda-cheddar", quantity: 1 }], note: "" } }], addon: "coca-cola 2l", second: "guaraná 2l" },
  restaurante_lanchonete: { org: "Burger do Bairro", agent: "Rafa", opening: "quero um hambúrguer bacon com ovo",
    items: [item("burger", "Hambúrguer artesanal", "32,00", { foodComposition: burgerPolicy, category: "Lanches" }), item("batata", "Batata frita", "18,00"), item("refri", "Refrigerante lata", "6,00")],
    lines: [{ itemId: "burger", quantity: 1, unitCents: 3500, foodSummary: "1. Padrão: Bacon; 1x Ovo",
      foodSelection: { sizeId: "padrao", flavors: [{ flavorId: "bacon", portions: 1 }], options: [{ groupId: "adicional", optionId: "ovo", quantity: 1 }], note: "" } }], addon: "batata frita", second: "refrigerante lata" },
  farmacia: { org: "Farmácia Vida", agent: "Lia", opening: "quero protetor solar fps 50", items: [item("protetor", "Protetor solar FPS 50", "59,90"), item("hidratante", "Hidratante corporal", "29,90"), item("vitc", "Vitamina C 30 cápsulas", "39,90")], lines: [{ itemId: "protetor", quantity: 1 }], addon: "hidratante corporal", second: "vitamina c" },
  moda_varejo: { org: "Ateliê Urbano", agent: "Bia", opening: "quero a camiseta oversize preta", items: [item("camiseta", "Camiseta oversize preta", "79,90"), item("bone", "Boné bordado", "49,90"), item("meia", "Meia cano alto", "19,90")], lines: [{ itemId: "camiseta", quantity: 1 }], addon: "boné bordado", second: "meia cano alto" },
  estetica_clinica: { org: "Clínica Bela Pele", agent: "Dra. Ana", opening: "quero o pacote de limpeza de pele", items: [service("limpeza", "Pacote 3 limpezas de pele", "390,00"), service("peeling", "Peeling de diamante", "180,00"), service("drenagem", "Drenagem linfática", "150,00")], lines: [{ itemId: "limpeza", quantity: 1 }], addon: "peeling de diamante", second: "drenagem linfática" },
  barbearia_salao: { org: "Barbearia Navalha", agent: "Léo", opening: "quero o pacote mensal de cortes", items: [service("pacote", "Pacote 4 cortes", "160,00"), service("barba", "Barba completa", "45,00"), service("hidratacao", "Hidratação capilar", "60,00")], lines: [{ itemId: "pacote", quantity: 1 }], addon: "barba completa", second: "hidratação capilar" },
  academia_suplementos: { org: "Academia Força Total", agent: "Duda", opening: "quero o plano mensal", items: [service("mensal", "Plano mensal", "119,90"), item("garrafa", "Garrafa térmica", "39,90"), service("avaliacao", "Avaliação física", "80,00")], lines: [{ itemId: "mensal", quantity: 1 }], addon: "garrafa térmica", second: "avaliação física" },
  servicos_locais: { org: "Faz Tudo Manutenções", agent: "Beto", opening: "quero a visita técnica", items: [service("visita", "Visita técnica", "120,00"), service("prateleira", "Instalação de prateleira", "90,00"), service("chuveiro", "Troca de chuveiro", "110,00")], lines: [{ itemId: "visita", quantity: 1 }], addon: "instalação de prateleira", second: "troca de chuveiro" },
  educacao_cursos: { org: "Escola Saber Digital", agent: "Nina", opening: "quero o curso de excel", items: [service("excel", "Curso Excel Completo", "297,00"), service("powerbi", "Curso Power BI", "397,00"), service("mentoria", "Mentoria individual", "250,00")], lines: [{ itemId: "excel", quantity: 1 }], addon: "mentoria individual", second: "curso power bi" },
  imobiliaria: { org: "Imobiliária Horizonte", agent: "Renata", opening: "quero pagar a taxa de reserva do apartamento", items: [service("reserva", "Taxa de reserva de imóvel", "500,00"), service("vistoria", "Vistoria", "300,00"), service("avaliacaoimovel", "Avaliação de imóvel", "450,00")], lines: [{ itemId: "reserva", quantity: 1 }], addon: "vistoria", second: "avaliação de imóvel" },
  autopecas: { org: "Auto Peças Pista", agent: "Caio", opening: "quero a pastilha de freio dianteira do gol", items: [item("pastilha", "Pastilha de freio dianteira", "129,90"), item("fluido", "Fluido de freio DOT4", "34,90"), item("palheta", "Palheta limpador", "49,90")], lines: [{ itemId: "pastilha", quantity: 1 }], addon: "fluido de freio", second: "palheta limpador" },
  ecommerce: { org: "Casa & Estilo Store", agent: "Malu", opening: "quero a luminária de mesa", items: [item("luminaria", "Luminária de mesa", "149,90"), item("vela", "Vela aromática", "39,90"), item("quadro", "Quadro decorativo", "89,90")], lines: [{ itemId: "luminaria", quantity: 1 }], addon: "vela aromática", second: "quadro decorativo" },
  corretor_imoveis: { org: "Marcos Corretor", agent: "Marcos", opening: "quero pagar a consultoria de financiamento", items: [service("consultoria", "Consultoria de financiamento", "350,00"), service("documentacao", "Assessoria de documentação", "600,00"), service("laudo", "Laudo de avaliação", "500,00")], lines: [{ itemId: "consultoria", quantity: 1 }], addon: "assessoria de documentação", second: "laudo de avaliação" },
  advogado: { org: "Dr. Paulo Advocacia", agent: "Paulo", opening: "quero agendar e pagar a consulta inicial", items: [service("consulta", "Consulta jurídica inicial", "250,00"), service("parecer", "Parecer jurídico", "800,00"), service("contrato", "Revisão de contrato", "450,00")], lines: [{ itemId: "consulta", quantity: 1 }], addon: "revisão de contrato", second: "parecer jurídico" },
  escritorio_advocacia: { org: "Lima & Rocha Advogados", agent: "Júlia", opening: "quero pagar a consulta trabalhista", items: [service("consulta", "Consulta trabalhista", "300,00"), service("calculo", "Cálculo trabalhista", "400,00"), service("notificacao", "Notificação extrajudicial", "500,00")], lines: [{ itemId: "consulta", quantity: 1 }], addon: "cálculo trabalhista", second: "notificação extrajudicial" },
  contador: { org: "Contador Rui", agent: "Rui", opening: "quero a declaração de imposto de renda", items: [service("irpf", "Declaração IRPF", "250,00"), service("mei", "Abertura de MEI", "150,00"), service("consultoriafiscal", "Consultoria fiscal", "300,00")], lines: [{ itemId: "irpf", quantity: 1 }], addon: "abertura de mei", second: "consultoria fiscal" },
  escritorio_contabilidade: { org: "Contabilidade Exata", agent: "Sônia", opening: "quero abrir minha empresa", items: [service("abertura", "Abertura de empresa", "990,00"), service("mensalidade", "Mensalidade contábil", "450,00"), service("alteracao", "Alteração contratual", "600,00")], lines: [{ itemId: "abertura", quantity: 1 }], addon: "mensalidade contábil", second: "alteração contratual" },
  dentista: { org: "Dra. Camila Odonto", agent: "Camila", opening: "quero o clareamento caseiro", items: [service("clareamento", "Clareamento caseiro", "690,00"), service("limpezadental", "Limpeza dental", "200,00"), service("avaliacaoodonto", "Avaliação odontológica", "120,00")], lines: [{ itemId: "clareamento", quantity: 1 }], addon: "limpeza dental", second: "avaliação odontológica" },
  clinica_odontologica: { org: "Clínica Sorriso Pleno", agent: "Equipe Sorriso", opening: "quero a limpeza com avaliação", items: [service("limpezadental", "Limpeza com avaliação", "220,00"), service("clareamento", "Clareamento a laser", "1200,00"), service("raiox", "Raio-X panorâmico", "90,00")], lines: [{ itemId: "limpezadental", quantity: 1 }], addon: "raio-x panorâmico", second: "clareamento a laser" },
  esteticista: { org: "Studio Glow", agent: "Fê", opening: "quero a sobrancelha com henna", items: [service("henna", "Design de sobrancelha com henna", "65,00"), service("cilios", "Extensão de cílios", "180,00"), service("depilacao", "Depilação de buço", "25,00")], lines: [{ itemId: "henna", quantity: 1 }], addon: "depilação de buço", second: "extensão de cílios" },
  personal_trainer: { org: "Personal Diego", agent: "Diego", opening: "quero o pacote de 8 aulas", items: [service("pacote8", "Pacote 8 aulas", "480,00"), service("avulsa", "Aula avulsa", "80,00"), service("plano", "Plano de treino online", "120,00")], lines: [{ itemId: "pacote8", quantity: 1 }], addon: "plano de treino online", second: "aula avulsa" },
  professor_particular: { org: "Prof. Helena Matemática", agent: "Helena", opening: "quero o pacote de 4 aulas", items: [service("pacote4", "Pacote 4 aulas de matemática", "320,00"), service("aulaavulsa", "Aula avulsa", "90,00"), service("simulado", "Simulado corrigido", "60,00")], lines: [{ itemId: "pacote4", quantity: 1 }], addon: "simulado corrigido", second: "aula avulsa" },
  arquiteto: { org: "Arq. Tiago Mendes", agent: "Tiago", opening: "quero o projeto de interiores da sala", items: [service("interiores", "Projeto de interiores - sala", "1800,00"), service("consultoriaarq", "Consultoria de 2h", "400,00"), service("render", "Render 3D extra", "250,00")], lines: [{ itemId: "interiores", quantity: 1 }], addon: "render 3d extra", second: "consultoria de 2h" },
  escritorio_arquitetura: { org: "Studio Traço Arquitetura", agent: "Equipe Traço", opening: "quero o estudo preliminar", items: [service("estudo", "Estudo preliminar", "2500,00"), service("executivo", "Projeto executivo", "6000,00"), service("acompanhamento", "Acompanhamento de obra (mês)", "1500,00")], lines: [{ itemId: "estudo", quantity: 1 }], addon: "acompanhamento de obra", second: "projeto executivo" },
  eletricista: { org: "Eletricista Jorge", agent: "Jorge", opening: "quero a instalação do chuveiro", items: [service("chuveiro", "Instalação de chuveiro", "120,00"), service("tomada", "Troca de tomada", "40,00"), service("quadro", "Revisão do quadro elétrico", "250,00")], lines: [{ itemId: "chuveiro", quantity: 1 }], addon: "troca de tomada", second: "revisão do quadro elétrico" },
  encanador: { org: "Hidráulica Já", agent: "Sérgio", opening: "quero o conserto do vazamento", items: [service("vazamento", "Conserto de vazamento", "150,00"), service("desentupimento", "Desentupimento de pia", "120,00"), service("caixa", "Limpeza de caixa d'água", "250,00")], lines: [{ itemId: "vazamento", quantity: 1 }], addon: "desentupimento de pia", second: "limpeza de caixa d'água" },
  tecnico_ar_condicionado: { org: "Clima Frio Ar-Condicionado", agent: "Wagner", opening: "quero a limpeza do split", items: [service("limpezasplit", "Limpeza de split", "180,00"), service("instalacao", "Instalação de split", "450,00"), service("gas", "Recarga de gás", "300,00")], lines: [{ itemId: "limpezasplit", quantity: 1 }], addon: "recarga de gás", second: "instalação de split" },
  corretor_seguros: { org: "Corretor André Seguros", agent: "André", opening: "quero pagar a vistoria do seguro", items: [service("vistoriaseg", "Vistoria prévia", "150,00"), service("analise", "Análise de apólice", "200,00"), service("cotacao", "Cotação premium", "100,00")], lines: [{ itemId: "vistoriaseg", quantity: 1 }], addon: "análise de apólice", second: "cotação premium" },
  corretora_seguros: { org: "Protege Corretora", agent: "Equipe Protege", opening: "quero a análise da minha apólice", items: [service("analise", "Análise de apólice", "200,00"), service("vistoriaseg", "Vistoria prévia", "150,00"), service("consultoriaseg", "Consultoria de riscos", "500,00")], lines: [{ itemId: "analise", quantity: 1 }], addon: "vistoria prévia", second: "consultoria de riscos" },
  loja_suplementos: { org: "Suple Max", agent: "Gui", opening: "quero o whey 900g baunilha", items: [item("whey", "Whey Protein 900g", "149,90"), item("creatina", "Creatina 300g", "99,90"), item("coqueteleira", "Coqueteleira", "29,90")], lines: [{ itemId: "whey", quantity: 1 }], addon: "creatina", second: "coqueteleira" },
  oficina_mecanica: { org: "Oficina Motor Bom", agent: "Zé", opening: "quero a revisão completa", items: [service("revisao", "Revisão completa", "390,00"), service("oleo", "Troca de óleo", "180,00"), service("alinhamento", "Alinhamento e balanceamento", "120,00")], lines: [{ itemId: "revisao", quantity: 1 }], addon: "troca de óleo", second: "alinhamento e balanceamento" },
  revenda_veiculos: { org: "Auto Premium Veículos", agent: "Fábio", opening: "quero pagar o sinal do carro", items: [service("sinal", "Sinal de reserva do veículo", "1000,00"), service("laudocautelar", "Laudo cautelar", "350,00"), service("despachante", "Serviço de despachante", "600,00")], lines: [{ itemId: "sinal", quantity: 1 }], addon: "laudo cautelar", second: "serviço de despachante" },
  empresa_eletrica: { org: "Volt Instalações", agent: "Equipe Volt", opening: "quero a revisão do quadro do condomínio", items: [service("quadro", "Revisão de quadro de distribuição", "480,00"), service("laudo", "Laudo elétrico", "900,00"), service("manutencao", "Manutenção mensal", "650,00")], lines: [{ itemId: "quadro", quantity: 1 }], addon: "laudo elétrico", second: "manutenção mensal" },
  empresa_hidraulica: { org: "Desentupidora Rápida", agent: "Equipe Rápida", opening: "quero o desentupimento da pia", items: [service("pia", "Desentupimento de pia", "150,00"), service("caca", "Caça-vazamento", "350,00"), service("caixa", "Limpeza de caixa d'água", "280,00")], lines: [{ itemId: "pia", quantity: 1 }], addon: "limpeza de caixa d'água", second: "caça-vazamento" },
  empresa_climatizacao: { org: "Polar Climatização", agent: "Equipe Polar", opening: "quero a higienização de dois splits", items: [service("higienizacao", "Higienização de split", "190,00"), service("instalacao", "Instalação de split", "550,00"), service("pmoc", "Contrato PMOC", "800,00")], lines: [{ itemId: "higienizacao", quantity: 2 }], addon: "instalação de split", second: "contrato PMOC" },
  barbeiro: { org: "Barbeiro Tiago", agent: "Tiago", opening: "quero corte e barba", items: [service("corte", "Corte", "45,00"), service("barba", "Barba", "35,00"), service("sobrancelha", "Sobrancelha", "15,00")], lines: [{ itemId: "corte", quantity: 1 }], addon: "sobrancelha", second: "barba" },
  mecanico: { org: "Mecânico Paulo", agent: "Paulo", opening: "quero a troca de óleo", items: [service("oleo", "Troca de óleo", "180,00"), service("freio", "Revisão de freios", "250,00"), service("diagnostico", "Diagnóstico", "120,00")], lines: [{ itemId: "oleo", quantity: 1 }], addon: "revisão de freios", second: "diagnóstico" },
  psicologo: { org: "Psicóloga Marina", agent: "Marina", opening: "quero agendar a primeira sessão online", items: [service("sessao", "Sessão de psicoterapia", "180,00"), service("pacote", "Pacote 4 sessões", "640,00"), service("casal", "Sessão de casal", "250,00")], lines: [{ itemId: "sessao", quantity: 1 }], addon: "pacote 4 sessões", second: "sessão de casal" },
  clinica_psicologia: { org: "Clínica Mente Leve", agent: "Recepção Mente Leve", opening: "quero agendar terapia para adolescente", items: [service("sessao", "Sessão individual", "200,00"), service("avaliacao", "Avaliação psicológica", "1200,00"), service("casal", "Terapia de casal", "260,00")], lines: [{ itemId: "sessao", quantity: 1 }], addon: "avaliação psicológica", second: "terapia de casal" },
  nutricionista: { org: "Nutri Carla", agent: "Carla", opening: "quero a consulta de reeducação alimentar", items: [service("consulta", "Consulta nutricional", "250,00"), service("retorno", "Retorno", "150,00"), service("bio", "Bioimpedância", "80,00")], lines: [{ itemId: "consulta", quantity: 1 }], addon: "bioimpedância", second: "retorno" },
  fotografo: { org: "Lucas Fotografia", agent: "Lucas", opening: "quero o ensaio gestante", items: [service("gestante", "Ensaio gestante", "750,00"), service("familia", "Ensaio de família", "650,00"), service("album", "Álbum impresso", "400,00")], lines: [{ itemId: "gestante", quantity: 1 }], addon: "álbum impresso", second: "ensaio de família" },
  agencia_marketing: { org: "Agência Impulso", agent: "Equipe Impulso", opening: "quero a gestão de tráfego", items: [service("trafego", "Gestão de tráfego", "1500,00"), service("social", "Gestão de redes sociais", "1200,00"), service("site", "Site institucional", "3500,00")], lines: [{ itemId: "trafego", quantity: 1 }], addon: "gestão de redes sociais", second: "site institucional" },
  empresa_software: { org: "Sistema Nuvem", agent: "Equipe Nuvem", opening: "quero o plano profissional", items: [service("pro", "Plano Profissional", "247,00"), service("implantacao", "Implantação assistida", "500,00"), service("usuario", "Usuário adicional", "49,00")], lines: [{ itemId: "pro", quantity: 1 }], addon: "implantação assistida", second: "usuário adicional" },
};

export const businesses: Business[] = (Object.entries(specs) as [AgentActivityId, Spec][]).map(([id, spec]) => {
  const profile = activityDeliveryProfile(id);
  const food = spec.items.some(candidate => candidate.foodComposition);
  const shipping = profile === "regiao" ? localShipping : profile === "brasil" ? nationalShipping : noShipping;
  const shippingCents = profile === "regiao" ? 500 : profile === "brasil" ? 1990 : 0;
  return {
    id, orgName: spec.org, agentName: spec.agent, openingRequest: spec.opening, catalog: spec.items, orderLines: spec.lines,
    archetype: food ? "alimentacao_montagem" : profile === "regiao" ? "varejo_local" : profile === "brasil" ? "varejo_nacional"
      : activityDefaultDestination(id) === "appointment" ? "servico_profissional_pago" : "varejo_geral",
    shippingCents, shippingMethod: profile === "regiao" ? "Entrega local - Centro e orla" : profile === "brasil" ? "Frete Brasil" : "Sem entrega",
    address: profile === "brasil" ? "Rua Augusta, 1200, Consolação, São Paulo - SP" : "Rua 1131, 61, Centro, Balneário Camboriú - SC",
    cep: profile === "brasil" ? "01304001" : "88330786",
    shippingSettings: shipping, salesCatalogSettings: food ? { businessType: "food" } : null,
    paymentMethods: ["pix", "credit_card", "boleto"],
    agentMetadata: { prompt_builder_config: { templateId: id } },
    addonTitle: spec.addon, secondTitle: spec.second,
  };
});
