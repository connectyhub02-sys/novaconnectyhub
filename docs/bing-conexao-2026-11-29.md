# Conexão Bing por empresa — 29/11/2026

## Escopo

Aplicativo ConnectyHub registrado no Bing Webmaster Tools após confirmação do titular para gerar as credenciais. Redirect URI: `https://www.connectyhub.com.br/api/dashboard/integrations/bing/callback`. ID/segredo guardados criptografados em integração de plataforma `bing-webmaster`; nenhum segredo neste relatório ou no Git. Cópia temporária em claro removida após leitura de conferência.

Cada empresa autoriza somente `webmaster.read`; a conta da plataforma não é usada como fallback. Um gestor escolhe explicitamente um site verificado. Membros consultam somente o site salvo; a lista de outros sites do grant fica restrita a gestores. Admin opera a organização interna, cliente opera a empresa ativa. Conta dedicada de revisão Meta não recebe acesso ao Bing.

## Implementação

- Conexões e tentativas OAuth em tabelas próprias, RLS e privilégios somente service_role. Tokens cifrados; estado aleatório com hash no banco, cookie HttpOnly/Secure/SameSite=Lax, vínculo a ator/empresa/painel, expiração e consumo único. Não há início de OAuth por GET/prefetch.
- Rejeição de callback de outro ator/empresa/navegador. Recusa ou erro preserva o grant anterior. Conexão/desconexão invalida a revisão anterior; token renovado não pode restaurar conexão encerrada. Renovação serializada por lease de banco.
- Desconectar apaga a cópia local dos tokens e seleção; a tela informa como revogar o aplicativo também no provedor. Não remove o site do Bing.
- API REST JSON oficial, Bearer somente no cabeçalho, prazo de rede e sem seguir redirects. Somente GetUserSites, GetRankAndTrafficStats, GetQueryStats e GetPageStats; nenhum endpoint de publicação/submissão/alteração de site.
- Painéis compartilham controles de conexão/seleção e relatórios. Períodos 7/28/90 dias, cliques, impressões, CTR, gráfico, consultas/páginas e posição ponderada por impressões. Ausência de dados não vira zero; indisponibilidade parcial aparece explicitamente. Consultas/páginas podem atualizar semanalmente.

## Verificação técnica

- 52 testes direcionados aprovados: protocolo, dados, rotas OAuth, empresa, origem, membros, revisões, renovação/lease, acesso social/revisor e regressões Google/credenciais. Inclui regressão para campo `scope` adicional, não garantido pelo contrato de resposta do token do Bing.
- Migração 0237 ensaiada no PostgreSQL real com rollback e checagem de privilégios. Aplicação transacional com histórico e reload de schema concluída; backup `/opt/connectyhub/app/backups/bing-20261129/schema-before-0237.sql.gz`.
- Cadastro do app confirmado no portal. Proprietário autorizou o consentimento somente leitura da conta ConnectyHub para a operação interna. A primeira tentativa passou pela validação de estado/ator e falhou na validação local do resultado de token; diagnóstico registra somente status, nomes dos campos e mensagens fixas, nunca códigos ou tokens. Falha corrigida e leitura real confirmada abaixo.
- Buffalo Mass/Luna, por acesso administrativo assistido: Conexões e Busca orgânica exibiram “Bing de Buffalo Mass”, “Não conectado” e “Conectar Bing”. Nenhum grant/site da operação interna foi herdado. Isso valida a tela no contexto da empresa; não equivale a login próprio de cliente nem a consentimento Bing dessa empresa.
- Diagnóstico confirmou tokens retornados pelo Bing e rejeição local de `scope`. Correção usa os campos documentados de token e mantém pedido `webmaster.read`, consulta GetUserSites antes da persistência e adaptador restrito aos quatro métodos de leitura. A documentação oficial não define um eco `scope` na resposta de token.
- Ajuste solicitado durante a homologação: remover cartão duplicado de conexões dos clientes do admin, preservar entrada lateral e acrescentar marcas Google/Bing. Google cliente já usa marca no cartão e modal; Bing passa a usar o mesmo componente visual nos dois painéis.

## Leitura real confirmada

- Versão final `f051a34ac464f874a814c5ffd7c2d620703a48b7` ativa no slot a/3130 às 13h13 BRT, anterior funcional `ccf05eba` no slot b. Build com TypeScript e 141 páginas concluído; smokes de candidato e domínio público preservados em `docs/evidencias/bing-20261129/`. Piloto e demais integrações preservados.

- Em 29/11 às 13h03 BRT, OAuth concluiu na operação ConnectyHub Interno. Site verificado `https://connectyhub.com.br/` selecionado pela interface; nenhum outro site foi alterado.
- UI real: 90 dias, 15 impressões / 0 cliques / CTR 0%, 11 consultas e 3 páginas; 28 dias, 7 impressões; 7 dias, 3 impressões. Relatórios sem avisos de falha. O período de 90 dias coincide com as 15 impressões observadas no portal Bing (as datas iniciais diferem, sem tráfego no intervalo excedente do portal).
- Renovação real: vencimento local da operação interna antecipado para exercitar refresh, token renovado e cifrado salvo, lease liberado; consulta de sites e relatórios repetida com sucesso. Interface atualizada depois da renovação continuou exibindo dados. Evidência sanitizada em `docs/evidencias/bing-20261129/live.json`.
- Buffalo Mass, após a conexão interna e novamente por acesso assistido: Conexões e Busca orgânica permanecem “Não conectado”, sem métricas herdadas. Sessão assistida encerrada. Para métricas reais dessa empresa, falta consentir sua própria conta Bing com site verificado; os sites vistos na conta interna não incluíam Buffalo Mass. Nenhuma conexão Google/Meta/TikTok/YouTube foi modificada por esta etapa.
- UI final autenticada: admin com somente um link lateral para conexões dos clientes, nenhum cartão duplicado, marcas Google/Bing carregadas; cliente com Google no cartão/modal e Bing carregado. Telas desktop e móvel de 390 px inspecionadas; largura do documento 375 px, sem overflow horizontal da página. Simulação removida, acesso assistido encerrado e aba do admin deixada aberta. Capturas locais de conferência na pasta de evidências (não versionadas por conterem detalhes de contas).

## Fontes

- https://learn.microsoft.com/en-gb/bingwebmaster/oauth2
- https://learn.microsoft.com/en-us/bingwebmaster/
- https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.iwebmasterapi.getusersites?view=bing-webmaster-dotnet
- https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.iwebmasterapi.getrankandtrafficstats?view=bing-webmaster-dotnet
- https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.iwebmasterapi.getquerystats?view=bing-webmaster-dotnet
