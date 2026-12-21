import type { AgentActivityId } from "../whatsapp/activity-presets";

type AgendaProfile = {
  service: string;
  alternative: string;
  owner: string;
  instruction: string;
  duration: number;
};

function profile(service: string, alternative: string, owner: string, instruction: string, duration: number): AgendaProfile {
  return { service, alternative, owner, instruction, duration };
}

// Suggestions only. No calendar, availability or agent permission is created on signup.
export const agendaProfiles = {
  generic_sales: profile("Atendimento", "Reunião", "Responsável", "Confirme o objetivo da conversa e a forma de atendimento.", 60),
  pizzaria_delivery: profile("Reserva de mesa", "Reserva para evento", "Mesa", "Pergunte a data, o horário e quantas pessoas vêm. Mantenha os pedidos de delivery separados das reservas.", 90),
  restaurante_lanchonete: profile("Reserva de mesa", "Reserva para evento", "Mesa", "Confira o tamanho do grupo e a disponibilidade no almoço ou jantar.", 90),
  farmacia: profile("Atendimento farmacêutico", "Orientação presencial", "Farmacêutico", "Confirme o serviço oferecido e o profissional disponível. Não peça dados de saúde na agenda.", 30),
  moda_varejo: profile("Prova de roupas", "Consultoria de estilo", "Consultor", "Confirme a loja e o tipo de prova. Mantenha as compras no catálogo.", 30),
  estetica_clinica: profile("Avaliação estética", "Sessão de retorno", "Especialista", "Confirme o profissional e a sala antes de oferecer o horário.", 60),
  barbearia_salao: profile("Corte de cabelo", "Barba", "Profissional", "Pergunte o serviço e a preferência de profissional. Serviços diferentes ocupam a mesma pessoa.", 30),
  academia_suplementos: profile("Aula experimental", "Avaliação física", "Instrutor", "Diferencie aula coletiva de avaliação individual e confira as vagas da turma.", 30),
  servicos_locais: profile("Visita técnica", "Instalação", "Equipe", "Confira a região atendida e reserve tempo para o deslocamento.", 60),
  educacao_cursos: profile("Aula experimental", "Reunião de matrícula", "Professor", "Identifique curso, turma, unidade e modalidade.", 60),
  imobiliaria: profile("Visita ao imóvel", "Reunião na imobiliária", "Corretor", "Identifique o imóvel e confira a liberação das chaves e o horário do corretor antes de confirmar.", 60),
  autopecas: profile("Conferência de peça", "Atendimento no balcão", "Atendente", "Identifique o veículo e a unidade. A venda continua no catálogo.", 30),
  ecommerce: profile("Demonstração online", "Atendimento pós-venda", "Atendente", "Confirme o produto ou pedido e o canal da conversa.", 30),
  corretor_imoveis: profile("Visita ao imóvel", "Apresentação online", "Corretor", "Confirme o imóvel e o acesso. Considere o tempo de deslocamento entre visitas.", 60),
  advogado: profile("Consulta inicial", "Reunião de acompanhamento", "Advogado", "Confirme a modalidade da consulta. Peça apenas os dados necessários para agendar.", 60),
  escritorio_advocacia: profile("Triagem jurídica", "Reunião com advogado", "Advogado", "Pergunte a área jurídica e a modalidade. Encaminhe ao profissional responsável sem pedir detalhes sensíveis.", 30),
  contador: profile("Consulta contábil", "Revisão de documentos", "Contador", "Identifique o assunto e confirme se será presencial ou online.", 60),
  escritorio_contabilidade: profile("Triagem contábil", "Reunião fiscal", "Contador", "Direcione pelo assunto e diferencie atendimento a pessoa física e empresa.", 30),
  dentista: profile("Avaliação odontológica", "Retorno", "Dentista", "Diferencie primeira avaliação e retorno. Encaminhe urgências à equipe.", 60),
  clinica_odontologica: profile("Avaliação odontológica", "Retorno", "Dentista", "Confira especialidade, dentista e consultório. Encaminhe urgências à equipe.", 60),
  esteticista: profile("Avaliação estética", "Sessão", "Esteticista", "Identifique o serviço e preveja tempo para preparar o espaço.", 60),
  personal_trainer: profile("Treino individual", "Avaliação física", "Personal trainer", "Combine o local e confirme se o treino é individual.", 60),
  professor_particular: profile("Aula particular", "Aula experimental", "Professor", "Confirme matéria, nível e formato da aula.", 60),
  arquiteto: profile("Reunião de projeto", "Visita técnica", "Arquiteto", "Identifique o projeto e confirme se haverá deslocamento.", 60),
  escritorio_arquitetura: profile("Reunião inicial", "Visita à obra", "Arquiteto", "Defina o responsável pelo projeto e o local da reunião.", 60),
  eletricista: profile("Visita técnica", "Orçamento presencial", "Eletricista", "Verifique bairro e tempo de deslocamento. Encaminhe situações de risco.", 60),
  encanador: profile("Visita técnica", "Reparo programado", "Encanador", "Confirme região e urgência antes de oferecer uma visita.", 60),
  tecnico_ar_condicionado: profile("Manutenção", "Instalação", "Técnico", "Pergunte o tipo e a quantidade de equipamentos e confirme o endereço.", 90),
  corretor_seguros: profile("Reunião de cotação", "Revisão de apólice", "Corretor", "Pergunte o tipo de seguro e o canal preferido.", 30),
  corretora_seguros: profile("Triagem de seguros", "Reunião de renovação", "Corretor", "Encaminhe pelo tipo de seguro e confirme o especialista disponível.", 30),
  loja_suplementos: profile("Atendimento na loja", "Apresentação de produtos", "Atendente", "Confira a unidade e o motivo da visita. Mantenha a compra separada.", 30),
  oficina_mecanica: profile("Diagnóstico na oficina", "Recepção do veículo", "Mecânico", "Confirme veículo e serviço. Diferencie o horário de entrada do prazo de entrega.", 60),
  revenda_veiculos: profile("Test-drive", "Visita à loja", "Vendedor", "Confirme o veículo, a unidade e a disponibilidade do vendedor.", 30),
  empresa_eletrica: profile("Vistoria elétrica", "Instalação", "Equipe", "Direcione pela região e pelo tipo de instalação. Reserve tempo para o trajeto.", 90),
  empresa_hidraulica: profile("Visita hidráulica", "Manutenção", "Equipe", "Confira a região e encaminhe emergências à equipe.", 90),
  empresa_climatizacao: profile("Vistoria de climatização", "Manutenção", "Equipe", "Pergunte a quantidade de equipamentos e confira o trajeto.", 90),
  barbeiro: profile("Corte de cabelo", "Barba", "Barbeiro", "Diferencie corte, barba e combinação. Ajuste a duração ao serviço.", 30),
  mecanico: profile("Avaliação do veículo", "Manutenção", "Mecânico", "Confirme o veículo e diferencie avaliação de execução do reparo.", 90),
  psicologo: profile("Primeira sessão", "Sessão de acompanhamento", "Psicólogo", "Combine o formato e o horário sem coletar relatos clínicos na agenda.", 50),
  clinica_psicologia: profile("Acolhimento inicial", "Sessão de acompanhamento", "Psicólogo", "Confirme profissional, modalidade e sala. Preserve a privacidade.", 50),
  nutricionista: profile("Consulta inicial", "Retorno", "Nutricionista", "Confirme a modalidade e diferencie consulta inicial de retorno.", 60),
  fotografo: profile("Ensaio fotográfico", "Reunião de briefing", "Fotógrafo", "Confira data, local e tempo para montagem e deslocamento.", 90),
  agencia_marketing: profile("Reunião de diagnóstico", "Revisão de campanha", "Consultor", "Identifique a empresa, o objetivo e o responsável pela conta.", 60),
  empresa_software: profile("Demonstração do sistema", "Implantação assistida", "Especialista", "Identifique o produto e se o cliente precisa de apresentação ou suporte.", 60),
} satisfies Record<AgentActivityId, AgendaProfile>;

export function agendaProfile(id?: string | null) {
  return agendaProfiles[id && Object.hasOwn(agendaProfiles, id) ? id as AgentActivityId : "generic_sales"];
}
