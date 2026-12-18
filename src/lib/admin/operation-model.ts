// Staffing targets describe capacity, never employees or simulated activity.
export const internalDepartments = [
  { id:"management", name:"Diretoria", positions:["Max · CTO"], floor:30 },
  { id:"support", name:"Atendimento", positions:["Comercial","Suporte","Qualificação","Relacionamento"], capacity:8 },
  { id:"sales", name:"Vendas", positions:["Produtos","Contratos","Propostas","Recuperação de clientes"] },
  { id:"social", name:"Social Media", positions:["Planejamento","Criação visual","Redação","Calendário","Publicação"] },
  { id:"ads", name:"Tráfego e métricas", positions:["Meta Ads","Google Ads","SEO","Analytics","Análise orgânica","Estratégia de crescimento"] },
  { id:"automation", name:"Automações", positions:["Fluxos","Integrações","Monitoramento"] },
  { id:"tools", name:"Inteligência artificial", positions:["Imagens","Voz","Pesquisa","Modelos"] },
  { id:"engineering", name:"Desenvolvimento", positions:["Interfaces","Serviços","Banco de dados","APIs","Testes","Arquitetura"] },
  { id:"infra", name:"Infraestrutura", positions:["Servidores","Desempenho","Disponibilidade"] },
  { id:"finance", name:"Financeiro", positions:["Cobranças","Custos","Rentabilidade"] },
  { id:"quality", name:"Segurança e qualidade", positions:["Permissões","Auditoria","Qualidade"] },
  { id:"success", name:"Sucesso do cliente", positions:["Implantação","Adoção e retenção"] },
  { id:"research", name:"Pesquisa e inovação", positions:["Tecnologias","Oportunidades"] },
].map(d=>({...d, floor:d.floor ?? 29, capacity:d.capacity ?? d.positions.length}));

// A management dashboard does not substitute for the customer workflow.
// Empty destinations are explicit gaps pending operational parity.
export const operationTools: Record<string,{href:string|null; note:string}> = {
  coordination:{href:"/admin/operacao#equipe",note:"O Max interno pode consultar a equipe e preparar tarefas para revisão com permissão do dispositivo."},
  support:{href:"/admin/whatsapp/agentes",note:"Atendentes internos e respectivos canais."},
  orders:{href:"/admin/operacao/links",note:"Catálogo e pedidos da sede."},
  catalog:{href:"/admin/operacao/links",note:"Produtos da própria ConnectyHub."},
  publish:{href:"/admin/redes-sociais/publicacoes",note:"Publicações, agendamento e entregas."},
  design:{href:"/admin/criativos",note:"Editor, biblioteca e preparação da publicação."},
  results:{href:"/admin/trafego",note:"Relatórios de divulgação. A visão consolidada de vendas e atendimento está pendente."},
  meta:{href:"/admin/trafego/meta-ads",note:"Conta de anúncios da ConnectyHub."},
  google:{href:"/admin/trafego/google-ads",note:"Anúncios próprios no Google."},
  seo:{href:"/admin/seo",note:"Busca orgânica do site da ConnectyHub."},
  flows:{href:"/admin/operacao/automacoes",note:"Fluxos e regras da própria empresa."},
  tools:{href:"/admin/operacao/consultas",note:"Consultas e pesquisa com a carteira da sede."},
  audio:{href:"/admin/operacao/voz",note:"Estúdio de voz e áudio da sede."},
  growth:{href:"/admin/trafego/meta-ads",note:"Proposta de campanha com revisão e ativação separadas."},
};
export const plannedSeats = internalDepartments.reduce((total,d)=>total+d.capacity,0);
