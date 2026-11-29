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

## Verificação até esta etapa

- 42 testes direcionados aprovados: protocolo, dados, rotas OAuth, empresa, origem, membros, revisões, renovação/lease, RLS e regressões Google/credenciais.
- Migração 0237 ensaiada no PostgreSQL real com rollback e checagem de privilégios. Aplicação transacional com histórico e reload de schema concluída; backup `/opt/connectyhub/app/backups/bing-20261129/schema-before-0237.sql.gz`.
- Cadastro do app confirmado no portal; consentimento real por empresa e leitura de métricas ainda pendentes de homologação. Não declarar operacional antes desses testes.

## Fontes

- https://learn.microsoft.com/en-gb/bingwebmaster/oauth2
- https://learn.microsoft.com/en-us/bingwebmaster/
- https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.iwebmasterapi.getusersites?view=bing-webmaster-dotnet
- https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.iwebmasterapi.getrankandtrafficstats?view=bing-webmaster-dotnet
- https://learn.microsoft.com/en-us/dotnet/api/microsoft.bing.webmaster.api.interfaces.iwebmasterapi.getquerystats?view=bing-webmaster-dotnet
