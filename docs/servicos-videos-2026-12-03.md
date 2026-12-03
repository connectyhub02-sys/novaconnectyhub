# Produção de vídeos — 03/12/2026

Implementação solicitada por Magno, com autorização expressa de publicação na VPS para testar. Base da aplicação confirmada na origem: ae5db575402d8f0ebbafb3fddd4c8205fe99e939. Checkout principal antigo e alterações de outros trabalhos preservados; implementação na branch codex/video-orders-20261203.

## Funcionamento

- Configurador em `/contratar/videos` e na seção de valores da landing existente. Mistura edições e clones, compra única ou mensal. Cadastro próprio em `/contratar/videos/conta`, validações existentes de WhatsApp e documento, senha escolhida pelo cliente. A seleção e o aceite retornam ao checkout no mesmo navegador. Pagamento em `/contratar/videos/pagamento/[subscriptionId]`, sem abrir o painel antes; aprovação confirmada direciona para `/dashboard/meus-videos`.
- Conta criada especificamente para serviços usa organização `services`, sem teste de agente, créditos ou concessão de recursos SaaS. Clientes existentes mantêm seus contratos. Menus permitem conhecer recursos; APIs continuam exigindo o plano aplicável. Produtos de vídeo são diretos da ConnectyHub, sem revenda.
- Cliente: saldo pago separado de edição e clone; pedido com materiais originais, informações do assunto/imóvel, observações e confirmação de envio. Um pedido consome uma produção, independentemente do número de anexos. Reabrir a criação retoma o rascunho existente. Ajustes no mesmo pedido não consomem outra unidade, sujeitos ao escopo comercial.
- Admin `/admin/producao-videos`: pedidos enviados, identificação do cliente, briefing, originais, início da produção, upload de prévia/final e devolução ao cliente. Rascunhos não aparecem na fila administrativa. Histórico de transições e mensagem da equipe.
- Entrega: arquivos privados, download autenticado com verificação do dono ou administrador. Até 2 GB por arquivo, 20 GB/100 anexos por pedido. Envio em blocos de 8 MB evita o limite global de 50 MB do Storage; download recompõe os bytes com suporte a Range. Retomada por seleção do mesmo arquivo na mesma sessão de navegador. Não há transcodificação do original.
- Publicação: botão na entrega cria uma cópia na biblioteca social existente e abre o estúdio com a mídia selecionada. Não publica sozinho. A autorização atual das ferramentas sociais é conferida; usuário sem acesso recebe a oferta dos planos existentes. Oferta separada de publicação ainda depende de preço e condições e não foi criada.

## Banco e cobrança

Migration `0243_video_service_orders.sql`: tabelas privadas de configuração, compras pagas, pedidos, arquivos e eventos; bucket privado `video-service`; produtos VIDEO_EDIT/VIDEO_CLONE em rascunho; planos técnicos de produto (não SaaS). Apenas service_role acessa tabelas/RPCs; toda rota confere sessão, titularidade e papel administrativo.

Saldo concedido exclusivamente após `billing_payment_fulfillments`, com unicidade por pagamento. Envios bloqueiam a compra em transação e contam os pedidos enviados; abas concorrentes não excedem o saldo. Pagamento não aprovado não concede unidades. Compras avulsas repetidas são independentes. Cancelamento impede novas renovações, preservando pedidos e saldos pagos; cobrança em processamento exige conferência, sem cancelamento cego.

Recorrência reutiliza o motor financeiro existente e snapshots de condições. Preço de cada renovação é recalculado a partir dos ciclos pagos do mesmo contrato de vídeo; contratos novos começam do primeiro desconto. Campanhas gerais e order bumps não se acumulam com essa oferta. Regras de retomada após inadimplência continuam a validar antes de ativar a venda.

## Configuração comercial pendente

A oferta nasce **desabilitada**, com condições vazias. Admin pode revisar preços, progressivo, condições e habilitar quando aprovados. Referências propostas: edição R$250 e clone R$600; mensal 5% / 10% / 15%; compra única no configurador sem desconto automático de volume. Essa última escolha e todos os termos comerciais aguardam confirmação; não foram tratados como contrato aprovado. Condições aceitas ficam vinculadas ao pagamento. Nenhuma cobrança real foi usada como teste.

Ainda decidir: publicação separada, prazo/capacidade, escopo de clone e duração de geração, revisões e extras, continuidade após interrupção, armazenamento/retirada e tratamento de créditos não usados. Nenhuma fidelização, multa, perda automática de saldo ou captação/videomaker foi incluída. Os saldos pagos são preservados enquanto não houver política aprovada em contrário.

## Verificação e limites

Testes SQL isolados: conta sem SaaS, oferta fechada, titularidade, pagamento idempotente, compras repetidas, quota de produção, entrega, renovação mista e cancelamento. Testes de intervalo HTTP, tipos/tamanho de arquivos, navegação e regressão financeira/cadastro. Interface com dados fictícios, desktop e 390 px: etapas do briefing, fila administrativa e preços mistos.

A simulação SQL na VPS foi encerrada com ROLLBACK antes da aplicação. Publicação confirmada em 03/12, 10h29 BRT, release c2c93e1a500fad26e249b597626829cf583fdd53, slot B; fallback A preservado. Estado e evidências em estado-operacional.md. Migration 0244 também aplicada para impedir cancelamento enquanto existir cobrança emitida pendente. Testes locais não comprovam pagamento real, SMS/WhatsApp, produção humana entregue ou postagem em rede social. Nenhuma mensagem ou postagem foi enviada para testar.

Esta entrega implementa contratação e operação dos serviços. Topo e VSL existentes preservados; CTA e configurador comercial integrados. O redesenho completo do portfólio aprovado em prévia continua separado: mídia de clientes e autorizações públicas não foram promovidas automaticamente a produção nesta mudança.

Verificação do Storage real: bloco de 8 MB enviado por URL assinada, bytes conferidos por hash, acesso público bloqueado e objeto de teste removido. A conferência final no domínio confirmou a nova versão, páginas públicas e bloqueios de acesso.
