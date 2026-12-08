# Consultas e Pesquisa — lançamento comercial, 08/12/2026

## Avisos de Créditos de Consulta — correção de 08/12/2026

Concessões administrativas não estavam criando aviso de WhatsApp. Migration 0262 registra a intenção em `account_billing_notice_outbox` na mesma transação do lançamento positivo no ledger: concessão manual usa `consultation_credits_granted`; compra aprovada usa a chave canônica `billing:payment:<payment>:payment_approved`, compartilhada com checkout/webhook/conciliação. Repetição não concede novamente nem cria um segundo aviso. Falha de registro da intenção desfaz a transação; falha posterior no envio usa a fila e a política central de recuperação.

O processamento existente a cada cinco minutos encaminha a intenção para o mesmo remetente, preferências, opt-out, registro de entrega e arquivo do lead dos avisos de conta. Compras normalmente continuam sendo avisadas pelo próprio processamento do pagamento; a fila durável cobre interrupções entre crédito e notificação. A mensagem informa quantidade, saldo de consulta após a liberação, separação da carteira de IA e acesso ao painel de Consultas. Não revela o motivo interno da concessão. Aprovação sem lançamento de consulta confirmado não anuncia saldo liberado; compra estornada antes de processar a intenção não dispara aprovação atrasada.

Testes locais: 70 testes selecionados (SQL real em PGlite, outbox, cópia, idempotência, preferências e voz), TypeScript sem erros e ESLint sem erros; warning preexistente de `addMonths` no módulo de billing. Migration ensaiada no banco real com rollback e aplicada após publicar `e0c9448c`. Smokes candidata e domínio passaram. Aviso da concessão real relatada pelo titular recuperado pelo ciclo automático: enviado uma vez às 18:00:13 Brasília, com aceitação HTTP 200 do provedor, vínculo ao lead/conversa e arquivo da mensagem confirmados. Saldos preservados. Compra real Asaas continua sem homologação nesta entrega; detalhes de publicação no estado operacional.

Em eventual rollback para código anterior à 0262, preservar as intenções e suspender seu processamento até um consumidor compatível; o leitor antigo não reconhece concessões de consulta. Não remover lançamentos, saldos ou históricos para desfazer a publicação.

## Complemento publicado: saldos, concessões e instruções dos agentes

Release `0a75654c5cb1fc6a0c97dcf9e7987aa7df8a62b7` publicada em a/3130; anterior `019bc1df1bb6aad1f47d7b6b27cfa305da400fd1` preservada em b/3131. Migration 0261 aplicada com permissões verificadas e auditoria transacional. Cabeçalho mostra Créditos de IA e Créditos de Consulta separadamente, incluindo saldo zero; clicar em consultas abre os pacotes. Admin → Clientes → Controle → Enviar créditos de consulta recebe quantidade e motivo, com botão Confirmar ação azul. A concessão não altera IA, assinatura ou agentes; preserva suspensão e condições existentes. Repetição da mesma operação não duplica crédito ou auditoria.

Cliente habilita em Agentes → seleciona agente → Qualificação → Verificações automáticas: adiciona serviço, define finalidade/momento/limites, marca Habilitar verificações neste agente e salva verificações. Guia na própria tela distingue consulta cadastral e validação de formato.

29 testes, TypeScript, ESLint dos alterados, build real/160 páginas e smokes candidata/público passaram. Interface autenticada administrativa e cliente conferida em produção no acesso assistido do Ivan: saldos separados, consultas zero, botão azul e nove serviços no agente. Acesso assistido encerrado ao concluir. Nenhum saldo de cliente ou configuração de agente alterado; formulário exercitado com envio simulado somente na prévia local, removida antes da publicação. Pagamento real Asaas e concessão real para cliente continuam fora desta homologação.

## Escopo autorizado

O titular pediu concluir e liberar o produto no site, nos painéis e nos agentes, com compra de créditos. Essa decisão substitui a pausa comercial anterior. BigDataCorp fica fora da oferta. SerpApi usa somente a franquia gratuita existente; não foi adquirido plano, cadastrado cartão nem autorizada reposição automática.

## Implementação desta entrega

- Página comercial redesenhada, planos e preços, condições do serviço, cadastro independente e contratação existente preservados.
- Documentação pública dedicada em `/docs/api/consultas`, com destaque em `/docs/api`, OpenAPI e mesma referência no painel.
- Catálogo reflete habilitação e credenciais, sem vender datasets BigDataCorp não disponíveis. Painel e agentes só oferecem execução dos serviços disponíveis.
- Créditos separados de IA/voz, pacote avulso R$29/2.900 créditos e planos mensais R$99/9.900, R$299/29.900, R$999/99.900; descontos elegíveis de 5% e 10% nos dois últimos. Uma unidade equivale a R$0,01. Sem cobrança por assentos.
- Agentes mantêm adesão opcional, limites por lead/dia e consulta com saldo; a compra pode começar na configuração do agente e retorna à mesma tela. Não ativa agentes nem consulta contatos antigos.
- CNPJ e CEP podem reutilizar resposta criptografada por organização por até 24h, com data da fonte e tarifa explícitas. Validações de CPF/CNPJ/telefone/e-mail/CEP são verificações de formato, sem prova de titularidade ou renda.
- Listas continuam restritas às validações locais. Fontes públicas e busca web não são executadas em lote.
- Migration 0260 prepara cache privado e limites horários/mensais do fornecedor. Não ativa vendas por si só.
- SerpApi: chave extraída do navegador com autorização e salva criptografada no cofre em produção. Plano observado Free Plan (250 buscas/mês). Consulta real do adaptador em 08/12 às 17:40:43 UTC retornou um resultado e uma chamada. Limites de lançamento previstos: 40/hora e 240/mês, além da conferência da franquia real antes de cada busca. Sem recarga automática.

