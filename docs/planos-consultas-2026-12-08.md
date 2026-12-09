# Planos de Consultas e Pesquisa — 08/12/2026

## Decisão e implementação

Admin → Planos → Consultas e Pesquisa passa a configurar pacotes avulsos e assinaturas mensais. O titular escolheu permitir serviços selecionados por pacote. Nome, descrição, situação, preço, créditos e serviços ficam em `billing_plans` (produto `intelligence_*`); assinaturas permitem desconto no consumo elegível durante o período pago. Recargas avulsas podem oferecer mais créditos pelo preço, sem desconto de assinatura.

A aba Custos e tarifas configura créditos por serviço, custo operacional estimado e margem-alvo. Mostra custo externo configurado no fornecedor, referência de preço sugerido e pacotes que incluem o serviço. Estimativa do pacote considera o consumo integral no serviço de maior custo proporcional; não inclui impostos, taxas de pagamento nem custos fixos. Custo não informado permanece desconhecido, sem falsa margem de 100%. Nenhuma tarifa ou preço foi aumentado nesta entrega.

Site, contratação, painel, orçamento e execução carregam configuração persistida. Endpoints públicos não expõem os custos internos. Tarifas possuem versão por atualização; `maxCredits` continua protegendo execuções e lotes. Compras registram serviços, preço e modalidade aceitos; alteração concorrente exige atualizar a oferta antes de contratar. Condições v2 descrevem pacotes selecionados e referência nominal vs custo efetivo por crédito.

Permissões de compras pagas são cumulativas por organização e usam o snapshot da compra, não a edição posterior do plano. Reembolso remove a contribuição daquela compra. Compras legadas e concessões manuais preservam os nove serviços atuais. Runtime, agentes, lotes e trigger de reservas bloqueiam consumo não incluído. Descontos são calculados por serviço, evitando benefício de pacote restrito em consultas não abrangidas.

## Banco e segurança

Migrations 0263/0264: tarifas privadas com RLS, RPCs administrativas com validação de administrador e auditoria atômica, proteção de versão, snapshots de checkout e permissões por serviço. RPCs de escrita negadas a anon/authenticated; endpoint exige administrador e mesma origem. Tarifas mínimas mantêm débito positivo mesmo com desconto máximo. Pacotes novos iniciam como rascunho.

Backup privado de schema, configurações e dados comerciais: `/opt/connectyhub/app/backups/intelligence-plans-20261209T010939Z`. 0263 ensaiada com rollback e saves administrativos no PostgreSQL real antes de aplicar. 0263/0264 aplicadas e registradas. Saldo e concessão manual existentes preservados. Sem compras, cobranças, créditos ou avisos reais gerados nesta validação.

## Verificação e publicação

Validação local: TypeScript, ESLint, testes de consulta/cobrança/permissão; criação/edição, oferta desatualizada, serviços selecionados, soma de compras, reembolso, concessão manual, tarifas e isolamento de custos. Prévia CUA em desktop e 390px: novo pacote com apenas CPF, salvar, editar custo e recalcular estimativa. Dados de UI fictícios; prova de persistência real vem dos testes SQL e do ensaio com rollback, não da prévia.

Publicação da aplicação: pendente nesta revisão do documento. Preservar release corrente 99663dbe e os controles de fornecedores e vendas. Conferência autenticada do novo editor em produção e smoke da candidata serão registrados após a ativação.

Limite: não houve compra financeira real Asaas nesta tarefa. Estimativas dependem dos custos preenchidos pelo administrador e do consumo efetivo dos clientes.
