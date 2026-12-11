# Threads e Google — continuidade em 11/12/2026

## Escopo e resultado

Titular pediu conferir respostas e concluir o possível para clientes. Conferência ao vivo em 11/12 aproximadamente 14:16–14:23 BRT. Nenhuma nova aprovação externa constatada e nenhuma flag global de conexão habilitada nesta rodada. Produção permaneceu em `4f65d129fad2993ce28ab1408648d71de6d0e6cc`.

## Threads

No app Meta `1002348522666389`, `threads_basic`, `threads_content_publish` e `threads_manage_insights` continuam Ready for testing; chamadas 85/3/24. A opção **Add to App Review** de publicação permanece desabilitada. App Review continua **Review in progress**, com novos pedidos `read_insights` e `instagram_manage_insights`; Threads não consta submetido.

A orientação anterior do assistente oficial Meta foi aguardar o encerramento da revisão ativa. Ela continua sendo orientação de IA, não uma confirmação humana. Conferido Help / Need more help, que remete ao Direct Support já examinado neste atendimento; nenhum protocolo humano novo foi gerado. Não foi retirada a revisão em curso nem removida permissão para contornar a restrição.

Produção: `THREADS_OAUTH_ENABLED=false`, `THREADS_INSIGHTS_OAUTH_ENABLED=false`; ambas as allowlists contêm somente a organização ConnectyHub Interno. Isso preserva o piloto funcional e impede oferecer aos clientes uma conexão sem aprovação pública. Piloto real e roteiro de demonstração estão em `expansao-redes-sociais-2026-12-03.md`. Falta concluir/submeter a demonstração específica junto ao pedido quando o portal permitir. Não tratar roteiro preparado como gravação ou envio realizado.

## Google Business Profile

Relida resposta oficial de `googlebusinessprofile-support@google.com`, caso **3-3927000041827**, recebida em 11/12 às 13:33. O suporte mantém o projeto externo 87966178425 associado ao site e oferece transferir a allowlist para novo projeto, desativando a allowlist antiga, mediante dados dos projetos e administradores.

**Resposta enviada no mesmo chamado**, Gmail confirmou **Mensagem enviada**. Informado que o projeto próprio é `gen-lang-client-0089240657` / `989076448907`, empresa CONNECTYHUB TECNOLOGIA E SERVICOS LTDA, contato `contato@connectyhub.com.br`. Esclarecido que o projeto externo não é um segundo ambiente da ConnectyHub. Solicitada investigação/correção da associação empresarial e orientação para análise do projeto próprio, incluindo quais evidências e canal seguro seriam necessários. Perguntado se a desativação proposta afetaria somente allowlist GBP. Nenhuma transferência, mudança ou desativação do projeto externo foi autorizada.

Essa posição segue `docs/google-manutencao-correcao-gbp-2026-12-08.md` e `docs/connectyhub-isolamento-api-2026-12-08.md` atuais do checkout principal: administrar somente ConnectyHub, sem reutilizar projeto de outra empresa. O texto antigo existente na base da worktree não substitui a correção posterior do titular.

Aguarda resposta do suporte. A aprovação GBP do projeto próprio ainda não foi comprovada. Conector, APIs e teste real com contas/locais autorizados são etapas posteriores; não foi anunciado como operacional.

## Google já aprovado e limites restantes

Central de verificação do projeto próprio confirma marca e acesso a dados verificados. Acesso a dados lista como verificados YouTube leitura/upload, Analytics leitura, Ads, Shopping/Content e quatro escopos Tag Manager. A aprovação OAuth não substitui a habilitação/conta de cada produto nem o consentimento individual do cliente.

Central Google da operação interna, conferência de 14:18:37: Ads ativo/acessível, Analytics e Search Console conferidos, Merchant multicliente com domínio confirmado e cadastro opcional de lojas disponível, Tag Manager com versão publicada. Não se trata de teste autenticado como cada cliente. Não foram ativados anúncios, sincronização de produtos ou medição de cadastro.

Pendências distintas: `business.manage` e `yt-analytics.readonly` não aparecem nos escopos verificados; YouTube Analytics avançado exige sua própria etapa de consentimento/revisão e não equivale à aprovação de leitura/upload. AdSense é opcional e não autorizado nessa operação; oferta de monetização aos clientes depende de AdSense for Platforms, cujo painel continua informando falta de habilitação Google. Nenhuma dessas aprovações foi presumida ou nova solicitação submetida nesta rodada.

## Próximo ponto de decisão

- Meta concluir a revisão existente: conferir liberação do botão, finalizar evidências e submeter somente os escopos Threads efetivamente usados.
- Google responder à correção de associação: seguir instruções aplicáveis ao projeto próprio sem tocar o projeto externo. Depois, conferir acesso efetivo e implementar/homologar GBP antes de anunciar aos clientes.
- YouTube Analytics avançado e AdSense for Platforms permanecem processos separados, ainda sem aprovação demonstrada.