## Evidências e limites antes do deploy

49 testes em 8 arquivos passaram: SQL real em PGlite, pagamento idempotente, carteira isolada, API autenticada, consulta/replay/cache, falha sem cobrança, isolamento entre organizações, agente e lote. TypeScript sem erros. UI real conferida localmente em desktop e celular, com fixtures somente para dados/checkout; pacote selecionado preservado no cadastro. A rota temporária de conferência foi removida.

Esses testes não constituem uma cobrança real no Asaas nem homologação de conversa real com lead. Nenhuma mensagem a cliente ou pagamento foi executado para testar. O acesso administrativo de produção não foi simulado usando permissões do cliente. Publicação, migration e flags devem ser registradas abaixo após verificação.

## Migração e credenciais verificadas

Migration 0260 ensaiada em transação com rollback e aplicada atomicamente com registro no histórico. Cache com RLS, acesso direto de authenticated recusado e service_role autorizado; RPC de fornecedor continua indisponível ao cliente. Backup privado de schema, políticas, planos e configuração: `/opt/connectyhub/app/backups/intelligence-launch-20261208T174304Z`.

Chave SerpApi armazenada exclusivamente criptografada no cofre. A leitura de conta confirmou Free Plan/250 buscas mensais antes da chamada real. O teste usou o adaptador desta revisão e a descriptografia real no container ativo; a camada de consulta ao cofre foi adaptada a REST nativo porque o container standalone não expõe o pacote Supabase para scripts externos. Esse ensaio valida transporte, credencial e resposta do fornecedor, não uma requisição HTTP autenticada do produto.

Além dos 49 testes do módulo, 30 testes de regressão de checkout, referência e feedback de pagamento passaram. ESLint dos arquivos alterados e `git diff --check` passaram.

## Publicação e ativação verificadas

Release `019bc1df1bb6aad1f47d7b6b27cfa305da400fd1`, slot b/3131, publicada por release.sh após build e smoke da candidata. Fallback a/3130 `3fd2698404683c257b785b866260a91d4ff7ba47`. Build/TypeScript/160 páginas passaram. Uma compilação intermediária anterior foi cancelada para incluir o ajuste que permite pausar fornecedor já habilitado; ela não foi publicada.

Quatro planos ativos, SerpApi habilitada com custo zero/40 por hora/240 por mês, BigDataCorp desligada, auto_replenish=false em todos. Flags em build/runtime: comercial=true, external_calls=true, free_providers=true, supplier_activation_allowed=false. Saldo real SerpApi 249 após uma busca de teste; conta permanece Free Plan. O administrador pode pausar fornecedor ativo sem permissão para ativar fornecedores pagos.

Smokes HTTPS públicos passaram para produto/funil/conta/documentação/OpenAPI, 20 assets, autenticação da API e Inngest (71 funções, registro com sucesso sem mudança de cadastro). Catálogo retorna nove serviços executáveis, sem BigDataCorp. API recusa consulta/orçamento/lote sem chave; rotas temporárias de revisão retornam 404. CNPJ e CEP reais conferidos no container candidato às 18:01:32 UTC, sem débito de cliente. A execução SerpApi não foi repetida no deploy: conta/chave/franquia foram revalidadas sem nova busca.

Conferência visual em produção usando sessão de cliente existente: Consultas e Pesquisa no menu, quatro pacotes disponíveis, crédito separado de IA, termos/renovação explícitos, guia público acessível pelo índice das APIs e página comercial com preços e SerpApi disponível. Nenhum termo foi aceito em nome do cliente, pagamento iniciado, chave criada ou verificação de agente salva nessa conferência. Admin autenticado não foi conferido nessa sessão de cliente.

Operação: os limites globais do fornecedor são adicionais aos tetos de chave/organização/lead. SerpApi depende da franquia gratuita compartilhada; ampliar exige avaliar/cadastrar um plano e atualizar custo/tetos de forma explícita. Não há recompra automática. Falha conhecida antes da consulta libera a reserva; conclusão incerta exige conciliação administrativa e não deve ser repetida com chave nova. Para interromper vendas, desligar flag comercial e colocar somente os quatro planos intelligence em draft; para parar uma fonte, desabilitar sua política. Não excluir carteira, ledger, cache/tabelas ou histórico como rollback.

A única validação financeira externa que permanece para uma compra piloto é pagamento real/retorno do Asaas e concessão de saldo com evento real. Nenhum dado de pagamento ou identidade de cliente foi criado para simular essa etapa. Teste local de pagamento repetido/estorno e SQL não substitui essa evidência externa.
