-- Seed the WhatsApp attendant role already loaded by the runtime. Preserve drafts and overrides.
with templates(activity_id,service,alternative,owner_label,instruction) as (values
  ('generic_sales', 'Atendimento', 'Reunião', 'Responsável', 'Confirme o objetivo da conversa e a forma de atendimento.'),
  ('pizzaria_delivery', 'Reserva de mesa', 'Reserva para evento', 'Mesa', 'Pergunte a data, o horário e quantas pessoas vêm. Mantenha os pedidos de delivery separados das reservas.'),
  ('restaurante_lanchonete', 'Reserva de mesa', 'Reserva para evento', 'Mesa', 'Confira o tamanho do grupo e a disponibilidade no almoço ou jantar.'),
  ('farmacia', 'Atendimento farmacêutico', 'Orientação presencial', 'Farmacêutico', 'Confirme o serviço oferecido e o profissional disponível. Não peça dados de saúde na agenda.'),
  ('moda_varejo', 'Prova de roupas', 'Consultoria de estilo', 'Consultor', 'Confirme a loja e o tipo de prova. Mantenha as compras no catálogo.'),
  ('estetica_clinica', 'Avaliação estética', 'Sessão de retorno', 'Especialista', 'Confirme o profissional e a sala antes de oferecer o horário.'),
  ('barbearia_salao', 'Corte de cabelo', 'Barba', 'Profissional', 'Pergunte o serviço e a preferência de profissional. Serviços diferentes ocupam a mesma pessoa.'),
  ('academia_suplementos', 'Aula experimental', 'Avaliação física', 'Instrutor', 'Diferencie aula coletiva de avaliação individual e confira as vagas da turma.'),
  ('servicos_locais', 'Visita técnica', 'Instalação', 'Equipe', 'Confira a região atendida e reserve tempo para o deslocamento.'),
  ('educacao_cursos', 'Aula experimental', 'Reunião de matrícula', 'Professor', 'Identifique curso, turma, unidade e modalidade.'),
  ('imobiliaria', 'Visita ao imóvel', 'Reunião na imobiliária', 'Corretor', 'Identifique o imóvel e confira a liberação das chaves e o horário do corretor antes de confirmar.'),
  ('autopecas', 'Conferência de peça', 'Atendimento no balcão', 'Atendente', 'Identifique o veículo e a unidade. A venda continua no catálogo.'),
  ('ecommerce', 'Demonstração online', 'Atendimento pós-venda', 'Atendente', 'Confirme o produto ou pedido e o canal da conversa.'),
  ('corretor_imoveis', 'Visita ao imóvel', 'Apresentação online', 'Corretor', 'Confirme o imóvel e o acesso. Considere o tempo de deslocamento entre visitas.'),
  ('advogado', 'Consulta inicial', 'Reunião de acompanhamento', 'Advogado', 'Confirme a modalidade da consulta. Peça apenas os dados necessários para agendar.'),
  ('escritorio_advocacia', 'Triagem jurídica', 'Reunião com advogado', 'Advogado', 'Pergunte a área jurídica e a modalidade. Encaminhe ao profissional responsável sem pedir detalhes sensíveis.'),
  ('contador', 'Consulta contábil', 'Revisão de documentos', 'Contador', 'Identifique o assunto e confirme se será presencial ou online.'),
  ('escritorio_contabilidade', 'Triagem contábil', 'Reunião fiscal', 'Contador', 'Direcione pelo assunto e diferencie atendimento a pessoa física e empresa.'),
  ('dentista', 'Avaliação odontológica', 'Retorno', 'Dentista', 'Diferencie primeira avaliação e retorno. Encaminhe urgências à equipe.'),
  ('clinica_odontologica', 'Avaliação odontológica', 'Retorno', 'Dentista', 'Confira especialidade, dentista e consultório. Encaminhe urgências à equipe.'),
  ('esteticista', 'Avaliação estética', 'Sessão', 'Esteticista', 'Identifique o serviço e preveja tempo para preparar o espaço.'),
  ('personal_trainer', 'Treino individual', 'Avaliação física', 'Personal trainer', 'Combine o local e confirme se o treino é individual.'),
  ('professor_particular', 'Aula particular', 'Aula experimental', 'Professor', 'Confirme matéria, nível e formato da aula.'),
  ('arquiteto', 'Reunião de projeto', 'Visita técnica', 'Arquiteto', 'Identifique o projeto e confirme se haverá deslocamento.'),
  ('escritorio_arquitetura', 'Reunião inicial', 'Visita à obra', 'Arquiteto', 'Defina o responsável pelo projeto e o local da reunião.'),
  ('eletricista', 'Visita técnica', 'Orçamento presencial', 'Eletricista', 'Verifique bairro e tempo de deslocamento. Encaminhe situações de risco.'),
  ('encanador', 'Visita técnica', 'Reparo programado', 'Encanador', 'Confirme região e urgência antes de oferecer uma visita.'),
  ('tecnico_ar_condicionado', 'Manutenção', 'Instalação', 'Técnico', 'Pergunte o tipo e a quantidade de equipamentos e confirme o endereço.'),
  ('corretor_seguros', 'Reunião de cotação', 'Revisão de apólice', 'Corretor', 'Pergunte o tipo de seguro e o canal preferido.'),
  ('corretora_seguros', 'Triagem de seguros', 'Reunião de renovação', 'Corretor', 'Encaminhe pelo tipo de seguro e confirme o especialista disponível.'),
  ('loja_suplementos', 'Atendimento na loja', 'Apresentação de produtos', 'Atendente', 'Confira a unidade e o motivo da visita. Mantenha a compra separada.'),
  ('oficina_mecanica', 'Diagnóstico na oficina', 'Recepção do veículo', 'Mecânico', 'Confirme veículo e serviço. Diferencie o horário de entrada do prazo de entrega.'),
  ('revenda_veiculos', 'Test-drive', 'Visita à loja', 'Vendedor', 'Confirme o veículo, a unidade e a disponibilidade do vendedor.'),
  ('empresa_eletrica', 'Vistoria elétrica', 'Instalação', 'Equipe', 'Direcione pela região e pelo tipo de instalação. Reserve tempo para o trajeto.'),
  ('empresa_hidraulica', 'Visita hidráulica', 'Manutenção', 'Equipe', 'Confira a região e encaminhe emergências à equipe.'),
  ('empresa_climatizacao', 'Vistoria de climatização', 'Manutenção', 'Equipe', 'Pergunte a quantidade de equipamentos e confira o trajeto.'),
  ('barbeiro', 'Corte de cabelo', 'Barba', 'Barbeiro', 'Diferencie corte, barba e combinação. Ajuste a duração ao serviço.'),
  ('mecanico', 'Avaliação do veículo', 'Manutenção', 'Mecânico', 'Confirme o veículo e diferencie avaliação de execução do reparo.'),
  ('psicologo', 'Primeira sessão', 'Sessão de acompanhamento', 'Psicólogo', 'Combine o formato e o horário sem coletar relatos clínicos na agenda.'),
  ('clinica_psicologia', 'Acolhimento inicial', 'Sessão de acompanhamento', 'Psicólogo', 'Confirme profissional, modalidade e sala. Preserve a privacidade.'),
  ('nutricionista', 'Consulta inicial', 'Retorno', 'Nutricionista', 'Confirme a modalidade e diferencie consulta inicial de retorno.'),
  ('fotografo', 'Ensaio fotográfico', 'Reunião de briefing', 'Fotógrafo', 'Confira data, local e tempo para montagem e deslocamento.'),
  ('agencia_marketing', 'Reunião de diagnóstico', 'Revisão de campanha', 'Consultor', 'Identifique a empresa, o objetivo e o responsável pela conta.'),
  ('empresa_software', 'Demonstração do sistema', 'Implantação assistida', 'Especialista', 'Identifique o produto e se o cliente precisa de apresentação ou suporte.')
)
insert into public.agent_school_formations as current_formation(role_id,activity_id,status,version,skills,knowledge)
select 'support',activity_id,'trained',1,
 jsonb_build_array(
   jsonb_build_object('name','Identificar o atendimento','description',instruction),
   jsonb_build_object('name','Consultar disponibilidade','description','Para agendamentos, use somente os serviços habilitados na agenda da empresa. Confira o dia, o fuso e o horário com a ferramenta antes de oferecer opções.'),
   jsonb_build_object('name','Reservar e acompanhar','description','Obtenha o nome e a escolha explícita do cliente. Confirme a reserva, remarcação ou cancelamento apenas após sucesso da ferramenta. Em conflito, consulte alternativas.')),
 'Aplique estas orientações apenas a pedidos de agendamento, quando a agenda e as ferramentas necessárias estiverem habilitadas. ' ||
 'Exemplos possíveis, nunca uma oferta automática: ' || service || ' ou ' || alternative || '. Confira a disponibilidade de ' || owner_label ||
 '. ' || instruction || ' Os serviços e horários cadastrados prevalecem. Não invente profissionais, valores, vagas ou condições. Não misture reservas com compras. Se faltar confirmação sobre local, acesso ou responsável, peça ajuda à equipe antes de gravar. Sem autorização ou com a agenda desligada, siga a regra de indisponibilidade e não ofereça horários.'
from templates
on conflict(role_id,activity_id) do update
set status=excluded.status,version=excluded.version,skills=excluded.skills,knowledge=excluded.knowledge,updated_at=now()
where current_formation.status='empty' and current_formation.version=0
 and current_formation.updated_by is null and current_formation.skills='[]'::jsonb and current_formation.knowledge='';
