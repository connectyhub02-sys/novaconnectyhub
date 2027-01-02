# Estado operacional da ConnectyHub

## 02/01/2027 — Comentários e números do TikTok, só para a ConnectyHub (falta o titular autorizar)

- **No ar: `94b33d52` no slot b, migração 0397 aplicada. Volta: slot a (`3d65847c`).** Liberado por `TIKTOK_COMMENTS_ORGANIZATIONS`; cópia do arquivo em `production.env.before-tiktok-comments-20270102`.
- Conexão própria pelo TikTok Social MCP, separada da que publica: Contas conectadas › TikTok › Comentários e números. O TikTok aceitou o registro do aplicativo. Cartão e lista de redes conferidos em produção.
- **Ainda não comprovado com conta real:** autorização, leitura, resposta, curtir, ocultar e números. Resposta automática nasce desligada, limite de 50 por dia, sem link no comentário.
- Pendente: menções (podem exigir acesso avançado) e direct (formulário em análise).
- A primeira montagem falhou por memória (teto de 6 GB do montador). Reiniciar `buildx_buildkit_connectyhub-build0` antes de repetir resolveu.

## 02/01/2027 — Promessas do agente nos comentários

- **No ar: `3d65847c` no slot a, migração 0396 aplicada. Volta: slot b (`c0f3afa4`).** Saúde, páginas, recusa sem login e a aba Prometidos conferidas em produção.
- O agente resolve, chama no Direct ou no WhatsApp dele e avisa o responsável do que prometeu. A tabela `social_comment_promises` é fechada para o navegador.
- Pendente: promessa real a partir de um comentário de outra conta (chamada no Direct, WhatsApp no YouTube, aviso e baixa).

## 01/01/2027 — Prompt dos comentários, com link por rede e teste

- **No ar: `c0f3afa4` no slot b. Volta: slot a (`d6044bc0`).** Sem migração. A primeira preparação caiu na exportação da imagem por sobrecarga do servidor; a segunda passou.
- Um prompt por agente em `agent_registry.metadata.comment_prompt_config`, editado na aba Comentários do agente e em Redes sociais › Comentários › Resposta automática › Prompt e links. Sem prompt salvo, vale o texto padrão e nenhum link é enviado.
- Instagram e Facebook passaram a usar a mesma escrita de YouTube e Threads (`writeCommentReply`); a IA pode deixar sem resposta, com o motivo na caixa.
- Link: Instagram só no Direct; Facebook no comentário ou Messenger; YouTube só em vídeo longo; Threads no comentário. Endereço que o dono não escolheu espera aprovação.
- Conferido em produção com oito respostas reais pelo botão Testar (agente Eliane), sem publicar e sem salvar. Uma delas, no YouTube, prometeu "confirmar com a equipe" o preço.
- Pendente: comentário real de outra conta em cada rede, envio real do link no Direct, clique contado e se o link abre na resposta do Threads. Nenhum agente tem prompt ou link salvo ainda.

## 01/01/2027 — Escrita pública no banco fechada, cópias criptografadas e entrada em duas etapas

- **Brecha fechada no ar (migração 0394, com ok do titular).** Pela API pública do banco, um usuário cadastrado podia se inserir como dono de outra empresa e trocar o próprio plano; sem login dava para chamar funções de crédito e pagamento. Causa: privilégios padrão reabriram mais de 80 funções que migrações antigas tinham fechado, e regras de linha permitiam escrita. Provado com transação desfeita antes e repetido depois: tudo recusado. Não houve indício de uso: os créditos dos últimos 60 dias têm autor, os 26 vínculos são do dono ou da conta de avaliação do LinkedIn, e as estatísticas do banco desde 29/12 só mostram a chamada do teste. Antes de 29/12 não há registro para conferir.
- Regra daqui em diante: o navegador só lê; escrita passa pelo servidor. Função nova nasce fechada; liberar com `grant execute ... to authenticated` só quando conferir `auth.uid()`.
- Desfazer: `/opt/connectyhub/backups/desfazer-0394.sql` no servidor.
- **Cópias diárias criptografadas.** `/usr/local/sbin/connectyhub-backup` grava `.tar.gz.gpg`; o servidor só tem a chave pública. A chave que abre está em `Universo ConnectyHub/Backups/Chave-das-copias-do-servidor` no computador do titular. Cópia de 01/01 aberta e comparada com o original, banco lido inteiro com `pg_restore`; não foi restaurada em outro servidor. Versão anterior do script: `/root/connectyhub-backup.before-encryption-20270101`. As oito cópias abertas antigas vencem em sete dias pela rotina.
- **Entrada em duas etapas dos administradores: publicada às 22h11 (horário de Brasília).** Publicada na `e422ae5f`. **O titular ainda não ligou o celular.** Tela em Admin › Segurança, código em `/confirmar-acesso`, migração 0395 (aplicada; função anterior em `/opt/connectyhub/backups/antes-0395.sql`). Testada no navegador contra um GoTrue isolado da mesma versão. Celular perdido: apagar os registros do usuário em `auth.mfa_factors` pelo servidor.
- Pendente: cópia fora do servidor; `manual` (712 MB) e `/opt/connectyhub/backups` ainda sem criptografia; cópias do portal de homologação (413 MB) também.

## 01/01/2027 — Pedidos do TikTok e e-mail magno@connectyhub.com.br

- Criada no Cloudflare Email Routing a regra magno@connectyhub.com.br, ativa, com o mesmo destino já confirmado do contato@. O servidor de e-mail passou a aceitar o endereço às 20h48; a chegada de uma mensagem real na caixa não foi testada.
- Enviados: novas permissões do app TikTok for Business (em análise; o que estava aprovado continua valendo) e o formulário de revisão de segurança para o direct. Questionário previsto em até 10 dias úteis, por e-mail. [Detalhes](mapa-permissoes-redes-2026-12-31.md).
- Pendente antes do questionário: duas etapas para administradores, criptografia das cópias de segurança e políticas publicadas.
- Logotipos e cores de Meta, Google e TikTok Ads publicados na mesma versão `e422ae5f` e conferidos no navegador.
- Ícones do menu no mesmo padrão dos logotipos publicados depois. Versão `d6044bc0`.

## TikTok Ads, só para a ConnectyHub — 01/01/2027 (conta conectada; nenhum anúncio publicado ainda)

- Publicado em `77ba970d`, slot a; volta: slot b, `3de0f168`. Migração 0393 aplicada. Liberado por `TIKTOK_ADS_ORGANIZATIONS`.
- Conta de anúncios da ConnectyHub conectada: aprovada, em real, saldo zero, sem campanhas. Perfil @connectyhub.ia ligado.
- Conferido com a conta real: todas as leituras responderam; vídeos do perfil aparecem para escolha; a conferência de uma campanha para WhatsApp passou sem criar nada.
- Corrigido após o teste real: vídeos públicos apareciam como indisponíveis e o perfil vinha repetido.
- **Não comprovado:** publicar, ligar, pausar, mudar verba, responder comentário e importar lead na conta real. Comentários, leads e números vieram vazios porque não há anúncio.
- Pendente: saldo no TikTok (feito pelo dono), primeiro anúncio com valor confirmado e, depois, liberação aos clientes.
- Detalhes em [tiktok-ads-2027-01-01.md](tiktok-ads-2027-01-01.md).

## Grupos, canais e Status: número, fotos e automação em três passos — 01/01/2027 (no ar)

- **Número:** a escolha do WhatsApp fica sempre visível, com a quantidade de grupos; antes estava só no ícone do robô. Os grupos sempre foram separados por número.
- **Fotos:** copiadas para o nosso armazenamento (`organizations/<empresa>/whatsapp-chats/`), porque os links do WhatsApp vencem. Conferidas a cada 7 dias, 8 por vez. Canais usam o caminho que já vem na lista: `/chat/details` trava 45 s com canal.
- **Administrador:** nunca era descoberto (vazio em todos os grupos). Agora vem dos participantes da lista; telefones dos participantes não são guardados.
- **Nova automação:** Onde, O quê, Quando, com prévia em formato de WhatsApp. Corrigido "R$ R$".
- **Espaço preto no Atendimento:** textos para leitor de tela escapavam da lista e esticavam a página (5.584 px numa janela de 905). Correção medida na página real: 914 px.
- Publicado em `e0e36cdd`, slot b; volta: slot a, `1be9cf25`. Migração 0392 aplicada.
- Conferido no painel às 20:48 UTC: fotos de 29 dos 34 grupos e dos 2 canais, escolha do número, abas e página sem o espaço preto. Em 5 grupos o WhatsApp não devolveu foto (sem foto ou sem resposta, não investigado).
- **Pendente:** nada foi testado com envio real em grupo.
- **Corrigido no código, ainda não no ar:** o seletor Empresa aparecia no menu do painel administrativo por causa da empresa de demonstração do Google Agenda.
- **TikTok para empresas:** aplicativo de anúncios aprovado em 01/01/2027, com 20 permissões. Ainda não há código de TikTok Ads no ar.

## Publicações refeita: repetidos, exclusão e carregamento único — 01/01/2027 (no ar)

- Publicado em `1be9cf25`, slot a; volta: slot b, `523bd182`. Migração 0391 aplicada. Conferido no painel: 10 por página, 291 conteúdos, 46 repetidos.

- **Carregamento:** a lista só aparece quando publicações, histórico guardado e grupos chegaram; antes, os grupos se formavam na frente da pessoa. As consultas começam junto com a página.
- **Causa de linhas soltas:** com a saída do X, Stories e Status feitos a partir de posts do X perderam a origem na tela. Agora acompanham as outras cópias da mesma origem.
- **Lista:** 10 por página, páginas e botões de agrupar em cima e embaixo; a barra de cima acompanha a rolagem; agrupar não muda de página. O que não saiu fica só em "Com erro". Limite de leitura subiu de 100 para 400 publicações do painel.
- **Repetidos:** compara texto e duração. Nos dados reais de 01/01: 39 conteúdos separados entre redes (33 certos) e 7 repetidos na mesma rede. Nada é agrupado nem apagado sozinho.
- **Exclusão:** "Tirar da lista" (reversível) e "Apagar da rede" (confirmação em dois passos). Autorização atual da ConnectyHub cobre Facebook, Instagram, YouTube e LinkedIn; falta `threads_delete`; TikTok não oferece. **Nenhuma exclusão real foi feita: o caminho só foi testado simulado.**

## Conferência de segurança para o TikTok Shop — 01/01/2027 (acesso às cópias fechado; restante em aberto)

- **Fechado em 01/01/2027 (migração 0389):** `backup_0172_conversation_messages` (34 registros com texto e telefone), `backup_0174_whatsapp_group_invites` e `_backup_agent_metadata_20260930` (vazias) respondiam sem login pela API pública. Agora 401; das 374 tabelas e visões públicas, nenhuma mostrou registros sem login (6 deram erro 500, não investigado). Nada foi apagado. Não há registro de acesso suficiente para garantir que ninguém leu antes.
- **Pronto no código, ainda não no ar:** Next.js 16.5.3 e sharp 0.35.6, no lugar de 16.3.2 e 0.35.3 (avisos críticos ou altos). Em cópia isolada: tipos limpos, só as 13 falhas conhecidas, montagem concluída com banco simulado e páginas públicas iguais às do ar. Painel com login não foi testado. Restam avisos em outras bibliotecas, entre eles proxy-addr e cross-spawn (este só em Windows).
- Lista completa, políticas e respostas em `docs/seguranca/` (rascunhos, não aprovados nem enviados). Aplicativo do TikTok Shop em rascunho, com 23 permissões.
- Compactação do Inngest da Vision em 01/01 concluída às 06:09 UTC (2.299 MB depois). Disco em 49%.

## Convite nos grupos, comentários entendidos pela IA, Desempenho único e saída do X — 01/01/2027 (no ar)

- No ar: slot a, `d6e18910` (o slot b, `8e4a70fe`, é o retorno). Sem migração nova.
- **Grupos e canais:** ao republicar, escolhe o que vai (capa, só texto ou vídeo) e o que acompanha (Ver na rede, botões, lista, pesquisa ou nada). O link só existe para conteúdo já publicado. O Status não aceita botão.
- **Texto:** barra de formatação e emojis nas legendas. WhatsApp e YouTube usam marcação própria; as outras redes recebem letras Unicode.
- **Comentário com automação:** a IA decide pelo sentido; na dúvida nada sai e o comentário fica na Caixa de entrada. 14 frases conferidas com o modelo real, sem envio nem cobrança.
- **Telas:** Direct e Messenger em Comentários; análises em Desempenho (Redes, Comentários e direct, Grupos/canais/status); calendário removido, com "Agendado" no lugar; caixa do Instagram e Facebook com 90 dias.
- **X:** fora do produto; o código fica desligado. Conta da ConnectyHub desconectada e autorização revogada. Como a trava nova também recusa o pedido pelo painel, a desconexão usou a mesma função (`changeSocialConnection`) no servidor. Antes, o X saiu dos `members` de 24 grupos (28 grupos antes e depois). Os 11 registros só do X foram arquivados (`archived_at`), sem exclusão.
- Bateria: 7.568 passaram e 13 falharam, as 13 já conhecidas. Desempenho, Publicações e Comentários abertos no navegador com dados reais.
- **Para a próxima versão (corrigido no código, ainda não no ar):** ao republicar, a busca do arquivo ainda consultava o X ("Consultando a publicação no X"). Não atrapalha o resultado.
- `tests/social-performance` ("traz o passado em pedaços") falhou às 07:41 UTC de 01/01 também sem essa correção (70 em vez de 71 dias); passou na bateria horas antes. Causa provável: virada do dia entre fusos, não investigada.
- **Pendente:** envio real do convite em um grupo (e se o botão abre o aplicativo da rede), comentário real de outra conta no Instagram e no Facebook, e retirar o X do texto de privacidade junto com o texto do Google, com aprovação.

## Comentários de todas as redes numa tela só — 01/01/2027 (no ar)

- Publicado em `8e4a70fe` (depois substituído por `d6e18910`). Migração 0388 aplicada (`social_post_comments`, só `service_role`).
- **Redes sociais › Comentários**: caixa de entrada, resposta automática por rede e comentário com automação. Ao publicar foto ou vídeo: Normal, Com automação ou Desligado. Automações não tem mais item de comentários; links antigos levam à aba nova. "Pós-reunião" virou "Reuniões realizadas".
- YouTube e Threads continuam liberados só para o ConnectyHub Interno. Mensagem privada a partir de comentário só existe no Instagram e no Facebook.
- Conferido no ar: saúde, início e login 200, APIs sem sessão 401, Inngest registrado, as três abas com dados reais do ConnectyHub Interno. Todas as redes estavam em Desligado.
- O primeiro preparo (`71f27aa2`) falhou na conferência de tipos por uma assinatura antiga em `api/dashboard/companies`; corrigida em `7596937b`. O site não foi afetado.
- **Defeito achado com dados reais:** curtidas da Página chegam pelo mesmo canal e apareciam como "Comentário sem texto"; com a resposta automática ligada também acordariam o agente. Nenhuma execução foi gerada por curtida. Corrigido em `8e4a70fe`: curtidas não aparecem na caixa nem acordam o agente.
- Agentes do administrativo em cartões lado a lado, com o mesmo componente do painel do cliente (Editar, Testar, ligar/desligar e Arquivar; Clonar não existe para agentes internos).
- Bateria de `8e4a70fe`: 7.552 passaram, 14 falharam: 13 já conhecidas e uma só de calendário (`custom-contracts-topups-meetings`, recua 2 horas e cruza o mês na madrugada do dia 1º).
- **Não provado:** automação com comentários reais do Instagram e do Facebook (direct, resposta pública e continuação) e a escolha feita ao publicar.

## Aviso da agenda sem linha de WhatsApp, Google Meet e testes reais — 31/12/2026

- Publicado em `ad9d86da`: avisos da agenda saem mesmo quando a conversa não tem linha de WhatsApp definida. O ConnectyHub tem dois WhatsApps e nenhum agente escolhido: falta escolher em Agenda › Configurar agenda.
- Google Meet API ativada no projeto `gen-lang-client-0089240657` com ok do titular; presença de uma reunião real lida no painel.
- Provado em produção: resposta pública a um comentário do YouTube; criar, remarcar e cancelar compromisso com o Google Agenda; lista de contas do Google Ads.
- "Escolher no Drive" continua indisponível: faltam `GOOGLE_PICKER_API_KEY` e `GOOGLE_PICKER_PROJECT_NUMBER`.
- Vídeo da verificação do Google completo (485 s, com Meet). **Nada enviado**; aguarda ok do titular.

## Privacidade: comentários e estatísticas do YouTube — 31/12/2026 (no ar)

- Publicado em `9c99fc79`, slot a. Sem migração. A seção de privacidade explica o acesso a comentários e estatísticas do YouTube; texto aprovado pelo titular.
- Conferido depois da troca: versão no `/api/health`, texto novo em `/privacidade`, Inngest registrado, início e login 200, painel sem login 307.
- Retorno: slot b, `a632dc15`.

## TikTok para empresas em Contas conectadas — 31/12/2026 (no ar, só no administrativo)

- Publicado em `a632dc15`, slot b. Sem migração. `/admin/conexoes/tiktok-empresas` traz quatro telas de **protótipo com dados de exemplo**; não chama o TikTok, não conecta e não publica. Clientes não veem o cartão.
- `YOUTUBE_INSIGHTS_OAUTH_ORGANIZATIONS` libera o pedido da permissão de estatísticas só para o ConnectyHub Interno. Cópia anterior: `config/production.env.before-google-20261231`.
- Formulário Accounts API enviado ao TikTok em 31/12, sem resposta ainda. Detalhes no [mapa de permissões](mapa-permissoes-redes-2026-12-31.md).
- Bateria completa: 7.524 testes passaram e 13 falharam, as mesmas falhas já conhecidas.
- **Google:** pedido único preparado e nada enviado. Ver [google-pedido-unico-2026-12-31.md](google-pedido-unico-2026-12-31.md).

## Comentários do YouTube e do Threads — 31/12/2026 (no ar, só para a ConnectyHub)

- Publicado em `1730a014`, slot a. O slot b ficou com `c256343f` para voltar atrás. Migração 0387 aplicada (`social_comments` e `social_comment_settings`).
- Aba **Comentários** em Redes sociais, com YouTube e Threads. `YOUTUBE_COMMENTS_ORGANIZATIONS` e `THREADS_COMMENTS_ORGANIZATIONS` trazem só o ConnectyHub Interno; as chaves gerais `*_COMMENTS_ENABLED` estão em `false`. Cópia anterior: `config/production.env.before-comments-20261231`.
- Conferido no ar: saúde, página inicial, registro do Inngest, bloqueio sem sessão (401), aba visível no administrativo e ausente no painel de uma empresa cliente.
- **Não provado:** ler e responder comentários reais e a resposta da IA. O YouTube pede reconexão para autorizar a permissão de comentários; no Threads a permissão ainda precisa ser liberada pela Meta.

## Threads liberado para todos os clientes — 31/12/2026 (no ar)

- A Meta aprovou `threads_basic`, `threads_content_publish` e `threads_manage_insights` (envio de 31/12, 04h32; tela do portal enviada pelo titular). São as mesmas três permissões que o painel pede.
- Ligados `THREADS_OAUTH_ENABLED` e `THREADS_INSIGHTS_OAUTH_ENABLED` em production.env. Cópia anterior: `config/production.env.before-threads-20261231`. Sem código novo nem migração.
- No ar: slot b, mesma versão `c256343f`. O slot a continua com a mesma versão e o Threads fechado; serve de volta.
- Portal da Meta lido em 31/12 com a sessão do titular: empresa verificada, app publicado, nenhuma ação exigida e nada em análise. As 23 permissões do último envio estão aprovadas ou renovadas. `catalog_management` e `whatsapp_business_manage_events` não estão entre elas; catálogo da Meta e medição de conversas do WhatsApp seguem só para teste.
- Regra nova do Threads: a partir de 22/03/2027 só perfis públicos de maiores de 18 anos usam a API. A Meta revoga o acesso dos demais.
- **Não provado:** conexão e publicação por um perfil de cliente fora da equipe do aplicativo. Nenhuma empresa cliente tem Threads conectado.
- Portais lidos em 31/12 pelo Chrome do titular, sem alteração:
  - **TikTok:** aplicativo aprovado e no ar desde 22/12. A auditoria de publicação direta continua **Under review**; publicação segue fechada.
  - **LinkedIn:** Community Management API no nível Development, **Review in progress**; segue fechado.
  - **Google (Agenda e Data Manager): parado do nosso lado.** Em 27/12 o Google apontou que o vídeo de demonstração não mostra o fluxo de consentimento OAuth. É preciso regravar e responder ao e-mail da Equipe de Confiabilidade e Segurança.
  - **Google Cloud:** o aviso de violação bate com quatro e-mails de 01/08/2026: HoraSpace, Protasio Motos, HUBLYWORK e My First Project suspensos por problema na conta de faturamento. Os dois últimos foram restaurados em 02/08. Nenhum e-mail aponta mau uso nos projetos atuais.
  - A conta de faturamento `01AB5B-34E578-1FF12B` está vencida (e-mail de 09/12, sem valor informado) e paga só `gen-lang-client-0470418689`. O projeto do login e da verificação (`gen-lang-client-0089240657`) está sem faturamento. O projeto da chave do Gemini não foi identificado nessa conta; a consulta automática da chave é o sinal de funcionamento.
  - **Titularidade conferida em 31/12 (só leitura):** app do Google, app e portfólio da Meta (com Threads), app do TikTok e app do LinkedIn estão em nome da ConnectyHub. Redes, Google Ads `201-148-0762` e conta Meta `1742718164102082` do ConnectyHub Interno também.
  - A chave do Gemini em produção (final `r1zw`) **não aparece** no AI Studio do login principal, que lista só a de final `jUXA`. Falta o titular dizer qual conta Google a criou. Titularidade de Maps, PageSpeed, Bing, X e meios de pagamento não foi conferida nos portais.
  - Google Ads `201-148-0762`: sem pausa por verificação; saldo esgotado e zero campanha. Tarefas de verificação abertas, a preencher pelo titular. Vision Home fica fora deste trabalho.
  - **E-mail de 27/12 da verificação** pede: vídeo com a tela de consentimento e todas as permissões visíveis; as mudanças refletidas na conta Google; credenciais de teste; passo a passo; e resposta no mesmo e-mail.

## Agenda: excluir atendimento, recomeçar do zero e conferir antes de ativar — 31/12/2026 (no ar)

- Publicado em `c256343f`. Migração 0386 aplicada no banco, com ensaio antes. Contagens iguais antes e depois: 4 configurações (3 ativas), 4 recursos, 5 reservas e 21 eventos.
- Cada atendimento tem **Excluir**, e cada mesa ou pessoa tem um X quando há mais de uma. Com reserva futura, horário fixo, cobrança pendente ou vaga oferecida, nada é apagado e o painel pede para cancelar ou remarcar antes.
- **Ativar agenda** abre a configuração primeiro. **Desativar agenda** pergunta entre guardar tudo e apagar para começar do zero. Ao recomeçar, as reservas antigas saem do calendário, mas o registro continua no banco.
- O fundo das janelas do painel voltou a ser translúcido. A correção é geral, em `globals.css`.
- Conferido no ar: saúde, página inicial, login, bloqueio sem sessão, registro do Inngest e, no painel do administrador, a janela com o fundo e os botões de excluir. Bateria completa: 7.513 testes passaram e 13 falharam, o mesmo número de falhas já conhecido.
- **Não provado em produção:** excluir, desativar apagando e reativar foram vistos só na prévia com dados fictícios e nos testes de banco. Nada foi apagado em conta real.
- A primeira preparação falhou ao carregar a imagem (`no active session`, comunicação do Docker). A repetição usou o cache e concluiu.

## Histórico do Inngest limpo de hora em hora — 30 e 31/12/2026 (no ar)

- Publicado em `b864de38` (31/12) e mantido na versão atual. Sem migração. Inngest registrado. Saúde, página inicial, login e bloqueio sem sessão conferidos.
- Autorizado pelo titular para os dois projetos: apagar o que tem mais de 6 horas, sem guardar cópia. ConnectyHub no minuto 20 e Vision no minuto 40 (`/etc/cron.d/connectyhub-inngest-retention`). Execuções abertas e Redis preservados. O envio do Vision ao R2 foi desligado; as cópias antigas (cerca de 57 GB) continuam lá até decisão do titular.
- Medido: Vision de 94 GB para 60 GB; ConnectyHub de 9,4 GB para 341 MB depois da compactação de 31/12. Disco de 86% para 70%.
- **Pendente:** a compactação do Vision em 31/12 não rodou, porque coincidiu com a limpeza de hora em hora. Remarcada para 01/01/2027 às 03h00 de Brasília (timer `vision-inngest-compact-20270101`, registro `/opt/connectyhub/logs/inngest-compact-vision-20270101.log`). O timer não sobrevive a uma reinicialização do servidor.
- O monitor informa a última limpeza, e a Infraestrutura avisa se ela parar por mais de 3 horas. O caso de limpeza parada foi provado só em teste.
- Carga do servidor em 31/12 às 11h50: ainda entre 13 e 14 para 8 núcleos, com o processador em 50% no painel e o login em 0,6 s. A limpeza não reduziu a carga; a origem principal ainda precisa ser investigada.

## Atendimento com mais de um agente — 30/12/2026 (no ar)

- No ar: `e769a657` no slot a. Volta: slot b (`57d932e1`). Sem migração. Inngest registrado. Saúde, página inicial, login e bloqueio sem sessão conferidos.
- Instagram e Messenger: a conversa pertence ao agente com o canal ligado, mesmo antes da primeira resposta. A regra (`src/lib/meta/social-attendant.ts`) é a mesma da fila que responde. Saiu o botão "Sem agente"; contatos de formulário aparecem como "Formulário da Meta".
- Observado em 30/12/2026, 14h30: servidor com carga entre 17 e 20 para 8 núcleos, com destaque para os contêineres `vision-demo`. A página de Atendimento do administrador levou 15 s uma vez e mostrou aviso de eventos por tempo esgotado no banco. Nada foi alterado no servidor.
- Mesma tela no painel administrativo e no do cliente. Com dois ou mais agentes, aparecem botões com foto, nome, final do número e quantidade; cada conversa mostra quem atende, e o topo mostra agente e final do número. O filtro é por agente, não por conexão.
- Corrigido: o limite de contatos carregados (80 no cliente) somava todos os agentes, e um agente movimentado escondia as conversas do outro. Agora cada número tem parte reservada. A página de leads mostra o agente da conversa, e não o mais recente da empresa.
- "WhatsApp Externo" virou "Fora do painel" (resposta pelo celular ou WhatsApp Web).
- Conferido em produção com a sessão do administrador: Eliane 25 (14 WhatsApp, 10 Instagram, 1 Messenger), Magno Macedo 14 e 3 de formulário; filtros, fotos e topo corretos.
- **Falta provar:** a tela com a sessão de um cliente que tenha dois agentes; hoje nenhuma empresa cliente tem dois números conectados com agente. Conversas de números arquivados continuam fora da lista, como antes.

## Reserva paga na agenda — 30/12/2026 (no ar, desligada para todas as empresas)

- Publicada em `321fcdf3`. Migração `0385_agenda_charges` aplicada; 4 configurações, 5 reservas e 21 eventos iguais antes e depois, nenhuma empresa liberada e nenhuma cobrança. Inngest registrado, etapa `check-agenda-charges` rodando a cada 2 minutos sem erro. Saúde, página inicial, login, bloqueio sem sessão e leitura da agenda com a sessão do administrador conferidos.
- Quatro opções por serviço: Reserva grátis (padrão), Sinal (descontado no dia), Reserva vendida (valor cheio) e Taxa de reserva (não descontada). Só a administração libera cada empresa (`charges_allowed`); depois a empresa precisa ter o Asaas dela conectado e ligar em cada serviço. Mínimo de R$ 5,00.
- O agente diz valor e regra, e só gera o Pix com o aceite, nome e CPF ou CNPJ (`reservar_com_pix`, `pagamento_da_reserva`). Horário guardado por 30 minutos (ajustável); sem pagamento, o Pix é cancelado e o horário volta. Pagou, reserva e confirma sozinho.
- Cancelou no prazo (24 h por padrão) ou a empresa cancelou: devolução integral, por toque da equipe em Pagamentos. Depois do prazo ou falta: fica com a empresa, e o cliente não remarca sozinho.
- Fora desta versão: cartão, ligação por voz, horário fixo em serviço cobrado e devolução automática. Reservas feitas pela equipe no painel não são cobradas. Serviço em que todos pagam sai do formulário da loja e vai para o WhatsApp.
- Conversa testada só com o Gemini de produção, agenda e Asaas simulados.
- **Falta provar, antes de liberar qualquer empresa:** Pix real pequeno com o titular (criação, aviso de pagamento, confirmação e devolução pelo Asaas), mensagem do Pix num WhatsApp real e o painel com a sessão de um cliente. Falta também revisão da regra de retenção por advogado.

## Horário fixo na agenda e números de WhatsApp com foto e agente — 30/12/2026 (no ar)

- No ar: `50c52028` no slot b. Volta: slot a (`906e4650`), que funciona com o banco novo. Migração `0384_agenda_series` aplicada; reservas e eventos com as mesmas contagens antes e depois (5 e 21). Inngest registrado, etapa `extend-agenda-series` rodando a cada 2 minutos sem erro. Saúde, página inicial, entrada e bloqueio sem sessão conferidos.
- Horário fixo: a cada 1 a 4 semanas, com ou sem data final. Cerca de 60 dias entram no calendário (90 nas de 3 e 4 semanas) e os seguintes ficam guardados. Feriado ou horário ocupado fica de fora, com aviso antes de marcar. Cancelar um dia não encerra a série.
- O agente cria e encerra por texto (`criar_horario_fixo`, `encerrar_horario_fixo`); não vale na ligação por voz. A empresa pode deixar só a equipe marcar (`series_by_agent`, ligado por padrão). Atendimento ligado ao Google Agenda não aceita horário fixo.
- Mensagens: uma ao criar, com a linha "Horário fixo", e uma ao encerrar. Aprovadas pelo titular pela imagem, sem prévia real no WhatsApp.
- Status, grupos, canais e resultados mostram o nome do agente no lugar do código da conexão; o Status mostra também a foto do WhatsApp. Conferido em produção com a sessão do administrador: os dois números da sede vêm com nome e a foto carrega.
- **Falta provar:** horário fixo criado por cliente real no WhatsApp e o painel com a sessão de um cliente. A conversa foi testada só com o Gemini de produção e agenda simulada.

## Agenda própria: feriados, presença e Google só na sede — 30/12/2026 (no ar)

- No ar: `006b4783` no slot b. Volta: slot a (`e85f5f33`), que funciona com o banco novo. Migração 0382 aplicada. Inngest registrado. Saúde, páginas públicas e bloqueio sem sessão conferidos.
- Decisão do titular: a agenda dos clientes é a da ConnectyHub. Google Agenda, Meet e Pós-reunião saíram do painel dos clientes (tela e servidor); ficam só na sede. O pedido de verificação do Google e a página de privacidade não foram alterados.
- Reunião online do cliente: link fixo da sala (Meet, Zoom, Teams, Whereby, Webex, Jitsi) no campo de link do atendimento; vai na mensagem da reserva e no lembrete.
- Feriados nacionais: `closed_on_holidays` e `open_holidays` em `customer_agenda_resources`; a regra existe no banco (`is_national_holiday`) e em `holidays.ts`, com igualdade testada de 2024 a 2060. Serviços fecham por padrão (os 3 existentes foram marcados); mesas abrem. Feriado da cidade continua manual.
- Presença: `presence_hours` em `customer_agenda_settings` (padrão 24; 0, 3, 24 ou 48), aviso `presence` entre 8h e 20h com Confirmar, Remarcar e Cancelar; ação `set_presence`. Layout aprovado pelo titular com prévia real entregue. Vale para reservas feitas ou remarcadas a partir da publicação.
- Corrigido: o agente negava horário livre porque `ver_horarios` devolvia só 6 opções do dia. Agora recebe todos os horários livres e pode perguntar por uma hora.
- Conversa testada com o Gemini de produção e agenda simulada em memória: feriado, marcar, confirmar, remarcar e cancelar. **Falta provar:** uma reserva feita por conversa real no WhatsApp, o envio automático da pergunta de presença numa reserva real, e o painel do cliente com a sessão de um cliente.

## Painel administrativo sem Empresa — 30/12/2026 (no ar)

- No ar: `e85f5f33` no slot a. Volta: slot b (`0997c1a1`). Sem migração. Inngest registrado. Saúde, páginas públicas e bloqueio sem sessão conferidos.
- Decisão do titular: a ConnectyHub é uma empresa só. Outros negócios dele são abertos como conta de cliente. Empresa saiu do painel administrativo; `/admin/operacao/empresa` leva a `/admin/whatsapp/agentes`. Não se cria mais empresa pelo seletor nem por `POST /api/admin/operation-units` (só troca).
- "Memória e eventos" e "Criação com IA" saíram do menu e seguem na busca; a coleta de memória não mudou. "Clientes" ficou sob "Administração da plataforma".
- O logotipo da sede não tem mais tela própria para troca; `/api/dashboard/companies/logo` continua.
- Conferido em produção com a sessão do administrador: menu, endereço antigo e agente Eliane. No painel do cliente, Empresa continua.
- Pendente: o seletor do topo só some quando houver uma empresa interna. Resta a "ConnectyHub · Google Agenda Demo" (22/12, sem agente e sem agenda conectada); apagar depende do titular.

## Configuração da empresa nova e página Empresa — 30/12/2026 (no ar)

- Publicado em `0997c1a1` (inclui `16f5f35e`). Volta: slot a (`16f5f35e`). Leads e conversas passaram a usar o nome atual do agente, e não a cópia guardada na conexão do WhatsApp. Sem migração. Inngest registrado. Saúde, páginas públicas e bloqueio sem sessão conferidos. Telas aprovadas pelo titular por fotos com dados de exemplo.
- Configuração inicial: símbolo em toda pergunta e resposta; frete saiu das perguntas e virou pendência com link para `/dashboard/links?aba=entrega`; o endereço vem do cadastro (`fixed_place`, resposta oculta) e tira as perguntas de loja física e retirada; botão de 24 horas; pergunta de agenda (`appointments`) para lojas e alimentação; região em texto só para o agente.
- Visita guiada: não abria porque `CompanySetupPrompt` lia os dados uma única vez, e o menu fica montado entre as páginas. Agora relê ao sair de `/dashboard/comecar` e quando há `?orientacao=1`.
- Página Empresa: cartões lado a lado com logotipo (ou foto do WhatsApp), resumo e quem atende. "Abrir" escolhe a empresa antes de abrir e leva a `/dashboard/whatsapp?agente=<id>`. Dados do resumo em `GET /api/dashboard/companies?cards=1`.
- Situação do agente vem da conexão e da chave ligado/desligado (`agent-situation.ts`), também no Início. `needs_review` em `agent_registry` só indica texto editado e não aparece mais ao cliente.
- O agente da Pizzaria Macedo&Dias está salvo como "Carlos" (era "Max" até 05/11/2026). Não foi alterado; aguarda o titular dizer se o nome está certo.
- Conferido em produção pelo acesso administrativo, com os dados reais da Pizzaria e da Veste Brasil: cartões, situação, "Abrir" na empresa certa, símbolos em Como atendo e os 9 balões da visita. Falta provar: uma empresa nova do começo ao fim em produção.

## Minha conta, Plano e faturas, Saldo e consumo — 29/12/2026 (no ar)

- No ar: `3dd8c211` no slot b. Volta: slot a (`c8e58554`), que funciona com o banco novo. Migração 0381 aplicada. Inngest registrado. Saúde, páginas públicas e bloqueio sem sessão conferidos.
- Rotina das fotos executada uma vez em produção: 4 de 5 contas com WhatsApp confirmado ficaram com cópia própria, abertas e conferidas; em uma o WhatsApp não forneceu foto e aparecem as iniciais.
- Telas aprovadas pelo titular por fotos com dados de exemplo. "Dados e cobrança", "Planos" e "Saldo e créditos" passaram a se chamar "Minha conta", "Plano e faturas" e "Saldo e consumo"; os endereços não mudaram. Abas por `?aba=`; `#metodos-pagamento`, `#creditos-recargas` e `#saldo-whatsapp` seguem funcionando.
- Um botão Editar para foto, nome, empresa, WhatsApp e e-mail. A troca de WhatsApp usa o código enviado pelo número novo; o antigo vale até a confirmação.
- Foto: antes ficava salvo só o link temporário do WhatsApp, que vence em dias. Agora a imagem é copiada para o R2 (`profiles/avatars/<usuário>/whatsapp-…`) e conferida todo dia às 04:40 (`connectyhub-whatsapp-avatars`). Foto escolhida pela pessoa nunca é trocada; sem foto, iniciais.
- Plano em dia não mostra mais "aguardando pagamento": oferece adiantar a próxima mensalidade. As duas faturas abertas da Pizzaria continuam abertas, sem ordem para cancelar.
- Migração 0381: `account_usage_daily`, consumo por dia de todas as empresas do contrato, só para o servidor.
- Inclui `632cf728` (Excluir de vez).
- Falta provar: troca real de número com WhatsApp e as telas com a sessão de um cliente.

## Exclusão definitiva pelo administrador — 29/12/2026 (no ar em `3dd8c211`)

- Regra do titular: excluída pelo cliente, a empresa fica guardada e pode ser restaurada; excluída pelo administrador, sai de vez.
- Migração 0380 aplicada: `admin_delete_customer` apaga todas as tabelas da empresa mesmo com plano ativo ou pagamento feito, e `admin_purge_archived_company` apaga uma empresa da lista de excluídas. Continuam recusados: administrador, WhatsApp conectado, outros usuários, empresa que paga por outra, cobrança em andamento, Pix automático e assinatura que cobra sozinha. Só o recibo dos pagamentos fica em `maintenance_audit_logs`.
- Empresas internas da plataforma nunca saem junto. A "ConnectyHub Voice Previews" era da conta da Luna e passou para o administrador.
- `src/lib/admin/company-files.ts` apaga os arquivos do R2 e do `lead-archive` pelo identificador da empresa, do lead ou da pessoa no caminho.
- Executado a pedido do titular: Buffalo Mass (97 leads, 4.451 mensagens), as duas "empresa teste" e o login da Luna; as duas cópias vazias da Vision que estavam na lista. 768 arquivos removidos, nenhuma falha. As demais empresas não perderam leads.
- Pendente: as quatro vozes clonadas da Buffalo continuam na conta da ElevenLabs. `TIKTOK_POSTING_ORGANIZATIONS` aponta para a empresa apagada; trocar quando a nova existir. As 17 cópias ocultas da empresa do administrador não foram tocadas. Falta provar o botão "Excluir de vez" com a sessão do administrador.

## Cadastro liberado pelo WhatsApp do cliente — 29/12/2026 (no ar)

- No ar: `c8e58554` no slot a, com telas e mensagens aprovadas pelo titular. Volta: slot b (`c507ceb5`). Sem migração. Inclui `601edda5`: administrador fora da lista de clientes e sem aviso de teste encerrado. Inngest registrado.
- O pré-cadastro pede só tipo de pessoa, nome, documento, WhatsApp e nome da empresa quando for empresa. O sistema não envia mais código: o cliente manda `CH-XXXXXX` para o número da Eliane. `src/lib/account/whatsapp-release.ts` confere código e remetente no webhook, sem LLM, e vale para o número que escreveu. Código dura 60 minutos.
- Liberada, saem duas mensagens fixas aprovadas: "só um momentinho" e, cerca de 5 segundos depois, foto e botão do painel. Código errado, vencido ou número de outra conta vai para a LLM com "Nota interna".
- O cadastro não cria empresa, nem para CNPJ. A empresa nasce em `/dashboard/empresa` e o teste começa nela. Contas de Consultas e de vídeo mantêm o espaço interno do serviço.
- A troca de WhatsApp em Dados da conta usa o mesmo fluxo. Saíram as rotas `phone-verification/{send,verify,check,public-check}`.
- Conferido: testes simulados, prévia local, saúde, páginas públicas, bloqueio sem sessão e instância conectada. Falta provar: cadastro real de ponta a ponta com mensagem, foto e botão no WhatsApp, e a tela do administrador com a sessão dele.

## Reinício do servidor — 29/12/2026, cerca de 20:22 UTC

- O servidor reiniciou sozinho após 71 dias e o site ficou alguns minutos fora. Causa não encontrada: o diário do sistema não gravava desde 19/10 (disco cheio na época). A carga estava em cerca de 30, com a montagem da plataforma e o Vision ao mesmo tempo.
- O Redis do Inngest não subia: 991 bytes zerados no fim do arquivo AOF. Cópia em `/opt/connectyhub/backups/redis-inngest-20261229T2028`; reparado com `redis-check-aof --fix`. Fila sem erros depois.
- Pendente: `vision-natal-2026-three` não sobe por causa de `/ipc/natal.sock` já existente (`EADDRINUSE`); é do Vision e não foi alterado.

## Exclusão de clientes e limpeza de cadastros — 29/12/2026

- No ar: `c507ceb5` no slot b. Volta: slot a (`32d63862`), que funciona com o banco novo, mas traz de volta o defeito da exclusão.
- Causa do erro "statement timeout" em Clientes → Excluir: chaves estrangeiras sem índice (entregas de webhook, 1,5 GB) somadas a registros internos que prendiam a empresa. Migrações 0378 (20 índices, criados com `concurrently`) e 0379 (`admin_delete_customer`) aplicadas.
- A função apaga todas as empresas do dono numa transação só. Recusa administrador, pagamento aprovado/reembolsado/em processamento, cobrança ou Pix em aberto, plano ativo, WhatsApp conectado, outros usuários na empresa e empresa que paga por outra. O login sai em seguida pelo Supabase Auth.
- Limpeza autorizada pelo titular: 18 cadastros e 555 empresas (quase todas cópias repetidas) excluídos pela função, com auditoria em `maintenance_audit_logs`. Ficaram 11 logins e 34 empresas. Mantidos: Meta App Review, LinkedIn App Review, Buffalo Mass, Pizzaria Macedo&Dias, Ivan, Vision, Diva, administrador; e, em dúvida, Guilherme Pilger, Renata Macedo e Oauthtest Nawaz.
- A limpeza foi feita direto no banco com a mesma função. Falta provar o botão do painel com uma sessão real. Arquivos no armazenamento e números arquivados na uazapi dos excluídos não foram verificados.

## 29/12/2026 — Triagem de entrada e orientação guiada (no ar)

- Publicada em `32d63862`, com telas e textos aprovados pelo titular. Volta: slot b (`a1fef034`), que funciona com o banco novo. Migração 0377 aplicada (589 empresas antes e depois). Inngest registrado. Branch `claude/atendimento-llm-2912`.
- `/dashboard/comecar`: uma pergunta por vez, por ramo (44 ramos em 14 famílias, `src/lib/company-profile/questions.ts`). `?revisar=1` abre "Como atendo".
- As respostas viram o bloco "COMO A EMPRESA ATENDE" no WhatsApp, na loja e no Instagram/Messenger, montado a cada conversa. A configuração real vale mais que a resposta. Sem a tabela, o agente segue como antes.
- Ao sair das perguntas, cria mesas e serviços e liga a agenda. Não duplica e não altera cadastro feito ou editado à mão.
- O convite na entrada substitui a janela que pedia o ramo. Quem já tem agente vê só um cartão no Início.
- Administrativo: `/admin/clientes/respostas`, com etapas, agrupamentos, busca e ficha.
- Google: um cartão "Reuniões por vídeo (Google Meet)", com Agenda e pós-reunião juntos. Fluxo de autorização e escopos iguais aos enviados ao Google em 22 e 24/12.
- Conferido em testes simulados (PGlite) e em prévia local com dados de exemplo. Em produção: saúde, páginas protegidas e gravação da função (desfeita) conferidas. Falta provar: tela aberta com uma conta real, conversa real com a LLM usando as respostas, QR Code real pela tela nova e conexão Google a partir dela.
- Fora desta etapa: o roteiro das ligações ainda não lê as respostas; a voz não é ligada sozinha (aparece em "Falta fazer"); não há detecção automática de contradição com o texto do agente.

## 29/12/2026 — Atendimento sempre pela LLM (no ar)

- No ar: `a1fef034` no slot b. Volta: slot a (`57610f9d`). Sem migração. Inngest registrado; rotina `connectyhub-whatsapp-always-online` executando a cada minuto. Branch `claude/atendimento-llm-2912`.
- Causa na pizzaria: agenda desligada trocava a resposta por texto pronto; `chamar_responsavel` pausava 1 hora e as mensagens dessa hora eram descartadas como antigas.
- WhatsApp: saíram as trocas de texto (agenda, identidade, conformidade), os avisos fixos (visualização única, comprovante, descadastro, chamada de pessoa, mídia em análise, dados que faltam, falha de pagamento). O sistema passa o fato em "Nota interna" e a LLM escreve. Resposta que afirma algo não executado volta para ela reescrever.
- `chamar_responsavel`, comprovante e falha de pagamento avisam o responsável sem pausar. Só pausa quando uma pessoa escreve ou assume pelo painel.
- Pedido aberto usa ferramentas desde o primeiro pagamento. Falar em orçamento, visita ou mesa não trava mais pedido nem pagamento (`runtimeAllowsCheckout`). `order_tools_v2: false` na instância volta ao caminho antigo por frases.
- Agenda ligada com horário: o agente sabe que o serviço existe. Desligada: não oferece, salvo instrução escrita da empresa.
- Loja: sem respostas por palavra; falha da LLM tenta de novo e depois mostra erro.
- Sempre online: rotina de um minuto (`always-online.ts`) para números conectados com agente ativo e modo "sempre".
- Conferido só em teste simulado (`tests/whatsapp-llm-attendance-flow.test.ts` e bateria geral).
- Falta provar: conversa real no WhatsApp com a LLM, "online" visível em outro celular e agenda da pizzaria, que está desligada.
- Ainda com texto fixo: Instagram/Messenger (pedido que não pôde ser conferido e afirmação de pagamento confirmado), abertura do balão da loja, resumos oficiais de pedido e mensagens de Pix/checkout enviadas pelas ferramentas.

## 28/12/2026 — Agenda com muitas mesas e profissionais (no ar)

- No ar: `57610f9d` no slot a. Volta: slot b (`9903e8c9`). Migração 0376 aplicada; contagens iguais antes e depois. A versão anterior funciona com o banco novo.
- Cadastro em lote por tamanho, escolha automática da mesa ou de quem estiver livre, junção de até 6 mesas, sugestões antes e depois, intervalo após o atendimento, antecedência mínima (só para o cliente), contato novo no painel e bloqueio da casa inteira.
- Cadastros antigos ficam com intervalo 0, sem antecedência e sem "quem estiver livre". Novos sugerem 1 hora de antecedência.
- Corrigido: item do catálogo agora pode ser ligado a uma mesa.
- Conferido em cópia: 80 pedidos simultâneos em 30 mesas, nenhuma mesa em duas reservas.
- Falta provar: conversa real no WhatsApp. A loja não tem formulário direto de mesa, só botão do WhatsApp ou item do catálogo.

## 28/12/2026 — Envio de vídeo com etapas visíveis (no ar)

- No ar: `9903e8c9` no slot b. Volta: slot a (`bb6ca24c`). Sem migração.
- Republicar e Biblioteca: barra com Preparar, Enviar, Conferir e Aprovado; queda de conexão continua de onde parou; recusa mostra o motivo.
- A conferência começa quando o arquivo chega (`after` na rota de uploads). A rotina de um minuto continua como reserva, com a mesma trava.
- Conferido com dados fictícios: aprovado, queda e recusa. Falta provar: envio real pelo titular.

## 28/12/2026 — Stories de foto dentro do conteúdo de origem (no ar)

- No ar: `bb6ca24c` no slot a. Volta: slot b (`ae1559fd`). Sem migração; contagens iguais antes e depois.
- Causa: `mapPost`/`legacyContent` perdiam a origem dos posts de foto do Meta, e o Story virava linha própria com "Falta em" errado. Filtro que acha o Story agora mostra a linha do conteúdo.
- Conferido no ar: "A IA não vai te substituir" em uma linha, 5 redes e Stories dentro.
- X: o vídeo da Kodak foi postado duas vezes (15/11 e 27/12, legendas diferentes). O aviso de repetido compara legenda e horário, não o vídeo.

## 28/12/2026 — TikTok em espera, grupos inteiros e números atualizados (no ar)

- Publicado: `ae1559fd` (substituído por `bb6ca24c`). Sem migração; contagens iguais antes e depois.
- TikTok fora das postagens pelo painel até a auditoria, como o LinkedIn; leitura e métricas continuam. Volta com `TIKTOK_DIRECT_POST_AUDITED=true`. `TIKTOK_POSTING_ORGANIZATIONS` mantém só a Buffalo Mass, usada na revisão do TikTok. Cópia anterior: `config/production.env.before-tiktok-pause-20261228`.
- Facebook: o número do vídeo e o da publicação são o mesmo post (`facebook-identity.ts`). Grupo salvo fica em uma linha mesmo com rede ainda não lida.
- Números: lista, detalhe e Desempenho usam a leitura mais nova (`stats.readAt`). Tela aberta relê em 15 min (posts de até 48 h) ou 1 h; Recarregar, mínimo de 5 min; X no máximo 1 vez por hora e nunca sozinho.
- Conferido no ar: grupo 57a037e8 em uma linha com 7 redes lidas.
- Falta provar: fluxo completo do Max (editar, postar, Stories/Status, navegador, agrupar).

## 27/12/2026 — Max: arquivos, produtos, disparo oficial, agenda única e avisos (no ar)

- No ar: `a15161b3` no slot a. Volta: slot b (`4405742f`). Migrações 0374 e 0375 aplicadas; contagens iguais antes e depois.
- Max instalado: `5c6c1b1`. Exe anterior em `Desenvolvimento/max-antes-5c6c1b1.exe`.
- Arquivos: `panel_file` (porta assinada) e `/api/public/max-file`, bucket privado `max-files`, até 100 MB, 24 horas. Vale para as 16 rotas que recebem arquivo; `tests/max-files.test.ts` falha se surgir uma que o Max não alcance.
- Agenda: `max_agenda_items` é a dona; o computador guarda cópia. Marca `agenda_here` ligada na primeira conversa do Max novo.
- Correção na hora: `max_internal_identity` só libera escrita coluna a coluna; faltava `agenda_here` (0375).
- Falta provar com o titular: envio real de arquivo, produto, modelo com imagem, aviso de aprovação e de ligação.

## 27/12/2026 — Conferência do X pela lista guardada (no ar)

- No ar: `4405742f` no slot b. Volta: slot a (`b8d7df40`). Sem migração; contagens iguais antes e depois.
- Republicação: o X é comparado com a cópia diária que o painel já guarda. Só vira dúvida se essa cópia faltar, estiver incompleta ou tiver mais de 2 dias.
- Descrição repetida em 3 ou mais publicações do perfil não serve mais como prova de que dois vídeos são o mesmo.
- Falta provar com o Max e um vídeo real.

## 27/12/2026 — Max envia vídeos do computador ao painel (no ar)

- No ar: `b8d7df40` no slot a. Volta: slot b (`63a2e3ce`). Sem migração.
- `phone-upload` ficou livre para o Max: o código só recebe um arquivo e não fica no histórico. Publicar continua pedindo o sim do dono. A origem virou opcional, para vídeo que ainda não está em nenhuma rede.
- "$company" passou a valer também nas leituras do Max (`params`).
- No Max (`99e120a`): `social_upload`, perguntas abertas do Codex e do Claude e pausa correta para avisos.
- Falta provar com o Max real: enviar os 11 vídeos do YouTube de 05 a 07/05/2025 e republicar com agrupamento. Nenhum dos 11 estava em grupo.

## LinkedIn fora das postagens até a aprovação (27/12/2026)

- No ar: `960d529e` no slot a. Volta: slot b (`00ef6583`). Sem migração. Cópia `social-before-960d529e.dump`.
- Motivo: o nível Development do LinkedIn respondeu HTTP 429 na criação do post "A Kodak não acompanhou a mudança" (18h27). O vídeo não saiu lá.
- LinkedIn sai do criador, da republicação, do "Falta em" e das tentativas não concluídas da lista. Histórico e números continuam. Agendados saem da fila sem chamar a rede (dois para 28/12 às 9h de Brasília).
- `LINKEDIN_POSTING_ORGANIZATIONS` mantém só a empresa da avaliação do LinkedIn publicando. Quando aprovarem: `LINKEDIN_OAUTH_ENABLED=true` em production.env e recriar o contêiner.
- Conferido na tela real do admin: Kodak em uma linha com 6 redes, nenhuma "Conferência necessária", demais redes liberadas.

## 27/12/2026 — Republicações que ficavam fora do grupo das originais (no ar)

- **Sintoma:** 4 entregas (LinkedIn de "É formado em quê?"; Facebook, LinkedIn e Threads de "E se você pudesse programar") apareciam como conteúdo separado, "faltando" nas outras redes. Nenhum outro caso com origem registrada.
- **Causas prováveis e fragilidades corrigidas:** a ligação consultava ao vivo todas as redes do grupo e era tentada uma vez só; uma cópia simultânea ou renovação de acesso a derrubava. O registro do servidor que estava no ar naquele horário já não existia para confirmar qual delas ocorreu. No Facebook, a entrega guardava o número do vídeo e a lista usa o número do post (comprovado).
- **Correção:** post já lido da própria conta vale como prova; três tentativas; Facebook ligado pelo endereço do post; `joinPendingOrigins` refaz a ligação após cada sincronização e, na primeira hora, a cada 5 minutos. Sem migração.
- **No ar:** `00ef6583`, slot b, 27/12/2026; retorno em a com `4d827787`; cópia `social-groups-before-00ef6583.dump`. Verificado em produção: as 4 cópias entraram sozinhas nos grupos após a sincronização (os dois com 7 redes), zero soltas, 93 grupos mantidos. A primeira montagem falhou por prazo do servidor e foi repetida.

## 27/12/2026 — Leituras de grupo (no ar) e limpeza de arquivos, carrosséis e lead frio (no ar)

- **No ar:** `4d827787`, slot a, 27/12/2026 às 16h42 (Brasília); retorno em b com `797c6a2c`. Migrações `0372` e `0373` aplicadas; cópia `social-0373-before-20261227T194209Z.dump`. Publicações, entregas e grupos iguais antes e depois.
- **Leituras (`797c6a2c`):** Os recibos de grupo não trazem a hora da mensagem e eram descartados. Publicações, entregas e grupos iguais antes e depois. As leituras do teste em "Buffalo Administração" foram recuperadas dos avisos guardados: 4 pessoas viram, 3 cliques.
- **Novo:** clique em link ou botão abre o arquivo do lead na hora (migração `0372`); Republicar sem "biblioteca", com envio do próprio vídeo; fotos e carrosséis para X (até 4), LinkedIn e Threads (até 20), ainda sem envio real; escolha de redes pelo bloco inteiro; tempo de chegada das visualizações dos Stories no Desempenho.
- **Arquivos publicados (migração `0373`):** saem do Cloudflare 24 h depois da última rede. Cortes não seguram mais o original, e arquivo sem uso ou só em publicação cancelada também sai. Cópias de anúncios e rotinas ficam. Ensaio em produção com rollback: vídeos parados de Buffalo Mass e ConnectyHub entraram na fila e a limpeza automática os removeu após a ativação (10 arquivos removidos no total acumulado, 355 MB).
- Pendente: texto da página de privacidade ainda fala em "biblioteca"; depende da aprovação do titular.

## 27/12/2026 — Publicação única com WhatsApp, botões, pesquisas e rotinas no Desempenho (no ar)

- Criar publicação: menu novo (Foto, Vídeo, Só no WhatsApp) e uma página única para Instagram, Facebook, Stories, Status, grupos e canais de vários números, sem agente ligado. Rota `POST /api/dashboard/social/post`, idempotente por `requestId`, resultado por lugar. A análise com IA da página antiga ficou como pedido opcional e no Estúdio de criativos. A tela antiga (`MetaOrganicConsole`) continua só para as contas de avaliação da Meta.
- WhatsApp: até 3 botões, lista ou pesquisa nos grupos; canal e Status recebem só texto e mídia. Usa a mesma fila de publicações (alvo `whatsapp_*`, uma entrega por número).
- Medição (migração 0371): `whatsapp_post_stats`, `whatsapp_post_people`, `whatsapp_link_clicks`; leituras, reações, respostas, votos e cliques por lugar. Leitura só com confirmação ligada e só a partir da publicação. Visualização de canal ainda não foi comprovada com canal real.
- Rotinas: Desempenho mostra cada rotina (`routine_id`, também em Stories e Status). "Criar rotina com esta postagem" repete texto, uma foto ou vídeo, um botão ou a pesquisa (`whatsapp_traffic_campaigns.source_post`), com cópia própria do arquivo e sem uso de IA. Lista e carrossel não são repetidos. Rotina continua exigindo agente ligado.
- Max: guia, permissões e contratos atualizados; publicar pede o sim do titular.
- Ensaio de 0370 e 0371 no banco de produção com rollback: 108 postagens de rotinas, 67 com link, 41 cliques. Nada foi gravado no ensaio.
- Publicado em 27/12/2026 às 15h03 (Brasília): `54dd66fa`, slot a; retorno em `e70ff3c2`, slot b. Migrações 0370 e 0371 aplicadas; cópia `social-0371-before-20261227T174957Z.dump`. Publicações, entregas e grupos idênticos antes e depois. Primeira leitura real: Stories do Instagram (8 visualizações na parte 1) e do Facebook (zero informado). Os 4 Status do dia foram ligados à publicação, ainda sem nenhuma leitura recebida.
- Pendente: primeiro envio real com botão a um grupo, com aprovação do titular; primeiro recibo real de Status e de grupo; primeiro canal real.

## 27/12/2026 — Números dos Stories e do Status, corte único de 30 segundos (no ar)

- **Corte:** Stories do Instagram, do Facebook e Status do WhatsApp usam o mesmo corte de até 30 s, um arquivo para os três. Vídeo de até 3 min vai inteiro (até 6 partes); acima disso, só um trecho, com aviso na tela. A legenda do Status sai só na primeira parte. YouTube acima de 15 min avisa que o canal precisa estar verificado.
- **Coleta (migração 0370):** `social_stories` guarda cada Story ou Status para sempre; `social_story_state` marca a próxima leitura de cada perfil (de hora em hora e uma última cerca de 12 min antes de sair do ar); a função `connectyhub-social-stories` roda a cada 5 min e só lê quem está na hora. Entra também o que foi postado pelo celular.
- **Instagram** esconde os números com menos de 5 pessoas (erro 10): fica "menos de 5", nunca zero. **Facebook** responde em `/{post_id}/insights` com `story_media_view`.
- **WhatsApp:** `POST /message/status` respondeu 504 em 27/12. A contagem usa os avisos de leitura (`messages_update` com `status@broadcast`), que antes eram descartados na entrada; `whatsapp_status_viewers` guarda só um código ilegível por pessoa. **Ainda não comprovado com um aviso real.** Quem desliga a confirmação de leitura não aparece.
- O WhatsApp devolve o código do Status em `Id` (maiúsculo), que não era lido: os envios anteriores ficaram sem código.
- **Telas:** selo "No ar" na linha e dentro da publicação; seção "Stories e Status" no Desempenho, também no resumo lido pelo Max.

## 27/12/2026 — Stories, Status e vídeo longo em partes

- **Release `e70ff3c2` ativa no slot b (27/12/2026); retorno em a com `44bf0331`**, compatível com a migração. **Migração `0369`** ensaiada com retorno, aplicada uma vez e registrada antes do código; cópia em `/opt/connectyhub/backups/social-0369-before-20261227T145347Z.dump` e funções anteriores em `social-0369-before-functions.sql`. Inngest registrado; posts, entregas e grupos idênticos antes e depois. Gerador da imagem do Story conferido dentro da candidata. **Nenhum envio real a Stories ou Status foi feito por esta versão**: o primeiro será com o Magno.
- **Republicar:** seção "Stories e Status · somem em 24 horas" (desmarcada por padrão) para Stories do Instagram, Stories do Facebook e Status do WhatsApp. Só bloqueia quando há outro a caminho; o que já saiu pode sair de novo. Um Story nunca entra no grupo do conteúdo.
- **Vídeo em partes:** 60 s no Instagram, 30 s no Facebook e no Status, até 10 partes por destino, cortes em pausas da fala. A próxima parte só sai depois que a anterior está publicada; em falha, para e continua daquela parte. Acima de 10 partes entra só o começo.
- **Fotos:** o publicador cria um segundo rascunho em formato Story; foto da biblioteca vira 1080 × 1920 sem corte.
- **Rotinas:** "Status" passou a "Status e Stories" (`instagram_story`, `facebook_story` em `whatsapp_traffic_campaigns`). Rotina só de Stories não exige WhatsApp ligado. Os Stories são planejados por último para um replanejamento não repetir.
- **Max:** as rotas são as mesmas; os campos de republicação entram no contrato gerado antes de cada build e as rotinas devolvem `instagramStory` e `facebookStory`.
- Testes completos: 7.262 passam; 13 falhas anteriores, nos mesmos 7 arquivos.

## 27/12/2026 — Botões das janelas, redes que faltam e canal do WhatsApp

- **Release `44bf0331` ativa no slot a (27/12/2026); retorno em b com `e32a6d09`.** Sem migração: só a proporção dos vídeos deitados do YouTube (`d1d1bdb9`). A primeira preparação falhou ao gravar a imagem (sessão do construtor expirou) e a segunda, com as etapas guardadas, terminou. Inngest registrado; posts, entregas e grupos idênticos antes e depois. Canal relido: exatamente oito vídeos deitados de até 3 minutos, todos com proporção.
- Release anterior `e32a6d09` (27/12/2026), sobre `cca79b96`, compatível com as migrações. Inclui `8f5520ee` (data e hora por clique, "A caminho das outras redes"), `cca79b96` (Shorts e vídeos do YouTube separados, filtro por duração) e a correção dos apagados. Inngest registrado; posts, entregas e grupos idênticos antes e depois.
- **Migração `0368`** (função `close_social_sync_scan` passa a considerar também os posts mais antigos): ensaiada com retorno, aplicada uma vez e registrada; cópia em `/opt/connectyhub/backups/social-0368-before-20261227T072946Z.dump` e a função anterior em `social-0368-before-function.sql`.
- **Apagados na rede:** até 500 posts por perfil, toda sincronização lê a lista inteira e confirma a falta com uma segunda leitura; o registro fica guardado e aparece em "Fora da rede". Perfis maiores: conferência semanal. X: só novidades, porque cobra por leitura. Conferido em produção: um único post marcado, o reel de 19/03/2026 que o dono apagou no Facebook.
- **Shorts:** releitura completa do canal real, 143 vídeos, 115 Shorts. Os oito vídeos deitados de até 3 minutos aparecem em YouTube Vídeos desde `44bf0331`.
- `tests/social-performance.test.ts` ("traz o passado em pedaços") falha conforme o horário do dia, também sem estas mudanças.
- Release anterior `97d45964`. Migração **`0367`** (destino `whatsapp_channel`) ensaiada com retorno, aplicada uma vez e registrada antes do código; cópia em `/opt/connectyhub/backups/social-0367-before-20261227T060535Z.dump`. Inngest registrado; posts, entregas e grupos idênticos antes e depois.
- No ar: cor dos botões nas janelas, "Falta em" por publicação, janela de agrupar com ícones e capa, canal do WhatsApp separado dos grupos.
- **Republicar, também no ar:** `d5944673` ("Conferi e continuar" no lugar da caixa, barra de andamento, conteúdo a caminho dentro da linha de origem). Sem migração.
- **Rotinas de grupos, canais e status:** código não alterado. As três rotinas de tráfego existentes estão desligadas; a última postagem automática foi em 07/11/2026.
- **Canal:** só aparecem canais que o número administra. O painel não lê mensagens do canal, então pede confirmação antes do primeiro envio de cada conteúdo. O único canal cadastrado é o da Búffalo Mass (teste, conexão arquivada); a ConnectyHub ainda não tem canal. Nenhum envio real foi feito.

## 27/12/2026 — Painel compacto, todo o período e Financeiro

- Release `843f0c30` ativa no slot a; retorno em b com `59ec55d6`. Sem migração. Inngest registrado; posts, entregas e 92 grupos idênticos antes e depois. Falta ver o Financeiro aberto na tela do admin logado e testar em celular físico.

- **Compactação:** regra única em `globals.css` para todas as telas do painel; conferida sobre as telas reais do admin a 1567 e 375 px. Conferida depois no ar no admin e no início do painel de cliente.
- **Todo o período** é o padrão de Desempenho (`days=0`) e de Publicações. Os totais das publicações antigas passam a ser buscados em todas as redes, menos no X (custo por leitura, 90 dias). YouTube passa a ler desde o primeiro vídeo.
- **LinkedIn:** a Página ConnectyHub foi escolhida e sincronizada. O próprio LinkedIn informa total de 2 publicações nela (criada em 03/12/2026); o histórico está completo. Perfil pessoal não é liberado pela rede.
- **Financeiro:** `/admin/financeiro` caía com "Custo compartilhado indisponível" desde o reajuste de 20/12: uma tarifa de voz vencida aponta para outra vencida. A primeira correção (`59ec55d6`, ler mais de 1000 tarifas) não resolvia; a segunda usa o custo registrado nas vencidas. Antes de publicar, as nove consultas da tela foram rodadas com dados reais, só leitura. A cobrança não foi afetada.
- **API de IA:** chamadas da Vision Business Group falham desde 24/12 com saldo de créditos zerado.

## 27/12/2026 — Desempenho de todas as redes e topo compacto de Publicações

- Release `13dde85d` ativa no slot a; retorno em b com `07ff3a9f`, compatível com as migrações. Cópia anterior: `/opt/connectyhub/backups/social-0366-before-20261227T024157Z.dump` e a função antiga ao lado. Inngest registrado.
- **Conferido em produção, só leitura:** tela do admin aberta com números reais iguais aos da prévia; 10 contas lidas sem falha; posts, entregas e 92 grupos idênticos antes e depois. Falta: painel de cliente logado, pergunta real ao Max e o fim do histórico do Instagram e do Threads, que chega em pedaços de 30 dias.

- **Desempenho** é a primeira aba de Redes sociais no admin e no cliente: todas as redes, lado a lado ou uma, em 7, 30, 90 dias e 12 meses, contra o período anterior. `/meta/analise` redireciona para ela. O Max lê `GET /api/dashboard/social/performance?summary=1`.
- **Migração `0366`** (tabelas `social_account_days` e `social_stats_state`, colunas `stats` em `social_remote_posts`) e `0365` (reconectar mantém a conta escolhida) ensaiadas com retorno, aplicadas uma vez e registradas antes do código. Coleta: rotina `connectyhub-social-stats`, a cada 5 minutos para a fila e uma vez por dia por conta; é preciso registrar no Inngest.
- **Janela de um dia da Meta:** `since` à meia-noite devolve também o dia anterior e dobra os números. A coleta começa um segundo depois; conferido com 28 dias reais do Instagram: soma diária 161, total oficial 161.
- **Limites:** TikTok e X não dão números por dia, contam no dia do post. X só lê posts dos últimos 90 dias na primeira vez e 30 dias depois, uma vez por dia, por custo. YouTube é relido inteiro e dados sem releitura em 29 dias são apagados. LinkedIn depende de escolher a Página em Contas conectadas; sua leitura diária não foi provada com a coleta nova.

## 26/12/2026 — Sincronização automática das redes conectadas e vídeos do X

- Release `07ff3a9f` ativa no slot b; retorno em a com `4bda8cb1`, compatível com a migração. Migração **`0364`** (tabelas `social_remote_posts` e `social_sync_state`, só para o serviço) ensaiada com retorno, aplicada uma vez e registrada antes do código. Cópia anterior: `/opt/connectyhub/backups/social-0364-before-20261227T010140Z.dump`. Inngest registrado (`connectyhub-social-content-sync`, a cada 5 minutos e ao conectar).
- **Funcionamento:** histórico ao conectar, novidades ao abrir e uma vez por dia, leitura completa semanal, botão "Sincronizar agora". No X só são pedidas publicações mais novas que a última guardada, por custo. "Fora da rede" exige duas leituras completas sem o conteúdo. YouTube e TikTok saem após 29 dias sem serem vistos; desconectar apaga a cópia.
- **Conferido em produção, só leitura:** 11 contas lidas sem falha. ConnectyHub Interno: Facebook 20, Instagram 34, YouTube 143, TikTok 151, Threads 6, X 151, LinkedIn 2. O botão releu as sete redes sem duplicar. Publicações, entregas e 92 grupos idênticos antes e depois.
- **Vídeos do X:** o X recusava o vídeo ao receber o nosso endereço de origem; as páginas de Publicações deixaram de enviá-lo. 32 de 32 vídeos carregaram, e um agrupado real de cinco redes foi conferido.
- **LinkedIn:** a conexão de teste vale para a Página ConnectyHub. Perfil pessoal exige `r_member_social`, restrita a aprovados.
- **Pendente:** ícones do Threads, X e LinkedIn aparecem claros no painel; corrigido na cópia, entra na próxima publicação. Falta provar com uma postagem nova feita pelo celular.

## 26/12/2026 — Enviar o vídeo pelo celular e marca de outra rede como aviso

- Release `4bda8cb1` ativa no slot a; retorno em b com `52c37b50`, compatível com a migração. Migração **`0363`** (tabela `social_phone_uploads` e prazo de limpeza) ensaiada com retorno, aplicada uma vez e registrada antes do código. Cópia anterior: `/opt/connectyhub/backups/social-0363-before-20261226T232526Z.dump`.
- **Celular:** QR Code de dez minutos, uso único, preso à publicação; `/enviar-video` é pública, sem rastreio nem indexação, e só o hash do código fica no banco. Só MP4. Vale para todos os clientes com publicação liberada, mesmo sem envio grande no computador.
- **Limpeza:** arquivo do celular sai um dia após entrar no ar em todas as redes escolhidas, ou um dia após o envio se ninguém o usar.
- **Marca do TikTok** deixou de bloquear: o painel prefere a cópia sem marca e, sem outra, o titular decide.
- **Conferido em produção, sem envio:** saúde, página pública, código inventado recusado, acesso sem sessão recusado. Publicações, entregas e 92 grupos idênticos antes e depois; prazos dos 37 arquivos existentes inalterados. Admin e cliente percorridos só com dados simulados.
- **Falta provar:** envio real por um celular e a primeira publicação com esse arquivo (vídeo do Instagram de 14/08).

## 26/12/2026 — Republicar a partir de qualquer rede, com fonte limpa e trava de duplicidade

- Release `52c37b50` ativa no slot b desde 26/12, às 18h54; retorno em a com `c4c7adfa`, já incluída e compatível com a migração. Migração **`0362`** (só acrescenta funções e dois gatilhos) ensaiada com retorno, aplicada uma vez e registrada antes do código; a `0361`, já aplicada, também foi registrada. Cópia anterior das quatro tabelas: `/opt/connectyhub/backups/social-0362-before-20261226T213853Z.dump`.
- **Conferido em produção, sem envio:** caso do Instagram bloqueado com motivo; vídeo real recuperado e validado; grupo de 5 redes libera só Threads e LinkedIn; janela percorrida até a escolha de quando publicar; entrega repetida recusada no banco em transação desfeita. Publicações, entregas e 92 grupos idênticos antes e depois.
- **Lentidão conhecida:** quando nenhuma cópia chega a 1080p, a busca lê todas as redes do grupo e levou 77 s.
- **Cliente:** a tela não foi aberta em produção; a sessão de admin é redirecionada e a conta cliente dela está com o plano suspenso. Foi testada só com dados simulados.
- **Caso do Instagram `18096043250573063` (14/08):** leitura autorizada respondeu 200, vídeo com capa e sem `media_url`; `copyright_check_information` em andamento (na conferência após publicar, passou a `error`; arquivo ainda retido). O Instagram retém o arquivo (limite externo). O defeito do painel era esconder o motivo, não procurar em outro lugar e pedir arquivo local.
- **Fonte:** original da biblioteca, arquivo da rede de origem, depois cópia comprovada em outra rede. Baixam: Instagram (salvo retenção), Facebook, Threads, X e LinkedIn; os dois últimos e o Threads por publicação ainda sem prova com arquivo real. TikTok e YouTube informam só capa, texto e duração.
- **Prova de identidade:** capa igual a uma cena não basta; vídeos reais diferentes têm a mesma abertura. Exige também texto ou duração; sem isso, o titular decide. A marca automática reconhece só a do TikTok que troca de canto; a prévia conferida é obrigatória.
- **Duplicidade:** `social_content_state` e `assert_social_content_free` (trava por organização) no agendamento, na nova tentativa e antes da entrega. 200 pedidos simultâneos em Postgres 17 descartável, sem rede: 10 conteúdos, 10 envios, 190 recusas.
- **Falta provar:** publicação real pelo novo caminho e detecção da marca em um vídeo real marcado.

## 26/12/2026 — Publicar nas redes que faltam, excluir rascunho e carrossel completo

- Release `c4c7adfa` ativa no slot a; retorno em b com `82aa3239`, já incluída. Migração `0361` (`social_posts.archived_at/archived_by` e `archive_social_draft`, só para o serviço).
- **Redes que faltam:** botão em Publicações e no menu de cada linha; até 20 conteúdos por vez; redes incompatíveis desmarcadas com motivo; texto por rede; agora, agendado com intervalo ou rascunho. Cria uma publicação por rede, com `draft.origin`; ao ir ao ar, entra no grupo do conteúdo original. O arquivo vem da biblioteca ou do Instagram, Facebook e Threads. YouTube, TikTok, X e LinkedIn não devolvem o arquivo: o titular escolhe o vídeo. Fotos e carrosséis só entre Instagram e Facebook.
- **Excluir rascunho:** arquiva só rascunho sem nenhum envio. Publicações, grupos, métricas, histórico e mídia não são tocados.
- **Carrossel:** Instagram, Facebook, Threads, X e LinkedIn mostram todas as mídias, em ordem. O TikTok entrega só a capa pela API; as fotos aparecem no player oficial.
- **Prova real:** arquivo de um vídeo do Instagram recuperado, rascunho criado para o Threads, repetição recusada e rascunho excluído pela tela; carrosséis reais de Instagram, Facebook e Threads abertos; 92 grupos intactos. A cópia desse vídeo ficou na biblioteca.
- Max (repositório próprio, commit local `1ddd4fd`, programa gerado em 26/12 às 17h09; entra no próximo reinício): segundo envio no mesmo chat, textos longos inteiros e fim do bloqueio que confundia recado com consulta de clientes. Provado com envio e resposta no Claude, Codex e Antigravity, curto e longo, chat novo e existente, tela e segundo plano. No Antigravity, o chat novo é criado em segundo plano.
- **Falta provar:** publicação e agendamento reais por esse caminho, com a entrada automática no grupo, e os envios feitos por voz no Max reiniciado. Vídeo privado do TikTok não recebe identificador público e pode precisar de agrupamento manual.

## 26/12/2026 — Histórico completo das redes para o Max e Central Google em Site e buscas

- Release `a20c7a6a` ativa no slot a; retorno em b com `81a3a3da`, já incluída. Sem migração. Saúde, home, login, rotas protegidas (307) e Inngest conferidos.
- **Busca de publicações:** `social_scan` lê todas as páginas de cada rede em segundo plano (só na memória do processo, por uma hora), continua de onde uma rede caiu e detecta páginas repetidas. **Prova real, só leitura:** 7 redes completas, 507 publicações, 65 sugestões sem repetição entre páginas; os 4 grupos salvos intactos. Sugestões por texto precisam de conferência; o vídeo em si não é comparado.
- **Central Google** é aba de Site e buscas nos dois painéis; endereço, conexões e dados iguais.
- Max (repositório próprio, commit local `51ec1b5`, programa gerado em 26/12 às 13h01): tarefa autorizada segue até o fim; continua conversas existentes do Claude, Codex e Antigravity; avisos só com a voz dele, e sem resposta ele guarda o recado e volta ao escritório.
- **Provado com envio e resposta:** Antigravity nova e existente, na tela e em segundo plano; Codex existente na tela, nova e existente em segundo plano; Claude novo e existente em segundo plano, e entrega em conversa aberta. Os testes em segundo plano do Codex e do Claude usaram os mesmos comandos do Max, fora do programa dele.
- **Falta provar:** conversa nova na tela do Claude e do Codex (os aplicativos pedem que o titular confie na pasta) e tudo por voz no Max reiniciado, inclusive a chamada de presença.

## 25/12/2026 — Suporte da clone Eliane, ligação com recado, Central Google e contas para o Max

- Releases `8c65cbde` e `81a3a3da` (correções visuais). Migrações `0359` (ligação com recado) e `0360` (`support_cases`, `support_actions`, RLS ativa). Receptor de voz `8c65cbde` ativo; anterior parado como `connectyhub-voice-receiver-pre-8c65cbde`.
- **Clone Eliane:** só na linha da sede, em conversa privada. O número precisa ser de uma única conta. Consulta créditos, consumo, produtos e agentes; não concede créditos. Link de nova senha exige número confirmado por código, vale uma hora, uma vez, no máximo três por hora, e não fica no histórico. O que não resolve vira caso com provas e aviso ao Max. Lição nova para ela espera o sim do titular.
- **Senha:** causa encontrada: não existia recuperação na tela de entrada. Agora `Esqueci minha senha` abre o WhatsApp da sede; `/nova-senha` cria a senha e desconecta os outros aparelhos.
- **Max:** leituras `connections`, `conversations` e `support_cases`; as três responderam pela porta assinada deste computador. Ordem de ligação pelo dono não pede segunda confirmação; mensagem a uma pessoa continua esperando o sim.
- **Telas:** Central Google aberta com dados reais; WhatsApp Business como última aba do Atendimento; botão único de bloqueio e Ficha do lead.
- Max (repositório próprio, commit local `0ae0fd3`): autorização não cai mais quando a câmera vê um rosto sem nome; avisos da agenda só por voz; Gemini pelo Antigravity na rodada das IAs. Programa gerado em 25/12 às 21h37; entra no próximo reinício.
- **Falta provar:** ligação com recado real, atendimento de suporte real, link de senha até o fim com uma conta de cliente e a conversa longa com o Max novo. O suporte por ligação ainda não consulta a conta; funciona no WhatsApp.

## 25/12/2026 — Agenda do Max, correções com aprovação e páginas novas (Etapas 5, 6 e 7)

- Release `be1beb73` ativa no slot b; retorno em a com `87c6a1a4`, já incluída. Migração `0358` (`max_agenda_items`, `max_agenda_orders`, RLS ativa). Saúde, páginas, `/admin` (307), API da agenda sem sessão (403) e Inngest conferidos no endereço público.
- Agenda da administração → Compromissos do Max. Leitura pela porta assinada deste computador respondeu com uma reserva real.
- Textos das páginas aprovados pelo titular: cinco páginas novas em `/solucoes`, imobiliárias refeita, preços do catálogo nas páginas, em `llms.txt` e em `llms-full.txt`.
- Max (repositório próprio, commits locais): rotina das 10 perguntas às segundas, quartas e sextas, 9h, e `improve.rs`, que corrige em cópia separada após o sim. Correção do painel termina testada, sem publicar.
- **Falta provar:** correção completa pedida por voz, reinício sozinho com a versão nova, rotina no horário e a aba da Agenda vista na tela.
- **Pendente do titular:** loja de teste Buffalo Mass continua pública e listada em `llms-full.txt`; perfis em sites de avaliação dependem de cadastro dele.

## 25/12/2026 — Max usa as ações do painel (Etapa 4)

- Release `87c6a1a4` ativa no slot a; retorno em b com `7bf5d5c3`, já incluída. Migração `0357` (`max_panel_changes`). Saúde, páginas públicas, `/admin` (307), porta do Max sem assinatura (401) e Inngest conferidos.
- Pela porta assinada deste computador, ainda na candidata: leitura de Agenda, Ligações, Meta Ads, rascunhos do Google Ads, clone Eliane e planos; uma mudança livre com o mesmo valor (fuso da Agenda); espera, cancelamento, confirmação única e recusa. Credenciais, cartões e empresa de fora foram barrados.
- **Falta provar:** por voz no Max novo (gerado em 25/12 às 17h06, sem commit); campanha ativada, verba alterada, ligação feita e instrução do clone alterada de verdade. Nada disso foi executado nos testes.
- Cobertura e limites: [Max e painéis](max-cobertura-paineis.md).

## 25/12/2026 — Max e clone Eliane atualizados a cada publicação

- Release `7bf5d5c3` ativa no slot b; retorno em a com `298af005`, já incluída. Migração `0356` (`panel_releases`). Saúde, home, login, privacidade, rota protegida (307), porta do Max sem assinatura (401) e registro do Inngest conferidos.
- O mapa de telas é refeito em todo build (`prebuild`). `panel_releases` guarda cada versão e o que entrou, saiu, mudou de nome ou foi alterado. As novidades escritas ficam em `src/lib/panel-map/news.json`.
- **Clone Eliane:** checagem de hora em hora (minuto 20); só trabalha quando há versão nova. **Prova real:** atualizada sozinha às 16h20, sete minutos após a publicação. O texto dela deixou de conter total de empresas, eventos de auditoria, menus da administração, versão do sistema e caminhos do código, que antes entravam no atendimento.
- **Max:** operações `panel_map` e `panel_news`; `maxReads` anuncia novas leituras sem exigir programa novo. As três leituras responderam pela porta assinada deste computador. Programa novo gerado em 25/12 às 15h57, com alterações ainda sem commit no repositório do Max.
- **Falta provar:** o Max aberto com o programa novo, por voz. Casos de clientes: nenhum aprovado está cadastrado; o clone é orientado a não inventar.
- Disco da VPS: com autorização do dono, 96 imagens antigas `connectyhub-app` apagadas em 25/12; ficaram as 10 mais recentes. Uso caiu de 93% para 77% (68 GB livres). Os commits das imagens apagadas existem no Git local; volumes e dados não foram tocados.

## 25/12/2026 — Presença nas IAs (administração)

- Release `298af005` ativa no slot a; retorno em b com `141c9a67`, já incluída. Saúde, home, login, privacidade, rotas protegidas e registro do Inngest conferidos; tela aberta no ar com a sessão do dono.
- Situação no Google conferida no ar em 25/12: 15 de 15 páginas públicas indexadas.
- Disco da VPS em 93% após a publicação: limpar pacotes e imagens antigas antes das próximas.
- Tela `/admin/presenca-ias`, ao lado de Busca orgânica: 10 perguntas fixas, resultado por IA, empresas citadas, sites consultados, pessoas vindas de IAs, robôs que leem o site, situação das páginas no Google e melhorias com antes e depois. Migração `0355`.
- **Primeira rodada, 25/12: 0 de 20.** Codex e Claude, 10 perguntas cada, com pesquisa na internet, pelos programas oficiais do computador do dono (`scripts/ai-presence/round.mjs`). Os dois recebem sozinhos o e-mail ou o AGENTS.md do dono; por isso as respostas ficam marcadas como "feita pela nossa conta". Resposta do Codex não é idêntica à do site do ChatGPT.
- Respostas nunca são apagadas; uma nova leitura no mesmo dia substitui a anterior só no cálculo.
- Robôs são contados no `proxy`, depois da resposta e pelo nome que declaram; não há prova de identidade.
- Max: operações `ai_presence` (ler) e `ai_presence_save` (guardar rodada) prontas no servidor. **Ainda não ligadas no aplicativo do Max** nem com rotina (Etapa 5).
- Gemini: os termos do Antigravity permitem a CLI oficial `agy` em modo automático; ela não está instalada. Até lá, entra por "Colar respostas".

## 25/12/2026 — E-mail da loja ligado à ficha do visitante

- Release `77431ae7` ativa no slot b; retorno em a com `0816d77c`, já incluída. Sem migração. Saúde oficial, home, login, privacidade e painel (307) conferidos.
- O campo de e-mail do rodapé da Vitrine Pro descartava o que era digitado; agora grava no lead da loja, com texto, versão e data da autorização. O campo continua desligado por padrão no editor (Rodapé, Cadastro para ofertas).
- O cadastro une o e-mail à ficha aberta na chegada (`site_visitors`): frio passa a quente, com sessões, push e localização do mesmo navegador. Quem desligou o rastreamento não é ligado.
- E-mail digitado não prova identidade: se já pertence a outro lead, a visita é ligada só no painel e o navegador não é reconhecido como aquele lead. A resposta pública não devolve mais o `leadId`.
- **Prova real:** na loja ConnectyHub Interno, visita gravada como `frio` e, após o cadastro, `quente` com lead, autorização e jornada. Ficou o contato de teste `teste-rodape-20261225@example.com`.
- **Não comprovado no ar:** cadastro pela tela do rodapé numa loja com o campo ligado e a união com o WhatsApp a partir de um lead só com e-mail.

## 24/12/2026 — Agenda: mensagem da reunião e mensagem de mudança

- Produção `07799c06` no slot a (retorno em b com `d3ac33af`), migração `0353` aplicada.
- Formato aprovado pelo dono, com prévia real entregue: a primeira mensagem traz data e o botão Entrar na reunião; a segunda, "Precisa mudar o horário?" com Remarcar e Cancelar. Sem sala do Meet, vai uma mensagem só, com data, Remarcar e Cancelar.
- São duas mensagens porque o WhatsApp Web não exibe mensagens que misturam botão de link com botão de resposta.
- O cartão nativo de evento (`/send/event`) não é mais usado na agenda: as respostas Vou, Talvez e Não vou são fixas, ele não aceita outros botões, e o cartão com o Meet em `joinLink` não apareceu no aparelho no teste real.
- A mensagem espera até 3 minutos pela sala; se ela atrasar, vai com Remarcar e Cancelar, e o link segue separado.
- "Sair da lista" continua só no lembrete e no aviso de cancelamento.
- Confirmar a presença não invalida os botões já enviados; mudar o horário invalida.
- **Falta provar:** o formato novo num agendamento feito pela conversa, os toques em Remarcar e Cancelar, o lembrete e o pós-reunião.

## 24/12/2026 — Agenda interna conectada ao Google

- Produção `cf84261d` no slot a (retorno em b com `f376cc57`). No painel administrativo, com a conta Google da ConnectyHub: Agenda conectada em "Reunião desenvolvimento" (Meet ligado) e "Ligação comercial" (sem Meet), e Meet conectado no Pós-reunião. A consulta de horários com o Google respondeu nas duas agendas.
- O titular relatou que a conexão voltava como desconectada. Não foi reproduzido: funcionou nas 3 autorizações. Não havia registro do motivo; o código passa a anotar `google_connection_failed`.
- **Teste real com o contato do titular (17h37 às 17h42):** reserva pelo painel, sala do Meet, remarcação (mesmo link), cancelamento e 10 avisos aceitos pelo WhatsApp para contato e responsável. Lembretes antigos descartados. Reserva de teste cancelada também no Google.
- **Não comprovado:** marcação pela conversa com a Eliane, chegada do lembrete de 30 min e pós-reunião de um encontro encerrado.
- **Remarcação:** o contato recebe um texto com o novo horário e o pedido para desconsiderar o convite anterior, em vez de um segundo convite. Publicado, coberto por teste automático, ainda sem envio real.
- Feriados não estão bloqueados: a agenda oferece 25/12 às 9h.
- Link de reunião do WhatsApp: a Orkesio não documenta a criação. A biblioteca meowcaller pública tem `CreateCallLink`; o motor do SDK não a expõe. Falta um teste real, que depende do titular.

## 24/12/2026 — Voz: despedida antes do limite, ligação em curso e barulho

- App `05a1fdc5` no slot a (retorno em b com `e69b8603`). Motor `connectyhub-voice-receiver:c6ad824c`. Migração 0352 aplicada (`voice_line_controls.live_call`).
- **Fim do tempo:** faltando `warn` segundos (padrão 60) o agente diz que precisa desligar por outra ligação e oferece seguir por mensagem; nos últimos 15 s se despede. Nunca fala em limite, por decisão do titular. 8/8 conversas de texto com o modelo real.
- **Ligação em curso:** a página Ligações mostra contato, número, tempo e Encerrar, em todas as linhas da empresa. A conversa ao vivo só existe em ligação gravada, só para quem administra, e é apagada ao desligar.
- **Barulho:** filtro de vozes ao fundo fixado na criação do agente; `noise.ts` troca o fundo por silêncio quando a voz principal some. Teste com áudio sintetizado e serviço real, acertos por 3 falas: rua 9/9, aeroporto 9/9, aeroporto muito cheio 8/9 (antes quase zero), silêncio 9/9. **Fraco:** outra pessoa falando perto sem parar, 4/9.
- A gravação da ligação real das 15:47 ficou pronta: a correção do agente atualizado (PATCH) está comprovada.
- **Não comprovado em ligação real:** despedida, tela de ligação em curso e barulho.
- **Próximo, em estudo:** central com vários números. O WhatsApp não encaminha ligação de um número para outro. O SDK aceita até 8 motores por número e diz que a segunda ligação toca nos outros; falta provar com duas ligações reais simultâneas. A conta ElevenLabs informa 10 pedidos de voz simultâneos; o limite de conversas de agentes não foi conferido. `VOICE_MAX_LINES` está no padrão 6.

## 24/12/2026 — Google Ads: simulador, produtos, marcas e organização

- Release f376cc57 ativa no slot b; retorno em a com 05a1fdc5 (voz), já incluída. Sem migração própria. Saúde oficial, login, privacidade, rota protegida (307), API sem sessão (401) e registro do Inngest conferidos.
- Campanhas: simular verba e lance, escolher colunas (guardadas no navegador), etiquetas, data de início, avisos de promoção (até 14 dias, com confirmação) e códigos nos links.
- Públicos personalizados por buscas e sites; listas de marcas em Performance Max e Pesquisa com IA (Pesquisa comum usa lista de palavras); assuntos buscados na Performance Max; produtos da loja com opção de tirar e devolver ao anúncio.
- Comandos conferidos no Google só em modo de validação, sem criar nada. Telas conferidas em 390 px com dados simulados; em 1280 px, só o gerenciador.
- **Não comprovado com campanha real:** simulação do próprio Google, tirar produto do Shopping, lista de marcas no Shopping e aviso de promoção restrito a campanhas escolhidas.

## 24/12/2026 — Tag do Google no admin

- Release e69b8603 ativa no slot b; retorno em a com 1ee4125f. Sem migração. Saúde oficial, login, privacidade, rota protegida (307), API sem sessão (401) e registro do Inngest conferidos.
- O quadro "Tag do Google na sua loja" passa a abrir a empresa interna no admin. Antes consultava a empresa de cliente do administrador e respondia "Empresa fora do workspace atual." Outras empresas continuam recusadas (403).

## 24/12/2026 — Gravação perdida quando o agente de voz era refeito

- Chamada recebida de outro número às 12:39 (108 s, atendida) ficou com a gravação `failed`. Áudio não recuperável.
- **Causa provada:** depois da ligação as orientações mudaram, o motor apagou o agente na ElevenLabs e criou outro. Apagar o agente faz as conversas dele responderem 404, antes de a rotina copiar o áudio.
- **Correção:** o motor atualiza o mesmo agente (PATCH), e não o apaga enquanto houver gravação `pending` ou `refused`. A ordem da base e das ofertas ficou fixa, para não gerar mudança à toa.
- Só o motor foi trocado: `connectyhub-voice-receiver:26491e07`, linha pronta. App em produção segue `1ee4125f`, que já contém esta frente até `fd844003`.
- Provas: conversa e áudio continuaram abrindo após três atualizações do agente de teste. Em produção, duas mudanças de limite mantiveram o mesmo agente; limite devolvido a 600 s.
- **Não comprovado:** gravação de uma nova ligação real com o motor corrigido.

## 24/12/2026 — Google Data Manager: permissão separada

- Release 1ee4125f ativa no slot a; retorno em b com bfb697b4. Sem migração. Saúde oficial, login, privacidade e rota protegida (307) conferidos.
- A permissão `datamanager` é pedida à parte, em Públicos (lista de clientes) e Conversões (vendas). Antes da verificação, só a empresa interna da ConnectyHub pode pedir; clientes dependem de `GOOGLE_DATA_MANAGER_ENABLED=true`. Ter a permissão concedida basta para os envios.
- Política de Privacidade descreve o envio da lista de clientes. Data Manager API ativada no projeto `gen-lang-client-0089240657`.
- **Verificação enviada em 24/12/2026 e em análise**, no mesmo pedido da Agenda (`calendar.events.owned`, 22/12), com texto e vídeo únicos: https://youtu.be/GJtS2QEZfrg (não listado). O Google informa de 4 a 6 semanas e o primeiro e-mail em 3 a 5 dias. Depois da aprovação, ligar `GOOGLE_DATA_MANAGER_ENABLED=true`.
- Envio real de lista conferido: três contatos inventados aceitos pelo Google na conta 201-148-0762 ("Demo customers (test data)"). Conversão "ConnectyHub · Venda da loja" criada só para medir; envio de vendas desligado.
- **Pendente:** primeiro envio real de venda.

## 24/12/2026 — Google Ads: edição sem duplicar, públicos, bloqueios e teste A/B

- Release bfb697b4 ativa no slot b; retorno em a com 7067e323 (retirada de créditos pelo Max), já incluída nesta versão. Sem migração e sem rotina nova. Saúde oficial, login, privacidade, rota protegida (307), API privada sem sessão (401) e registro do Inngest conferidos.
- Editar campanha no ar: textos, imagens, logotipo, vídeos e página de Performance Max, Display e Geração de demanda; horário; aparelhos; público da Pesquisa; recursos do anúncio (incluir, desligar e ligar, sem apagar).
- Criar: preços, promoção e 248 públicos prontos do Google com nome em português (`src/lib/google-ads/interests.ts`, lidos em 24/12 e disponíveis no Brasil).
- Detalhes: por que não aparece mais, textos e imagens, páginas, sites e aplicativos. Campanhas: Bloqueios (lista única de palavras; sites, canais, aplicativos e jogos) e Testes A/B em Pesquisa e Display.
- Conferido no Google em validação, sem criar nada: as consultas novas, plano de Pesquisa com preços, promoção e públicos, lista de palavras e bloqueios. Telas conferidas em 390 e 1.280 px com dados simulados.
- **Lista de clientes desligada:** depende do escopo Data Manager e de `GOOGLE_DATA_MANAGER_ENABLED=true`. Os contatos são transformados em códigos no navegador.
- **Fotos na Pesquisa:** o Google recusou na conta atual; a tela permite tentar depois e explica a recusa.
- **Impossível pela API:** relatório de concorrentes (sem permissão) e criação de campanhas de Vídeo.
- **Falta homologar com campanha real:** alterar anúncio no ar, aparelhos (inclusive religar em Performance Max), relatórios com números e o ciclo completo do teste A/B.
- Testes: 23 novos aprovados. Na bateria completa, as falhas são anteriores ou de sobrecarga e passaram isoladas; `companies.test.ts` e `agent-card-photos.test.ts` também falham isolados, em arquivos que esta versão não alterou.

## 24/12/2026 — Google Ads: recursos obrigatórios completos

- Release b4075dfa ativa no slot a; retorno em b com fd844003 (voz), já incluída nesta versão. Sem migração e sem rotina nova. Saúde oficial, login, privacidade, rota protegida (307), API privada sem sessão (401) e registro do Inngest conferidos.
- Entregue: todas as conversões na conta e nas campanhas; lance estimado para a 1ª página e a 1ª posição; correspondência de cada termo pesquisado; estratégias de lance compartilhadas com relatório; destaques da conta inteira; "Recomendações do Google Ads" só com as aplicáveis no painel; trecho do Google Ads na Política de Privacidade.
- Conferido no Google em 24/12, em validação, sem criar nada: consultas do painel, destaque da conta, estratégias em Pesquisa e Display e os 20 modelos de psicologia e fotografia. A validação recusou a leitura dos recursos na tela de editar campanha; corrigida com outras três consultas de mesma regra e aceitas em seguida.
- Pacote do pedido de acesso Padrão pronto em `docs/google-ads-acesso-padrao` do checkout Principal. **Não enviado**; pedir só perto de 15.000 operações por dia.
- **Falta homologar:** campanha real, aplicação de recomendação real, botão de WhatsApp, lead real, Shopping e uso em sessão real de cliente.
## 24/12/2026 — Retirada de créditos pelo Max

- App `7067e323` no slot a; `3ed2cf36` no slot b para retorno. Migração 0351 aplicada e registrada; próxima livre 0352. Estrutura anterior em `/opt/connectyhub/backups/migrations/pre-0351-20261224T150314Z-max-remove-credits-schema.sql`.
- Ação assinada `remove_credits`: quantidade exata ou `removeAll` explícito, com prévia e recibo. Vale para conta bloqueada ou vencida, com as regras do painel. Dispositivos sem acesso total precisam da nova permissão.
- Painel conferido com login: 1 crédito retirado e devolvido na conta Revisão Meta; recusa por saldo exibida na janela. Max conferido com prévia assinada real, sem confirmar. **Não comprovado:** ordem por voz com confirmação real.

## 24/12/2026 — Controles administrativos do cliente

- App `3ed2cf36` no slot b; `b4075dfa` no slot a para retorno. Migração 0350 aplicada e registrada; próxima livre 0351. Cópias em `/opt/connectyhub/backups/migrations/pre-0350-20261224T142209Z-customer-controls-*` (estrutura e limites). Inngest com 86 funções.
- Retirar créditos de IA funciona com conta bloqueada, vencida ou com teste expirado. Ensaio com ROLLBACK no banco real: nove carteiras com saldo, saldos idênticos depois. Os demais botões estão na [auditoria](controle-manual-contratos-2026-10-12.md).
- Tela com login e retirada pelo Max: ver o registro acima.

## 23/12/2026 — Painel do Google Ads

- Release ce67d3ee ativa no slot b, retorno em a com cc8c5d17. Migração 0349 aplicada e registrada: oito tabelas `google_ads_*` e a função `import_google_ads_lead`, com RLS e acesso só do servidor. Cópia da estrutura em `/opt/connectyhub/backups/migrations/pre-0349-20261223T234658Z-google-ads-panel-schema.sql`. Saúde oficial, login, rotas protegidas (307) e API privada sem sessão (401) conferidos.
- Entregue para cliente e administração: campanhas, criação (modelos por profissão, IA, do zero e rascunhos), termos pesquisados, públicos, leads, conversões, regras, avisos, relatórios, recomendações e histórico. Três rotinas novas no Inngest: avisos, regras com relatórios, leads com vendas.
- **Limite diário do Google:** é um só para todos os clientes. O console, lido em 23/12 às 20h50, mostra nível **Básico**, com 15.000 operações por dia em contas de produção (o valor de 2.880 anotado antes estava desatualizado). O teste em massa dos modelos esgotou o limite em 23/12 por volta das 20h; a previsão de retorno é 5h de 24/12. Não repetir testes em massa. O nível Padrão só deve ser pedido perto desse limite (recursos exigidos completados em 24/12). Pedido não enviado.
- Testes: 14 falhas e dois arquivos do piloto de voz que já falhavam na versão anterior; nenhuma nova. Conferência visual em 390 e 1.280 px com dados simulados, não em sessão real.
- **Falta homologar:** campanha real, entrega do botão de WhatsApp, lead real e Shopping (sem Merchant Center vinculado utilizável). O envio de vendas ao Google depende da verificação do escopo Data Manager e de `GOOGLE_DATA_MANAGER_ENABLED=true`. Os termos do formulário de leads devem ser aceitos pelo titular em cada conta.

## 23/12/2026 — Aviso de gravação depois do cumprimento e player com ondas

- App `fd844003` no slot b (`20f204f8` no slot a para retorno), com o painel do Google Ads (`ce67d3ee`) incorporado. Motor `connectyhub-voice-receiver:20f204f8`, linha pronta. Sem migração; próxima livre 0350. Inngest com 86 funções.
- Decisão do titular: avisar em **todas** as ligações gravadas, mas só depois que a pessoa responde ao cumprimento. Vale para recebidas e realizadas. Se a transcrição não tiver o aviso, a gravação é descartada.
- Primeira ligação real gravada: 164 s, transcrição dos dois lados e resumo. O arquivo guardado abre e toca em Chromium de teste.
- No Chrome do titular o player anterior não tocou: resposta 206 correta, transferência interrompida no início. **Causa provada depois:** no Chrome atual `scrollIntoView` devolve uma promessa; o efeito a retornava e o React derrubava a página inteira ao abrir a gravação. Corrigido e coberto em `panel-check.mjs`. O novo player (`voice-player.tsx`) baixa o áudio inteiro, desenha as ondas, toca em 1x, 1,5x e 2x e mostra erro com nova tentativa.
- 15/15 conversas de teste por texto com a voz real. Suíte: 6933 aprovados e as mesmas 14 falhas anteriores.
- Conferido em produção com login (Chromium 156, que reproduzia a queda): a gravação real abre, toca, avança e muda de velocidade, com ondas, resumo e conversa.
- **Não comprovado:** a nova ordem do aviso em ligação real.

## 23/12/2026 — Gravação das ligações e correção da ligação perdida antiga

- App `cc8c5d17` no slot a; `650796e0` no slot b para retorno. Motor `connectyhub-voice-receiver:cc8c5d17`, linha pronta. Migração `0348_voice_recordings` aplicada e registrada; próxima livre 0349.
- **Mensagem estranha das 18h36:** o registro de uma ligação perdida às 12h21 guardava uma instrução ("diga que não consegue atender") que foi obedecida horas depois. Agora ligação só conta se acabou de acontecer e não teve resposta. Cumprimento em várias mensagens seguidas vale como um só.
- **Gravação:** opção `voice_line_controls.record`, desligada por padrão. Ligada só na linha da Eliane. A saudação avisa; se a pessoa recusa, a ferramenta `nao_gravar` descarta. A rotina de voz (a cada 2 minutos) busca áudio e transcrição na ElevenLabs, criptografa o áudio, guarda no R2 em `voice-calls/`, resume com Gemini (custo da plataforma) e apaga a cópia de lá. Prazo de 90 dias; sem contato, linha ou empresa, a gravação também sai.
- Ouvir, ler e apagar: só dono e administradores, em Ligações, por rota autenticada, sem link público. O resumo entra no histórico do contato (visível à equipe) e na memória do agente no WhatsApp e na voz.
- **Atenção:** no serviço de voz, enviar `prompt.tools` anula `built_in_tools`. `end_call` precisa estar na mesma lista; sem ela a voz não desliga. O motor recusa subir sem `end_call`.
- Provas: `tests/live/voice-recording-check.ts` com serviços reais (gravar, criptografar, abrir, apagar) e 15/15 conversas de teste por texto, sem ligar para ninguém. Suíte: 6878 aprovados e as mesmas 14 falhas anteriores.
- **Não comprovado:** gravação em ligação real, em especial o áudio da pessoa; reprodução no painel com login; gravação e cobrança em cliente; ligação agendada.

## 23/12/2026 — Ligações por voz no painel das empresas

- Decisão do titular: liberar já no painel dos clientes e **cobrar créditos desde o início**, só pelo tempo falado, com o preço na tela antes de ligar. Tarifa vigente `voice_agent_conversation`: 96 créditos (R$ 0,96) por minuto, sem mínimo por ligação. A linha da ConnectyHub não tem débito. A rotina de 2 minutos cobra cada ligação uma vez (`voice-call:<id>`). Abaixo de um minuto de saldo a voz não atende e quem liga recebe mensagem. Migração 0347; ligações anteriores ficaram marcadas como acertadas.
- Motor: `connectyhub-voice-receiver` abre um processo por número ligado (`scripts/voice-pilot/lines.ts`), até 6 (`VOICE_MAX_LINES`). Cada linha usa agente, base, voz e nome da própria empresa. A linha do cliente nasce desligada e só dono ou administrador muda as opções. Nunca iniciar dois contêineres.
- Voz: clone autorizado da própria empresa ou voz pública. Áudio de baixo custo não faz ligações; nesse caso entra uma voz pública parecida e o painel avisa. Clone de outra empresa é bloqueado.
- Conversa: saudação pelo primeiro nome confiável, sem se apresentar para quem ligou; estilo do agente de mensagens; despedida única e a IA desliga; silêncio: pergunta se a pessoa está aí e depois encerra. No WhatsApp, a ferramenta `encerrar_conversa` reconhece despedida em qualquer frase ou áudio; depois da despedida, silêncio ou reação.
- Provas com os modelos reais, sem ligar nem enviar mensagem: `scripts/voice-pilot/farewell-check.ts` e `goodbye-chat-check.ts` (14 de 15; a falha era um filtro, corrigido e coberto por teste).
- Aplicação ec45677b no slot a, retorno em b com 2b3a0939. Receptor `connectyhub-voice-receiver:ec45677b`, anterior parado como `connectyhub-voice-receiver-pre-ec45677b`. Saúde oficial, rotas protegidas e 83 funções do Inngest conferidas. Suíte: 14 falhas que já existiam na base; as de banco por concorrência passaram isoladas. O painel foi conferido com respostas simuladas em 390 e 1366 px, não em sessão real de cliente.
- **Falta homologar em ligação real:** despedida, saudação pelo nome, "me liga", ligação agendada e a primeira ligação e cobrança de uma empresa cliente. Gravação, transcrição, agenda durante a ligação e vídeo ainda não existem.

## 23/12/2026 — Linha de voz da Eliane em produção

- Decisão do titular: fim do modo de teste nesta linha. Às 16h54 de Brasília, `authorized_phone` nulo = aberta a qualquer contato, sem contagem, validade nem teto diário. Vale o tempo de cada ligação (até 10 minutos), uma ligação por vez. Preencher `authorized_phone` volta ao modo de teste.
- Aplicação 2b3a0939 no slot b, retorno em a com 01c9b449. Receptor `connectyhub-voice-receiver:2b3a0939`, anterior parado como `connectyhub-voice-receiver-pre-2b3a0939`. Migração 0346. Antes de voltar a aplicação ou o receptor para versões anteriores, preencha `authorized_phone`: elas não aceitam o campo vazio.
- Saúde oficial, 83 funções do Inngest, diagnóstico do receptor e estado de espera conferidos. Suíte: 6.851 aprovados, 14 falhas da base e 5 de banco por concorrência, que passaram isoladas. A primeira montagem falhou ao exportar a imagem e passou na segunda.
- **Falta homologar em ligação real:** correção da voz picotada, "me liga", ligação agendada e ligação de outro contato. Sem débito em carteiras. Clientes seguem sem ligações por voz: faltam motor para várias empresas e cobrança por minuto.

## 23/12/2026 — Primeira ligação real atendida e correção da voz picotada

- Às 14h59 de Brasília a Eliane atendeu uma ligação real do contato interno: primeiro áudio em 799 ms, 4 turnos, 91 s. O titular relatou resposta rápida, voz picotada, pergunta sem resposta e queda.
- Queda: limite de 90 s do piloto. Picote: relógio de áudio com folga de 10 ms parava sob disputa de CPU (medido no servidor: até 5% de perda e pausas de até 233 ms). Sem resposta: a voz recebia só a configuração resumida, sem instruções nem base de conhecimento.
- Receptor `connectyhub-voice-receiver:3975d8a5` ativo: relógio único de 64 ms, sem descarte de blocos, reserva de 150 ms, base de conhecimento do agente e despedida pedida antes do limite. Na bancada com a classe de áudio do SDK, no servidor, buracos em 20 s de fala caíram de 5 para 0. Anterior parado como `connectyhub-voice-receiver-pre-3975d8a5`. Aplicação inalterada (01c9b449).
- O registro de cada ligação passa a trazer relógio, buracos, interrupções e tempo de resposta, sem conteúdo da conversa. **Falta confirmar em ligação real.** Restam 1 ligação e cerca de 1 min 29 s do limite de 3 minutos por dia.

## 23/12/2026 — Ligações de voz: correção do motor, painel e "me liga"

- Aplicação 01c9b449 ativa no slot a, retorno em b com 89d1afae. Migração 0345 aplicada e registrada (tabela `voice_call_requests` com RLS, sem acesso anônimo). Saúde oficial, rotas protegidas e 83 funções do Inngest conferidas antes das trocas.
- Receptor `connectyhub-voice-receiver:89d1afae` em produção, reinício `unless-stopped`, diagnóstico SDR aprovado, motor conectado e em espera. Anterior parado como `connectyhub-voice-receiver-pre-89d1afae`; nunca iniciar os dois. A versão 01c9b449 não altera o receptor.
- Pedido para ligar agora, com qualquer frase ou por áudio: a IA (ferramenta `ligar_agora`) avisa e liga sem perguntar. Pedido com dia e hora segue pela Agenda, com pergunta no horário.
- Piloto inalterado: uma linha, um contato interno, duas ligações restantes de 90 segundos até 24/12 às 10h22 de Brasília. Sem débito em carteiras.
- Suíte completa: 6.851 aprovados e 14 falhas que já existiam na base de produção. **Ainda não homologado:** nenhuma ligação real foi atendida pelo motor. Falta provar áudio nos dois sentidos, "me liga" e ligação agendada. Causas e roteiro em [auditoria](voz-ligacoes-auditoria-2026-12-23.md).

## 23/12/2026 — Ligações por agente, painel de atividade e listas

- O receptor connectyhub-voice-receiver:agent-voice substituiu o sdr sem sessão ativa. Diagnóstico prévio aprovado, um motor validado pela Orkesio e estado de espera confirmado. Usa a voz consentida da empresa indicada por audioVoiceId da linha. Nenhum seletor adicional. Sem ampliar os destinatários, orçamentos ou janelas do piloto. Para reverter, confirme que não há sessão ou reserva em andamento e pare o motor atual antes de restaurar o contêiner connectyhub-voice-receiver-pre-agent-voice.
- Configuração somente em Agentes → Comportamento → Ligações de WhatsApp. Em Ligações, a atividade usa as 30 chamadas mais recentes da operadora e exclui durações ausentes do tempo médio. Importação de contatos por arquivo ou pela linha usa a conta do WhatsApp oficial. Em consulta de leitura da linha interna, 9 contatos nos últimos 30 dias e 0 quentes. Sem envio de campanha, gravação de listas ou ligação real durante as verificações.
- TypeScript e 793 testes direcionados aprovados. Suíte completa com 6.761 aprovados, 91 ignorados e 11 falhas reproduzidas em d3b8f177 nos mesmos 7 arquivos (fotos, navegação, custos, desenvolvimento privado, cadastro e medição de voz). Teste com respostas simuladas em 390 e 1366 px, incluindo prévia de arquivo no painel do cliente e importação do atendimento interno. A confirmação real de um convite de campanha, de uma ligação agendada e de uma sessão de cliente continua pendente.
- Publicado d09842c0 em B, mantendo A em d3b8f177. Saúde oficial e 83 funções Inngest autenticadas antes e depois. Sessão administrativa conferida no Chrome às 12h10. Ordem Voz → Ligações de WhatsApp → Conversa, seis opções ativas, três chamadas no gráfico (duas recebidas e uma realizada, sem duração fornecida), nove contatos disponíveis e nenhum selecionado, histórico SDR sem reserva.


## 23/12/2026 — Modelos com páginas, pesquisa ampla e nova tela de concorrentes (d9a0ac76, slot a)

- Modelos de campanha: 10 por página com números; a pesquisa lê nome, descrição, texto, passos, perguntas, formato, verba e estrutura (CBO/ABO). Três modelos novos em CBO.
- Concorrentes e nicho: a API da Biblioteca de Anúncios recusou o aplicativo (código 10, subcódigo 2332002: pede autorização em facebook.com/ads/library/api). Botões abrem a Biblioteca oficial com filtros; nada é copiado dela.
- Público por ramo com assuntos que a Meta reconhece e tamanho no Brasil (`reachestimate`); sem conta de anúncios fica o número mundial, identificado.
- Análise com IA: filtros, data enviada à pesquisa do Google (`timeRangeFilter`), créditos antes de gastar e resultado em cartões. Análises antigas abrem no formato novo.
- Conferido: 999 testes Meta/API/MCP, telas em prévia local com análise real, rotas privadas 401, Inngest 83. Sem migração. Inclui d09842c0 (voz).
- Pendente: pesquisa nova com a IA em produção (consome créditos) e conferência no painel logado.

## 23/12/2026 — Botões com letra branca e modelos próprios de cada ramo (publicado dentro de d3b8f177, slot a)

- O tema do painel trocava texto branco por preto. Uma regra única em `globals.css` mantém branco o texto sobre cor forte ou fundo escuro. Medidas 411 combinações de classes; corrigidos também textos claros em fundo claro.
- Modelos de campanha: de 40 a 49 por ramo, com 10 ideias escritas só para cada um em `campaign-ideas.ts`, abas "Só do seu ramo" e "Promoções" e lista de 24 em 24. Depoimentos saíram dos ramos de saúde, advocacia e contabilidade.
- Código no commit 0f4e224a, levado ao ar pela publicação de voz d3b8f177 de outra conversa. Retorno: slot b com 58ab3df0, sem estas mudanças. Sem migração.
- Conferido: regra e modelos presentes nos arquivos em produção, saúde, versão, rotas protegidas e Inngest com 83 funções. Telas conferidas em prévia local, sem login em produção.
## 23/12/2026 — SDR interno da Eliane e painel do agente

- Aplicação d3b8f177 publicada no ambiente A, incluindo contraste e sugestões de campanhas por ramo. B preservado em 58ab3df0. Saúde confirmada e 83 funções do Inngest antes e após a troca. Migração 0344 e serviço connectyhub-voice-receiver:sdr ativos. Não iniciar o contêiner anterior em paralelo.
- Às 11h06 de Brasília, conferidos no painel oficial da Eliane os controles de entrada, saída, retorno, agendadas, SDR e recepção 24 horas habilitados, o estado de espera, duas tentativas restantes e nenhuma reserva do piloto. Somente um contato interno até 24/12 às 10h22, no máximo 90 segundos por tentativa e três minutos por dia. Pendente conciliação em reais. Sem cobrança de clientes.
- Retirado o bloqueio de 23/12 somente de Ligação comercial. Reservas de 30 minutos até 18h, responsável compartilhado com Reunião desenvolvimento, que continua bloqueada em 23/12. A reserva pelo WhatsApp precede a pergunta de confirmação e não autoriza discagem. Veja [procedimento](recepcao-voz-2026-12-23.md).
- TypeScript e 1.846 testes em 188 arquivos passaram. Painel em 390 e 1366 px e ponte de áudio com provedores simulados. Diagnóstico do receptor em produção aprovado. Ainda falta homologar uma reserva real com confirmação, áudio e histórico, o retorno de chamada perdida e a campanha com modelo aprovado. Max local 6e47521 compilado para consulta do piloto, sem comando de discagem.

## 23/12/2026 — Recepção de voz da Eliane

- Publicada a aplicação 58ab3df0 no ambiente B, com migração 0343 e receptor dedicado e8a443d4 no servidor. Saúde pública verificada, 83 funções do Inngest mantidas. O receptor depende da separação de chamadas no webhook desta versão. Antes de reverter, siga [o procedimento de recepção](recepcao-voz-2026-12-23.md).
- Às 10h22 de Brasília, recepção ativada para um único contato da operação interna, com duas tentativas de áudio de até 90 segundos, até 24/12 às 10h22. O painel oficial mostrou “Aguardando ligação”. A Orkesio confirmou um motor conectado e a voz foi verificada. Saída e retorno desligados. Nenhuma nova discagem realizada nesta ativação.
- A validação local incluiu tipos, 1.003 testes, controles em 390 e 1366 px e uma chamada simulada. Às 10h25, faltava uma chamada de entrada real para validar a conversa nos dois sentidos. Pendente conciliação do custo em reais do piloto. Sem débitos em carteiras de clientes.

## 23/12/2026 — Contas conectadas e cabeçalho da Agenda

- Publicada a revisão 4f02e221 no slot a, mantendo 73a665ab no b para retorno. Sem migração ou mudança de escopos OAuth. Saúde oficial confirmada. Rotas protegidas, consultas de conexões sem sessão com HTTP 401 e 83 funções registradas no Inngest antes e após a troca.
- Google Agenda por atendimento e Google Meet (Pós-reunião), Drive e Contatos por usuário e empresa na grade compartilhada. O cabeçalho da Agenda abre a área de revisão do Meet ou o cartão de calendário. Conferidos no painel administrativo autenticado os quatro cartões, os diálogos do Drive e Meet e os serviços Ligação comercial e Reunião desenvolvimento no Google Agenda. Contatos indicou conexão existente. Nenhuma autorização, desconexão ou discagem feita durante a verificação.
- Passaram TypeScript e 1.140 testes em 95 arquivos, incluindo os de isolamento de 94a79d0c. Verificações locais com dados simulados em 360 e 1366 px para os cartões e em 390 e 1366 px para as ferramentas. Ainda falta validar em sessão real de cliente e concluir OAuth com contas de teste. A seleção de arquivos via Google Picker segue dependente de chave restrita e número do projeto ausentes no servidor. Telefonia automática sem mudanças nesta publicação.

## 23/12/2026 — Ligações, Agenda e integrações Google

- Publicada a revisão 73a665ab no slot b. O slot a conserva 2be41be8. Saúde oficial confirmada, API sem sessão 401, seis rotas novas protegidas por login e verificação assinada do Inngest com 83 funções antes e depois. Sem migração. A API de repasse bloqueia chamadas diretas por /call/make e emissão direta de /calls/token. Não havia uso registrado dessas rotas na tabela de consumo consultada.
- A agenda interna recebeu o serviço Ligação comercial com 30 minutos e uma vaga. Segunda a sexta das 9h às 18h de Brasília. As duas datas bloqueadas foram copiadas na criação. A reunião de 60 minutos continua como padrão. Mesmo responsável e ocupação comum verificados no banco e na consulta de horários com conflito injetado apenas em memória nas duas direções. Não houve reserva fictícia em produção.
- Conferidos com sessão administrativa o serviço, os atalhos de Drive, Contatos e Pós-reunião e o bloqueio de discagem no simulador. Painel de cliente sem sessão autenticada real. O Picker continua sem chave restrita e número do projeto em produção. Integrações Google aguardam validação externa.
- Executor local 715c233a com roteiro de voz e confirmação obrigatória. Passaram 1.083 testes selecionados em 85 arquivos, TypeScript e simulação visual em 390 e 1366 px. A linha oficial em coexistência coincide com o WhatsApp de atendimento. A qualificação interna tem oito perguntas. O executor supervisionado não foi iniciado. Nenhum disparo, ligação, envio de modelo ou débito. A fila dos painéis permanece simulada. Atendimento permanente, campanhas oficiais com agendamento e confirmação em conversa real ainda precisam de homologação. [Fluxo e limites](ligacao-comercial-2026-12-23.md).

## 22/12/2026 — Atendimento → Ligações nos dois painéis

- Atualização publicada 2be41be8 no slot a, retorno disponível no b com 57f8d6fe. Os 142 testes selecionados passaram. No painel administrativo autenticado, o registro sem duração passou a mostrar “Duração indisponível”. API sem sessão retornou 401. Saúde oficial e 83 funções no GET assinado do Inngest verificadas após a troca.

- Publicação inicial 57f8d6fe no slot b, sobre 90fe3fc8. Migração 0342 registrada com quatro tabelas protegidas. CONNECTY_VOICE_PILOT=all habilita o recurso nas contas com acesso ao painel. Caminhos /dashboard/ligacoes e /admin/whatsapp/ligacoes. API compartilhada /api/dashboard/voice-pilot, empresa da sessão e autorização por linha. Inngest assinado com 83 funções antes e depois.
- Verificados o menu, a linha, o histórico e a fila com sessão administrativa. No cliente foram conferidos os testes de navegação e autorização e o redirecionamento sem login. Faltou uma sessão real de cliente. O simulador não dispara chamadas, mensagens ou cobranças. A ligação automática validada anteriormente depende do executor isolado.
- Conferido evento de encerramento da Orkesio sem duração e com identificador privado. A ausência do campo precisa aparecer como indisponível. Seletor de novos arquivos do Drive aguarda chave restrita e número do projeto do Picker. As novas conexões Google permanecem sem homologação externa.


## 22/12/2026 — Voz da Eliane em ligação interna e piloto Google

- Um teste real de saída pelo WhatsApp com Orkesio e ElevenLabs teve atendimento confirmado. O titular avaliou a voz como natural, sem atraso perceptível. O cadastro sem o nono dígito funcionou após confirmação. O outro cadastro falhou antes de tocar. Não repetir automaticamente.
- O agente temporário foi removido. O valor final dos provedores ainda precisa de conciliação. Sem débito de cliente. A fila, a agenda pela voz, a recepção, o suporte visual e os novos escopos do Google seguem em homologação. Painel desativado por padrão e migração apenas local. [Relatório do piloto](piloto-ligacoes-google-2026-12-22.md).

## 23/12/2026 — Meta Ads: mapa, CEPs, modelos por ramo e criação com IA (publicado, commit 90fe3fc8, slot a)

- Corrigido o anúncio de vídeo para WhatsApp que a Meta recusava por causa do parâmetro `link` no botão.
- Modelos de campanha: pelo menos 20 por ramo, lista compacta, região adaptada à empresa, modelos próprios salvos em `meta_campaign_templates`.
- IA que escreve modelos de campanha e formulários e cria imagens de anúncio, com consumo mostrado antes e cobrado dos créditos do cliente.
- Mapa com pinos, raio, inclusão e exclusão, cidades, bairros, CEP e lista de CEPs. Galeria carrega sozinha e tem pesquisa.
- Migração **0341** (só acréscimo) ensaiada com retorno, aplicada e registrada em `schema_migrations`. Retorno: slot b com d428795c.
- Conferido: saúde, versão, proteção das rotas novas, Inngest com 83 funções, 997 testes de Meta, API e MCP. Telas conferidas em prévia local com dados falsos, não com login em produção.
- **Pendente:** gerar com IA de verdade (texto e imagem gastam créditos e não foram testados); publicar um anúncio real de vídeo para WhatsApp; Google Maps recusa buscas por falta de faturamento no projeto do Google Cloud, por isso o mapa usa OpenFreeMap e Nominatim.

## 22/12/2026 — Cidade de robôs, superesportivos e atendentes em holograma (publicado, commit d428795c, slot b)

- Só robôs da ConnectyHub andam na cidade, com ofícios (polícia, trânsito, limpeza, jardim, salva-vidas, entregas). Desviam uns dos outros. Viaturas e carros da rua são superesportivos sem marca. Pessoas realistas ficam para a fase do Unreal Engine.
- Atendentes de WhatsApp continuam humanos e aparecem como hologramas; telas e teclados também. Prompts, fluxos e dados não mudaram. Sem migração.
- Mundo 7e0412af2be21798, gerado do Max (commit 9bf3966). O campo `commit` de `tower-version.json` mostra 8094b894 porque a exportação foi feita antes desse commit; o conteúdo confere com `--check`.
- O pacote inclui as publicações 2d0181d6, e6c01298 e 770be014, feitas por outras conversas no mesmo dia. Retorno: slot a com 770be014.
- Conferido em produção com login do titular: cidade, orla e escritório abertos, arquivos novos entregues, Inngest com 83 funções.
- O Max do PC foi recompilado sem erro; executável anterior em `max.before-robos.exe`. Ainda não foi aberto após a atualização.
- **Pendente:** fluidez em celular real e computador fraco. Perto das viaturas o quadro leva cerca de 14 ms, contra 9 ms da versão anterior.


## 22/12/2026 — Teste vencido aparece como "Teste encerrado" (publicado, commit 23530594, slot a)

- Conferido em produção com login do titular, em Clientes: 18 contas como "Teste encerrado" e 2 como "Em teste". Retorno: slot b com 71206479.
- A primeira montagem falhou no servidor por tempo esgotado do Docker, com carga alta; a repetição passou. O site não foi afetado.
- **Pendente de decisão:** no Início, "Clientes ativos" e "Retenção" ainda contam testes encerrados como ativos.

## 22/12/2026 — Agenda guiada e identificação visual das integrações

Às 16h56 de Brasília, o slot A entrou em produção com `2d0181d6a992c4da369082e9b08755d9c75dd1c4`. O slot B permanece saudável em `504ed2e9c7d894566454db84f53cd7260b771a98`. A imagem intermediária ef234a21 foi descartada depois da ativação. A migração 0339 acrescentou o canal `both` e a verificação do período na transação de reserva. As cinco configurações e os dois atendimentos foram comparados nos dois sentidos antes do commit da transação. Backup privado em `/var/backups/connectyhub/manual/agenda-periodos-20261222T195617` com sufixos `.sql.gz` e `-rpc.sql`. Não desfazer a migração após o uso de períodos ou do canal duplo sem uma análise dos cadastros.

Google Calendar API ativada e confirmada no projeto Connectyhub. O escopo calendar.events.owned não constava na lista verificada. A revisão desse acesso continua pendente. A sede tem um atendimento individual, um canal de WhatsApp conectado e um responsável com avisos ativos. Nenhum calendário Google conectado à sede. Não houve consentimento, criação de sala real, envio de mensagem ou submissão para análise. Ver [roteiro de verificação](agenda-verificacao-google.md).

Passaram 3.177 testes com dois ignorados. Os cinco arquivos com avisos de encerramento passaram isoladamente sem os avisos. TypeScript, ESLint, build de 173 páginas e simulações de cadastro e edição em 320, 390 e 1.140 px aprovados. Conferidos em produção a saúde, a versão, a proteção das duas rotas, os SVGs e links no pacote da agenda e a consulta autenticada das 83 funções do Inngest. A sessão do navegador foi reiniciada antes da inspeção autenticada final. A criação do evento, do Meet e a entrega às duas partes precisam de homologação com conta e contatos autorizados.

## 22/12/2026 — Empresas repetidas arquivadas e receita sem atrasos (publicado, commit 71206479, slot b)

- **Cadastros de junho:** 550 cópias de 7 empresas (515 criadas em 29/06 em 12 minutos, 5 donos). Não eram clientes. Arquivadas com `metadata.duplicate_of` e `duplicate_previous_status`; nenhuma linha apagada. Todas tinham só registros automáticos. Ficou a empresa principal de cada dono. Total de 587 preservado, 32 não arquivadas.
- **Backup:** `/opt/connectyhub/backups/organizations-duplicates-before-20261222T173450Z.csv`. Para desfazer: voltar `status` para `duplicate_previous_status` onde houver `duplicate_of`. Elas não aparecem em Clientes arquivados.
- **Receita mensal** soma só contratos em dia; o atraso aparece ao lado (R$ 1.491 e R$ 10.497 em 22/12, conferidos na tela com login do titular). Empresa repetida deixou de gerar alerta de Supabase.
- **Escritório vivo:** entrada cinematográfica conferida em produção com login do titular.
- Testes: sem falha nova; os estouros de tempo por carga do PC passaram na repetição, os cinco últimos com limite de 30 s. Retorno: slot a com 8ee327bf.
- **Pendente do titular:** Vision (vencida em 10/10) e Guilherme Pilger (19/09); saldo do Google no Financeiro; conectar Google na Agenda; verificação da empresa e nome na Meta.

## 22/12/2026 — Escritório e cidade vivos, entrada cinematográfica (publicado, commit 8ee327bf, slot a)

- Um robô por setor ligado ao trabalho real (`office_activity`, só contagens), mais os agentes de WhatsApp da empresa. Sem trabalho, caminham ou se reúnem. Passeio em tela inteira com um só botão de menu. Entrada com voo da cidade até o andar, uma vez por sessão.
- Saíram "Nosso escritório", contratação, "Agentes do escritório" e "Coordenar tarefas". Nenhum dado foi apagado. Atendentes, prompts e fluxos não mudaram.
- Migração 0338 aplicada: tabela `universe_sites` e função `office_activity`. `/api/public/universe` entrega os prédios públicos ao painel e ao Max. Ainda não existe tela para cadastrar prédios.
- A cidade do painel é gerada do Max (commit 8094b89, `scripts/export-team.mjs --client`, versão 9eb89eb79f988604). Alterações na cidade devem ser feitas no Max e exportadas. O Max do PC foi recompilado e abriu; executável anterior em `max-antes-escritorio-vivo-20261222.exe`.
- Testes: 6.689 passaram; permanecem as 16 falhas já existentes antes desta entrega. Site, rotas protegidas e Inngest (83 funções) conferidos no ar.
- Pendente: conferir com login real em produção, em celular real e em computador fraco. Retorno: slot b com 35e3a3a6.
- Detalhes: [Escritório e Max](escritorio-e-max.md).

## 22/12/2026 — Mensagens enviadas gravadas em dobro (publicado, commit 35e3a3a6, slot b)

- **Causa:** a reimportação do histórico após reconexão traz o ID sem o prefixo do número (`3EB0…`), e o envio original foi salvo com ele (`5511…:3EB0…`). Agora a importação confere a forma completa antes de gravar uma mensagem enviada. Não houve envio em dobro.
- **Dados:** removida a cópia do aviso de renovação da Luna (preservada em `lead_message_archive`). O contato final 4487 da Pizzaria Macedo&Dias passou a mostrar "Betel Leilões".
- TypeScript, ESLint e testes novos passaram. Na suíte completa restam só as falhas anteriores à mudança. Sem migração. Slot a mantém 34a858be para retorno.
- **28 cópias antigas de respostas do agente removidas** (23 em IVAN MONTIBELLER, 5 na ConnectyHub Interno), autorizado pelo titular. Originais mantidas e cópias preservadas em `lead_message_archive`. Os arquivos repetidos em `lead_files` permanecem.
- **Pendente:** observar uma reconexão real.

## 22/12/2026 — Nome do contato nas mensagens enviadas por nós (publicado, commit 34a858be, slot a)

- **Causa:** no WhatsApp por aparelho, o webhook de mensagem enviada traz o nome da própria conta em `senderName`, gravado como nome do contato. Agora só mensagens recebidas identificam o contato. Registros antigos com `last_provider_display_name_direction=outbound` são ignorados na exibição.
- **Sem mistura entre empresas:** 30.627 mensagens de 45 dias conferidas, nenhuma com empresa, aparelho ou contato divergente.
- **Dados corrigidos em IVAN MONTIBELLER:** 62 contatos salvos com o nome do titular. 52 receberam o nome do perfil presente no histórico, 10 ficaram com o telefone. Estado anterior em `lead_record_archive`. Datas de atualização preservadas.
- Slot b mantém 5d2f92e0 para retorno. Sem migração. TypeScript, ESLint e testes do caso passaram. A suíte completa tem 17 falhas, iguais sem a correção.
- A branch é `claude/atendimento-nome-contato-2212`: incluir em toda próxima publicação para não desfazer a correção.

## 22/12/2026 — Qualidade do número de WhatsApp e nota do Pixel (publicado, commit 5d2f92e0, slot b)

- **WhatsApp oficial:** a qualidade aparece no botão de cada número, em todas as abas, e em Meus números com envio, limite de 24 h e motivos (`view=quality`, cache de 10 min). `UNKNOWN` da Meta passou a ser "Sem nota ainda"; antes aparecia "Não informada".
- **Pixel:** Medição e pixel mostra a nota de 0 a 10 por evento (Dataset Quality API) e o que falta. Também em `quality` no GET `/pixel/events` da API. As faixas Ótima, Boa, Regular e Baixa são do painel.
- **Consulta só de leitura na conta da sede:** número final 8233 sem nota, limite 250, envio limitado por verificação da empresa não concluída (141010) e nome de exibição não aprovado. Nota do Pixel autorizada, porém vazia, sem eventos. Confirmados com resposta real a estimativa de público e o histórico de 30 dias da sétima leva.
- Inclui a publicação de Automações (0587f9f1). Verificado: 1.169 testes, TypeScript, ESLint, telas a 390 e 1.366 px com dados simulados, saúde, rotas privadas e 83 funções no Inngest. Sem migração.
- **Pendente:** ver a nota do Pixel com eventos reais. Titular concluir a verificação da empresa e a aprovação do nome na Meta.

## 22/12/2026 — Meta Ads, sétima leva: estimativa, públicos prontos, limites de gasto, datas fortes, valor da compra e histórico da Meta (publicado, commit 834087fb, slot b)

- **Estimativa** ao lado da criação manual: tamanho do público pela Meta (`reachestimate`) e previsão por dia calculada com o histórico de 30 dias da própria conta, pois a Meta retirou a curva de resultados. Com menos de 5 resultados, não prevê.
- **Públicos prontos** em `meta_audience_presets` (migração **0337**, só tabela nova; arquiva, não apaga). Novos públicos: assistiu a vídeos, abriu ou enviou formulário (até 90 dias).
- **Verba:** mínimo e máximo por conjunto com verba na campanha; aumento por data em orçamento diário, com confirmação do total. A API da Meta não documenta cancelamento: só pelo Gerenciador.
- **Valor da compra** e retorno mínimo (ROAS) em Vendas para site. **Histórico** ganhou a aba "Direto na Meta".
- **Painel:** as abas do `PanelTabs` descem de linha em vez de rolar. A tabela das contas só de relatório ganhou nove métricas. A análise com IA foi para o topo e recebe todas as campanhas com métricas (100 uma a uma, demais somadas; antes, só 20).
- Verificado: 1.164 testes, TypeScript, ESLint, telas com dados simulados a 390 e 1.536 px, saúde, rotas privadas e 83 funções no Inngest.
- **Falta confirmar em uso real:** resposta da estimativa, criação de públicos de vídeo e formulário, permissão da conta e unidade do aumento por data, permissão para valor e ROAS, janela do histórico da Meta. Nenhuma campanha real foi criada ou alterada, e nenhuma análise com IA foi executada.
## 22/12/2026 — Automações e retomadas da sede

- Publicação 0587f9f1 no slot A às 10h29 de Brasília, com o slot B (834087fb) preservado. Sem migração ou alteração de configuração. Saúde, arquivos, proteção de rotas e GET assinado do Inngest conferidos (83 funções).
- Painéis autenticados da sede e da Buffalo Mass carregaram os três controles de Status e os resultados. O menu da plataforma apareceu apenas na administração, com 29 fluxos ativos. Monitor da sede com as 23 falhas anteriores. Consulta após o deploy confirmou 23 falhas, última atualização em 16/12, sem envio e sem reprocessamento.
- Verificações locais incluíram 2.984 testes aprovados, dois ignorados, TypeScript, ESLint e ensaio de navegação em 390 e 1.260 px. A exportação foi testada com dados simulados. Nenhuma mensagem ou cobrança de teste em produção.
- Pendente confirmar a primeira retomada natural da sede após a correção. O teste simulado validou o vínculo do agente e os bloqueios por organização, setor e responsável.

## 22/12/2026 — Saldo do Google, recarga antiga, fila de mídias e clientes por ramo

- **Saldo do Google (IA):** não foi encontrada API documentada do Google para ler o saldo pré-pago. O administrador informa o saldo no Financeiro e o painel desconta o custo registrado (`gemini_spend_since`). Inngest `connectyhub-google-balance`, a cada 30 min, faz uma chamada mínima com a chave da plataforma e reconhece a recusa por falta de saldo. Aviso no Início e no Financeiro do admin, e no WhatsApp do titular da sede, uma vez por dia e nível (menos de 4 dias, menos de 1 dia, recusado). Sem saldo informado, só a recusa avisa.
- **Recarga com pendência:** recusa definitiva de recarga já desligada deixa de contar após 3 dias. Cobrança incerta e recarga ainda ligada continuam aparecendo. O caso era de 09/11, Vision Business Group.
- **Arquivo de mídias:** 10.601 tentativas antigas, 9.835 de números arquivados ou removidos, passavam na frente e deixavam 502 mídias recentes paradas. Novas vão primeiro; antigas espaçam até 7 dias, ou 30 quando o número não existe mais. Nada é descartado. A varredura lê só os últimos 3 dias, pois o gatilho do banco já arquiva cada mensagem (ensaio: 365 ms para 34 ms).
- **Clientes por ramo:** contagem e filtro em Clientes, sem contar a sede e empresas encerradas. Em 22/12, 570 das empresas em teste não tinham ramo informado, 516 delas criadas na semana de 29/06.
- Migração **0336** (só funções) ensaiada com retorno, aplicada e registrada em `schema_migrations`; funções anteriores em `/opt/connectyhub/backups/functions-0336-before-20261222T035437Z.sql`.
- Publicado o commit 7ef91eac no slot a às 01h07 de Brasília; slot b (a39a8594) fica para retorno. Saúde, login, CSS, bloqueio das rotas privadas e Inngest com 83 funções conferidos; `PUT /api/inngest` registrado. Testes: as mesmas 16 falhas da base antiga, nenhuma nova. Pendente do titular: regularizar o cartão no Google AI Studio e informar o saldo no Financeiro.
## 22/12/2026 — Desativação visível nos dois painéis

Às 00h53 de Brasília foi publicado o commit a39a85949406353e6805d34bb2560a570018a2c4 no slot B, mantendo A na versão 98d0d8b1. A tela principal e a primeira etapa da configuração inicial agora exibem Desativar agenda. Ajustes gerais mantém a opção. A confirmação explica que a desativação interrompe novas reservas e os lembretes da agenda pelo WhatsApp, preservando cadastros e compromissos. Sem alterações na API, no banco ou no atendimento.

Passaram 139 testes, TypeScript, ESLint e a compilação. Com dados simulados a 390 e 1.140 px foram exercitados o primeiro cadastro, o calendário configurado, cancelamento, Esc, acesso negado, confirmação e reativação. Em produção, verificados os arquivos das duas rotas ligados ao mesmo componente, o texto de confirmação no arquivo público, saúde, 25 arquivos estáticos, controle de acesso, 82 funções no Inngest e equivalência da vitrine da pizzaria. As cinco configurações, quatro ativas, mantiveram a mesma data da última alteração. Nenhuma agenda real foi desativada.

## 22/12/2026 — Google Agenda, Meet e lembretes da agenda

Publicado o commit 98d0d8b1462f2106add0e17dd68a9c460f0b6170 no slot A às 00h18 de Brasília. Slot B mantido em 150f9756. Antes das migrações 0334 e 0335, backup privado na VPS das cinco tabelas da agenda e das duas funções de reserva e configuração. As quatro configurações, o único atendimento e os respectivos valores foram conferidos em transação. Nenhuma reserva, conta Google ou mensagem de teste criada em produção. A sede tem agenda e WhatsApp ativos, um canal interno elegível e um responsável com avisos operacionais. Ainda não há serviço ativo na sede. Cada titular deverá conectar seu calendário e habilitar o Meet para reuniões online. A autorização real no projeto Google, a criação de eventos e salas e a entrega de mensagens às duas partes dependem de validação com conta e contatos autorizados.

Passaram 1.789 testes em 141 arquivos e mais quatro testes de autorização em 1722da82. TypeScript, ESLint, build de 172 páginas e simulações de interface em 390 e 1.140 px aprovados. A página da pizzaria manteve os mesmos 202 trechos visíveis e sete ações de montar pedido da versão anterior antes e após a troca. Conferidos saúde, 25 arquivos estáticos, bloqueio das rotas privadas, consulta interna via PostgREST e 82 funções no Inngest autenticado. Às 00h20 de Brasília, a execução da agenda terminou com a etapa Google, zero mensagens na fila, zero sincronizações e zero erros.

## 21/12/2026 — Canais de agendamento na loja e reserva de mesa

Publicado o commit 150f9756057db4f8839aee451d5b08aeb76d023f no slot B às 22h17 de Brasília. Slot A mantido na versão 3a6d7b51. Backup privado das três tabelas da agenda na VPS antes da migração 0333. Conferência em transação de todos os valores anteriores das quatro configurações. Três agendas ativas, quatro formulários anteriores preservados, botão de mesa desligado nas quatro empresas. Nenhuma reserva criada.

Agenda → Configurar agenda → Loja seleciona formulário ou WhatsApp para os itens de agendamento. O botão opcional da mesa é separado. Só aparece com mesa ativa, horários e WhatsApp elegível. A referência pública enviada na conversa leva título e endereço com slug da loja e ID do item. Sem acesso ao item naquele canal, pedir esclarecimento. Não transferir a conversa para outro número. A nova opção não cria uma página independente.

Antes da alteração, 704 testes passaram. Depois, 1.645 passaram em 119 arquivos, incluindo WhatsApp, delivery, loja e agenda. TypeScript, ESLint, build com 172 páginas e simulações locais em 390 e 1.140 px aprovados. No teste dos componentes da Vitrine Pro, as ações de mesa e visita mantiveram o item do carrinho e o montador de pizza abriu. As navegações para o WhatsApp foram interceptadas. No candidato e após ativação, a página da pizzaria apresentou os mesmos 202 trechos visíveis e sete botões de montar pedido da versão anterior, sem botão de mesa. Health, 25 assets, proteção das rotas privadas, GET assinado do Inngest com 82 funções e IndexNow conferidos.

Pendências de homologação do titular com uma conta autenticada e contatos de teste. A pizzaria ainda não tem mesa disponível com horários. Não houve envio real, compra ou alteração de preferências dos clientes. Google Agenda, Meet e novos lembretes não fazem parte deste recorte.

## 21/12/2026 — Retirada da Escola de Agentes

- Decisão do Magno: sem agentes formados por ramo. A pessoa configura o painel, e quem conectar o Max pela própria conta de ChatGPT terá o Max operando.
- Saíram a tela `/admin/escola`, o catálogo de ofertas e pacotes de agentes, as rotas dos dois, a exigência de "formado" para contratar em Nosso escritório e as ações `school`, `school_save`, `catalog` e `catalog_save` do Max interno. A Central de skills agora abre por Nosso escritório.
- "Deixa com o gestor" virou "Criar campanha com IA". Os modelos de campanha não mudaram.
- Sem mudança: agentes de atendimento do WhatsApp, prompts, fluxos e contas conectadas. A tabela `agent_school_formations` continua como conhecimento interno por ramo, lida pelo atendimento, pelas respostas sociais e pela criação e análise com IA. Nenhum dado foi apagado e não há migração.
- Pendente: tirar as quatro ações do aplicativo do Max e publicar. Hoje não há tela para editar o conhecimento por ramo.
## 21/12/2026 — Meta Ads, sexta leva: concorrentes e nicho, avisos automáticos, primeira mensagem ao lead, resposta automática em anúncios, pagamento da conta (publicado, commit ad3a7c76, slot b)

- **Concorrentes e nicho** (aba "Concorrentes e nicho"; `GET /api/dashboard/meta-ads-tools?view=niche&q=`): carrega o ramo da empresa (`organizations.business_activity`), mostra o tamanho do público interessado (`search?type=adinterest`, faixas da Meta) e abre a Biblioteca de Anúncios oficial já filtrada (Brasil, ativos, palavra-chave). A API `ads_archive` não devolve anúncios comerciais que só rodam no Brasil, e raspar a Biblioteca viola as regras da Meta: por isso os links. A **pré-análise dos concorrentes** reaproveita a pesquisa paga com fontes (`meta_trend_jobs`, `kind: "competitors"`, região opcional), sem inventar gasto ou resultados. Não feito: resultados agregados do nicho entre clientes (não há base guardada para isso).
- **Avisos automáticos** (aba "Avisos"; Inngest `connectyhub-meta-ad-alerts`, a cada 30 min): conta desativada/em análise/fechando, pagamento recusado ou em carência (`account_status`), 90% do limite de gasto da conta, anúncio reprovado ou com problema (`effective_status`, motivo de `ad_review_feedback`), verba total da campanha com 10% restante e custo por resultado de hoje acima de 1,5×/2×/3× a média de 7 dias (só com gasto real e 3+ resultados na semana). Tabela `meta_ad_alerts` (deduplicada; avisos de conta que somem ficam "resolvidos", nada é apagado) e um WhatsApp por rodada para o número de avisos da conta (`billing_notification_events`, `meta_ads_alert`). Escolhas em `meta_ad_settings.alerts`.
- **Primeira mensagem no WhatsApp ao lead** (aba Lead Ads): depois que o lead do formulário entra no CRM, uma mensagem única por entrega (`meta_lead_messages`, único por `delivery_id`): pelo WhatsApp conectado por QR (fila de campanha do agente) ou pelo número oficial (modelo aprovado, `sendOfficialMessage` com a nota de consentimento). Exige a nota de como o formulário avisa o contato e a confirmação LGPD; falhas ficam registradas e nunca desfazem a importação. Pelo QR, precisa de Campanhas ligado no comportamento do agente.
- **Resposta automática em comentários de anúncio** (Comentários → aba "Resposta automática"): cria/edita uma regra de comentários do agente escolhido com `postIds` = publicação do anúncio (mesma rota `social-automations`); desligar guarda a regra. Não confirmado: se a Meta entrega pelo webhook comentários de publicações que existem só como anúncio.
- **Pagamento da conta** (aba "Pagamento da conta"): gasto do mês, valor a pagar (`balance`), limite de gasto e quanto falta (`spend_cap`/`amount_spent`, lidos em centavos), tipo de pagamento (`funding_source_details.type`, sem dados do cartão) e links para forma de pagamento/limite e cobranças/faturas da conta certa na Central de Cobrança. A Meta não documenta API de faturas; mudar limite ou cartão fica na Meta.
- Migração **0332** (só tabelas novas: `meta_ad_settings`, `meta_ad_alerts`, `meta_lead_messages`).
- Verificado no slot b antes de ativar: saúde 200, login 200, admin e painel 307, contexto do Max 401, rotas novas 401 sem sessão, Inngest assinado com 82 funções; produção saúde e login 200. Testes: 924 de 924. Juntado com a publicação Bing/Perfil da Empresa (ffce1935). Falta confirmar no uso real: entrega de comentários de anúncio pelo webhook, campos de pagamento por conta e o primeiro aviso por WhatsApp.
- A integração dessas funções ao Max fica para a fase final, depois do painel completo.
## 21/12/2026 — Meta Ads, quinta leva: fórmulas, janelas de atribuição, rascunho, formato flexível, frequência, Pixel, comentários, todas as contas, prévia (publicado, commit c0f6c1cb, slot b)

- **Colunas com fórmula** (Colunas → Personalizar → "Criar métrica com fórmula"): + − × ÷ e parênteses sobre as métricas da tabela (`src/lib/meta/ads-formula.ts`, analisador próprio, sem `eval`); salvas no navegador (`ch-meta-formulas`), formato dinheiro, número ou porcentagem.
- **Comparar janelas de atribuição**: colunas "Resultados · 1 dia após clique / 7 dias / 28 dias / 1 dia após visualização"; ao escolher uma, a tabela pede `attribution=1` e o servidor lê `action_attribution_windows` (sem `use_unified_attribution_setting`), pegando o valor de cada janela dentro de `actions[]`. Confirmar no uso real que a Meta devolve as chaves por janela.
- **Modo rascunho / Revisar e publicar**: com o modo ligado, as edições de conjuntos e anúncios (nome, público, textos, horários, meta, lance, frequência) ficam numa lista e só vão à Meta juntas, na ordem, depois de revisar; recusas ficam no rascunho com o motivo. Orçamento, ligar/pausar campanha e troca de mídia continuam imediatos.
- **Formato flexível** (criação manual, destino site): 2 a 10 fotos e vídeos; `asset_feed_spec` com `ad_formats ["AUTOMATIC_FORMAT"]` e `optimization_type FORMAT_AUTOMATION`; se a conta recusar, carrossel das fotos com aviso. A documentação da Meta liga esse formato a criativo dinâmico; confirmar no primeiro uso.
- **Limite de frequência** (`frequency_control_specs`, IMPRESSIONS, 1 a 90 vezes em 1 a 90 dias): na criação e na edição, só em conjuntos com meta de alcance ou ThruPlay.
- **Pixel**: aba "Eventos recebidos" (`{pixel}/stats` agregado por evento, 7 dias, com barras por dia) e "Conversões personalizadas" (listar e criar por "endereço contém", `event_source_id` = Pixel, regra `{"url":{"i_contains":…}}`; até 100 por conta, sem apagar pelo painel).
- **Comentários dos anúncios** (botão Comentários, um anúncio marcado): lê a publicação do anúncio (`effective_instagram_media_id` ou `effective_object_story_id`), responde pelo mesmo fluxo da caixa de entrada e oculta/mostra (Facebook `is_hidden`, Instagram `hide`). A ocultação no Instagram não foi confirmada na documentação lida.
- **Todas as contas**: valor usado, cliques, leads, conversas e compras de cada conta autorizada no período (até 25, 5 por vez), cada uma na sua moeda; quem está em revisão da Meta vê só a conta liberada.
- **Prévia**: o celular desenhado deu lugar ao post como a Meta mostra (sem moldura de aparelho), com abas Feed do Facebook e Feed do Instagram; quando há mídia, segue a prévia real gerada pela Meta.
- **Não feito, por falta de documentação oficial**: anúncio de coleção (o catálogo já cobre vendas por produto) e listas de bloqueio de sites (a Meta só documenta criar a lista, não incluir sites nem aplicar).
## 21/12/2026 — Agenda e Escola de Agentes · preparação

Implementado o cadastro em três etapas para 44 ramos, escolha de agente, folgas, turnos noturnos, quantidade de pessoas na página de reservas, calendário único no WhatsApp e ocupação compartilhada entre serviços. Formações de atendimento editadas na Escola permanecem intactas. Não cria mesas, turnos ou vínculos sem confirmação no painel. Os horários são exemplos editáveis.

Testes locais de agenda, catálogo, agentes, formulários e avisos passaram (334 em 17 arquivos). Fluxos do painel com dados simulados em 1366, 375 e 390 px. Ensaio de 0330 e 0331 na VPS revertido com permissões, 44 formações e preservação de dados conferidas, backup de tabelas e funções no servidor. A publicação e a validação com reserva e entrega reais são etapas separadas.

## 21/12/2026 — Meta Ads, quarta leva: publicação existente, imagem vertical, troca de mídia, meta e lance, planilha de clientes (publicado, commit 8600eaef, slot b)

- **Usar publicação existente** (formato "Publicação existente" na criação manual; `GET /api/dashboard/meta-tools?view=posts&network=instagram|facebook`): lista as 30 publicações recentes (`{page}/published_posts` com `is_eligible_for_promotion`; `{ig}/media` com `boost_eligibility_info`, os dois opcionais) pelo token da Página. Criativo: Facebook `object_story_id` (post vai como está); Instagram `object_id` (Página) + `instagram_user_id` + `source_instagram_media_id` com o botão do destino (sem botão se a Meta recusar). O servidor confere que o post está na lista da própria Página/Instagram. Não vale para formulário nem ligação.
- **Imagem vertical para stories e reels** (anúncio de foto para o site): `asset_feed_spec` com `optimization_type PLACEMENT`, duas imagens rotuladas e `asset_customization_rules` (feeds × stories/reels). Tentativas: com reels → só stories → imagem única, avisando. Usa só o texto principal, sem melhorias automáticas. A documentação da Meta não lista a posição de reels nas regras; por isso a escada.
- **Trocar foto ou vídeo** de anúncio publicado (ação `media`): a mídia vai pela rota de envio com comprovante (`mediaReceipt`), e um criativo novo mantém textos, botão, destino e `url_tags`; foto↔vídeo converte `link_data`/`video_data`. Carrossel e textos dinâmicos continuam só na Meta.
- **Meta e lance** (ação `delivery`): meta de otimização do conjunto entre as do mesmo objetivo e destino (não muda metas de evento do Pixel); estratégia de lance e valor (custo-alvo ou lance máximo) no conjunto, ou na campanha quando a verba está nela.
- **Públicos**: já existiam (CRM, loja pelo Pixel, engajamento, semelhante). Novo: **planilha de clientes** (CSV ou colada), normalizada e criptografada (SHA-256) no navegador; só os códigos chegam ao servidor e à Meta (até 50.000, limite de corpo 8 MB, `kind=file`), com confirmação de LGPD. Público da loja aceita trecho do endereço (`url_contains`).
- API e documentação oficial atualizadas (`existing_post`, `story_image_hash/receipt`, `kind=file`, `url_contains`; `message` deixou de ser obrigatório no criativo por causa da publicação existente, e o servidor continua exigindo para anúncios novos).
- **Confirmar no primeiro uso real**: criativo de post do Instagram com `object_id`/`source_instagram_media_id` aceito pela conta; leitura de `boost_eligibility_info`; regras de posicionamento com reels; mudança de meta em conjunto já entregando.

## 21/12/2026 — Teste de telefone após a publicação de 7d3f8b2c

- Em produção, uma consulta no painel interno ficou em conferência após débito de R$ 0,04 na APIBrasil. O extrato registrou 40.028 ms. Não foi possível recuperar o conteúdo dessa primeira resposta. Não repetir automaticamente.
- Testes adicionais autorizados diretamente na APIBrasil. CPF e CNPJ pelo Telefone (R$ 1,90) e Lead Enriquecido por E-mail ou Celular (R$ 0,64) devolveram cadastros associados à entrada. São dois produtos distintos, ainda fora dos painéis. Vínculos em bases cadastrais não comprovam titularidade, controle da linha ou participação societária. A consulta de portabilidade (R$ 0,04) devolveu sucesso e uma lista vazia em `data.results`. Saldo do fornecedor de R$ 45,70 para R$ 43,08 incluindo a primeira tentativa e estes três testes. Três ensaios em homologação sem custo.
- Ajuste local em teste, sem nova publicação. O leitor de operadora aceita os formatos `response` e `data`, valida o número e distingue lista vazia explícita de resposta inválida. O teste com a lista vazia foi reproduzido localmente, sem nova chamada paga. A política anterior de cobrança por consulta sem resultado continua aplicável. Passaram 308 testes em 20 suítes, TypeScript e ESLint.

## 21/12/2026 — Consultas da ConnectyHub e expansão da APIBrasil

- Aplicação `7d3f8b2c69342d0daadea6547c7686dfd0ef355a` em b/3131. Versão anterior `1a997783b99357097407cdf2b5f428a291789ef2` em a/3130. A reversão da aplicação não desfaz o banco. Backup prévio das políticas, tarifas, preços do catálogo e planos em `/opt/connectyhub/app/backups/consultas-2112-7d3f8b2c/pre-0327.dump`. Lista do arquivo conferida, sem ensaio de restauração.
- Migration `0327` acrescentou 46 políticas e tarifas e ampliou os três pacotes Dados de 19 para 65 serviços em novas contratações. Compras anteriores preservam as condições registradas. O ensaio transacional conferiu as 65 reservas internas e a repetição sem duplicidade antes do rollback. Nenhuma carteira de cliente foi debitada nos testes.
- `/dashboard/consultas` reúne busca, seleção por categoria e pacote, revisão, simulação, resultado, histórico, saldo e listas. `/admin/operacao/consultas` usa custo e saldo do fornecedor, histórico por unidade e execução interna sem carteira comercial. `/admin/api-consultas` dá acesso à operação e à gestão. Nenhum agente de cliente foi ativado.
- Conferidos 650 documentos OpenAPI do fornecedor. 67 conectores implementados, 65 habilitados. DDD Anatel e Rastreio Correios permaneceram desabilitados após HTTP 500. Dos 583 sem conector, CNPJ com Contatos retornou HTTP 503 em homologação. O inventário inclui também serviços de comunicação e assinatura e produtos com dados pessoais. A expansão exige contratos individuais e controle das saídas.
- Testes locais passaram em 22 suítes com 314 casos, TypeScript, ESLint e fluxos dos dois painéis com respostas simuladas em 390 e 1.200 px. Dos 46 contratos novos, 45 receberam resposta de homologação sem custo. Operadora e portabilidade teve teste pago direto no fornecedor com duas cobranças de R$ 0,04. A primeira resposta levou 30,982 s e ultrapassou o prazo de 30 s. A segunda retornou a prestadora de origem. O limite de espera do conector passou a 100 s nessa consulta e 60 s nas demais rotas HTTP da APIBrasil. Sem repetição automática.
- Após ativação, o domínio público confirmou a versão, a proteção da rota administrativa (HTTP 401 sem sessão), 80 funções do Inngest autenticado e 74 serviços disponíveis (65 APIBrasil e 9 de outras fontes). A leitura do resumo da conta com concessão manual confirmou 74 serviços elegíveis e 68 dentro dos 1.000 créditos disponíveis. Abertura dos 74 formulários validada em ambiente local de 390 px com catálogo e permissões de produção, sem executar consulta na conta do cliente.
- Testes pagos em produção na interface interna da ConnectyHub com CEP público 01001-000. CEP com IBGE (R$ 0,04) retornou Praça da Sé, São Paulo/SP e 3550308. Índices de Infraestrutura Urbana por CEP (R$ 0,24) retornou indicadores agregados. Ambas as solicitações concluídas em `admin_internal`, com resultado criptografado e custo real registrado. Reabertura pelo histórico conferida. Saldo externo de R$ 46,06 para R$ 45,70, incluindo R$ 0,08 de telefone direto no fornecedor e R$ 0,28 de CEP pelo painel. Carteira do cliente continuou com 1.000 créditos, zero consumo e zero reservado.
- Permanecem sem prova paga nesta verificação os outros 62 serviços APIBrasil habilitados. A consulta telefônica paga foi direta, não pela interface. Não houve consumo pago de cliente, compra de pacote, teste ao vivo com chave de cliente ou execução comercial por agente.

## 21/12/2026 — Meta Ads, terceira leva: histórico, edição em massa, editor completo, relatórios por WhatsApp, horários, parâmetros de URL, Advantage+ de vendas, vídeo e experiência instantânea (em publicação)

- **Histórico de alterações** (botão Histórico; `GET /api/dashboard/meta-ads-manager?view=history`): lê `maintenance_audit_logs` (`event_type like 'meta%'`, `metadata->>organization_id`), com quem fez (perfil, ou "Sistema (Max ou API)") e aviso quando a Meta não confirmou. Índice novo `maintenance_audit_logs_meta_org` (migração 0328). Mudanças feitas direto no site da Meta não aparecem aqui.
- **Editar em massa**: pausar, orçamento (% ou valor igual, com prévia "de → para" e confirmação), término e prefixo no nome, item a item pelas mesmas ações já auditadas. Ativar em massa não existe: cada ativação continua pedindo a confirmação do gasto.
- **Editor completo** (tela cheia): estrutura da campanha à esquerda, edição no meio (as mesmas seções do painel lateral) e prévia da própria Meta à direita (`GET {ad}/previews?ad_format=…`, só endereço facebook.com).
- **Dias e horários** (`pacing_type=["day_parting"]` + `adset_schedule`, horas cheias, fuso de quem vê): na criação (por conjunto) e na edição (ação `dayparting`). A Meta só aceita com verba total do período; o servidor recusa com verba diária. Tirar todas as faixas volta para `standard`.
- **Parâmetros de URL**: os utm fixos (`utm_source/medium/campaign/content`) continuam sempre; o dono soma os seus (`url_tags_extra` na criação; `urlTags` na ação `texts`, que cria criativo novo). Validação: nome=valor, sem espaços, até 10, sem repetir os fixos.
- **Relatórios salvos** (tabela `meta_ad_reports`, migração 0328; arquivar nunca apaga): guardam nível, colunas, detalhamento, filtro e período. Envio por WhatsApp ao titular todo dia (ontem) ou toda segunda (últimos 7 dias), às 8h de Brasília, pela fila `billing_notification_events` (`event_type meta_ads_report`, `dedupe_key` por relatório e período, respeita o desligamento de avisos). Função Inngest nova `connectyhub-meta-ad-reports` (a cada hora, minuto 5): **81 funções**.
- **Visualizações do vídeo**: meta `THRUPLAY` no objetivo Reconhecimento (site e experiência instantânea); a criação exige anúncio em vídeo.
- **Campanha Advantage+ de vendas**: na criação, objetivo Vendas do site com verba na campanha; o conjunto recebe `advantage_plus` e o servidor força público Advantage+ e posicionamentos automáticos (a Meta marca a campanha como Advantage+ quando as três automações estão ligadas). O gerenciador mostra o selo "Advantage+" lendo `advantage_state_info` (campo opcional: se a API recusar, a tabela carrega sem ele).
- **Experiência instantânea** (destino `INSTANT_EXPERIENCE`): lista as experiências publicadas da Página (`{page}/canvases`, token da Página) e o anúncio abre o `canvas_link` escolhido. A montagem da experiência fica no construtor da Meta (a API de elementos não é documentada); o painel tem o atalho "Criar ou editar na Meta". Migração 0328 alarga o check de `meta_ad_campaign_records.destination`.
- Documentação da API (`expanded-contract` e documentação oficial) atualizada com `dayparts`, `advantage_plus`, `THRUPLAY`, `INSTANT_EXPERIENCE`/`canvas_id` e `url_tags_extra`.
- **Pendências de confirmação no primeiro uso real**: formato aceito pela Meta para `adset_schedule` em conta real; leitura de `{page}/canvases` com o token atual (pode exigir reconectar com `pages_manage_ads`); endereço exato do atalho do construtor de experiências; selo Advantage+ aparecendo numa campanha real.

## 21/12/2026 — Meta Ads, segunda leva: catálogo, carrossel, aprendizado, recomendações, gráficos e visual da Meta (publicado, commit e733bb9e, slot a)

- **Anúncios de catálogo** (aba Catálogo, rota `/api/dashboard/meta-ads-catalog`): os produtos da loja da empresa vão para um catálogo do portfólio empresarial da conta de anúncios (`{business}/owned_product_catalogs`, nome "ConnectyHub · {slug}", achado de novo pelo nome), por `items_batch` (`PRODUCT_ITEM`, `UPDATE` com `allow_upsert`). Produtos que saíram da loja ficam "out of stock"; nada é apagado. Grupos de produtos: "Todos os produtos" e um por categoria (`custom_label_0`). A campanha nasce pausada: `OUTCOME_SALES` com `promoted_object.product_catalog_id` (se a Meta recusar, `PRODUCT_CATALOG_SALES`), conjunto com `product_set_id` (compra pelo Pixel, ou cliques sem Pixel), criativo `template_data` com `{{product.name}}`/`{{product.price}}` levando à loja, e botão Comprar agora. "Publicar agora" só com a verba diária confirmada; senão, rascunho. Exige a permissão `catalog_management` (as 3 conexões Meta Ads atuais têm) e a loja aberta.
- **Carrossel na criação manual**: 2 a 10 fotos com título por cartão (`child_attachments`); o carrossel não usa opções extras de texto.
- **Melhorias Advantage+** escolhidas uma a uma em cada anúncio (`degrees_of_freedom_spec.creative_features_spec`, OPT_IN/OPT_OUT); desligadas por padrão. Se a Meta recusar, o anúncio sai sem elas e o painel avisa.
- **Fase de aprendizado** na coluna Veiculação dos conjuntos (`learning_stage_info`: Em aprendizado / Aprendizado limitado), filtro "Em aprendizado" e problemas de campanha e conjunto (`issues_info`).
- **Recomendações da Meta** (`act/recommendations`): lista com ganho estimado; "Aplicar" só para as que não mexem em verba nem material (público Advantage+, posicionamentos automáticos, visualização da página, destaque de produtos), com confirmação e auditoria. As demais abrem na Meta.
- **Gráficos por linha**: painel com a métrica escolhida dia a dia (`view=daily`), com tabela.
- **Visual da Meta**: seletor de datas com Hoje, Ontem, Últimos 7/14/28/30/90 dias, semanas, meses e Personalizado, mais a comparação no mesmo lugar; tabela com colunas fixas ao rolar, largura ajustável (guardada no navegador), cores de veiculação da Meta, pesquisa no topo e abas de nível com a seleção.
- Documentação da API atualizada (`carousel`, `enhancements` em `create_creative`).
- Testes: tsc e eslint limpos; 894 de 895 testes da Meta passam (a falha é o tempo-limite já conhecido de `meta-lead-ads-sql`, que passa sozinho).
- A confirmar no primeiro uso real: objetivo aceito pela Meta para catálogo, otimização por cliques sem Pixel em catálogo, e o formato das recomendações da conta.

## 21/12/2026 — Meta Ads igual ao Gerenciador da Meta: tabela, edição, criação em árvore, destinos, regras e teste A/B (publicado, commit 1a997783, slot a)

- Aba Campanhas virou o Gerenciador: níveis Campanhas › Conjuntos › Anúncios com seleção que filtra o nível seguinte, liga/desliga, duplicar (cópia pausada), editar (nome, verba, término, idade, gênero, posicionamentos, textos), arquivar (nunca apaga), colunas por modelo ou personalizadas, detalhamento por idade, gênero, posicionamento, aparelho, região e dia, comparação com o período anterior, motivo de reprovação e exportação CSV. Rota `/api/dashboard/meta-ads-manager`.
- Criação manual organizada como o editor da Meta: barra lateral com campanha, vários conjuntos (cada um com local, público, posicionamentos e verba ABO) e vários anúncios por conjunto (material e textos próprios). Tudo nasce pausado e é publicado de uma vez só.
- Novos destinos: Messenger, Direct do Instagram (exige Instagram conectado) e ligação (`CALL_NOW`, telefone com DDD). Banco: migração 0326 só amplia os valores aceitos em `meta_ad_campaign_records.destination`.
- Várias opções de texto e de título (até 5) por anúncio via `asset_feed_spec`; se a Meta recusar, o anúncio sai com o texto principal e o painel avisa. O valor `optimization_type: DEGREES_OF_FREEDOM` não está na documentação pública da Meta: confirmar no primeiro uso real.
- Prévia real da Meta também com vídeo: o vídeo é enviado uma vez à biblioteca da conta (título "ConnectyHub prévia {id}"), sem campanha e sem gasto.
- Regras automáticas (`adrules_library`) com 4 modelos e liga/desliga; nada é apagado. Teste A/B (`ad_studies`, exige Portfólio empresarial) com 2 a 5 campanhas ou conjuntos. Janela de atribuição nas metas de compra ou cadastro do site.
- Pendente: anúncios de catálogo (Advantage+ de vendas) — o formato do criativo não foi confirmado na documentação pública; o destino de ligação foi montado pelo padrão conhecido da Meta e precisa do primeiro uso real para confirmar.

## 21/12/2026 — Telas de cliente da ConnectyHub iguais às do cliente (não publicado)

- **Contas conectadas (admin):** as abas ficaram iguais às do cliente: Todas as contas, Google e WhatsApp Business. Saíram as abas "Instagram e Facebook" e "WhatsApp oficial", que só levavam a outras telas. As duas continuam abertas pelos cartões de Todas as contas (Gerenciar / Ver perfis e permissões) e pela busca.
- **Atendimento (admin):** os mesmos canais do cliente: WhatsApp, Direct e Messenger; WhatsApp oficial (`/admin/meta`); Visitantes da loja. Saiu o seletor interno "Conversas / Agentes internos"; os agentes continuam em **Agentes** (`/admin/whatsapp/agentes`), como no cliente. As conversas seguem no escopo `platform_internal`.
- **Banco conferido:** a ConnectyHub Interno tem o WhatsApp oficial conectado em coexistência (final 8233, webhook assinado, cobrança `customer_meta`).
- **Aba WhatsApp Business:** usa o número escaneado por QR (`whatsapp_instances`, via Orkesio), não a API oficial. Edita perfil, respostas rápidas, bloqueios e proteção do número; o Atendimento só bloqueia contato por conversa. Mantida até decisão do Magno.
- **Todas as contas (admin) = tela do cliente:** `/admin/conexoes` agora mostra a mesma central de conexões do cliente para a empresa própria selecionada (`getClientIntegrationHub` com `internalCompanyId`, validado por `requireHeadOffice`). As rotas de credenciais, webhooks, desconectar, checklist e envio de teste do Meta passaram a aceitar o admin só nas empresas da própria ConnectyHub (`requireMetaCompanyAccess`); empresas de clientes seguem exigindo vínculo.
- WhatsApp oficial da ConnectyHub Interno reconectado por Magno em 21/12/2026 05:26 UTC (coexistência, webhook assinado).
- Testes: eslint e tsc limpos; 611 de 616 testes relacionados passam. As 5 falhas (`auth-restricted-workspace`, `agent-activity-setup`) já ocorrem no código anterior.
- Pendente: publicar e conferir no navegador.

## 21/12/2026 — Meta Ads: foto da Página nas prévias, ícones coloridos e gestor sem catálogo

- A tela de configuração (`meta-tools?view=setup`) agora devolve `pagePicture`, a foto da Página. Ela aparece como identidade nas prévias desenhadas e nos modelos, como a Meta mostra. Sem foto, aparece a inicial.
- A ConnectyHub Interno não tinha logotipo. `metadata.brand_logo_url` foi preenchido com a marca oficial (`/brand/connectyhub-mark-blue.png`), sem substituir valor existente.
- Os modelos de campanha de empresas sem fotos de produto (serviço ou sistema) usam as imagens da biblioteca da empresa no exemplo.
- Ícones com cor: origem do material (Biblioteca, Instagram e Facebook com as marcas, Enviar do computador) e formatos (foto, vídeo e carrossel).
- "Deixa com o gestor": sem catálogo, o gestor anuncia a empresa e aceita seguir com a sugestão do gestor. Depois da proposta, mostra a prévia real da Meta.
- O número do WhatsApp em coexistência aparece uma vez só, como API oficial. O mesmo número escaneado não é repetido.

## 21/12/2026 — Meta Ads: posicionamentos, aparelhos e prévia real da Meta

- Nos três modos de criação (manual, assistido e "Deixa com o gestor"), a pessoa escolhe entre Advantage+ e posicionamentos manuais organizados como no Gerenciador da Meta: Feeds, Stories e Reels, in-stream, pesquisa e Audience Network. Também escolhe aparelho (celular ou computador) e sistema (Android ou iPhone). Esses campos vão para a Meta como `publisher_platforms`, `*_positions`, `device_platforms` e `user_os`. Catálogo em `src/lib/meta/placements.ts`.
- Prévia: `POST /api/dashboard/meta-ad-preview` chama `act_X/generatepreviews` e devolve o iframe da própria Meta para cada posicionamento, sem criar nada na conta. Foi incluída a opção "Ver todos". Quando o botão do anúncio depende do destino criado (WhatsApp, formulário), a prévia mostra "Saiba mais" e avisa disso. Em vídeo, e quando a Meta falha, aparece o desenho local de antes.
- Campanhas do gestor anteriores a esta versão continuam com o campo antigo `placement`.
- Escolha de material: Instagram e Facebook mostram só carrosséis, só vídeos ou só fotos, conforme o formato, com a opção "Ver todas". O quadro clicado mostra "Copiando…" durante a cópia.
- Conferido em produção (907ccc2, slot b) com a conta ConnectyHub - Anúncios (BRL). A Meta serve a prévia em `business.facebook.com`, e a foto aparece no Feed do Facebook.

## 21/12/2026 — Meta Ads: redesenho dos modelos de campanha e de formulário

- Pedido do Magno: visual amador (texto preto sobre faixa colorida, celulares pequenos, cores demais). Os modelos de campanha agora são cards descritivos em branco/azul: objetivo, formato, chamada do anúncio entre aspas, para que serve, caminho do cliente em etapas numeradas, verba/duração/estrutura e região. Sem celular e sem emoji.
- "Ver como funciona": prévia do anúncio como aparece no feed (carrossel para loja, imagem única para WhatsApp/formulário), com fotos e nome da página da própria empresa quando existem (`/api/dashboard/meta-creative`, `meta-tools?view=setup`), passo a passo em linha do tempo e ficha técnica.
- Formulários: `FormTester` funciona como a prévia da Meta. A pessoa digita, escolhe opções, valida telefone e e-mail, revisa (mais qualidade) e vê o agradecimento. Nada é salvo nem enviado. Disponível em "Testar" nos modelos e sugestões e ao vivo no editor (sem rolagem lateral).

## 21/12/2026 — Meta Ads: conta que cria campanhas se corrige sozinha; operação própria na ConnectyHub Operações

- Causa do aviso "Conta em USD" após reconectar: a reconexão reaproveitava a conta escolhida antes sempre que ela continuava acessível (a conta em dólar seguia acessível pelo outro portfólio).
- Reconexão: a conta escolhida é mantida enquanto está ativa e em reais. Se não estiver e a pessoa marcou uma única conta nova em reais (fora da autorização anterior), essa passa a criar campanhas; aviso azul no painel por 7 dias (`ad_account_switch`). Seleção revogada ou excluída nunca é trocada por outra conta. Regra em `src/lib/meta/ad-account-choice.ts`.
- Verificação automática (`src/lib/meta/ad-account-guard.ts`): ao abrir o Meta Ads (no máximo a cada 10 min) e de hora em hora (Inngest `connectyhub-meta-ad-account-guard`). Ela não troca sozinha, porque o mesmo login vê contas de clientes (ex.: Betel Leilões). O aviso vermelho mostra o problema e as contas em reais já autorizadas, com o portfólio, e a troca exige confirmação. O problema novo fica no log `ad_account.not_usable`. A empresa de revisão da Meta é ignorada.
- Meta (feito com o Magno): no portfólio ConnectyHub Operações (29632838393018294) foram criados a conta "ConnectyHub - Anúncios (BRL)" 1742718164102082 e o Pixel "ConnectyHub - Pixel da loja" 1426167876047434, ligado a essa conta, sem a API de Conversões automática da Meta. A Página ConnectyHub e o Instagram @connectyhub.ai foram compartilhados com a Operações como parceira. O app continua no portfólio ConnectyHub. O Pixel antigo não pôde ser compartilhado (bloqueio da Meta para negócios novos).
- ConnectyHub Interno: cria campanhas na conta 1742718164102082 e mede com o Pixel 1426167876047434 (medição ativa, fora do modo de teste).
- Pendente: o Magno adicionar o cartão na conta nova.

## 21/12/2026 — Meta Ads: aviso de cobrança visível, modelos completos por ramo e modelos de formulário

- **Aviso da conta de anúncios** (`ads-payment.ts`): o "Pagamento pendente" genérico saiu. Agora o painel diz o problema: conta em outra moeda (ex.: "Conta em USD: mude para reais"), falta cartão, conta bloqueada ou pré-paga. Uma faixa vermelha fica no topo enquanto não estiver tudo certo. O botão abre a página de cobrança **desta** conta na Meta (`billing_hub/payment_settings/?asset_id=…&business_id=…`), não a última conta aberta no navegador. "Falta cartão" só aparece quando a Meta não informa forma de pagamento nenhuma.
- **Aba "Resultados reais" virou "Retorno em vendas"**, com a diferença explicada na própria tela: a aba Campanhas mostra o que a Meta conta (cliques, conversas, cadastros); esta mostra o que virou qualificado e venda paga no CRM e na loja, e o custo por venda.
- **Modelos de campanha**: academia e estúdio ganharam modelos próprios (aula experimental, matrícula, desafio 30 dias, volta de ex-alunos, venda de planos, semelhantes). Todos os ramos têm de 3 a 6 modelos. Cada modelo mostra uma ilustração do anúncio no celular, o caminho do cliente (Anúncio → destino → depois), verba (ABO/CBO), total estimado, região, duração, tempo de aprendizado e o que acontece depois. "Ver como funciona" abre o passo a passo. "Usar este modelo" preenche a criação, inclusive a estrutura CBO quando o modelo usa.
- **Modelos de formulário** (migração `0325_meta_form_templates.sql`, `/api/dashboard/meta-form-templates`): a empresa cria, edita, duplica e arquiva os seus modelos (nome, abertura, dados de contato, perguntas próprias, mais qualidade e o que acontece depois: chamar no WhatsApp, abrir página de vendas ou a equipe chama). Editar guarda a versão anterior; nada é apagado. Prévia visual em 3 ou 4 telas (abertura, perguntas, revisão, agradecimento). Sugestões do ramo podem ser personalizadas e salvas. Na criação da campanha com formulário, o modelo é escolhido numa lista. A Meta recebe a tela de agradecimento (`thank_you_page`) com o botão do próximo passo.
- **Formulários da Página**: a lista carrega sozinha (saiu o botão "Buscar"), e a tela explica que são os formulários já publicados na Meta, diferentes dos modelos.
- Pendente: a equipe ser avisada ou o atendente chamar automaticamente o lead de formulário ainda não existe; hoje o lead entra no CRM como novo. A mensagem automática do atendente precisa de modelo de mensagem aprovado no WhatsApp. A tela de agradecimento ainda não foi testada com formulário real na Meta.

## 20/12/2026 — Meta Ads, Partes B a G: montador completo, publicar/agendar/rascunho, arquivo do lead, públicos, modelos, Max e alertas

- **B. Montador como no Gerenciador** (`ad-structure.ts`, `meta-ad-advanced.tsx`): objetivo por destino (tráfego, vendas, cadastros, reconhecimento, conversas), meta de otimização (incluindo evento do Pixel), verba no público (ABO) ou na campanha (CBO), por dia ou total, lance (menor custo, custo-alvo, lance máximo), idade, gênero, interesses, CEPs, públicos salvos para incluir ou excluir, Advantage+ e posicionamentos. Categorias especiais seguem a regra da Meta: sem idade, gênero, interesses nem CEP, com raio mínimo de 25 km.
- **Publicar agora, Agendar ou Salvar como rascunho** no fim da criação manual e da assistida. Publicar e agendar abrem uma confirmação com a verba e, no agendamento, a data por extenso (ex.: "às 00:00 de segunda-feira, 21/12/2026 (horário de Brasília)"). Nova operação `publish_campaign` (`POST /api/v1/meta/ads/publish`, ferramenta MCP `meta_publish_campaign`): só publica com `confirmed: true` e a verba igual à que o servidor lê da Meta, dentro do teto. Liga anúncio, conjunto e campanha; com início futuro, a campanha fica agendada. Rascunhos publicados pela tabela também ligam conjuntos e anúncios. O gestor ganhou "Publicar agora" e o rótulo rascunho.
- **D. Arquivo do lead** (migração `0324_lead_journey.sql`): `lead_journey_events`, só de acréscimo (não edita nem apaga; apagar o lead só esvazia o vínculo), e `meta_ad_campaign_records` com as campanhas criadas pela ConnectyHub. Origem com selo: confirmada (formulário da Meta com o anúncio, clique no WhatsApp oficial, visita com `utm_campaign` da campanha, que agora vai em todo anúncio para site), estimada (WhatsApp escaneado enquanto uma campanha para esse número estava no ar, ou visita vinda do Facebook ou Instagram sem identificação) ou desconhecida. Qualificação: status qualificado/ganho ou temperatura quente. Venda: só pedido com pagamento confirmado. O arquivo do lead no CRM mostra a origem e a linha do tempo.
- **Placar "Resultados reais"**: gasto da Meta × leads, qualificados, vendas, faturado, custo por lead, por qualificado e por venda e retorno. Cada lead conta uma vez, na origem mais segura. Recomenda por venda, não pelo lead mais barato. Mínimo antes de recomendar: 3 vendas, ou 10 leads com 3 qualificados.
- **Qualidade de volta à Meta**: só leads de formulário da Meta, só pelo código do lead da própria Meta (sem nome, telefone ou e-mail), uma vez por etapa (qualificado e venda), pelo Pixel conectado. Robô Inngest `connectyhub-lead-journey` a cada 30 minutos (funções do Inngest passam de 78 para 79).
- **C. Públicos** (aba nova): lista do CRM criptografada (todos, qualificados, compradores ou perdidos; fica de fora quem pediu para sair dos contatos; pede confirmação da empresa), visitantes da loja pelo Pixel (visitou, viu produto, carrinho, começou a pagar, comprou), engajamento no Instagram ou no Facebook, e semelhante de 1 a 10%. API: `GET/POST /api/v1/meta/ads/audiences`.
- **E. Modelos por ramo** (aba nova, `campaign-templates.ts`): modelos de campanha e de formulário só do ramo da empresa (gerais quando o ramo não tem), com perguntas próprias (ex.: renda, forma de pagamento e região em imobiliária) e formulário de mais qualidade. "Usar este modelo" preenche a criação manual. O formulário aceita até 6 perguntas próprias, com opções (`custom_questions`, `higher_intent`).
- **F. Max**: as mesmas ferramentas por API e MCP (`meta_publish_campaign`, `meta_create_audience`, `meta_audiences`, `meta_ads_results` e os campos novos de campanha e conjunto). A descrição orienta perguntar antes de publicar e confirmar data, hora e fuso por extenso antes de agendar.
- **G. Alertas e funil**: o placar mostra o funil (leads → qualificados → vendas) e avisa gasto sem lead, leads que não qualificam e qualificados que não compram. Uma vez por dia (8h de Brasília), os alertas vão para a memória compartilhada da empresa, lida pela equipe de agentes e pelo Max.
- Decisões em aberto respondidas com padrões provisórios, a revisar com o Magno: funil igual para todos os ramos (lead → qualificado → venda); receita = pedido pago confirmado; quem registra a venda = loja e atendimento; atribuição = origem mais segura e, entre iguais, o primeiro toque; aprendizado entre empresas desligado; LGPD = só o código de lead da Meta e listas criptografadas sem quem saiu; exclusão LGPD segue o fluxo de arquivamento atual.
- Testes: `meta-ad-structure`, `meta-lead-scoreboard` e casos novos em `meta-extended` (publicar só com a verba confirmada). Ainda não verificado com campanha real (a conta da ConnectyHub cobra em dólar).

## 20/12/2026 — Meta Ads, Parte A: destino, verba, galeria, prévia e gestor com WhatsApp e formulário

- **Destino em quatro opções** (gestor, assistida e manual): "Minha loja ConnectyHub" (o endereço é preenchido sozinho: página do produto escolhido ou início da loja), WhatsApp (oficial, coexistente ou escaneado), formulário de cadastro e "Página externa". A externa abre antes um aviso explicando o que é o Pixel e que a medição se perde. O Pixel continua exigido só para loja e página externa.
- **Endereço** aceita só "minhaloja.com.br"; o https:// entra sozinho. **Verba** em reais formatada (R$ 30,00), limite de R$ 100.000,00 por dia, sugestões escritas "R$ 30 por dia" e total do período sempre visível.
- **Galeria completa** (`/api/dashboard/meta-ads-gallery`): biblioteca inteira com "Carregar mais" (antes parava em 18), publicações do Instagram e do Facebook, carrosséis incluídos, e envio do computador. Escolher uma publicação copia os arquivos para a biblioteca (sem duplicar), e todos os fluxos usam a mídia da biblioteca. `upload_ad_media` aceita `media_id`.
- **Prévia de celular** ao lado nos três fluxos, com foto do produto, mídia, texto, título, descrição e botão. **Lista de produtos** mostra só os ativos, com foto e preço; os 29 itens quebrados da importação do Buffalo Mass já estavam arquivados e saíram da lista.
- **Campos do anúncio** como na Meta: texto principal, título, descrição e botão de ação conforme o destino. Vídeo pode ir sem capa (usa um quadro do próprio vídeo). Várias cidades por campanha (`city_keys`, até 25).
- **Criação manual** refeita: criativo obrigatório, WhatsApp oficial e escaneado no destino, categoria especial explicada com "Nenhuma" por padrão.
- **"Deixa com o gestor"** cria também para WhatsApp e formulário (`campaign-policy`/`campaign-execution`: objetivo, otimização e botão por destino; formulário criado na Página e ligado ao CRM). Ganhou explicação de como trabalha. A aba "Estúdio de criativos" saiu do Meta Ads (continua em Social Media).
- **Regra de produtos proibidos** passou a valer também na assistida, na manual e na API (`create_campaign`/`create_creative`).
- Testes: `tests/meta-ad-options.test.ts` e casos novos em `tests/meta-extended.test.ts`. Ainda não verificado com uma campanha real (conta da ConnectyHub em dólar).

## 20/12/2026 — Anúncios para o WhatsApp escaneado (sem API oficial)

- A campanha assistida lista também os WhatsApp escaneados em Atendimento (`whatsapp_instances` conectados), com a etiqueta "WhatsApp dos agentes", ao lado dos números da API oficial. Números que já existem na API oficial não se repetem.
- A Meta não permite vincular um número a uma Página por API. O painel mostra o passo a passo (Página → Configurações → Contas vinculadas → WhatsApp) e um botão para abrir a Página. Depois mostra o código de confirmação que a Meta manda ao WhatsApp, lendo as mensagens recebidas pela instância nos últimos 15 minutos (`view=whatsapp_code`, só o código).
- O servidor só aceita `whatsapp_instance_id` pela rota do painel (`allowScannedNumbers`), apenas para instância conectada da própria empresa. A API pública continua exigindo `connection_id` oficial autorizado.
- Se a Meta recusar por número não vinculado, o erro explica como vincular.
- Sem a API oficial, a Meta conta as conversas iniciadas, mas não recebe vendas de volta.
- Ainda não confirmado: se o WhatsApp Business comum vinculado à Página é aceito pela Meta nesse tipo de anúncio, e se o código chega como mensagem legível. Ambos dependem do primeiro uso real.

## 20/12/2026 — Pixel buscado automaticamente

- **Causa do caso Buffalo Mass.** A conexão estava certa: a Meta devolve o Pixel "BuffaloMass" (3238629089675785) na conta act_38906178892358750. Mas o Pixel só estava salvo na empresa "ConnectyHub — Revisão Meta", e a empresa "Buffalo Mass" nunca teve Pixel salvo. A tela exigia clicar em "Buscar Pixels da conta".
- **O botão saiu.** Ao abrir a aba Medição e pixel, o painel busca os Pixels da conta sozinho. O seletor só aparece quando a conta tem mais de um Pixel.
- **Com um só Pixel e nenhum salvo**, ele é salvo sozinho, com a medição ligada e fora do modo de teste (`autoConnectSinglePixel`). Isso acontece ao conectar a Meta (callback OAuth), ao trocar a conta de anúncios (`oauth/select`) e ao abrir a aba. O Magno decidiu que deve ser automático, sem clique. A loja mostra o aviso de consentimento ao visitante. Com dois ou mais Pixels, o dono escolhe.
- **O Pixel só segura campanhas para o site ou a loja.** WhatsApp e formulário nunca dependem dele.
- **Sem Pixel**, a tela explica como criar o Pixel ou como reconectar marcando o conjunto de dados.

## 20/12/2026 — Meta Ads: conta que cria campanhas, Pixel obrigatório para site e formulário de cadastro

- **Conta que cria campanhas.** O seletor marca a conta conectada com "cria campanhas". Nas abas de criação, outra conta mostra uma explicação clara com dois botões: voltar para a conta conectada ou "Usar esta conta para criar campanhas". A troca passa por confirmação, avisa que o Pixel da conta anterior para de medir e usa a rota existente `POST /api/dashboard/integrations/oauth/select`, que só aceita dono ou admin e registra a ação no histórico da integração.
- **Pixel obrigatório para site e loja.** Campanha para o site ou a loja só é criada com Pixel da mesma conta de anúncios, ativo e fora do modo de teste (`websitePixelProblem`/`assertWebsitePixel` em `pixel-conversions.ts`). A regra vale no servidor, em `createAdPart` (destino WEBSITE) e em `prepareCampaign`/`executeCampaign` (fluxo do gestor), e as telas avisam antes. Campanhas para WhatsApp e formulário não dependem de Pixel.
- **Aba Medição e pixel.** Ganhou um cartão com o nome e o número do Pixel, a conta dele (se é a mesma que cria campanhas), a situação (medindo de verdade, modo de teste ou pausado) e onde ele mede: loja da empresa, páginas de produto, carrinho e pagamento.
- **Situação verificada em 20/12.** O Pixel da ConnectyHub Interno ("Connecty - Pixel da Meta") está em modo de teste. Enquanto continuar assim, campanhas para o site ficam bloqueadas.
- **Formulário de cadastro (Lead Ads).**
  - Nova operação `create_lead_form`: cria o formulário na Página, com perguntas e política de privacidade, e liga os cadastros ao CRM.
  - Novo destino `LEAD_FORM`: campanha OUTCOME_LEADS, conjunto LEAD_GENERATION/ON_AD e criativo "Cadastre-se" com o formulário. Tudo nasce pausado.
  - Na API pública: `POST /api/v1/meta/ads/lead-forms`, com documentação e MCP atualizados automaticamente pelo contrato.
  - A Página precisa ter aceitado os Termos de Anúncios de Cadastro da Meta; o erro explica isso.
  - Ainda não testado com criação real na Meta.
- **Campanha assistida.** Ganhou a opção "Deixar o contato num formulário". Ela marca como "Recomendado pelo gestor" o destino indicado na formação do nicho (linha Objetivo e destino) e, ao terminar, manda ligar a campanha pela tabela.
- **Aba Formulários Lead Ads.** Ganhou "Criar formulário e campanha", que abre a campanha assistida já no formulário. Os botões técnicos do Ads MCP ficaram só para o administrador.
- **Criar manual.**
  - Avisa antes quando a conta não é em reais.
  - Busca a cidade pelo nome, no lugar do código.
  - Avisa do Pixel quando o destino é o site.
  - Os textos agora mandam ligar a campanha pela tabela.

## 20/12/2026 — Seletor de contas do Meta Ads limpo e atualizado

- O seletor de contas usava só a lista gravada no dia da conexão. Agora, ao abrir o relatório, o painel consulta a Meta (`me/adaccounts`) e atualiza nomes e situação das contas.
- Ficam escondidas as contas desativadas e as contas sem nome que o perfil só pode ver ("unknown (Read-Only)"). A Meta cria essas contas sozinha, principalmente para mensagens de marketing do WhatsApp. O nome "unknown" vem da própria Meta, não da integração.
- A conta conectada aparece sempre. Uma conta sem nome passa a se chamar "Conta automática da Meta (somente leitura)".
- Nenhuma conta nova é acrescentada sem passar pela conexão: o painel só filtra e renomeia as contas autorizadas no momento da conexão. A conta pedida é validada antes de qualquer consulta à Meta, e o acesso do revisor da Meta continua restrito à conta de teste.
- Se a Meta não responder, o seletor usa a lista gravada.

## 20/12/2026 — Meta Ads sem sanfonas: menu horizontal

- Por decisão do Magno, as telas do painel usam menu horizontal, como na configuração do agente (`PanelTabs` e `SectionGroup`), e não sanfonas (`<details>`).
- O Meta Ads agora tem um menu horizontal com as abas Campanhas, Deixa com o gestor, Campanha assistida, Criar manual, Estúdio de criativos, Medição e pixel e Formulários Lead Ads. Saíram os botões de modo da faixa do gestor e as duas sanfonas do fim da tela.
- O montador manual abre já carregado. O estúdio separa "Criar e analisar" de "Tendências e ideias" num submenu, e os slides do carrossel aparecem sem sanfona.
- As recuperações das campanhas de WhatsApp (`meta-campaign-results.tsx`) também perderam a sanfona: aparecem sempre abertas, uma por vez, escolhida num submenu horizontal, abrindo na que está em andamento ou na mais recente. A sanfona de `meta-whatsapp-message.tsx` foi mantida de propósito: ela imita a lista de opções do próprio WhatsApp.

## 20/12/2026 — Ligar, desligar e mudar orçamento na tabela do Meta Ads

- A tabela de campanhas ganhou o botão azul de ligar e desligar e um lápis no orçamento diário. Os dois só funcionam na conta de anúncios conectada à empresa, e nada muda sem a janela de confirmação.
- Nova rota interna `POST /api/dashboard/meta-campaign-control` (`src/lib/meta/campaign-control.ts`), só para dono ou admin com plano de gestor de tráfego. Ações:
  - `preview`: lê na Meta o status, o orçamento da campanha (CBO) ou a soma dos conjuntos ativos (ABO) e o orçamento total;
  - `pause`: sempre permitida;
  - `activate`: exige `confirm` e o gasto aprovado igual ao lido na hora; recusa se a conta não estiver ativa (pagamento);
  - `budget`: só para orçamento na campanha, exige `confirm` e o valor anterior igual ao atual, com teto de 100.000 por dia.
- Depois de cada mudança, o sistema confere na Meta se ela aconteceu e grava em `maintenance_audit_logs` (`meta_campaign_*`): usuário, antes e depois.
- O Max continua sem poder ativar campanhas.
- Testes em `tests/meta-campaign-control.test.ts`. Nenhuma campanha real foi ligada no teste.

## 20/12/2026 — "Deixa com o gestor" no Meta Ads

- O botão "Deixa com o gestor" abre um fluxo de 4 passos:
  - produto do catálogo ou objetivo;
  - formato (foto, vídeo ou carrossel de 2 a 10 imagens) e origem do material;
  - verba diária e site de destino;
  - proposta do gestor.
- O material pode vir de três lugares:
  - a biblioteca, com as mídias já usadas em publicações publicadas aparecendo primeiro e marcadas "Publicado";
  - um envio feito na hora;
  - uma imagem criada com IA pelo `office/image`, com reserva de créditos mostrada antes de gerar; a imagem vai para a biblioteca.
- A proposta usa o estúdio existente (`meta-creative`, modo campaign automático, que já segue a formação `meta` do ramo). Antes de gerar, a tela mostra a estimativa de créditos. Depois vêm a aprovação da proposta e o `MetaCampaignLaunch`: criação pausada e ativação só com confirmação explícita de gasto.
- O antigo "Deixa com o gestor" virou "Estúdio completo de criativos" (análises, propostas e histórico).
- Limitações:
  - o lançamento do estúdio leva para site (tráfego), sem WhatsApp;
  - a criação de imagem depende de o admin habilitar um modelo de imagem para a empresa na Central de skills;
  - não foi gerada nenhuma proposta real no teste, para não gastar créditos.

## 20/12/2026 — Campanha assistida no Meta Ads

- O botão "Campanha assistida" abre um assistente de 6 passos com uma pergunta por tela:
  - objetivo: WhatsApp da empresa ou site;
  - o que anunciar: produto do catálogo ou texto livre, mais a oferta;
  - onde: busca da cidade pelo nome, que inclui 25 km ao redor, ou o Brasil inteiro;
  - investimento: valor por dia e número de dias, com o total máximo;
  - anúncio: foto e vídeo, texto sugerido e editável, categoria especial pré-marcada para imóveis;
  - revisão.
- O assistente cria campanha, conjunto, criativo e anúncio sempre pausados, pelas mesmas ações de `meta-tools` do montador. Ativar fica com o dono, pelo botão "Revisar e ativar na Meta". Não usa créditos de IA.
- Novo `GET /api/dashboard/meta-tools?view=cities&q=` (rota interna do painel, só para gestor autorizado): busca cidades pela Graph `search?type=adgeolocation`. O `adsLeadsGraph` agora aceita o caminho `search`.
- O montador antigo virou "Modo completo · criar campanha manual".

## 20/12/2026 — Gestor de Meta Ads formado nos 44 ramos

- A migração `0323_meta_ads_formations.sql`, já aplicada, preencheu na Escola de Agentes a formação da função `meta` para os 44 ramos de atuação. Ficou como versão 1, marcada como formada. Só preencheu formações vazias e nunca editadas; o que já estava escrito na Escola foi mantido.
- Cada formação traz:
  - regras comuns: campanha sempre pausada, créditos informados antes, estrutura de teste em ABO e escala em CBO ou Advantage+, destino, leitura, criativos, políticas e categorias especiais;
  - a estratégia do ramo: objetivo, estrutura CBO/ABO, público, criativos, ofertas, indicadores e cuidados do conselho profissional (OAB, CFO, CFP, CFN, CAU, CFC, ANVISA);
  - de 11 a 12 habilidades.
- Onde a formação é usada:
  - análise de tráfego com IA (já usava);
  - estúdio, quando cria campanhas (novo, junto da formação de design);
  - balão de informação do gestor no painel, que agora mostra o foco, o objetivo, a estrutura e as habilidades.
- Pode ser editada pela Escola de Agentes, no admin, ou pelo Max; cada nova publicação gera uma versão nova.

## 20/12/2026 — Meta Ads no estilo do Gerenciador, com o gestor de Meta Ads

- A tela de Meta Ads (admin e cliente usam o mesmo painel) foi reorganizada:
  - barra única e compacta com conta, período, atualização, situação do pagamento e o botão "Criar campanha";
  - faixa "Seu gestor de Meta Ads" com um botão de informação que mostra a formação no ramo da empresa, as habilidades e a situação na Escola, e a regra de criar sempre pausado;
  - três modos: Deixa com o gestor (estúdio de IA), Campanha assistida (montador) e Modo completo;
  - seis indicadores, incluindo conversas por mensagem;
  - tabela de campanhas no estilo do Gerenciador, com status, objetivo, orçamento, resultados, custo por resultado, gasto, impressões e cliques, além de filtros, busca e ordenação;
  - abas de medição e pixel e de formulários Lead Ads.
- O relatório agora traz `campaignList` (campanhas da conta pela Graph API, inclusive as sem entrega no período, com o orçamento convertido da unidade mínima), `manager` (ramo da empresa e formação `meta` em `agent_school_formations`) e `conversations` (`onsite_conversion.messaging_conversation_started_7d`).
- Ligar e desligar campanha e editar orçamento pela tabela ainda não foram feitos: dependem de uma ação de escrita com aprovação. As formações `meta` estão todas vazias; o preenchimento por ramo é a próxima etapa.

## 20/12/2026 — Voz Gemini 3.8 no lugar dos modelos que o Google desliga em 30/01/2027

- A voz padrão passou de `gemini-3.1-flash-tts-preview` para `gemini-3.8-flash-tts`. Valores antigos gravados (2.5 e 3.1) são trocados pelo padrão. Fica disponível também o `gemini-3.8-flash-lite-tts`, de menor custo.
- Testado na API real em 20/12/2026, com a mesma frase e a voz Kore: os modelos 3.8 devolvem um arquivo `audio/wav` com cabeçalho (os anteriores devolviam PCM cru) e leem em voz alta qualquer instrução enviada junto do texto (o áudio ficou 2,5x mais longo). O código passou a extrair o PCM do WAV (`src/lib/gemini/tts-audio.ts`) e a mandar só o texto para os modelos 3.8.
- Preço (2x, câmbio de R$ 6): 3.8 Flash TTS custa US$ 0,50 por milhão de tokens de texto e US$ 9 de áudio até 31/12, e o dobro a partir de 01/01/2027. O 3.1 custava US$ 1 e US$ 20. O Lite sai por US$ 0,50 e US$ 6. Migração `0322_gemini_38_tts`: modelos, tarifas do painel (tokens e caracteres), API pública (`flash-3.8-tts` e `flash-lite-3.8-tts`) e aviso de desligamento nos modelos antigos.
- APIs e documentação: catálogo público, guia `docs/guia-integracao-api-llm.md` e contrato da API de voz (`gemini_tts`: `model_id` opcional, padrão 3.8, texto falado literalmente).

## 19/12/2026 — Modelos Gemini atualizados para a tabela atual do Google

- Conferido na tabela oficial (19/12/2026): o `gemini-3.5-flash` saiu do AI Studio e o Google executa os pedidos a ele no `gemini-3.6-flash`. O `gemini-2.5-flash` e o `gemini-2.5-pro` foram desligados em 01/12/2026. Os TTS `gemini-2.5-*-preview-tts` e `gemini-3.1-flash-tts-preview` serão desligados em 30/01/2027 (substituto: `gemini-3.8-flash-tts`). O padrão recomendado pelo Google agora é a família Gemini 4 (`gemini-helium`, US$ 1,50/US$ 7,50), que não aceita temperatura nem cache explícito e pensa em nível alto por padrão.
- Agentes: o padrão passou do `gemini-3.6-flash` para o `gemini-3.8-flash`, que tem o mesmo preço e é o Flash mais recente da geração 3. Os modelos 2.5, 3.5, 3.6 e 3.7 gravados em agentes são trocados pelo padrão. Antes, transcrição de áudio, análise de imagem, follow-up e clone usavam o `model_id` cru do agente (2.5) sem essa troca. A chave `GEMINI_DEFAULT_MODEL` do cofre (3.6) também passa pela troca.
- API pública: `flash-3.8` passa a ser o recomendado e o padrão. A chave da Vision está presa ao `flash-3.5` e não foi alterada. Migração `0321_gemini_models_current`: as tarifas do 3.5 (painel e API) passaram a seguir as do 3.6, incluindo o reajuste de 2027, porque é esse o modelo que o Google executa e cobra. Antes, a Vision era cobrada como se o 3.5 custasse US$ 1,50/US$ 9,00.
- Pendente: migrar a voz para o `gemini-3.8-flash-tts` antes de 30/01/2027 e avaliar o `gemini-helium` com testes de qualidade e custo.

## 19/12/2026 — IA vendida por 2x o custo e agentes padronizados

- 20/12/2026: o titular avaliou 1,5x e a opção 2x no Start com 1,5x nos planos maiores, e decidiu por **2x para todos**. A configuração atual já é essa; não há tarifa diferenciada por plano.
- Decisão do titular: a IA passa a ser vendida por 2x o custo do fornecedor, não mais 4x. Migração `0320_ai_markup_2x` aplicada em produção: 477 tarifas de `billing_rates` e 180 de `ai_operation_rates` que estavam em 4x foram encerradas agora e substituídas por cópias com metade do preço. Nada foi apagado. As tarifas futuras (reajuste do Google em 01/01/2027) também ficaram em 2x. Mínimos por chamada e as 3 tarifas fora de 4x (voz por caractere e embeddings) não mudaram. `credit_target_markup` = 2.
- O custo continua registrado a R$ 6/US$, contra a cotação cadastrada de R$ 5,23. Por isso, o preço novo fica em cerca de 2,3x o custo real em dólar, com folga para câmbio e impostos. Antes, a margem real era de cerca de 4,6x.
- Histórico do registro (estimativa pelas tarifas, desde jul/2026): custo de cerca de R$ 4.909 e cobrança de R$ 19.796 em créditos. A Vision responde por 95% do valor, e a cobrança foi feita fora da plataforma, por contrato. O custo real precisa ser conferido na fatura do Google, porque o registro só repete a tabela.
- Google (página oficial em 19/12/2026): o Gemini 3.6 Flash, modelo dos atendentes, custa US$ 0,75 por milhão de tokens de entrada e US$ 3,75 de saída até 31/12/2026, e o dobro a partir de 01/01/2027. Com a margem em 2x, o preço ao cliente em 2027 volta a ser o de hoje. O Gemini 3.5 Flash, usado pela Vision, saiu da página.
- Agentes padronizados: o piloto de cache explícito foi desligado (`explicitCache: off`, sem piloto). Todos seguem a mesma ordem de instruções (`cacheFriendlyPrompt: all`), que recebe o desconto automático do Google de 90% na entrada repetida.
- Código: a constante `INCLUDED_CREDIT_TARGET_MARKUP` e os presets de plano passaram para 2. Isso afeta o relatório do centro de custo, a cobrança por custo do agente de voz e os novos planos.

## 19/12/2026 — Max reabrindo, estrutura dos planos e piloto do cache

- O Max não abria. As duas compilações do dia usaram cargo build, sem a interface embutida (35 MB). A versão foi refeita com `npm run build -- --debug --no-bundle` (235 MB) e o Max abriu e respondeu. A compilação quebrada foi apagada, e a versão de 10:44 continua guardada.
- A estrutura dos planos foi aprovada pelo Magno: equipe do escritório com cada empresa, um atendente por empresa, limites de empresas 1, 4 e 8. O registro está em docs/proposta-precos-agentes-2026-12-19.md.
- Custo por resposta no WhatsApp: o atendente típico gasta de 17 a 22 créditos. A pizzaria gasta 60, por causa de 58 mil tokens de cardápio e regras.
- O piloto do cache explícito (cost_center_settings.agent_cost_optimizations) passou do agente aa799252, que não existe mais, para a Eliane (b24d0860). O cacheFriendlyPrompt continua em "all". Falta medir o piloto antes de estender a todos.

## 19/12/2026 — Escola como catálogo da agência de agentes

- Release 7bcb1d05, ativada no slot b. Conferidos saúde, páginas, a recusa do catálogo sem sessão e do Max sem assinatura (401) e o Inngest (78 funções).
- Incidente na release anterior: a efccfcf7 falhou no build por um erro de tipo e a ativação do slot b colocou a b9eef60d no ar por cerca de um minuto. A 72fec8f0 foi reativada em seguida. Regra a partir de agora: ler o resultado do prepare e rodar o tsc antes de ativar.
- Migração 0319 aplicada: agent_catalog_offers (função × nível com preço, plano mínimo, teto mensal de créditos, tarefas por dia e venda) e agent_catalog_packages, com 6 pacotes criados fora de venda.
- 13 funções novas na Escola, marcadas como "em preparação" porque ainda não têm execução: não podem ser vendidas nem contratadas.
- 11 ramos novos, separando profissional e empresa, incluindo "Empresa de software e SaaS". Agora são 44 ramos e 1144 formações.
- O ramo da sede ConnectyHub Interno foi definido como empresa_software.
- Nosso escritório contrata só funções formadas para o ramo da sede e em funcionamento. Hoje há 0 prontas, porque todas as formações estão vazias.
- Max: ações catalog e catalog_save (commit 6cea5f7 no repositório Max). A compilação está pronta e entra em uso ao reiniciar o Max.

## 19/12/2026 — Max na Escola, nos agentes dos clientes e no tráfego pago

- Release 72fec8f0, ativada no slot a. Conferidos saúde, páginas, a recusa do Max sem assinatura (401) e o Inngest (78 funções).
- O Max interno ganhou as ações school, school_save, agents_watch, meta_campaign e google_ads, e o meta_ads passou a ler campanhas, resultados, histórico e oportunidades. O dispositivo do Max tem acesso total.
- Escrever na Escola e preparar ou criar campanhas exige um administrador reconhecido. Campanhas são criadas pausadas; ativar e gastar continua no painel com Magno.
- O comportamento real das novas ações ainda não foi testado pelo Max: falta reiniciar o Max com a compilação nova (commit 0536734 do repositório Max).
- Menu: a Análise orgânica saiu do menu e fica no botão "Desempenho do Instagram e Facebook", em Publicações. A Central de skills saiu do menu e fica no botão "Pausar ou retomar funções", na Escola.
- O plano completo, com a agência de agentes, o enxame e os limites de captação, está em docs/plano-max-admin-e-enxame-2026-12-19.md.

## 19/12/2026 — Formação nos agentes, memória compartilhada e ramo editável

A release b9eef60ddcafa730c4e0804814cbc5003e737844 está ativa no slot b. O slot a, com 1ab16cc4, fica para rollback. Antes da troca foram conferidos: health, páginas e Inngest com 78 funções. A Escola de Agentes foi conferida no navegador, logado como admin.

- A migração 0318 foi aplicada em transação e registrada. Ela cria company_agent_journal, só para service_role, com dedupe_key por empresa.
- As formações marcadas como "Formado" no ramo da empresa entram nas instruções destes agentes: atendente de WhatsApp, atendente de Instagram e Messenger, análise de tráfego (formação meta ou google) e estúdio de criativos (formação design). Formações vazias ou em formação não acrescentam nada. Há cache de 60 s.
- Memória compartilhada: registram ali as publicações orgânicas concluídas, os criativos concluídos, as análises de tráfego e as tarefas recebidas no escritório. Atendentes, criativos e tráfego leem os registros recentes dos outros agentes. A Central de inteligência mostra os registros por agente e a linha do tempo.
- O ramo pode ser trocado no cartão da empresa, só pelo dono ou administrador.
- Mercado Pago, só leitura: não há assinatura ativa no Mercado Pago (7 canceladas; as ativas são admin_manual e Asaas). Existem 2 conexões de loja com o Mercado Pago, ambas pendentes e nenhuma concluída. Trocar o app para a conta PJ não interrompe cobranças. Pendente com o Magno: criar o app na conta PJ e trocar as chaves.

## 19/12/2026 — Ramo de atuação por empresa, Escola de Agentes, tour e Central de inteligência

A release 1ab16cc4e990e8c767fe6f261f136333f498ac41 está ativa no slot a. O slot b, com d2e97794, fica para rollback. Antes da troca foram conferidos: health, páginas, rotas novas (401 sem sessão) e Inngest com 78 funções.

- A migração 0317 foi ensaiada com rollback e depois aplicada em transação. Ela foi registrada em schema_migrations. Cria organizations.business_activity e a tabela agent_school_formations, só para service_role. O ramo foi preenchido em 4 empresas cujos agentes usavam um único ramo.
- O ramo de atuação é pedido no cadastro e na janela de finalizar cadastro, onde fica em user_metadata até a empresa existir. Também é obrigatório em Nova empresa. Empresas sem ramo recebem a pergunta uma vez, feita só ao dono ou administrador. O Novo agente usa o ramo da empresa. Os agentes que já existem mantêm o próprio ramo.
- Escola de Agentes em /admin/escola: uma formação para cada combinação de função e ramo. Todas são criadas vazias, e novas funções ou ramos aparecem sozinhos. Cada formação tem skills, conhecimento, situação e versão, e "Formado" exige skill e conhecimento. Pendente: os agentes ainda não usam a formação em execução.
- Agentes do escritório tem as abas Equipe e Central de inteligência. A Equipe mostra o selo do ramo e um tour por agente, que abre sozinho na primeira visita. A Central mostra o relatório por agente a partir de office_work e do estado atual. Pendente: a memória compartilhada da empresa e o Max do cliente.

## 19/12/2026 — Exclusão de empresa com arquivamento, setores e sala de reuniões

Release d2e9779495383bb6956a7c277b1d7a8a944a8a5a ativa no slot b; o slot a (21844f5a) fica para rollback. Conferido antes da troca: health, páginas, arquivos 3D, rota de restauração (401 sem sessão) e Inngest com 78 funções.

- Excluir empresa: um aviso lista o que sai do painel. Para confirmar, o cliente digita o nome da empresa. A organização vai para archived, e os agentes também, com archived_with_company e o status anterior em metadata. Nada é apagado e a vaga do plano fica livre. Não pode ser excluída a empresa que paga as outras nem a única empresa da conta.
- Admin, em Usuários: o painel "Empresas excluídas pelos clientes" lista as empresas arquivadas e permite restaurar a empresa com os agentes arquivados junto, que voltam ao status anterior.
- Novo agente: a empresa fica fixa (a do topo) e o setor é escolhido da lista ou criado pelo botão "Criar novo setor".
- Escritório 3D: agentes sem trabalho ficam na mesa da sala de reuniões. Isso vale para atendentes pausados ou sem canal e para a equipe do escritório enquanto a empresa nunca recebeu uma tarefa. O tower-explore.js publicado recebeu só essa alteração, porque o Max tem mudanças da cidade ainda não publicadas (som ambiente, mapa do passeio). Antes de exportar o explore inteiro de novo, revisar essas mudanças.

## 19/12/2026 — Barra de empresas, empresas da ConnectyHub e abas de agentes

Release 21844f5aa0375f4b0468c6b8e0bf11f13700d83b ativa no slot a. O slot b (256055b4) fica para rollback. Conferido antes da troca: health, home, login, redirecionamento do painel e Inngest assinado com 78 funções.

- Com duas ou mais empresas, cada menu do cliente abre com a barra "Trabalhando na empresa" (exceto planos, créditos, conta, compras e gestão de empresas). Trocar usa a mesma escolha do seletor do topo.
- Administrativo: a sede cria e troca entre empresas próprias (organizações com billing_organization_id da sede e plano internal). Só essas organizações podem ser escolhidas; o cookie é validado contra a lista.
- Tela Agentes: abas "Agentes de WhatsApp" e "Agentes do escritório" com ícones; a aba do escritório mostra só a equipe.
- Asaas, PagBank e Mercado Pago já conectam na empresa escolhida. Pendente: novo app do Mercado Pago na conta PJ e conferir assinaturas do faturamento próprio antes de trocar as chaves.

## 19/12/2026 — Empresas por plano e agentes compartilhados no contrato

Release c1f5ba35c1a3eb680dfc9b8debeb49ecc7fb5641 ativa no slot a às 11h55 (Brasília). O slot b (167a77f3) fica para rollback. Conferido antes da troca: health com a versão, home e login 200, CSS 200, painéis redirecionando para login, POST de empresas com 401 sem sessão, Inngest assinado com 78 funções.

- Regra decidida por Magno: os agentes do plano são um total do contrato, divididos entre as empresas como o cliente quiser. O número de empresas tem o mesmo teto (Teste e Start 1, Pro 4, Scale 8; interno sem limite). Créditos de IA e de consultas já saem da carteira do contrato.
- Criar empresa ou agente acima do limite responde 402 com planLimit, e o painel abre o aviso "Subir de plano agora" (/dashboard/planos). Empresas que já existem não são afetadas.
- Planos mostram "Até N empresas no mesmo painel".
- Tela Agentes ganhou a aba "Agentes do escritório" da empresa escolhida.
- Empresas do mesmo contrato ficam no andar da empresa principal, com seletor de empresa no Início.
- Revisão: as seções do painel do cliente já usam a empresa escolhida no topo.
- Pendente: empresas da própria ConnectyHub (Mentoria e outras) no administrativo. O administrativo hoje fica preso à sede por segurança.

## 19/12/2026 — Escritório com contratação, Site e páginas e Início limpo

Release 167a77f3022d89306fc246dc23f6db36761a2d3a ativa no slot b às 11h02 (Brasília). O slot a (786eec4d) fica para rollback. Conferido antes da troca: health com a versão, home 200, CSS 200, rotas /admin redirecionando para login, `/api/admin/office/agents` e `/api/internal/max/context` com 401 sem sessão, Inngest assinado autenticado com 78 funções (HMAC com a chave como texto, sem o prefixo signkey). IndexNow aceito.

- Nosso escritório (/admin/operacao) sem o 3D e sem a fila de atalhos: equipe interna por setor, skills de cada setor, contratar e desligar (arquiva). O 3D da Tower com os dois andares fica só no Início.
- Contratação em `agent_registry` (scope platform, status draft, metadata.office_hire, skills, new_skill, hired_by, hire_receipt), com limite de posições por setor e recibo idempotente. Max usa `hire_agent` (repositório do Max, commit de39602).
- Site e páginas no administrativo lista as páginas públicas de connectyhub.com.br em vez da loja da organização interna.
- Início: Tower no topo, uma linha de indicadores da plataforma, Precisa de você, Clientes, atalhos de lojas e agentes e detalhes recolhidos.
- Pendente: nenhum agente foi contratado em produção ainda; o primeiro teste fica com Magno.

## 19/12/2026 — Administrativo reorganizado, loja ConnectyHub e Meta Ads no Max

- Às 03h03 de Brasília, versão 786eec4ddfc4a9670c1adfcdf4a1b8e7314ddd21 ativada no slot A. Slot B 7c002d38 preservado para retorno. Sem migração. Candidato conferido antes da ativação: health, página inicial com a metatag do AdSense, 28 arquivos estáticos, rotas protegidas e Inngest assinado com 78 funções. Domínio com www na versão esperada. IndexNow aceitou o aviso.
- Início (/admin/operacao/inicio) é o painel único do administrativo. Ele abre o nosso escritório na Tower com seletor dos andares 29 (Operações) e 30 (Diretoria, com o Max), os números da sede, o quadro de lojas, pedidos e agentes da plataforma e os indicadores da plataforma. /admin redireciona para ele. Saíram do menu Visão da plataforma, Agentes de sistema e Afiliados. /admin/agentes leva a Nosso escritório. /admin/operacao/produtos leva a Produtos ConnectyHub. Página da loja aparece como Site e páginas no espelho da sede.
- Cadastro de Produtos ConnectyHub com a escolha entre "Vender aos usuários" e "Para afiliação". Produtos de venda visíveis aparecem na nova vitrine /dashboard/produtos-connectyhub e na seção Loja ConnectyHub da página inicial, que se atualiza a cada 5 minutos. Os produtos de afiliação continuam em Afiliados. Créditos, saldo do WhatsApp e serviços com product_kind continuam fora da vitrine. Na publicação não havia produto de venda visível, por isso a seção da home não aparece.
- 14 agentes de plataforma antigos arquivados (status archived, motivo e status anterior no metadata). A Eliane continua no status needs_review. Nenhum deles tinha execução nos últimos 30 dias. Cópia privada em /opt/connectyhub/app/private-backups/agent-registry-platform-20261219.csv.
- Max: nova leitura meta_ads, que só lê e não cria nem gasta. Teste real no Max do titular para a conta da sede: conexão, permissões, token, conta ativa (em USD), página e WhatsApp oficial em dia. A forma de pagamento não foi confirmada pela Meta. O último evento do pixel foi em 23/02/2025. Há 1 campanha e nenhuma ativa.
- Testes: 117 de 118 nos arquivos afetados. A falha restante, em tests/private-development.test.ts (contagem de especificações OpenAPI), já existia antes desta alteração. TypeScript e ESLint sem erros.
- Pendente: o titular conferir os dois painéis, cadastrar um produto de venda visível para validar a vitrine e a home, e confirmar a forma de pagamento e o pixel na Meta antes de anunciar.

## 19/12/2026 — Menu da operação da ConnectyHub

- Às 00h12 de Brasília, versão 7c002d380fee84dfd74437957f48cfe036a31903 ativada no slot B. Slot A cb691414 preservado para retorno. Sem migração ou alteração dos registros de compras e projetos.
- No Chrome com sessão administrativa em produção, confirmei a retirada de Meus projetos e Minhas compras da barra lateral e da busca. Infraestrutura e Projetos e chaves continuam no menu. Os antigos links de projetos e da lista de compras redirecionaram para /admin/infrastructure e /admin/operacao/inicio, respectivamente. A rota de detalhe de compra também redireciona por código. Menu cliente conferido por teste automatizado, sem login de cliente nesta rodada.
- Build com 171 páginas. Saúde pública, 28 arquivos da página inicial, proteção das rotas e consulta autenticada ao Inngest com 78 funções conferidas. Passaram 39 testes direcionados após alinhar a expectativa da tela de recuperação de cobrança ao fluxo de publicações existente. A suíte geral teve 6.234 aprovações, 69 testes ignorados e 13 falhas. As 13 falhas se repetiram com os mesmos erros nos oito arquivos afetados em cb691414 e ficaram pendentes.

## 18/12/2026 — Versão publicada das integrações e referência da API

- Às 23h17 de Brasília, cb691414499ae1c98bf2c55c36b39170b3d45a0b ativada na VPS no slot A. Slot B b88e8838 mantido para retorno. Sem migrações. Build completo e 171 páginas geradas. Saúde, 25 arquivos da página inicial, rotas protegidas e GET assinado do Inngest com 78 funções conferidos. IndexNow aceitou o aviso. O aviso de cobrança e recarga no Inngest já aparecia no slot antigo e não foi tratado nesta implantação.
- [Referência administrativa](https://www.connectyhub.com.br/admin/documentacao#integracoes) aberta no Chrome. O primeiro carregamento foi lento. O exemplo de aprovação e os dois downloads autenticados foram verificados. Markdown e OpenAPI 3.1 têm 15 operações. Confirmada na interface a emissão por escopos e a desativação das escritas quando a chave é somente leitura.
- Teste HTTPS com chave de leitura autorizada no projeto IVAN MONTIBELLER. Revogada após quatro segundos e confirmada a recusa 401. Meta capabilities e WhatsApp connections retornaram 200 com a organização correta, 13 famílias e nenhum número concedido. Analytics e YouTube responderam 422 por ausência de conexão no projeto, sem retorno de dados de outra empresa. Troca de empresa por parâmetro recusada com 400, escopos ausentes com 403, X com 404. Nenhum vínculo criado. O teste via API pública não comprova retorno de dados de Google ou YouTube em projeto de cliente conectado.
- [Matriz de acessos atualizada](integracoes-painel-api-2026-12-18.md). As consultas aos conectores principais foram repetidas após a ativação usando o ambiente do slot A.

### Consultas reais de 18/12

- Renovado o consentimento do Merchant Center e das quatro permissões do Tag Manager na conta Google da sede confirmada pelo titular. Conferidas as dez permissões Google resultantes. Domínio multicliente confirmado. Uma fonte no Merchant, nenhum produto e nenhuma pendência no relatório de itens. A verificação de conta, domínio e fonte passou. Entrega ainda sem configuração. Contêiner do Tag Manager e versão publicada reconhecidos. Não houve publicação de tags nem sincronização de produtos.
- Sede com GA4, Search Console e Bing retornando dados. Google Ads consultado, sem campanhas no relatório do período. YouTube listou 25 vídeos e devolveu métricas básicas e avançadas da amostra. Na Buffalo Mass o YouTube continua pedindo reconexão. O Google desta empresa listou apenas uma propriedade chamada connectyhub, nenhum site verificado e nenhum anunciante disponível. Nenhuma seleção foi feita em nome dela.
- Na sede e na Buffalo Mass foram lidos posts e métricas de duas publicações por rede em Facebook e Instagram. Perfil de sete dias com sete indicadores no Facebook e quatro no Instagram. O Instagram não retornou linhas para ganhos, perdas e saldo em 7 ou 28 dias. Relatórios Meta Ads sem campanhas no período e sem erro de leitura.
- WhatsApp por aparelho com uma instância verificada por organização na sede e nas quatro empresas comerciais ativas. WhatsApp oficial com número e webhook confirmados na sede e em duas empresas comerciais. Consultas de modelos feitas, uma das duas empresas sem modelo retornado. Nenhum envio de mensagem, campanha, postagem, alteração de orçamento ou troca de conta de cliente.
- Os testes dos conectores utilizaram as funções da revisão da aplicação com credenciais das integrações na VPS. Sem validação de cada papel por login individual ou de escrita externa. A sede mantém o caminho administrativo próprio. A política da plataforma impede cadastrá-la como cliente da API.

## 18/12/2026 — Integrações do painel e API v1, desenvolvimento local

- [Matriz de acesso, pendências e validação](integracoes-painel-api-2026-12-18.md). Produção observada em 0885ed7b e depois b88e8838. Dos dois projetos oficiais habilitados, um cliente de API estava pausado. Sem chaves de leitura Meta/WhatsApp oficial ou concessões de números. Quatro empresas comerciais ativas com WhatsApp por aparelho, duas com Cloud API, uma com ativos Meta selecionados e uma com Google conectado sem selecionar GA4, Search Console ou anunciante. YouTube comercial com uma conexão em estado de reconexão.
- Implementação isolada na branch codex/integracoes-api-1812. Quinze operações Google, YouTube e Bing. Chaves dedicadas por serviço, controle de projeto e empresa, idempotência, leitura dos ativos selecionados e revisão antes da aprovação. Documentação interna em /admin/documentacao#integracoes, com downloads protegidos.
- Validação local de 242 testes em 36 arquivos, ESLint e TypeScript no escopo alterado. Provedores simulados nos testes. Sem alteração de produção, emissão de chaves reais, concessões, postagem ou novas solicitações. Faltam implantação e homologação por empresa. X permanece restrito ao admin. Pilotos e permissões em análise mantidos.

## 18/12/2026 — Revisão Meta e acesso ao Perfil da Empresa

- AdSense do domínio connectyhub.com.br reativado para configuração. Propriedade verificada e revisão solicitada em 18/12 às 13h38 BRT. Painel recarregado com estado Preparando, todas as etapas concluídas e sem pedido de documentação. Aguardar decisão. Nenhuma ativação de anúncios ou aprovação do programa AdSense for Platforms. O ads.txt continua indicado como não encontrado.
- Publicada a revisão `3185b5980690083dad8301adea73731eb9e83c77` no slot B com a metatag da página inicial e sem script de publicidade. A versão anterior `70737c6047735432700e7b9054fbc96267043ea4` segue no slot A. Validados build, TypeScript, health, página inicial, ativos, rotas protegidas e GET assinado do Inngest com 78 funções no candidato. Domínio com e sem www entregou a tag no HTML, com health público na versão esperada. Preservar a metatag em publicações posteriores, inclusive em branches que partam de uma versão anterior.
- Facebook e Instagram com `read_insights` e `instagram_manage_insights` aprovadas. O app registra 20 renovações e nenhuma ação obrigatória. Aprovação do app não substitui o consentimento da empresa.
- [Revisão de Threads e catálogo](revisao-threads-catalogo-2026-12-18.md) com quatro pedidos no rascunho 1149522367949003. Faltam demonstrações, conferência das declarações e acesso de avaliação compatível. Ainda sem submissão ou liberação geral. Preservados os pedidos em análise do TikTok e LinkedIn.
- O formulário oficial de acesso básico do Google Business Profile confirmou o caso 1-3791000041553 para o projeto 989076448907. Estimativa do portal de 7 a 10 dias úteis. Envio da resposta ao protocolo anterior 3-3927000041827 confirmado pelo Gmail. Não abrir novo pedido para o mesmo projeto. O convite da conta de domínio próprio como gerente ainda aparece pendente. Nenhum pedido de transferência do outro projeto.

## 17/12/2026 — Consultas em reais e painel da API em produção

- Publicada a revisão 3a04a7355db78e5688d697a9d45f46bd6214d6e1 no slot A (3130). Slot B anterior 2a07cb81 mantido para retorno. Desenvolvimento → API de Consultas reúne solicitações por canal e período, acesso a chaves por empresa, documentação e atalhos de operação. A página pública mostra serviços por consulta com preços em reais e diferencia serviços em integração. A leitura pública final mostrou 651 itens por consulta, dos quais 28 disponíveis. Os números dependem da configuração vigente.
- Saldo, preços, extrato, limites de chaves e agentes, concessão manual e avisos de cobrança em reais. A migração 0313 permite aumentar o valor das duas recargas avulsas a partir do preço cadastrado, mantendo paridade de saldo e o escopo do pacote. Preserva a validação de versão e o fluxo de aprovação. Não ajusta saldos ou tarifas existentes.
- Validação local com TypeScript, ESLint, 400 testes em 39 arquivos e prévias Chrome de 390 e 1250 px. PGlite simulou compra de R$ 100, aprovação duplicada, liquidação duplicada de R$ 7,23 com saldo final de R$ 92,77 e recusa de serviço fora do pacote. As prévias do cliente usaram carteira simulada. A página pública usou dados do catálogo em produção.
- Migração 0313 aplicada e registrada em transação após cópia da função anterior e ensaio com rollback. Permissões da função preservadas. Nenhum saldo modificado. Não houve cobrança nem criação de chave real.
- Comparação entre slots confirmou preços e disponibilidade iguais. Verificados 22 arquivos estáticos e GET assinado do Inngest com 78 funções. Saúde pública com SHA correto. No domínio público, Chrome em 390 e 1280 px confirmou 9 itens por página, busca, paginação e detalhes. Após falha transitória de conexão, repetida com sucesso a navegação do cadastro. Sem sessão, painel e admin levam ao login e três endpoints privados retornam 401.
- Pendentes teste real da compra, liberação, débito de consulta, conciliação e qualificação com agente autorizado. O conteúdo autenticado do novo dashboard não foi verificado em produção.

## 16/12/2026 — Max, identificação de alvos, acesso e atendimento

- Às 21h24 BRT, versão de aplicação `b9abbbd3f18f4d72adfc1e6d69004f076c974cab` ativada no slot a, com b preservado. A migração 0307, registrada separadamente em `c9813604`, foi aplicada em transação. O RPC de controles é restrito ao serviço. A função antiga ficou atrás de uma validação da família de recibos. A revisão de aplicação anterior continua usando as operações anteriores. A revisão de documentação posterior não altera a imagem publicada.
- O Max anterior já havia preparado uma proposta de concessão às 20h56 sem aplicação. O registro vencido não atesta o valor. Nenhum crédito lançado, cliente bloqueado ou atendimento interrompido na validação. O SQL em `tests/max-controls.sql` passou com registros fictícios em cópias temporárias e reversão. Verificou escopo divergente, proposta desatualizada, preservação de prompt e configuração, suspensão, reativação, crédito com reserva, recibos e repetição de confirmação.
- Candidato e domínio de produção passaram em versão, login e recurso estático, restrição de painéis e rotas anônimas, autenticação Inngest com 78 funções. O candidato aceitou a leitura assinada de carteira e do estado do atendimento. A repetição de ambas as assinaturas recebeu 401. Testes locais aprovados em oito verificações da ConnectyHub, 402 do frontend do Max e 205 nativas, com 14 ignoradas na rodada local.
- O processo local atualizado iniciou às 21h25min30s e confirmou `app_ready` e `wake_armed`. Instalador interno em Documentos/Universo ConnectyHub/Instaladores, `Max-ConnectyHub-Interno-20261216-212313-x64.exe`, SHA-256 conferido, prefixo `1BC47BA3`. Compilação em `D:\ConnectyHubBuild\Max-20261216`, cópia de segurança e arquivo das mudanças em LocalAppData/ConnectyHub/Max/pre-v4-20261216-2111. Não houve instalação limpa. O código do Max permanece no repositório local do Projeto jarvis.
- Consultar [cobertura por menu](max-cobertura-paineis.md). O catálogo tem 83 entradas, 105 fontes de página, 215 rotas dos dois painéis e 336 métodos HTTP encontrados. As verificações de construção das requisições e os testes de controles simulados não homologam cada fluxo. Permanecem pendentes a primeira sessão integrada do administrador, o vínculo presencial de voz e rosto, a confirmação falada e a validação do acesso assistido com retorno ao administrador. Até o vínculo, confirmar propostas em Configurações → Estado da conexão → Revisar alteração pendente.
- Os três testes nativos de leitura real passaram na segunda rodada. O primeiro teste de leituras gerais ficou sem resposta confirmada uma vez, sem causa isolada. Foram conferidos o vínculo, a resolução dos três alvos pelos nomes, saldo e carteira, agente e prompt, preços, financeiro, logs, marketing, compliance, painel, Analytics e SEO. Sem teste de escrita em conta real.

## 16/12/2026 — Max interno, tarefas discretas e preços

- Às 20h43 BRT, versão `e9b5e38e2e27200ae1e31b22d08dad40ded65ecb` ativada no slot b. O slot a anterior foi preservado. Migração 0306 em `d7d2dd7a` aplicada separadamente em transação, SHA-256 local iniciado por `1F4B1782`. O teste revertido conferiu consulta, versão inválida, proposta, confirmação e repetição do recibo nas três categorias. Nenhuma alteração comercial persistiu. A função de preços ficou disponível ao serviço e indisponível à sessão comum.
- Candidato e domínio de produção passaram nas verificações de versão, login e recurso estático, redirecionamento dos painéis, recusa de acessos anônimos e autenticação do Inngest com 78 funções. No candidato, carteira e tarifa de token assinadas retornaram 200 e a repetição de cada assinatura recebeu 401. Em produção, os dois testes de leitura do executável de testes do Max passaram, incluindo carteira, escopo do agente, preços, falhas, financeiro, Analytics e SEO. Nenhum recibo de alteração gravado na janela da validação.
- Passaram 8 testes de servidor, 399 testes da interface e 203 testes nativos locais. A sessão temporária de teste do Codex respondeu com `ephemeral=true`, sem caminho e ausente na listagem recente. O teste abriu a sessão sem enviar trabalho. A aplicação local iniciou em segundo plano às 20h43min53s, com `app_ready`, `wake_armed` e última consulta do vínculo às 20h44min14s na conferência. Instalador NSIS interno `Max-ConnectyHub-Interno-20261216-204241-x64.exe` com hash conferido, prefixo `BA7EEDD7`. Fontes locais desta etapa em LocalAppData/ConnectyHub/Max/pre-v3-20261216-2027/Max-interno-v3.zip.
- Sessão assistida com 46 rotas de leitura cadastradas e três pedidos de alteração específicos. Validação com sessões simuladas. Pendente login interativo do dono e teste completo com retorno à administração. Falta homologar a confirmação de voz com perfil local de administrador vinculado, anúncio de falhas em conversa, continuidade com tarefa real de computador e instalação limpa. O catálogo de menus não equivale a controle integral de cada ação. Ver [Max interno](max-interno.md).

## 16/12/2026 — Max interno, consultas e operações confirmadas

- Às 20h12 BRT, revisão de aplicação `2002f6456600999162fea81555852db57dc667bd` ativada no slot a, com b (`fbb12b68`) preservado. A revisão intermediária `29aff290` não foi ativada. A migração 0305, registrada no commit `f97e78cb`, foi aplicada separadamente em transação após simulação revertida. Prefixo SHA-256 do arquivo aplicado no Windows `D125BBBF`. Use o arquivo da árvore atual, não a imagem, em novas instalações. Um único dispositivo explicitamente habilitado. Sem novas contas, chaves de cliente ou sessões de terceiros.
- O catálogo v1 continua separado da operação assinada v2. No candidato, a consulta assinada encontrou uma carteira pagadora e a repetição da assinatura retornou 401. Candidato e domínio público passaram na conferência de versão e saúde, login, asset, redirecionamentos de páginas privadas, 401 nas rotas sem autenticação, Inngest autenticado com 78 funções. IndexNow aceito.
- Dois testes Rust autenticados contra produção passaram. O conector interno consultou 48 caminhos de administração e 35 de cliente, carteira de IA discriminada, prompt de agente da plataforma com teste negativo de acesso no contexto do cliente, empresas, dia de operação, financeiro, falhas, compliance, divulgação, recursos, recibos, painel, Analytics e Search Console. Não inferir cobertura integral das telas. Ver [matriz de cobertura](max-cobertura.md) e [manual de operação](max-interno.md). O relatório das 20h12 contou 74 conversas com entrada e uma execução social com erro às 01h35. Houve outras execuções bem-sucedidas do mesmo agente. A resolução daquela mensagem não foi confirmada. Nenhum reenvio.
- Foram simulados no banco os 47 filtros de recursos, recusa de escopo, versão e valor inválidos e confirmação repetida de crédito, prompt e regra. A transação inteira foi revertida. Cancelamentos de diálogos verificados com simulação local. Nenhuma alteração de negócio foi solicitada nesse teste e não há recibos de alteração em produção. Validação de uma alteração deliberada pelo proprietário ainda pendente. Não usar exemplos como ordem de alteração.
- O Max foi recompilado no projeto Jarvis original, reiniciado às 20h13 e registrou prontidão, ativação por voz armada e consultas do dispositivo às 20h13min13s e 20h13min32s. Foi incluída orientação obrigatória na abertura de voz e bloqueio adicional por intenção no roteamento de tarefas. Sem comprovação da interpretação de fala ao vivo, monitor por período longo ou alerta visual visto pelo titular. Monitor a cada cinco minutos enquanto o Max roda fora de chamadas. Sem alteração do acervo pessoal. Instalador interno NSIS `Max-ConnectyHub-Interno-20261216-200347-x64.exe` com SHA-256 conferido em Documentos/Universo ConnectyHub/Instaladores. Não foi feita instalação limpa. Arquivo de fontes editados em LocalAppData/ConnectyHub/Max/pre-reads-20261216-194025/Max-operacoes-v2.zip. Sem commit em massa do repositório de desktop.
- Max passou em 394 testes de interface e 200 testes nativos. TypeScript, ESLint dos módulos e os 6 testes da conexão passaram. Em seleção maior da ConnectyHub passaram 394 de 400. As mesmas 6 falhas foram reproduzidas isoladamente na versão de produção anterior (fatura, acesso Meta orgânico e Analytics Meta). Investigar em separado antes de alterar esses controles. Não confundir sinal de teste com defeito comprovado em produção.

## 16/12/2026 — [Max interno da ConnectyHub](max-interno.md)

- Às 19h12 BRT foi ativado o slot b com `fbb12b6897420ab02ac7311e604f946519d064b8`. Slot a preservado com `c1bf1fbc`. Candidato e HTTPS público saudáveis, 78 funções do Inngest autenticadas. Sem sessão, /admin/max redirecionou ao login e o POST interno sem assinatura retornou 401. A referência antiga /docs/api e seus dez arquivos retornaram 404. /docs/ia passou a renderizar a página de não encontrado do Next em streaming, com noindex e sem documentação, apesar do HTTP 200 inicial.
- Migração 0304 simulada, revertida e depois aplicada em transação. A primeira simulação encontrou um limite do PostgreSQL na expressão regular. A versão efetivamente aplicada e o arquivo corrigido usam checagem de comprimento separada. O SQL original empacotado na imagem não deve ser reaplicado. No checkout também foi unificado o relógio usado na página Max interno para satisfazer o ESLint. A imagem usa o relógio do servidor no momento da renderização. Os ajustes e os testes foram registrados após a preparação da imagem.
- Um único vínculo do Windows com o perfil administrador da plataforma, válido até 16/03/2027 às 19h11 BRT, revogável em Desenvolvimento → Max interno. Nenhuma empresa cliente vinculada. O perfil do Windows conserva a chave privada. Uma consulta assinada foi aceita (200) e a mesma assinatura repetida foi recusada (401). Sem autenticação direta com dados do cliente.
- O teste Rust de integração no computador cadastrado obteve a identidade Max/CTO, 48 entradas administrativas e 35 entradas da experiência de cliente. Localizou a página do Max interno e a de voz do cliente, o guia do Universo e um índice local de 2.987 caminhos com 131 páginas e 382 handlers. São referências de catálogo, não uma validação funcional de cada tela. O vínculo não concede acesso a conteúdo de clientes nem execução de comandos. Não houve teste por conversa de voz ou revogação do vínculo real.
- Aplicativo Max Windows recompilado no projeto original com o registro max_connectyhub restrito ao desktop, diagnóstico de conexão e destino do outdoor Universo ConnectyHub na praça. O adaptador antigo de equipe deixou de ser oferecido ao modelo e aos trabalhadores. Foram preservados os arquivos, módulos compartilhados e guardas das tarefas anteriores. O cérebro e a biblioteca pessoal não foram migrados ou apagados. Cópias locais em LocalAppData/ConnectyHub/Max/backup-20261216, com alterações isoladas em max-interno-alteracoes.zip. O repositório do Max já continha trabalho não consolidado, mantido sem commit em massa.
- Na ConnectyHub passaram 529 testes em 106 arquivos com tempo limite de 20 segundos. Na primeira execução, o teste de áudio excedeu 5 segundos e o de recibo encontrou a sequência do áudio fictício em um UUID aleatório. Ambos passaram na nova execução. Nenhuma regra do Estúdio foi alterada.
- No Max passaram 394 testes da interface, 197 testes Rust padrão (12 ignorados nessa execução), o teste independente de vínculo em produção e o ensaio geométrico da cidade. Letreiro conferido em WebGL. O build local de depuração terminou com avisos de código sem uso e linker. Instalador interno NSIS x64 gerado em Documentos/Universo ConnectyHub/Instaladores, com SHA-256. Os 27 arquivos passaram na verificação do pacote e o binário extraído só difere pela marca NSIS do Tauri. Sem assinatura comercial, instalação limpa ou teste de migração em computador de terceiros. Nenhum instalador foi executado.

## 16/12/2026 — Universo ConnectyHub, primeira etapa

- Às 18h28 BRT, versão `c1bf1fbcc0434799551ca6578ae8c8577abed120` ativada no slot a. Slot b anterior `84d9daa6` mantido para reversão. Os commits seguintes desta etapa registram testes e documentos. Em caso de retorno à versão anterior, considerar que ela volta a publicar a documentação e a exibir a gestão no cliente. A proteção de banco sozinha não cobre os handlers antigos que usam credencial de serviço.
- Central em `/admin/desenvolvedores`, gestão em nome da empresa, telas de WhatsApp/MCP e Meta, referência em `/admin/documentacao`. Painel do cliente sem o grupo de desenvolvedores. Estúdio, Consultas e uso dos projetos hospedados permanecem. As integrações de consumo continuam dependendo de chave autorizada. Não houve revogação geral.
- Migração `0303_admin_development` simulada em transação revertida, aplicada e conferida. Bloqueio direto para anon e authenticated em 16 tabelas e duas funções de criação de projeto de IA. Os quatro projetos de voz mantiveram MCP habilitado. Esquema anterior compactado e resumos de integridade em `/opt/connectyhub/app/ops/private-development-20261216`. Conferência antes e depois da alteração e após a troca de versão, sem diferença em IDs, hashes e estado das 16 chaves registradas, incluindo inativas. Nenhuma credencial de cliente foi criada ou revogada para validar a entrega.
- Build, TypeScript e ESLint concluídos. Passaram 526 testes selecionados em 105 arquivos. No candidato e em HTTPS público, saúde OK e Inngest autenticado com 78 funções. A antiga página `/docs/api` e os dez arquivos públicos deram 404. O atalho histórico `/docs/ia` ainda redireciona para a página removida. Páginas e downloads internos sem sessão encaminham ao login. Os endpoints de gestão verificados sem sessão recusaram GET e POST. Página inicial, mapa e arquivos llms sem apontar para a documentação.
- Chrome com sessão da plataforma conferido na Vision. Carregaram o uso de IA, o painel Voz com MCP ativo e webhook, Consultas e a referência técnica interna. Testes automatizados cobriram negação a proprietários de empresa e isolamento de projeto. Não houve emissão em produção, venda real, teste de consumo com credencial da Vision ou sessão ao vivo de cliente comum nesta etapa. O rótulo histórico “Página pública” no Markdown de IA ainda aponta para o endereço interno. A revisão local posterior à publicação corrigiu o rótulo e retirou o redirecionamento residual. A versão em produção continua com o rótulo antigo e o atalho sem conteúdo acessível até a próxima publicação.
- [Plano do Universo ConnectyHub](universo-connectyhub.md) e workspace local de duas raízes em Documentos. No Max passaram 74 testes selecionados e o ensaio de geometria da cidade, sem iniciar reconhecimento biométrico ou chamadas reais. A ligação entre processos, o vínculo de dispositivo por empresa e o aviso de venda permanecem planejados. Preservar a aposentadoria da equipe antiga.

## 16/12/2026 — Voz dos clones e integração para clientes

- Às 13h27 BRT, versão `84d9daa62f6e419a72afbe51b37c12620486cecc` ativa no slot b. Anterior `fa9d0c42` mantida no slot a. Migrações 0300, 0301 e 0302 aplicadas e registradas. Cópias restritas em `/opt/connectyhub/app/ops/voice-v4-20261216`. As tarifas por caractere da ConnectyHub são 0,24 crédito no v4 e 0,12 no v4 Turbo, com mínimo de 5 por geração. A cotação considera o texto preparado.
- O titular ouviu as três mensagens de teste no WhatsApp, na ordem v2, v4 e v4 Turbo, com a mesma voz de origem e a mesma frase. Os três recibos indicaram reprodução. Escolheu a terceira para toda síntese nova de clones. A comparação foi interna. A direção adaptativa usa pausas conforme o contexto. Diálogo multivoz em v3 aceita vozes comuns e desenhadas. Para uma voz clonada, usar síntese v4 Turbo.
- Três novas vozes criadas a partir das gravações originais autorizadas na ElevenLabs. A prévia em v4 Turbo de cada uma foi conferida sem envio a destinatários. Amostras da Eliane vieram da voz Reino com Dias com autorização do titular para as duas gravações. Preservar os originais do fornecedor. Os registros de validação restritos guardam as referências para reversão. Em eventual retorno à versão anterior à regra, restaurar os vínculos e as opções de voz correspondentes, sem sobrescrever mudanças posteriores de atendimento.
- A agente Eliane e a conexão da plataforma passaram de Gemini Calma ao novo clone em v4 Turbo. Verificadas as duas configurações normalizadas, agente ativo, modo espelho, voz visível no catálogo interno, cotação e pausas. Na Vision, trocados os vínculos de André Luiz Sampaio Clone e Fabiana Clone Vision home. O outro clone do André segue com a voz original. Conferidos catálogo, isolamento por empresa, resolução dos identificadores novos e antigos na síntese curta e longa. Para gestão, usar os identificadores atuais do catálogo. As chaves automáticas de três prévias concluídas em v2 foram arquivadas para permitir nova prévia incluída em Turbo sem perder os recibos. Validações dos novos clones registradas em `internal_shadow`, sem débito. Não foi simulado atendimento de cliente após a troca.
- Build concluído. Candidato e HTTPS público com saúde confirmada, Inngest autenticado com 78 funções, 26 arquivos da documentação sem falhas, painéis protegidos e APIs sem chave retornando 401. No domínio público e no candidato, chaves de teste internas temporárias revogadas após conferência do catálogo, inicialização e oito ferramentas do MCP de Voz. Cotações REST, MCP e texto longo coincidiram para o texto de controle em ambos os modelos. No navegador, confirmados o tópico `/docs/api#voz/modelo-obrigatorio-dos-clones` e as entradas de v4 e MCP. Guia Markdown e OpenAPI 1.3.1 verificados. Não houve compra de áudio pela chave de um cliente nem uso de OAuth do fornecedor.
- Painéis interno, do cliente e Estúdio cobertos por renderização em teste. Passaram TypeScript, ESLint e 228 testes em 43 arquivos. Fora do conjunto de voz, duas asserções de `account-invoice-recovery.test.ts` falharam também em execução isolada pelo parâmetro adicional `account: true` no acesso à página. A página e seu teste não foram alterados.

## 16/12/2026 — Referência pública da API oficial Meta

- Às 10h39 BRT, versão `fa9d0c4232f8641b0246af0b2a164bbf179f6813` ativa no slot a. Versão anterior `4181777c` preservada no slot b. Alteração de documentação, navegação, metadados e testes. Rotas de atendimento, permissões e banco inalterados.
- Em `/docs/api#oficial`, 17 tópicos cobrem 8 operações REST de WhatsApp e 47 da base Meta, com escopos, exemplos e orientações para MCP e webhooks. Os estados de liberação vêm da configuração de capacidades da plataforma. As seis operações de catálogo e conversões do WhatsApp permanecem indisponíveis em produção. Métricas orgânicas ainda sem rota pública.
- Passaram 86 testes em 15 arquivos, TypeScript, ESLint e build. Conferidas a página, as bases das 55 operações no OpenAPI e a presença de todas no guia Markdown no candidato e em HTTPS público. No domínio público, navegador em 320, 390, 1024 e 1536 px sem excesso de largura. Links do índice, navegação por seção e exemplos conferidos. O teste de cópia usou uma área de transferência simulada. As 23 leituras protegidas da Meta retornaram 401 sem credencial. Inngest autenticado com 78 funções. Sem chamada de negócio autenticada ou alteração de conta.

## 16/12/2026 — API Meta e regras de produto integradas em produção

- Às 09h59 BRT, o slot b assumiu o tráfego com `4181777c7974bf614e0d408ea759233cceede61f`. O slot a permaneceu saudável com `34fcaa24` para retorno.
- O aviso da publicação das 03h03 foi atendido. A branch `codex/atendimento-unificado-1215` incorporou `claude/docs-whatsapp-post-20261216`. O merge tem os pais `01071953` e `cc3928df`. O único conflito foi neste histórico e ambos os registros foram mantidos. Os demais arquivos de cada alteração coincidem com sua origem. A master local permaneceu em `4a9a9b4e`, com o índice e as 183 alterações locais preservados. Usar uma revisão que contenha o merge para a próxima publicação.
- Em relação a `34fcaa24`, o código de produção mudou apenas na validação dos produtos do administrativo, na consulta das regras e na geração e expedição de respostas sociais. Atendimento do WhatsApp, rotas da API Meta e migrações inalterados. Confirmadas em leitura as migrações 0297 a 0299 e os três gatilhos ativos. Nenhuma alteração nas regras em vigor.
- TypeScript, ESLint dos 85 arquivos e build de produção passaram. Passaram os 215 testes focados. Na repetição completa com limite de 30 segundos por teste, 6.052 passaram, 69 foram ignorados e 13 falharam. Os mesmos 13 falharam ao executar os arquivos afetados na versão anterior com as mesmas dependências. Pendentes em cobrança e início do cliente, provedores, CRM, acesso e configuração Meta. Dois testes de áudio que excederam 5 segundos na primeira execução passaram na repetição.
- Candidato e domínio público conferidos. Saúde com SHA correto, página inicial e recursos estáticos disponíveis, painéis protegidos, 23 rotas GET da API Meta com 401 sem chave, MCP com 405 no GET, guia e OpenAPI disponíveis. Consulta assinada ao Inngest confirmou 78 funções. Página de produto retornou contexto de rastreamento com identificadores fictícios para Direct e Messenger. Sem envio de mensagens, pagamentos ou gravações de teste. Permanecem pendentes a validação autenticada de cliente e o teste completo de um clique real até o arquivo do lead.

## 16/12/2026 — Cadastro e respostas sociais com regras de produto, correção local

- Na versão publicada 07fe50a8, o painel das lojas já validava o cadastro e a edição antes de salvar. A importação consultava as regras antes de publicar cada item. Em consulta somente de leitura, a regra brasileira de bloqueio total estava desligada.
- A correção local aplica a verificação também aos produtos próprios do administrativo. A consulta no cadastro ignora o cache de 15 segundos. Se as regras não forem recuperadas, interrompe a gravação para nova tentativa. Na geração social, filtra os itens bloqueados do catálogo e confere a pergunta, a resposta e os produtos selecionados. Antes do envio volta a conferir o texto e as referências dos itens, incluindo fotos e orçamentos. Se a leitura falhar, suspende o envio social verificado. Sem exclusão retroativa, alterações de regras ou mudanças no atendimento do WhatsApp.
- TypeScript, ESLint e 622 testes em 64 arquivos passaram. Cenários simulados com cadastro de loja e administrativo, importação, regras desligadas e ativas, geração e mudança de regra antes do disparo em ambos os canais. Pendente publicar e validar com produto fictício. Sem mensagens ou gravações de teste em produção.

## 16/12/2026 — API Meta completa (API e MCP), publicação

- Às 03h03 BRT, versão `34fcaa244d49d007f0dca2e816430560826f4160` ativada no slot a. Branch `claude/docs-whatsapp-post-20261216`, a produção `07fe50a8` mais a documentação `e2387396`. Slot b mantido com `07fe50a8` para retorno.
- **Atenção na próxima publicação da branch `codex/atendimento-unificado-1215`:** antes, juntar `refs/heads/claude/docs-whatsapp-post-20261216`. Sem isso, a API Meta sai do ar. O commit `01071953` (restrições de produto) ficou de fora desta versão, por ainda não estar publicado.
- Migrations 0297, 0298 e 0299 aplicadas às 02h45 BRT e registradas em `supabase_migrations.schema_migrations`.
  - Antes: backup do esquema das tabelas afetadas (`/opt/connectyhub/app/backups/meta-api-20261216-schema-before.sql`) e ensaio com rollback (1,2 s).
  - Depois: `notify pgrst`.
  - Os gatilhos de mensagens, leads e publicações nunca bloqueiam a gravação original. Isso foi conferido com uma mensagem de teste dentro de transação desfeita.
  - Nenhum cliente tem webhook `meta.*` ainda, então nada entra na fila.
- **O que ficou disponível** (rotas `/api/v1/meta/...`):
  - conexões e links de conexão;
  - campanhas do WhatsApp, listas, descadastros, saúde do número e cliques em anúncios;
  - Messenger e Instagram Direct;
  - comentários;
  - publicações com calendário e mídia;
  - Lead Ads;
  - eventos do site pela API de Conversões;
  - relatório e campanhas de anúncios, pausar, ativar e orçamento sob teto;
  - eventos do WhatsApp e catálogo, ainda fechados até a Meta aprovar.
  - Tudo também está no MCP, sem as ações que gastam dinheiro, e na documentação pública (`/docs/api/oficial/openapi.json` e `guide.md`).
- Painel: aba **Recursos Meta** em API oficial Meta, no cliente e no administrativo. O administrativo controla:
  - as áreas liberadas por projeto;
  - o teto diário de anúncios (vazio bloqueia ativar e mudar orçamento);
  - a chave geral.
  - Cada mudança fica em `maintenance_audit_logs`.
- Verificado no candidato e no domínio público:
  - SHA no `/api/health`;
  - as 13 rotas Meta respondem 401 sem chave e uma rota inexistente responde 404;
  - o link de conexão leva ao login;
  - o painel e o MCP recusam acesso sem login ou sem chave;
  - Inngest autenticado com 78 funções (antes 76), sincronizado por PUT;
  - IndexNow aceito;
  - sem erros nos logs após a troca.
- Testes:
  - 58 testes novos em 8 arquivos passaram;
  - a suíte completa tem as mesmas 15 falhas em 18 arquivos que a produção `07fe50a8` já tinha (dependências `exceljs` e `mmdb-lib` e testes antigos);
  - TypeScript e ESLint aprovados.
- **Pendente (titular):**
  - testes reais com uma empresa cliente;
  - preço por operação Meta;
  - OAuth do MCP;
  - pedir à Meta `whatsapp_business_manage_events` e `catalog_management` (roteiro em `docs/meta-revisao-eventos-catalogo-2026-12-16.md`).
  - A API age como quem criou a chave e exige que essa pessoa seja proprietária ou administradora da empresa. Chave criada pelo administrativo da plataforma não serve para a API Meta.

## 16/12/2026 — Links de produto nas respostas privadas da Meta, publicação

- Às 02h09 BRT, versão `07fe50a8a1551ec56d9023514d20bbd8d9d97dcd` ativada no slot b após incorporar a documentação da API de WhatsApp já em produção. Slot a saudável com `ee80e818f25cbc956865027c2e9152099e8c1f1f` mantido para retorno. Sem migration, alteração de preferências ou envio de mensagens a clientes.
- SHA validado no domínio público. Página inicial e arquivos JS/CSS disponíveis, painéis protegidos, APIs de atendimento recusando acesso anônimo e GET assinado do Inngest com 76 funções. Consultas GET de página de produto com identificadores fictícios confirmaram o contexto de rastreamento no candidato e por HTTPS público. IndexNow aceito.
- Passaram 1.469 testes de regressão em 111 arquivos. Outros 29 testes em três arquivos cobriram histórico, vínculo e rotas. O teste adicional em `tests/meta-product-lead-tracking.test.ts` roda localmente com banco simulado e cobre o link, os eventos de abertura e o histórico da mesma pessoa sem telefone nos dois canais, nos perfis de empresa e administrativo. TypeScript e ESLint aprovados. Pendente confirmação de entrega da Meta e da abertura real pelo usuário com registro no Arquivo do lead.

### Implementação e testes anteriores à publicação

- No Direct e Messenger das lojas e do administrativo, com mensagens interativas ligadas, o servidor confere os IDs sugeridos e monta os links da loja com a origem e o contexto do lead. Limite de três itens. Suprime repetições recentes no histórico de 30 minutos, salvo pedido de link. Exclui itens com restrição comercial ativa. Mantém o catálogo geral, pagamentos e WhatsApp em seus fluxos.
- Corrigida localmente a reaplicação indevida da regra padrão desligada em 34193c26. O botão consulta as regras atuais no envio. Se a consulta falhar, omite o botão. A consulta somente de leitura em produção confirmou a regra inicial inativa em 16/12. Os 206 testes em 29 arquivos incluíram desligar, ativar e desligar de novo em simulação nos dois canais, bloqueio independente e falha de leitura. Nenhuma regra real foi alterada.
- TypeScript e ESLint passaram. Passaram 192 testes em 26 arquivos, incluindo geração, envio simulado nos dois canais, rejeição explícita de formato, áudio, vínculo, estoque e isolamento. Sem publicação, migration ou envio a clientes. Pendente validar a entrega real e o evento commerce.product_viewed no Arquivo do lead ao abrir a página de um produto permitido.

## 16/12/2026 — Continuidade de conversas privadas no WhatsApp por aparelho

- Às 00h42 BRT, publicada a versão `29ca32e1ba74c7155d3af2083be653dd88278786` no slot b, branch `codex/atendimento-unificado-1215`. Slot a mantido com `723c250812cbe613617117b45809a025e593d4ae`. Sem migration ou mudança de preferências dos agentes.
- Na geração de resposta do WhatsApp das lojas e do atendimento interno, o agente pode consultar a memória e os trechos recentes do Direct ou Messenger vinculados. Exige memória do lead, arquivo e contexto compartilhado ativos. A consulta verifica organização, conversa privada, agente e instância. Se a mensagem indica a rede de origem, usa só essa rede. Caso contrário usa o contexto social disponível mais recente. Grupos, ausência de vínculo, fichas arquivadas, opt-out, indisponibilidade e espera superior a um segundo deixam o prompt sem o bloco de continuidade. As mensagens entram apenas como referência na parte variável da memória, com filtros para contatos, pagamentos e instruções. Sem copiar dados para o checkout, alterar cadência, áudio ou gravar o histórico social como mensagens do WhatsApp.
- Verificações de ESLint, TypeScript e 1.747 testes em 132 arquivos passaram. Comparação com cenário simulado no gerador de prompt do WhatsApp preservou o texto sem contexto e adicionou somente a memória esperada com vínculo. Ajustado o teste antigo de mensagens de mídia que não carregava o módulo de identificação de canal. A falha também foi reproduzida em 723c2508. Verificadas saúde, acesso dos dois painéis, rota do botão e consultas REST com identificadores fictícios.
- Na leitura inicial não havia vínculo real de canal privado. Pendente observar o atendimento do modelo com uma passagem real pelo botão ou vínculo manual confirmado. Os testes não enviaram mensagens a clientes, alteraram cadastros ou iniciaram cobranças.

## 16/12/2026 — Passagem do Direct e Messenger ao WhatsApp no atendimento das lojas e do administrativo

- Às 00h17 BRT, publicado `723c250812cbe613617117b45809a025e593d4ae` no slot a da branch `codex/atendimento-unificado-1215`, anterior `9b9dcad212cd8c4aeb9d134c7ced510939ae5dc2` no slot b. Migration 0296_private_whatsapp_handoffs aplicada. Verificação por SQL e API interna das permissões de serviço e recusa a códigos inválidos. Sem alterações no motor de resposta em src/lib/whatsapp ou src/app/api/whatsapp. O caminho compartilhado que reconhece o código antes de salvar a mensagem foi ampliado.
- Ao solicitar WhatsApp ou fornecer um telefone reconhecido na conversa privada automática, o agente oferece Falar no WhatsApp (link em texto se botões estiverem desativados). Sem discagem ou envio a número digitado. O caminho público /r/whatsapp/[token] resolve o destino a partir do envio confirmado e da instância do agente. Guarda resumos criptográficos do token e do código, ignora prévias conhecidas e registra a primeira abertura. O recebimento na instância certa com o código em até 24 horas registra a passagem nos dois arquivos e cria vínculo reversível em lead_private_channels. Bloqueia outra organização, reutilização e perfis conflitantes. O Arquivo do lead permite abrir os canais vinculados e consultar o telefone do WhatsApp. O WhatsApp não recebe automaticamente a íntegra do histórico do Direct ou Messenger.
- Visitantes da loja e do site passam a quentes quando há clique registrado no WhatsApp. A identificação pela mensagem com código continua separada. Proteção contra transferência de fichas privadas de terceiros pelo navegador. Permissões de GPS e avisos preservadas. Observadas uma instância interna e três de lojas conectadas a agentes, sem incluir conexões de API de clientes. A leitura de configuração não comprova envio.
- Verificações de tipos, ESLint, 869 testes, simulação de SQL em tabelas temporárias revertida com três canais, uma recusa de conflito, empresa diferente, repetição, temperatura e robô. Aplicação e rotas protegidas conferidas nos dois painéis, link inválido e prévia sem redirecionamento. Pendente teste real de clique e envio do código nos dois canais e no site com titular. Nenhuma mensagem real ou vínculo de cliente criado nos testes.

## 15/12/2026 — Pedidos e confirmação de pagamento no Instagram Direct e Messenger

- Às 23h28 BRT, versão `9b9dcad212cd8c4aeb9d134c7ced510939ae5dc2` no slot b, sobre `0b935022218299b28b3c7005b27dce0947f68686` no slot a. Branch `codex/atendimento-unificado-1215`. Sem alterações em src/lib/whatsapp ou src/app/api/whatsapp. Os módulos compartilhados de checkout e pós-pagamento ganharam tratamento específico para vendas sociais.
- No atendimento privado automático com mensagens interativas, a IA indica itens e quantidades. O servidor valida empresa, agente, disponibilidade, preço e restrições comerciais. Depois do resumo em texto, a escolha por escrito de Pix ou cartão em até 30 minutos gera pedido e botão do checkout da loja. Frete e valor final no checkout. Sem botões de pergunta. Itens que exigem configuração, agendamento ou revisão ficam de fora. A troca de método imediatamente após o botão reaproveita o pedido.
- A confirmação depende da sessão Asaas aprovada, pedido confirmado e valor correspondente. Envio no canal de origem, com ID único por pedido, janela de 24 horas, permissões, horário e pausas respeitados. Reconciliação de confirmações ainda sem registro pela rotina social existente. Migration 0295_meta_private_checkout aplicada e funções restritas a service_role. Consulta de pendências via API interna retornou 200. Validação SQL com dados sintéticos em transação revertida.
- ESLint e TypeScript passaram. 834 testes em 68 arquivos, incluindo simulações de Pix e cartão nos dois canais, troca de método, bloqueios, preço alterado e prevenção de confirmação duplicada. Dois testes antigos de frete falhavam também na versão anterior. Ajustada apenas a lista de itens na simulação. Verificação de saúde, 20 recursos, Inngest autenticado com 76 funções e rotas protegidas. Buffalo Mass com Pix, cartão e notificações habilitados na leitura de configuração.
- Pendente validar uma venda real de ponta a ponta em cada canal, da identificação dos itens até o recebimento do aviso após aprovação do Asaas. Nenhuma cobrança ou mensagem real foi iniciada para testar.

## 16/12/2026 (madrugada) — Controle do MCP no admin e API oficial (publicado `c03ac9fe`, slot b)

- Às 21h19 BRT, versão `c03ac9fe1b585795c52efcdccc2ca08376a054ab` publicada no slot b. Ela junta o controle do MCP (`fada2550`) com a publicação `095c04e8` e o registro `829123a5` da branch `codex/atendimento-unificado-1215`, para não desfazer o trabalho já no ar. Retorno disponível no slot a (`095c04e8`). Slot b testado antes de ativar; Inngest atualizado (200).
- **Controle do MCP** em `/admin/api-whatsapp` → aba "MCP (IA)": botão para ligar ou desligar para todos, bloqueio por empresa (`metadata.mcp_disabled` do cliente de API) e as últimas chamadas, com o número de envios e erros por empresa nos últimos 30 dias. Com o MCP desligado, `/api/mcp` responde 403 `mcp_disabled`. Hoje está ligado e ainda não há chamada com chave real registrada.
- **Migrations:** duas sessões criaram a 0293. O registro ficou `0293 private_lead_channels` e `0294 connectyhub_mcp_control` (arquivo renomeado). Backup do registro em `/opt/connectyhub/backups/schema-migrations-before-renumber-20261216000242.sql`.
- **MCP do WhatsApp:** um endereço e uma chave por empresa servem para todos os números dela; cada ação pede o `instanceId` vindo de `list_instances`. Não existe chave limitada a um número.
- **MCP de anúncios da Meta:** conferido com HTTP 200 e 118 ferramentas expostas. O painel usa só duas, de leitura (`ads_get_ad_entities`, `ads_get_opportunity_score`). Conectado em ConnectyHub Interno, Buffalo Mass e Revisão Meta.
- **API oficial Meta** fica só para o WhatsApp oficial (decisão do titular). A tela avisa quando o cliente de API está pausado e explica como ligar um número pela Meta quando a empresa não tem nenhum. Buffalo Mass: cliente de API pausado manualmente desde 06/09 e sem número ligado pela Meta, por isso "Configurar" levava ao Chat Meta. Liberar é decisão do titular.
- Às 21h41 BRT, `0b935022` publicado no slot a (retorno no slot b, `c03ac9fe`): no painel do cliente o MCP saiu de Chaves e ganhou aba própria, "MCP (IA)", entre Webhooks e Uso. Conferido no painel da Pizzaria Macedo.
- Pendentes: testar o MCP com uma chave real de cliente; o CEP aparece sem hífen no resumo; um Pix aberto no Asaas não é cancelado quando o cartão é pago antes.

## 15/12/2026 — Perguntas abertas no Instagram Direct e Messenger

- Às 20h55 BRT, versão `095c04e8334445b6b2c8d6f73bd96ee9d0394134` publicada no slot a. Slot b disponível para retorno em `01588d9df260285d52540659afc9aed6d98e75d5`. Compilação, ESLint, TypeScript e 396 testes focados passaram. Candidato e domínio verificados com 20 arquivos estáticos, 76 funções autenticadas do Inngest e proteção de rotas nos dois painéis.
- As opções de resposta sugeridas vinham do campo `choices` da geração social. Removidos a instrução de gerar alternativas, o campo no esquema e os botões correspondentes no envio, inclusive para execuções anteriores. O agente foi orientado a responder primeiro à dúvida da pessoa e, se necessário, fazer uma pergunta aberta por vez. O botão Ver catálogo continua disponível com a loja habilitada e link gerado pelo servidor. Não anexar esse botão ao bloco final se houver pergunta.
- Sem alteração no WhatsApp, comentário público, checkout ou cobrança. Os testes de despacho usaram provedor simulado nos dois canais privados. Pendente conferir uma nova conversa em aparelho. Nenhuma mensagem de cliente enviada pelo assistente.

## 15/12/2026 (fim da tarde) — MCP no painel, documentação da API, figurinhas e API oficial no admin (publicado `b4e1b1dd`, slot a)

- **MCP no painel do cliente:** em API WhatsApp → Chaves, o quadro "Usar com IA (MCP)" mostra o endereço `/api/mcp` e a configuração pronta, com a chave recém-gerada. Usa a mesma chave da API; não existe usuário e senha.
- **Documentação `/docs/api`:** novos blocos sobre Standard Webhooks (com código de verificação), o campo `type` dos eventos, os níveis de chave, os envios recusados (`not_on_whatsapp` 422, `new_chat_restricted` 409, `send_route_not_allowed` 403) e o MCP.
- **Figurinhas desenhadas pela casa** (`public/whatsapp-stickers`): o agente não as envia mais (decisão do titular; o ✅ grande das 12:18 era uma delas). A opção "Figurinhas" saiu do editor do agente. Os emojis dentro do texto continuam; o WhatsApp os desenha no estilo dele.
- **API oficial Meta no admin:** o aviso "Confira a aplicação da migration 0254" era falso. A 0254 está aplicada. Com 541 clientes de API (um por empresa), a lista de ids estourava o tamanho do endereço das consultas. O admin agora lê as tabelas sem a lista, e o aviso diz o motivo real.
- **API oficial no painel do usuário:** o item fica no menu de todos e exige dono ou administrador da empresa e o recurso de API liberado. Hoje há 1 projeto, nenhum acesso concedido e 3 números Meta conectados.

## 15/12/2026 — Autorização de mensagens privadas na edição do agente

- Às 19h17 BRT, versão `01588d9df260285d52540659afc9aed6d98e75d5` publicada no slot b. Retorno disponível no slot a (`b78b7988`). Candidato e domínio validados com 20 arquivos, 76 funções autenticadas no Inngest e proteção das rotas dos painéis e de salvamento. TypeScript, ESLint e 315 testes focados passaram. Os 13 cenários de autorização em `d692997f` usaram serviços simulados. O seletor foi exercitado em 320, 390 e 1380 px.
- Ao marcar Direct e/ou Messenger, a solicitação de liberação segue no salvamento. O servidor valida o escopo da empresa, função de proprietário ou administrador, plano, permissões, ativos, eventos e operação em produção. A liberação é gravada apenas após confirmar a seleção salva no agente. Se a conexão mudar nesse intervalo, o painel informa o envio pendente. A solicitação transitória não é persistida com a ficha. Desmarcar remove o atendimento do agente e preserva a conexão. Sem alteração do motor do WhatsApp, das regras de comentários ou do acesso de revisão.
- Sem alterações manuais em autorizações, agentes ou contas. Pendente verificar a primeira liberação em conta real ainda sem autorização. Buffalo Mass já tinha ambos os canais privados liberados antes da publicação.

## 15/12/2026 — Canais automáticos, comportamento e arquivo do lead

- Às 18h43 BRT, publicado `b78b79887bb5937e54f5d0a681cc05ccb43ca033` da branch `codex/atendimento-unificado-1215` no slot a. Slot b em `fb15faf50af2471be4d19f217fe5518bd37d7b9d` para retorno. Verificação do candidato e do domínio com 20 arquivos, 76 funções Inngest autenticadas, 8 rotas protegidas e 7 APIs restritas. ESLint, TypeScript e 299 testes passaram em 38 arquivos incluindo os testes adicionais de `1fccf51e`. Prévia simulada do editor nos painéis de cliente e interno em telas pequenas e grandes.
- Marcar Direct ou Messenger e salvar no editor habilita atendimento automático. Desmarcar desativa o atendimento desse agente no canal e mantém a integração. Autorizações pendentes aparecem quando necessárias. Preservados o modo manual anterior e as restrições da conta de revisão. Sem mudança de consentimentos ou configuração de agentes na publicação.
- Comportamento compartilha preferências do agente com as mensagens privadas da Meta. A implementação social usa horários, espera, divisão do texto, modo de resposta, voz, mídia, botões, reações e resumo do lead conforme os recursos do canal. Não houve alteração do motor do WhatsApp, das rotas dele ou do gerador de voz. O uso de áudio real continua sujeito à disponibilidade da voz e aos créditos.
- Migration `0293_private_lead_channels.sql` aplicada. RLS ativa, sem leitura direta para anon e authenticated, consulta de serviço via PostgREST 200 e zero vínculos na implantação. O vínculo exige confirmação pelo administrador ou proprietário e não mescla fichas. Só Direct e Messenger usam o contexto novo na resposta. O canal de aparelho continua lendo sua própria ficha.
- Pendente validar no aparelho o resultado do atendimento social com voz, divisão, digitação, botões, reações e histórico vinculado. Envio validado com provedor simulado. Nenhuma mensagem externa ou vínculo real criado pelo assistente.

## 15/12/2026 — Atendimento privado da Meta, conta de revisão e identificação dos canais

- Às 18h02 BRT, publicado `fb15faf50af2471be4d19f217fe5518bd37d7b9d` da branch `codex/atendimento-unificado-1215` no slot b. Slot a saudável em `2008b76d` para retorno. Candidato e domínio conferidos com 20 arquivos estáticos, 76 funções Inngest autenticadas, 8 páginas protegidas e 6 APIs restritas. ESLint e TypeScript passaram. 188 testes focados passaram, incluindo testes complementares em `5b18aeb7`.
- A mesma Página e o mesmo Instagram estavam selecionados na Buffalo Mass e na conta de revisão. O receptor descartava os eventos ambíguos. A pedido do titular, o vínculo de revisão foi pausado de 17h34 até 18h03, com credenciais preservadas e registros de auditoria da pausa e retomada. Nesse período, a Meta aceitou 3 respostas no Direct e 2 no Messenger, ainda na versão anterior. A consulta dos dois perfis retornou nomes e os dois cadastros vazios foram preenchidos.
- A seleção agora privilegia a única empresa ativa com Página explicitamente selecionada e assinatura verificada quando a duplicata é um piloto de revisão identificado. Conflitos entre clientes continuam bloqueados. A simulação com a configuração real apontou para Buffalo Mass nos dois canais antes e após religar a revisão. Nenhum ativo foi transferido. Um retorno à versão anterior reintroduziria a ambiguidade. A submissão de insights aparecia em análise na consulta ao portal da Meta.
- Na edição e no Atendimento, marcas dos canais e confirmação de autorização na interface. No painel de empresa o atalho WhatsApp Business passou para Contas conectadas. Nos canais privados automáticos, espera de cinco segundos para mensagens seguidas, orientação de resposta breve à saudação, balões conforme configuração, sinais de digitação opcionais, conferência de pausa e mensagem mais recente antes de cada envio e interrupção sem reenviar blocos já aceitos. Sem alteração no envio por WhatsApp. O endpoint de mensagens de Página não lista indicador de gravação de áudio.
- Pendente validar no aparelho a exibição da digitação, o tom e a entrega separada após a publicação, com a revisão conectada. Os testes de envio da nova sequência usaram provedor simulado. Sem disparo manual por parte do assistente.

## 15/12/2026 — Atendimento unificado e comentários em Automações

- Publicada às 17h17 BRT a revisão `2008b76dc440f6851309c6294af71de2357e0277` no slot a. A primeira publicação `428d2108` ficou saudável no slot b para retorno. Base anterior `b4e1b1dd`. O código está na branch `codex/atendimento-unificado-1215`. Candidato e domínio verificados com versão, página inicial, login, 20 arquivos estáticos, Inngest autenticado com 76 funções, 8 páginas protegidas redirecionando e 6 APIs recusando acesso sem sessão.
- Conferência autenticada no painel da Buffalo Mass confirmou uma entrada de Atendimento, Publicações em Redes sociais e o atalho da edição da Luna abrindo diretamente a aba Comentários com os dois tipos de regra. No admin, navegação e componentes testados com dados simulados e proteção de rotas conferida no domínio, sem teste autenticado de entrega.
- Admin e painel de empresa compartilham uma lista de WhatsApp por aparelho, Instagram Direct e Facebook Messenger em Atendimento. Filtro de canal combinado com situação e busca, origem nas mensagens, rascunho por conversa, revisão privada, resposta pelo canal escolhido, intervenção, retomada, arquivo do lead e bloqueio social local. O bloqueio não altera a conta na Meta. O WhatsApp oficial preserva sua área e o fluxo de coexistência. Sem deduplicação especulativa de pessoas entre redes.
- O editor de agentes exibe os canais privados, verificação de permissões e ativação de eventos. A opção de envio automático privado requer escolha explícita por canal. As escolhas antigas não ganham autonomia. Automações controla a ativação de comentários por regras, com mensagem privada e continuidade depois de resposta ou IA pública. A avaliação isolada preserva revisão. Esta entrega não ativou canais nem alterou regras de clientes, credenciais ou carteiras.
- Operação interna resolve a própria empresa pelo servidor e usa somente agentes WhatsApp internos da plataforma. Clientes usam agentes da própria organização. Roteamento, geração, autorização de envio e follow-up conferem esse escopo. Não há migration.
- Na consulta inicial da Buffalo Mass havia um aparelho de WhatsApp conectado à Luna e faltava confirmação de eventos e de envio. Na conferência final, WhatsApp conectado, eventos ativos, Direct e Messenger selecionados para resposta automática. A tentativa de liberação de envio anterior ao diagnóstico ficou bloqueada pela ausência do checklist. Executado Verificar permissões pelo painel. Resultado positivo com aviso apenas em mention, com permissões sociais, perfil Instagram, leitura da página e webhook de mensagens confirmados. A última verificação ainda mostrava envio bloqueado nos dois canais. Pendente nova autorização de envio pelo titular em Editar agente. Há uma regra privada de Instagram desativada. Para usá-la, autorizar a rede, revisar e ativar a regra em Automações. Eliane no admin estava com os dois canais privados desmarcados. Nenhuma dessas escolhas foi feita pelo executor. Validar recebimento e resposta reais por rede após autorização.
- TypeScript e ESLint dos arquivos alterados aprovados. Suíte ampliada com 737 aprovações em 745 testes. Oito falhas também reproduzidas na versão-base em acesso orgânico, analytics, checklist operacional, retorno OAuth e uma asserção sobre a tela de recuperação de cobrança. Testes de interface com dados fictícios no navegador cobriram os dois painéis, celular e desktop, filtro por canal, intervenção e resposta pelo canal selecionado, bloqueio, opções de agente, ativação simulada e criação dos dois tipos de regra. Nenhum disparo de teste real, publicação em rede social, campanha ou cobrança.

## 15/12/2026 (tarde) — Conferência do atendimento após a Orkesio e três correções (publicado `e7b69c87`, slot b)

- **Teste na Pizzaria Macedo Dias (12:06–12:51):** pedido montado, resumo, CPF, link do cartão, troca para Pix com o código, acompanhamento com botões. Tudo conferido no WhatsApp do cliente. Emoji: só a figurinha ✅, normal. O "・" antes dos itens é a lista nativa do WhatsApp (`- `).
- **Orkesio:** 66 mensagens recebidas e 46 enviadas depois da troca; 9 respostas do agente concluídas. Webhooks assinados recebendo em 5 dos 6 números, 0 falhas de assinatura (Eliane Dias ainda sem movimento).
- **Correção "Delivery binding is not active":** o cliente API da Vision está pausado pela proteção de cobrança desde 12/11, e os eventos de coexistência do número André Sampaio eram tentados sem parar (cerca de 9.500 linhas de erro a cada 2 h). Agora ficam marcados "Cliente da API pausado", não são reenviados e são apagados após 7 dias. Ligações adulteradas continuam dando erro.
- **Correção de pagamento duplo:** quando o cliente troca para Pix, o link de cartão anterior do mesmo pedido recusa o pagamento enquanto o Pix estiver aberto.
- **Correção do resumo:** a frase da IA que só anuncia o resumo ("Confira o resumo do seu pedido abaixo:") não é mais enviada antes do resumo oficial.

Pendente:
- formatar o CEP no resumo (o ajuste quebrava a comparação de "mesmo endereço" e foi desfeito);
- quando o cartão é pago primeiro, o Pix aberto no Asaas não é cancelado.

## 15/12/2026 — Orkesio (antiga Uazapi): fases 0 a 7 publicadas

Plano e resultados de cada fase: [plano Orkesio](plano-orkesio-2026-12-15.md).

- **Publicação:**
  - versão `c69e3739` no slot **a** (antes `5ee1a26a` no slot b, mantido para voltar atrás);
  - `PUT /api/inngest` registrado;
  - a `master` tem 9 commits de outubro que também não estavam na versão anterior e continuam fora.
- **Migração 0292:** cria `orkesio_webhooks`, `orkesio_webhook_receipts` e `record_orkesio_webhook_event`. Foi aplicada com backup do esquema em `/opt/connectyhub/backups/schema-before-0292-*`, ensaio e registro em `schema_migrations`.
- **Cofre:**
  - `UAZAPI_BASE_URL` = `https://connectyhub.orkesio.dev`. É o mesmo servidor (v3.1.5, 6 números) e o Admin Token não mudou;
  - o endereço antigo `connectyhub.uazapi.com` vira reserva automática;
  - backup do valor anterior em `/opt/connectyhub/backups/vault-uazapi-base-url-*`;
  - nunca usar "Regenerar Admin Token".
- **Webhook assinado:**
  - a rotina de 30 min cria um webhook assinado por número, ao lado do webhook v1, que continua;
  - para desligar: `ORKESIO_SIGNED_WEBHOOKS=off`;
  - a saúde aparece na Sala de manutenção.
- **Compliance:**
  - nenhuma regra foi ligada (a única, "Anabolizantes", segue desligada);
  - o código aplica as regras que o titular ligar na loja, na página do produto, no checkout, no catálogo do WhatsApp e nas publicações e anúncios da Meta.

Verificado:
- slot a antes da troca: páginas 200, `/docs/api/whatsapp/guide.md`, `llms.txt` com o guia, OpenAPI com `/provider/inbox/limits`, `/api/mcp` 401 sem chave (GET 405), webhook Orkesio recusa instância desconhecida, loja igual à de produção, sem erros no log;
- domínio na versão nova.

Pendente:
- confirmar o primeiro evento assinado recebido por número;
- chamada real do MCP com chave de cliente;
- print do emoji estranho (painel ou celular);
- permissão para baixar a OpenAPI nova do Orkesio (as rotas novas estão em `docs/orkesio-v2-supplement.yaml`).

## 14/12/2026 (noite) — Visitantes do site (leads frios), link da loja no Direct/Messenger, junção de arquivos e carregamento claro

Releases **`75a379c3`** (visitantes e junção) e **`6cabe870`** (tela de carregamento clara com logotipo), ativa em **a/3130**; fallback `75a379c3` em **b/3131**. Migration **0288** (`site_visitors`, `touch_site_visitor`, `merge_leads_into`; backup `config/before-0288-schema.sql`, ensaio com rollback) e índice concorrente `intelligence_events_source_occurred_idx` (0289).

- **Leads frios:** toda visita a site/loja (e site/painel da ConnectyHub, na empresa da plataforma) gera arquivo de visitante: frio (só navegou), morno (avisos, GPS, carrinho ou 3 visitas), quente (virou lead). Aba "Visitantes do site" no Atendimento e no admin. Teste no slot candidato: visita virou visitante frio com cidade; teste apagado.
- **Direct/Messenger:** em conversa privada o agente recebe o link da loja com a identificação do lead.
- **Junção:** no código do WhatsApp, se o navegador já era de outro lead da empresa, esse lead é unido ao do WhatsApp (linhas movidas; o antigo fica `archived` com `merged_into`).
- **Pendente:** teste ao vivo do titular.

## 14/12/2026 (tarde) — Convite da loja com push e GPS, WhatsApp ligado à navegação e localização no arquivo do lead

Release **`25154e9f067588c7118b1a4c1c4c66eec9a4194e`** ativa em **a/3130** (14/12, ~16h30 Brasília); fallback **`5e2d233a`** em **b/3131**. Backup `config/before-0287-schema.sql`, ensaio com rollback antes. Migration **0287** (`store_whatsapp_handoffs`, `store_visitor_locations`).

- **Convite da loja:** "Acompanhe seus pedidos da {loja} por aqui": aviso quando o pedido for confirmado/sair para entrega e localização para calcular a entrega. Um toque pede push e depois GPS; enquanto o navegador pergunta, uma seta aponta onde tocar em "Permitir" (topo à esquerda no computador, embaixo no celular). GPS já permitido é atualizado em silêncio no máximo 1x/dia por loja.
- **Avisos reais do pedido:** pagamento confirmado e cada etapa (preparo, saiu para entrega, pronto, entregue, rastreio) vão também como push para quem aceitou os avisos daquela loja.
- **Loja → WhatsApp no mesmo lead:** botões de WhatsApp da loja (e links rastreados `/r/...` que levam ao WhatsApp) levam "(atendimento CÓDIGO)". Ao chegar a mensagem, o código liga navegação, push, GPS e sessões ao lead e sai do texto antes de o agente ler. Vale para os leads do WhatsApp da ConnectyHub (painel admin): as visitas do site da ConnectyHub passam para a empresa da plataforma, os aparelhos de push da plataforma ganham o lead e o usuário logado fica em `platform_user_id`.
- **Arquivo do lead:** "Localização exata (GPS)" com link do mapa, precisão e data; "Localização aproximada (IP)" calculada por base local (o IP não sai do servidor), inclusive para leads antigos que só têm o IP.
- **Auditoria (30 dias, antes desta release):** nenhum evento tinha cidade (geolocalização pelo IP parou na saída da Vercel); site da ConnectyHub com 229 visitantes, 64 com GPS e 0 ligados a lead; 11 aparelhos de push da plataforma, 0 ligados a lead.
- **Base de IP:** DB-IP City Lite 2026-12 (CC BY 4.0, atribuição a db-ip.com), autorizada pelo titular, em `/opt/connectyhub/geoip/city.mmdb` (125 MB), montada só leitura em `/app/data/geoip` pelo `compose.yaml` (cópia anterior em `config/compose.yaml.before-geoip-20261214`). Teste no slot candidato: IP público virou "Rio de Janeiro, Rio de Janeiro, BR" (evento de teste apagado). A base é mensal: substituir o arquivo para atualizar (o app relê ao mudar a data do arquivo). O container do slot b (fallback) foi criado antes da montagem.
- **15/12/2026 — `e8acb189` no ar (slot a):** aba renomeada para "Visitantes da loja"; páginas contadas (`public_page_view`), carrinho só com item ou checkout, robôs separados (filtro "Robôs", fora da contagem) por rede de nuvem/hospedagem, user agent de robô ou navegador automatizado. Migration 0290 aplicada (backup `config/before-0290-schema.sql`, ensaio com rollback) e visitantes existentes recalculados (7 robôs: Tencent/HK, Google, Facebook). Base DB-IP ASN Lite 2026-12 (CC BY 4.0, autorizada pelo titular) em `/opt/connectyhub/geoip/asn.mmdb` (9,7 MB), mesma montagem. Teste no candidato: IP da Tencent virou robô (registro apagado). Pendente decisão: bloqueio de IP/limite de pedidos e países permitidos no Compliance; Cloudflare na frente para DDoS.
- **15/12/2026 — Segurança do tráfego (`8aa5c0cc`):** migration 0291 aplicada (backup `config/before-0291-schema.sql`, ensaio com rollback): `edge_traffic_minutes`, `edge_ips`, `edge_ip_blocks`, `edge_ip_allowlist` (servidor, loopback e redes Docker), `edge_guard_state`, `record_edge_traffic` e `edge_traffic_summary`, só para service role. Caddy: container do proxy recriado com `/opt/connectyhub/edge-logs` montado em `/var/log/edge` (site respondeu 200 logo depois) e log global `edge` em `/var/log/edge/access.json` (50 MiB × 6, cerca de 5 h de histórico cru, porque ~97% é tráfego interno ignorado pela coleta; o histórico de 30 dias fica no banco; modo 0644), sem query string e sem Cookie/Authorization/chaves; todo site tem `log { output discard }` para alimentar esse log. O log antigo `/data/connectyhub-access.json` continua como estava. Backups: `config/Caddyfile.before-edge-guard-20261215`, `config/proxy-compose.yaml.before-edge-guard-20261215`, `config/compose.yaml.before-edge-guard-20261215`. O app monta `/opt/connectyhub/edge-logs` só leitura em `/app/data/edge` (compose.yaml do app, vale a partir de `8aa5c0cc`). O Inngest `connectyhub-edge-traffic-guard` (a cada minuto) classifica e bloqueia: caminho de invasão → 24 h (30 dias se reincidir), mais de 30 logins/min ou mais de 900 pedidos/min → 1 h (webhooks, `/api/v1`, Inngest e relay de IA ficam fora do limite). Firewall: `connectyhub-edge-guard.timer` (15 s) aplica os bloqueios na tabela nftables `inet connectyhub_guard`, só nas portas 80/443, e limita conexões novas a 50/s por IP (rajada 300). Desligar: `systemctl stop connectyhub-edge-guard.timer && nft delete table inet connectyhub_guard`. Tela: Admin → Sistema → Segurança (`/admin/seguranca`). Não feito: bloqueio por país (só visibilidade) e Cloudflare na frente contra DDoS volumétrico.
- **Pendente:** teste ao vivo do titular (convite com seta, push, GPS, clique no WhatsApp da loja e arquivo do lead).

## 14/12/2026 — Inteligência de mercado por loja, push da loja para os leads, promoções avisadas e aprendizados com origem

Release **`5e2d233a50144eed4e395438027dece1b1962d9e`** ativa em **b/3131** desde 14/12 por volta de 15h (Brasília), confirmada em `/api/health`; fallback **`7bc66988`** em **a/3130**. Backup do schema em `config/before-0284-0286-schema.sql`, ensaio com rollback antes de aplicar. Smoke da candidata: home, login e loja 200, painel 307, service worker e `/api/push/config` 200, `/api/store-push` recusa GET (405) e corpo vazio (400), automações sem login 401. `PUT /api/inngest` registrou a função `connectyhub-store-market-insights`. Bateria completa: as 22 falhas restantes ficam em áreas não alteradas (cobrança, Meta, frete, provedores) e já existiam; os 2 testes que quebraram com os módulos novos foram corrigidos. Branch `claude/atendimento-humano-20261214`, juntada com a produção `7bc66988`. Migrations **0284** (`store_push_consents`), **0285** (`store_market_insights`) e **0286** (`store_promotion_announcements`).

- **Status dos leads:** textos deixam claro que tudo acontece no **Status do WhatsApp** (ver, reagir com emoji, responder). Stories de Instagram/Facebook de terceiros não são possíveis: nenhuma API da Meta permite ver, reagir ou comentar Stories de outras contas; só chegam ao Direct as respostas e menções aos Stories da própria loja.
- **CRM:** botão "Detalhes" virou **Arquivo do lead**.
- **Push separado:** o aviso "um lead respondeu" do painel vai só para aparelhos de membros da empresa. Cada loja pede permissão aos próprios visitantes (cartão "Quer saber das promoções da loja?" após 18 s, fora do carrinho e do checkout; adiado por 14 dias se recusado). Consentimento por loja em `store_push_consents`, ligado ao lead por `lead_web_identities`. Envio com criptografia aes128gcm própria (RFC 8291), testada com decifragem como um navegador.
- **Inteligência de mercado por loja:** `store_market_insights`, recalculada a cada 6 h (Inngest `connectyhub-store-market-insights`), só com pedidos pagos dos últimos 90 dias da própria loja: mais pedidos, sabores (meio a meio pesado pela fração), borda/opções, tamanhos, combinações, pico de dia/horário, mais vistos e vistos sem compra. Com menos de 5 pedidos pagos, o agente recebe "não invente ranking". Usada pelo agente do WhatsApp e pelo agente da loja.
- **Follow-up omnicanal:** visita sem compra vai primeiro por push (se o cliente aceitou avisos daquela loja); retorno, recompra, aniversário e recomendação caem para push quando o WhatsApp está desconectado. Pedido e Pix pendente ficam só no WhatsApp. Push e WhatsApp somam no mesmo limite de 2 contatos por semana; painel mostra "Enviado como aviso da loja".
- **Promoções avisadas:** produto com preço promocional ativo no catálogo aparece em Follow-up › Configuração › "Promoções para avisar", com audiência real: quem comprou o produto (180 d), quem olhou e não comprou (30 d), demais clientes com aviso ligado, e quantos interessados só o WhatsApp oficial alcança (Chat Meta). O dono escolhe e envia; no máximo um aviso por cliente a cada 3 dias por loja, até 500 por envio.
- **Aprendizados com origem:** a memória viva não é mais reescrita inteira. Cada análise registra no máximo um aprendizado com o quê, onde (conversa, cliente, trecho sem telefone/e-mail/link), por quê e resultado (cliente comprou depois?). Cancelar ou trocar pagamento não é tratado como erro. O dono descarta um aprendizado ou apaga os antigos sem origem; reset de lead apaga o que foi aprendido naquela conversa. "Jeito de escrever" virou liga/desliga ("Escrever como eu"), sem copiar erros de digitação; histórico vazio diz a verdade.
- **Painel admin:** os mesmos aprendizados, descarte e limpeza nos agentes internos da ConnectyHub (sem "resultado", porque não há pedidos de loja).
- **Pendente:** validar ao vivo um push da loja num celular real; e-mail como canal de follow-up não existe ainda; Instagram/Facebook seguem limitados pelas regras da Meta (Direct/Messenger só em 24 h após a última mensagem do cliente; resposta privada a comentário uma vez em 7 dias). Memória antiga do Max (contaminada por testes de cancelamento) continua lá até o titular apagar em Aprendizados.

## 14/12/2026 — Resumo do pedido e despedida em linguagem de atendente (publicado)

Release **`0d2c38052e9010098c40cdf389aba68ee6a64c74`** ativa em **b/3131**, confirmada por HTTPS em `/api/health`. Fallback **`d4b1488d`** em **a/3130**. Branch `claude/atendimento-humano-20261214`, worktree `ConnectyHub-atendimento-humano`, rebaseada sobre a produção `d4b1488d`. Sem migration nem configuração.

- **Origem:** conversa real do titular com o agente da Pizzaria Macedo&Dias em 13/12 (21:55–22:30), lida no banco em transação somente leitura. Todas as ações passaram pelas ferramentas (montar, fechar, trocar pagamento) e os valores bateram (R$ 84,90). Pontos de melhoria apontados pelo titular: resumo em notação de sistema ("3/6 Calabresa + 3/6 Frango; 1x Sem borda, 1x Tradicional", "1/1 Coca-Cola"), massa escolhida sem perguntar e despedida burocrática ("Entendi perfeitamente!"). Os 15 minutos sem resposta às 21:40 foram WhatsApp desconectado, segundo o titular.
- **Resumo:** `foodUnitSummary` agora escreve "Grande (8 fatias), meia Calabresa e meia Frango com Catupiry, sem borda, massa tradicional"; sabor único sem fração; frações desiguais simplificadas ("1/2 A, 1/4 B e 1/4 C"); opção obrigatória de escolha única recebe o nome do grupo; adicionais viram "com X". No WhatsApp, unidade única sem numeração. Vale também para checkout, loja e painel (mesma função). A linha "- 1x Produto" foi mantida porque o fluxo antigo a usa para reconhecer o resumo.
- **Prompt do agente:** perguntar opção obrigatória com mais de uma escolha (massa) em vez de escolher; oferecer bebida/sobremesa antes do resumo, nunca junto; despedida curta, calorosa, com nome e próximo passo real.
- **Verificações:** TypeScript/ESLint limpos; `food-composition` (14, um novo com o caso da Macedo), `whatsapp-payment-switch` e `whatsapp-order-tools-v2` (88) aprovados. Bateria completa sem falha nova (as 7 a mais sob carga são SQL/PGlite e passam isoladas). Slot b: `/` e `/login` 200, `/dashboard` 307, `/api/inngest` 401 sem assinatura.
- **Pendente:** novo teste ao vivo do titular na Macedo. Pedido de teste `1f504336` (R$ 84,90) segue com Pix Asaas pendente: cancelar pelo agente ou no Asaas **antes** de resetar o lead. Observado e ainda não investigado: depois da troca para cartão, a cobrança Pix continua `PENDING` no Asaas.

- **11/12/2026 — Verificação e liberação de campanhas separadas:** release `9e25284932011c3c765d4ad5c8eec824821345fa` ativa em **a/3130** às 11:44 (Brasília); fallback **b/3131 / 1109c07d** mantido. Cartão e modal distinguem contagem até a próxima verificação da previsão de liberação parcial de capacidade, com data/hora em Brasília, unidades h/min/s e aviso de que zerar não garante envio. Usa o diagnóstico existente do feed; sem novas consultas, migration ou mudança na fila. 11 testes, TypeScript/ESLint, prévia 1440/390/320 e build completos aprovados. Candidata/domínio: health com SHA, 20 assets, painel 307, APIs cliente/admin 401; Inngest autenticado 71 funções. Nenhum envio/retomada/edição real usado como teste. [Detalhes](meta-campanhas-edicao-relogio-2026-12-11.md).

- **11/12/2026 — Edição e relógio das campanhas oficiais publicados:** release `1109c07db9f3520792e1d9804352f9f8cd834280` ativa em **b/3131** às 11:04 (Brasília); **a/3130** conserva `9a7d05d7` para reversão. Migration **0283** aplicada, após backup e ensaio revertido. Editar campanha no cartão/revisão para rascunhos e programadas futuras sem início; salvar mantém o ID, preserva público por padrão e exige nova confirmação. Contagem regressiva local no cartão/modal para horário e retomada automática, sem aumentar consultas nem prometer reset de capacidade. **47 testes**, TypeScript/ESLint, build completo, prévia em 1440/390/320 e smokes da candidata/domínio passaram. Nenhuma edição ou envio real usado como teste. [Regras e evidências](meta-campanhas-edicao-relogio-2026-12-11.md).

- 11/12/2026 — Redesenho no estilo da Loja, lotes seguintes: `368a74ba` (Agentes; fotos expiradas do WhatsApp no Atendimento viram iniciais), `5fdc1a27` (Google e Meta; cabeçalho padrão não espreme o título em tablet) e `66398294` (saldo com 2 casas, Dados e cobrança, Ofertas e benefícios, API de IA, títulos iguais ao menu). `66398294` ativo no slot a, `5fdc1a27` no slot b para reversão. Depois, a pedido do usuário: `aafab726` devolveu os botões principais ao azul (cor predominante da plataforma; verde só para status/sucesso) e `86127cc3` deu ao menu um ícone próprio por destino e uma cor por grupo (computador e celular). `86127cc3` ativo no slot a, `aafab726` no slot b para reversão. Em seguida: `b869e372` (Empresa em azul), `b0db21f4` (Catálogo e pedidos com menu e submenu no lugar das sanfonas) e `bab7fb67` (Automações com abas e submenus). `bab7fb67` ativo no slot b, `b0db21f4` no slot a. Plano de redesenho geral do painel do cliente em `docs/plano-redesenho-painel-cliente-2026-12-11.md`, aprovado pelo usuário. Lote 1 `02d61022` (componentes base em `ui-kit.tsx`; Grupos só dentro de Publicações; Meus projetos só com projeto liberado; Central Google como aba de Conexões; Site e buscas; grupo Ferramentas de IA) ativo no slot a, `bab7fb67` no slot b. Lote 2 `c454847f` (Catálogo e pedidos redesenhado conforme a prévia `docs/mockups/catalogo-redesenho.html`) e o ajuste `9a7d05d7` (preço dos cartões em R$). `9a7d05d7` ativo no slot a, `c454847f` no slot b para reversão. Lote 3 `b9cde466` (Automações: cartões com chave, editor de mensagens com prévia estilo WhatsApp) mesclado sobre a release `9e25284` de outra sessão como `ad0f9487`, ativo no slot b; `9e252849` no slot a para reversão. Lote 4 `b34dbbd5` (Google Ads, Meta Ads, Análise orgânica, Site e buscas) quebrou o Google Ads em produção: `ui-kit.tsx` tinha "use client" e componentes de servidor passavam ícones (funções) a ele; revertido para `ad0f9487` em minutos. Correção `251e2b9f` (ui-kit sem "use client"; não usa hooks) mesclada com `4badeca3` da outra sessão como `428ab548`, ativo no slot a (publicado pela outra sessão) e conferido; `ad0f9487` no slot b. Pendente combinar com o usuário: buscar seguidores, alcance e curtidas do Instagram (campos novos na API da Meta). Lote 5 `37e95216` (Grupos, canais e status com números no topo e submenu Postagens automáticas, Status dos leads, Sala de dúvidas e Histórico, com chaves azuis; Meus vídeos com números e "Como funciona"; prévia `docs/mockups/publicacoes-videos-redesenho.html`) mesclado sobre `4f65d129` da outra sessão (LinkedIn) como `c3be3c57`, ativo no slot b e conferido; `4f65d129` no slot a para reversão. Lote 6 `4239c60f` (API WhatsApp com Primeiros passos no lugar dos 12 quadros zerados e 4 números quando há chave; Consultas com título único e saldo no topo; texto curto na Sala de dúvidas) ativo no slot a e conferido; `c3be3c57` no slot b. Vendas (prévia `docs/mockups/vendas-redesenho.html`, aprovada): `32ba016b` (cadastro de produto em 6 passos com variações, cartões de número compactos, "Produtos para revender" renomeado Afiliados ConnectyHub, Ofertas em azul) e `aebfe4be` (Catálogo do WhatsApp sem sanfona, Aumento de carrinho com locais e produtos, gráficos de pedidos por dia e situação, checkouts em linhas, Entrega e frete com submenu Endereço da empresa, página Afiliados com abas, Saldo e créditos com abas, Minhas compras e Ofertas reorganizadas, Google "Em breve" sem Gerenciar em Conexões). `aebfe4be` ativo no slot a e conferido na tela; `32ba016b` no slot b para reversão. Combinado com o usuário: fazer tudo localmente e publicar uma vez por rodada (cada compilação leva cerca de 15 min). Depois `55ef59f6` (passos do cadastro sem rolagem, texto da lista "Usar no WhatsApp do agente", API de IA com Primeiros passos, API oficial Meta com passos ✓, Saldo WhatsApp oficial em abas Resumo/Preços/Extrato com botões Adicionar, Diagnóstico da conexão em aba no cartão do agente, Estúdio de Voz e Agenda em azul) ativo no slot b; `aebfe4be` no slot a. Conferência visual pendente: o navegador interno perdeu a sessão e pediu login. Depois `3288c1d3` (Ofertas e benefícios em 4 passos: O quê, Para quem, Preço e prazo, Revisar e publicar, conforme a prévia aprovada `docs/mockups/ofertas-passos-redesenho.html`) ativo no slot a e conferido em /admin/campanhas-comerciais sem salvar; `55ef59f6` no slot b. Depois `67917f3a` (Instagram com seguidores, seguindo, alcance de 28 dias quando há instagram_manage_insights, curtidas e comentários por publicação; loja com "Agendar" e "Pedir orçamento" no próprio cartão; "+ Criar nova empresa" no Novo agente com retorno ao formulário; "Salvando…" de Ofertas corrigido) ativo no slot b; `3288c1d3` no slot a. Não conferido no ar: Instagram (nenhuma empresa acessível com Instagram conectado) e botões de agendamento (sem loja com produto agendável à mão). A página de detalhe do produto não foi apagada: a loja nova ainda a usa. Teste com 2 empresas feito em 11/12 na conta Connectyhub16 (teste grátis reativado por 1 dia pelo Controle do Admin; volta a expirar sozinho): empresa "Empresa Teste (apagar)" criada pelo "+ Criar nova empresa", seletor trocou Empresa/Links/Loja para ela e de volta, depois excluída (o agente global automático criado para ela foi arquivado e removido). Achados corrigidos em `1efe8ac9` (ativo no slot a; `67917f3a` no slot b para rollback): o retorno ia para /dashboard/agentes (redireciona e perdia o formulário) e não trocava a empresa; o agente global escondido impedia excluir a empresa. Contas Revisão Meta e Viralcheck não servem para testes de painel (acesso restrito / cadastro incompleto). Usuário pediu para não fazer pedido real (sem dinheiro). Em 13/12: caminho até o checkout conferido na loja da Pizzaria (Pudim no carrinho, tela de dados e "Ir para o pagamento"; nada preenchido, carrinho esvaziado, nenhum pedido). A loja no ar usa a Vitrine Pro, onde o "Pedir orçamento" não aparecia; `1bc7c8e9` (cartão com "Pedir orçamento" e botão "Pedir orçamento pelo WhatsApp" na página do produto sob consulta) ativo no slot b, `1efe8ac9` no slot a. Agendar/Orçamento não conferidos no ar: a única loja com agendamento (Imobiliária Renata Macedo) está indisponível por teste expirado. Instagram com dados só existe em Buffalo Mass, Revisão Meta e ConnectyHub Interno; conferido em 13/12 na Buffalo Mass, só olhando (a conta Revisão Meta não abre Análise orgânica): foto, seguidores/seguindo/publicações, alcance de 28 dias vindo da Meta (0, permissão ok) e publicações com imagem, curtidas e comentários. Rótulo "Alcance em 28 dias" cortava em telas médias; ajuste `fa3b522c` publicado em `7d287554` (ativo no slot a; `1bc7c8e9` no slot b) e conferido no ar: "Alcance" com "Últimos 28 dias" sem corte.
- 10/12/2026 — Redesenho no estilo da Loja publicado em lotes: `8b2e350a`/`d0370e37` (Planos, Empresa, Automações, Grupos, API WhatsApp) e `11f7f016` (Produtos para revender, Conexões, Catálogo; corrige "está empresa" → "esta empresa"). `11f7f016` ativo no slot b, `d0370e37` no slot a para reversão. Conferido em produção com a sessão existente.
- 10/12/2026 — Erros graves do painel do cliente e menu reagrupado (`14ac45df`, slot a): Planos mostra "Próxima mensalidade disponível" para plano ativo (Regularize só se atrasado); menu não muda durante o carregamento; aviso de notificações do Atendimento virou faixa sem cobrir a conversa; Instagram/Google com um único cartão de conexão; Grupos aberto por padrão; "Integrações" → "Conexões"; grupos do menu "Anúncios e resultados" e "Para desenvolvedores". Anterior `67147795` mantido no slot b para reversão.
## 14/12/2026 — Comportamento do agente com ícones coloridos, cartões, player de voz e curva de aprendizado

- Publicado `a795b3dc` no slot b (slot a mantém `210bcc1b` para rollback).
- Cores de ícone por função em `src/lib/ui/icon-tones.ts` (seguem as cores do menu; estado continua no interruptor e na seleção azul). Submenus do Comportamento com ícone colorido; Atendimento e Conversa em cartões lado a lado.
- Player de voz no estilo do áudio do WhatsApp no topo da Voz. Curva de aprendizado em Aprendizados: 30 dias acumulados de análises `clone_memory` lidas de `usage_events` (dados reais; a memória é reescrita a cada análise, não cresce indefinidamente).
- Conferido no ar no painel da Pizzaria Macedo (só leitura): 29 conversas analisadas em 30 dias.

## 14/12/2026 — Editor do agente simplificado (etapas 2 a 5) e Página da loja sem card de Entrega

- Publicado `210bcc1b` no slot a (slot b mantém `0d2c3805` para rollback). Inclui o commit `0d2c3805` de outra sessão (resumo de pedido e despedida do atendente), juntado para não ser desfeito.
- Agentes: botão redondo de ligar/desligar no cartão do agente e no modal (salva só `agentEnabled`); Prompt com Atividade, Informações extras e Prompt do agente; Regras/Personalidade ficam no código; assinatura e "Aprender com meu histórico" em Comportamento › Conversa; submenu Aprendizados; métricas de qualidade só para admin interno.
- Qualificação: saíram da tela Sinais de baixa qualificação e Regras de próximo passo (valores salvos continuam lidos); identidade IA virou uma linha com "mudar".
- Verificações: cada pergunta do CRM pode ligar uma consulta (custo, limites por lead/dia, bloqueio sem saldo, link para créditos). Regras continuam em `intelligence_agent_configs`, agora com `questionId`, e salvam no "Salvar tudo". Não havia regras em produção, sem migração.
- Conferido no ar (painel da Pizzaria Macedo, só leitura): health ok, botão de energia no cartão, 6 submenus em Comportamento, "Verificar a resposta" nas perguntas, Página da loja sem "Entrega e frete".

## 10/12/2026 — Passo a passo "Ativar loja" com onde a empresa vende

- Publicado em produção: `b12f12955d657dd11de28bd09118b822be718ba3` (slot b ativo; slot a mantém `a032fe0a` do Codex para rollback). A versão inclui `a032fe0a`/`e31ee824` (APIBrasil) por merge, sem conflitos.
- Página Loja: "Ativar loja" abre um passo a passo por empresa: só na região (cidade inteira, bairros ou raio a partir do endereço com coordenadas), Brasil (todos ou estados escolhidos, um valor e prazo), os dois, ou não entrego, mais retirada no local. Com a loja ligada, o cartão "Entrega" resume e permite alterar.
- Grava pela ação `save_store_delivery` em `/api/dashboard/sales-catalog`, que monta o corpo e reaproveita `saveShippingSettings` (mesma validação de Catálogo → Entrega e Frete). Mantém zonas e estados já cadastrados; o assistente cuida só da zona `loja-assistente`. Opções "manter" preservam configurações avançadas.
- Entrega local "cidade inteira": zona de bairros sem bairros e com cidades passa a valer para a cidade toda (cotação e validação).
- Faixa de avisos da loja padrão (sem layout salvo) reflete entrega local, Brasil e retirada.
- Verificado em produção na conta da Pizzaria, sem salvar: cartão mostra "Local: 7 área(s) · retirada no local"; passos 1–4, "manter as áreas do Catálogo" pré-selecionado, 27 estados, validação do valor do frete; fechado sem gravar.
- Pendências: gravar o passo a passo de ponta a ponta numa empresa real (precisa de autorização); teste local exige login feito pelo próprio usuário. Teste `intelligence-paid-providers` falha também na versão `a032fe0a` (não causado por esta entrega); 2 testes de `whatsapp-shipping-checkout` já falhavam antes.

## 10/12/2026 — Contratos APIBrasil executáveis no painel, API e agentes

Release **`e31ee824a3f85e96b57c4f13985da5b5c01c0c7c`** publicada em **b/3131**. Health público, páginas, 20 assets e Inngest autenticado (71 funções) conferidos. Fallback **`28759a21`** preservado em a/3130. A imagem da candidata não publicada `59365b75` continua armazenada, mas não faz parte desta release; qualquer publicação dessa frente deve incorporar esta integração para evitar regressão.

- **Execução:** 17 novos contratos HTTPS fixos, totalizando 21 conectores APIBrasil. Os mesmos validadores, tarifas, reserva/liquidação e resultados revisados atendem painel, API autenticada e ferramentas de agentes. Não é um proxy genérico do inventário.
- **Fornecedor:** 15 novos contratos e os quatro anteriores passaram em homologação gratuita; DDD e rastreamento retornaram HTTP 500 e permanecem desabilitados. Saldo externo verificado R$ 0,00. Nenhuma recarga nem consulta paga foi realizada. Homologação não comprova a cobrança ou o conteúdo de consultas reais.
- **Banco:** migration **0280** aplicada após ensaio com rollback e backup em `/opt/connectyhub/app/backups/apibrasil-contracts-20261210/`. Comparação confirmou carteiras e ledger intactos. 21 tarifas mapeadas, 19 políticas verificadas habilitadas; três pacotes Dados ativados com os 19 serviços. Checkout e execução continuam sujeitos ao saldo externo, carteira e direitos contratados. Nenhum agente de cliente foi ativado automaticamente.
- **Validação:** 123 testes focados, TypeScript, ESLint e build com 162 páginas passaram. API autenticada da candidata e do domínio público executou os 17 novos contratos em sandbox (zero créditos e zero chamadas pagas), rejeitou entrada inválida e chave revogada. Chaves temporárias de teste removidas. Testes integrados cobrem execução via API, painel e ferramenta do agente, idempotência e separação da carteira de IA.
- **Interface:** painel do Ivan conferido após a publicação: 1.000 créditos de consulta preservados; novos serviços aparecem em Nova consulta. Serviço Distância entre CEPs mostra tarifa de 24 créditos e indisponibilidade operacional, sem mostrar fornecedor/custo. Formulários de distância e frete foram exercitados na prévia local; não houve consulta real na conta do cliente. OpenAPI público contém os esquemas novos.
- **Pendências explícitas:** recarga externa e primeira execução paga; dois erros do fornecedor; **627 produtos APIBrasil continuam sem conector**, não anunciar o portfólio inteiro como pronto. Busca de dados privados de terceiros e perfis financeiros/criminais pessoais não fazem parte desta entrega. Diagnóstico administrativo novo não exercitado pelo navegador em produção, cuja sessão disponível era de cliente. O modal de detalhes ainda mostra identificadores técnicos de alguns campos; o formulário de execução usa os rótulos traduzidos.

[Contratos, escopo e evidências](apibrasil-contratos-2026-12-10.md).

## 10/12/2026 — Cadastro PJ APIBrasil, HTTPS direto e catálogo de consultas

Release conjunta **`28759a21a9e54f00e74c584cbc0e4b47d315681f`** ativa em **a/3130**, confirmada por health público e painel do cliente. Inclui a implementação `14a03b00` desta frente e as mudanças da loja/empresa de outra sessão. Fallback **`057b8509`** mantido em b/3131. Migration **0279** aplicada com backup, ensaio transacional e comparação das 12 políticas; sem alterar habilitação, orçamentos, planos ou carteiras.

- Cadastro PJ da APIBrasil salvo usando o PDF fornecido pelo titular e conferido após recarregar a página; contatos existentes preservados. Saldo observado R$ 0,00. Nenhuma recarga realizada.
- Quatro rotas (CEP/IBGE, FIPE por placa, CNPJ público e conferência de dados informados pelo titular) responderam HTTP 200 em homologação com custo zero após o cadastro. Execução muda de MCP para HTTPS direto, sem repetição automática de despacho incerto. Saldo do fornecedor e rejeições definitivas sem cobrança têm tratamento próprio.
- Novos cards, filtros, paginação e modal publicados; cliente vê créditos e descrição, sem custos/fornecedores. Conferido ao vivo no painel do Ivan, sem consumir os 1.000 créditos. Inventário total de 657 itens, 9 executáveis na configuração vigente; dos 648 produtos APIBrasil, quatro têm conectores e os demais 644 continuam sem execução implementada.
- 65 testes focados, TypeScript, ESLint e build completo passaram; após combinar a base, 14 verificações de acesso/cobrança passaram. Candidata e domínio conferidos: páginas, 20 assets, APIs protegidas e Inngest autenticado/71 funções.
- **Pendências:** saldo e configuração operacional dos quatro pagos, execução real, implementação dos demais serviços. Novo botão de diagnóstico administrativo não exercitado com sessão admin em produção (navegador estava como cliente; acesso corretamente recusado). Texto legado da manutenção ainda menciona MCP. Não tratar homologação gratuita como validação de cobrança ou operação completa.

[Detalhes e evidências](apibrasil-https-catalogo-2026-12-10.md).

## 10/12/2026 — Montador de pedido na loja e empresa escolhida no menu

Branch `claude/vitrine-pro-20261210`, release combinada com `14a03b00` (APIBrasil, de outra sessão). Antes: `057b8509` ativa em b/3131.

- Loja: produtos com "Montagem de alimentos" e checkout abrem o montador dentro da Vitrine Pro (tamanho, sabores com divisão, grupos de borda/massa/adicionais, observação), sem a página antiga do produto. Carrinho guarda `foodUnits` no mesmo formato do checkout público; o servidor recalcula o preço. Cartões mostram "A partir de". Testado com o cardápio real da Pizzaria Macedo&Dias em dev local (Gigante meio Mussarela/Calabresa + borda catupiry = R$ 92,90); nenhum pedido real criado. Produtos de agendamento ou sem checkout ainda vão para a página antiga do produto.
- Página Loja: colunas por largura do painel (container query), sem rolagem lateral em telas médias.
- Empresa escolhida no menu: seletor no topo da barra lateral (e no menu do celular) grava o cookie `connecty_company` (`/api/dashboard/company-selection`, só aceita empresa da qual o usuário é membro, ativa e não interna). `getCurrentWorkspace()` devolve a empresa escolhida em `organization` e a principal em `accountOrganization`; `{ account: true }` mantém a principal em plano, faturas, cobrança, créditos, consultas, infraestrutura, API de IA, conta e saldo de mensagens. Acesso assistido e conta de avaliação Meta continuam na empresa principal; administradores ignoram o cookie. Grupo "Conta" subiu para logo abaixo de Início. Agenda, Automações, Catálogo, Produtos para revender e Conexões mostram só a empresa escolhida (sem seletor próprio). "Nova empresa" abre o formulário em Minha Empresa (`?nova=1`).
- **Pendências:** troca entre duas empresas não testada em produção (nenhuma conta acessível com 2 empresas no momento da verificação); redes sociais conectadas em Conexões e Publicações seguem a empresa escolhida pelo `socialAccess`, a conferir com 2 empresas reais; loja por profissão e passo a passo "Ativar loja" com entrega ainda não feitos.

## 10/12/2026 — Vitrine Pro como loja padrão e página Loja no painel

A pedido do titular, a Vitrine Pro é o visual padrão de todas as lojas públicas. Release `cefe0c936d7cb154f3dd5f2ede9432cbb61f2c57` ativada em b/3131 (a/3130 mantém `9d99fa9b` para rollback). Branch `claude/vitrine-pro-20261210`.

- `/loja/<slug>`, `/produtos` e `/carrinho` usam a Vitrine Pro para toda empresa. Sem layout salvo, monta um modelo inicial com catálogo, logo e cor principal da própria loja (banner principal na cor da loja, sem fotos de demonstração). Só volta ao visual anterior a empresa que escolher "Voltar ao visual anterior" no editor. Falha de leitura do layout usa o modelo inicial. Página de produto `/loja/<slug>/produto/<id>` inalterada.
- Candidata e domínio: health com SHA; Buffalo Mass, Pizzaria Macedo&Dias e ConnectyHub20 com a Vitrine Pro em `/`, `/produtos` e `/carrinho`; Renata Macedo segue "temporariamente indisponível" por contrato, como já estava; painel 307, API 401, Inngest assinado 71 funções.
- Release seguinte (este commit): menu Vendas → **Loja** (`/dashboard/loja`), no modelo da Agenda: "Ativar loja"; com a loja ativa, "Editar loja" (editor ao vivo), "Abrir loja ao vivo", "Copiar link", envio de logotipo e "Desativar loja" com confirmação. Desligada (`metadata.store_enabled = false` no registro `storefront_pro_settings`), `/loja/<slug>`, `/produtos` e `/carrinho` mostram "Loja temporariamente indisponível"; páginas de produto e checkouts enviados pelo WhatsApp continuam funcionando. Ligada por padrão para todas as empresas. Aba "Loja Publica" e cartão de loja removidos do Catálogo; os campos antigos continuam salvos e servem de cor inicial. "Editor da loja" saiu do menu (acesso pela página Loja).
- Release `7a48393d` ativada em a/3130 (b/3131 mantém `cefe0c93`). Conferido no painel da Luna: página Loja, Catálogo sem a parte de loja, editor voltando à Loja.
- Release seguinte: página Loja redesenhada (miniatura da loja salva via `/editor-loja/preview?fonte=empresa`, cartões "Editar loja" e "Ver loja ao vivo"); editor aceita imagens do computador (`POST /api/dashboard/storefront-pro/upload`, R2 `organizations/<id>/storefront/`, até 8 MB, conta na cota de armazenamento); "WhatsApp e botões" escolhe o agente da loja (`config.whatsapp.agentId`) entre os agentes de WhatsApp da empresa, mostrando se "Atender na loja e nos produtos" está ligado. Um só botão: com o assistente do agente na tela (`html[data-commerce-agent]`), o botão verde simples some. No assistente, a ordem continua: conversa/link/sessão do WhatsApp (onipresente) → agente do produto → **agente escolhido no editor** → agente padrão da empresa → primeiro elegível (testes novos em `commerce-agent-settings`).
- **Pendências:** nenhum pedido real criado pela Vitrine Pro; ligar/desligar a loja não foi exercitado em produção numa empresa real (testado só na prévia local).

## 10/12/2026 — Editor da loja (Vitrine Pro) publicado, ativação opcional por empresa

Release `ea61f76f120e3b959d35f99fb25e3b0970e98726` ativa em b/3131; a/3130 mantém `f014e53a545c3a4bca46c5c51946817d49706972` para rollback (`release.sh activate a`). Branch `claude/vitrine-pro-20261210` (checkout isolado `ConnectyHub-vitrine-pro`), refeita sobre `f014e53a` depois que outra publicação ocupou a trava. Sem migrations: configuração em `intelligence_memory` (`memory_type = storefront_pro_settings`, `metadata.published`).

- Painel: menu Crescimento → "Editor da loja" (`/dashboard/loja-editor`), prévia com produtos reais (`/editor-loja/preview?fonte=empresa`), salvar e "Salvar e ativar na loja"/"Voltar ao visual anterior".
- `/loja/<slug>`, `/produtos` e `/carrinho` só usam a Vitrine Pro com `published = true`; sem ativação ou com falha de leitura, loja atual. Nenhuma empresa ativada na publicação. Página de produto `/loja/<slug>/produto/<id>` inalterada.
- Checkout da Vitrine Pro cria pedido pela API pública existente; entrega e pagamento seguem no checkout atual. Páginas de demonstração (`/demo/loja-pro`) fora da release.
- Verificação: tsc, ESLint, 8 testes novos e 61/62 de shell/tracking/loja (a falha `connecty-shell-responsive-layout` "billing lock" é preexistente em `a0bf794c`). Candidata e domínio: health com SHA, home e loja 200, editor 307, API 401, PUT sem sessão 401, prévia sem sessão 404, Inngest assinado 71 funções, IndexNow aceito.
- Produção, acesso assistido do admin na conta Buffalo Mass (Luna): editor abriu com produtos/logo reais e item no menu; salvar sem ativar gravou e persistiu após recarregar; loja pública seguiu no visual atual; texto de teste revertido e salvo. Fica um registro salvo não ativado (`published = false`) nessa conta.
- **Buffalo Mass ativada** (10/12/2026, a pedido do titular, via "Salvar e ativar na loja" no acesso assistido da Luna): `/loja/empresa-cliente-buffalomass-mq4aqurw` usa a Vitrine Pro com o modelo inicial. Conferidos no domínio: vitrine, carrinho salvo, `/carrinho` abrindo o checkout novo, celular sem rolagem lateral, sem erros de console na loja. Desfazer: "Voltar ao visual anterior" no editor da conta.
- **Pendências:** nenhum pedido real criado pela Vitrine Pro (primeiro pedido real deve ser acompanhado); demais empresas seguem no visual anterior. [Detalhes](loja-vitrine-pro-analise-2026-12-10.md).

## 10/12/2026 — Modal, contador visível e espera automática por capacidade

Release `683cbf3b121476d9460b1ec6df80015aff547dd8` ativa em b/3131 às 15h17; a/3130 preserva `dee8335bb6e85ef585836228b037b733f3f76cf3`. Contador local visível junto ao relógio; interrogação abre diálogo central por mouse/clique/toque. Layout conferido em desktop e celular.

- Campanhas confirmadas aguardam capacidade compartilhada da conta e voltam aos pendentes após nova conferência. Próxima redução observada orienta a checagem (5–60 min), sem reset garantido. Consulta usa cache de diagnóstico de 10 min existente. 131048 sozinho não comprova limite; outros bloqueios e pausas manuais continuam manuais. Recibos de falha permanecem no histórico.
- Recuperar falhas prepara somente rascunho com falhas temporárias elegíveis, requer nova revisão/confirmação e confere os recibos novamente antes do envio. Não inclui entregues, incertos, erros permanentes, recuperações anteriores nem 131049 com menos de 24h desde a falha.
- Migration 0277 ensaiada/aplicada/registrada; estados e chaves de 3 campanhas/501 destinatários preservados. RPCs privadas. Backup `/opt/connectyhub/app/backups/meta-number-health-20261210/schema-before-recovery.sql`.
- Verificado: 39 testes relevantes, TypeScript, lint selecionado, build/162 páginas; cenários novos de modal/relógio/recuperação, 46 verificações de revisão e 18 de navegação existentes. Candidata/domínio: health/SHA, 20 assets, páginas, APIs 401 e Inngest autenticado/71 funções.
- UI real do Ivan às 15h18: contador 0/250, previsão 18:45:37, modal central no desktop/390 px; prévia Lista 02 com 206 elegíveis/26 excluídos. Nenhum rascunho real criado, envio, reenvio ou cobrança de teste. Retomada após liberação da Meta ainda não observada com campanha real nesta etapa.

[Detalhes e limites](meta-capacidade-recuperacao-2026-12-10.md).

## 10/12/2026 — Indicador compacto do limite e contagem regressiva

Release `dee8335bb6e85ef585836228b037b733f3f76cf3` ativa em a/3130 às 14h25; b/3131 mantém `ea61f76f120e3b959d35f99fb25e3b0970e98726`. Inclui a publicação paralela da loja sem alteração. Banner substituído por relógio disponível/teto ao lado de Nova campanha; detalhes por hover, foco ou toque, com Escape/Fechar, responsivo. Motivos técnicos em seção expansível.

- Explica janela móvel de 24h e ausência de reset à meia-noite. Próxima redução estimada do uso vem de `nextObservedReleaseAt` da RPC existente, sem migration. Contador roda no navegador somente com detalhe aberto, sem chamadas adicionais. Ao vencer, aguarda atualização normal; não altera disponibilidade nem garante liberação.
- Verificado: TypeScript, lint selecionado, três testes de capacidade/banco/agrupamento, cenários de mouse/teclado/toque, horário vencido/ausente e celular; build completo. Candidata/domínio: versão, páginas, 20 assets, endpoints privados 401 e Inngest autenticado/71 funções.
- UI real via acesso administrativo do Ivan às 14h27: 0/250 discreto, duas campanhas, explicação e relógio para 18:45:37 de 10/12 (horário local; redução estimada, não reset total). Sem mensagem enviada, reenvio ou cobrança de teste.

Detalhes: [Campanhas e diagnóstico](meta-campanhas-painel-2026-12-10.md).

## 10/12/2026 — Limite compartilhado da conta no topo de Campanhas

Release `f014e53a545c3a4bca46c5c51946817d49706972` ativa no slot a/3130 às 13h24; b/3131 preserva `a0bf794c6a130c3f0034757450411fc02f528493` para rollback. Agrupamento pelo BUSINESS da Meta, incluindo múltiplas WABAs do mesmo portfólio, sem multiplicar limite por número. Quadro mostra teto oficial, utilização, pendentes, disponibilidade, qualidade e motivos/códigos de restrição.

- UI autenticada do Ivan conferida às 13h25: teto 250, utilizado ≥250/limite atingido, 1 pendente, disponível 0; qualidade elevada e códigos 141012/141015 (capacidade atingida), 141010 (verificação comercial pendente). Duas campanhas preservadas e consulta adaptativa de 5 min.
- Meta fornece teto/diagnóstico, não contador exato de saldo global. Fora de bloqueio confirmado, saldo explicitamente estimado com destinatários únicos, entregas e pendências em janela móvel de 24h. Envios externos e recibos atrasados podem divergir. Sem reset à meia-noite, horário garantido de liberação ou autorização de envio por estimativa.
- Migration 0276 aplicada e registrada após ensaio transacional; RPC restrita a service_role, filtrada por organização/números. Backup `/opt/connectyhub/app/backups/meta-number-health-20261210/schema-before-capacity.sql`. Serviço real observou 252 destinatários e 1 pendente; esse total local não é apresentado como contador oficial exato da Meta.
- Doze testes relevantes, TypeScript, lint selecionado e build passaram. Conferência visual desktop/celular, inclusive 250−10=240 e bloqueio. Candidata/domínio: saúde e versão, páginas, 20 assets, endpoints privados 401 e Inngest autenticado/71 funções.
- Diagnóstico usa cache de 10 min; consumo acompanha a cadência adaptativa existente. Nenhum timer novo, mensagem enviada, reenvio, compra ou cobrança de teste.

Detalhes: [Campanhas e diagnóstico](meta-campanhas-painel-2026-12-10.md).

## 10/12/2026 — Campanhas compactas, atualização adaptativa e diagnóstico Meta

Release final `a0bf794c6a130c3f0034757450411fc02f528493` ativa em b/3131 às 12h25; a/3130 mantém `52c8232906dcd9327d8c6a3a7795a8f3e1ad22f5` para rollback. Inclui a base publicada `87e7885704f4ee716a5bc52cf966e5025aa70983`. Branch `codex/meta-number-health-20261210`; main e outras worktrees preservadas. Candidata e domínio passaram nas verificações após a correção de `received`; UI real confirmou 1.544 mensagens recebidas no período de 7 dias, duas campanhas e atualização de 5 min.

- Campanhas: grade de até quatro cartões por linha, seis indicadores e ações preservados; busca no histórico por nome/modelo, situação, páginas de 12 via RPC privada. Relatórios mantém o limite anterior de 50 explicitado.
- Polling: 5 s durante envio; 1 min nos primeiros 15 min após terminar, 5 min até 24 h da última alteração e depois manual. Ocultar a aba interrompe a consulta; erros têm espera progressiva. Webhooks continuam recebendo status independentemente. Atualização geral de 30 s restrita a conversas.
- Meus números: qualidade, limite oficial, condição de envio, perfil, estatísticas e links; leituras com cache privado por organização/número/credencial de 10 min, sem polling. Histórico de qualidade, regras/editoração e chamadas ainda no WhatsApp Manager.
- Recibo assíncrono novo 131048 pausa a campanha correspondente e desabilita retomada automática; pendentes preservados, mensagem em voo pode terminar. Nenhum reenvio de falhas.
- Migrations 0273–0275 aplicadas/registradas após ensaio transacional. Backup `/opt/connectyhub/app/backups/meta-number-health-20261210/schema-before.sql`; permissões RPC/cache negadas a authenticated/anon; campanhas existentes preservadas.
- Diagnóstico Lista 02: 232 falhas = 206 de código 131048, 15 de 131049, 6 de 131026, 4 de 130472 e 1 síncrona 100 (próprio remetente). 231 recibos reais do provedor. O comportamento anterior continuava após erros assíncronos. Graph real confirmou qualidade GREEN, limite TIER_250, envio BLOCKED, 141012/141015 (capacidade atingida), 141010 (verificação pendente). Qualidade elevada não exclui bloqueio por limite.
- Verificado: 34 testes relevantes, TypeScript, lint selecionado, build; 46 verificações existentes de revisão e 18 de busca/polling com 150 campanhas; layout desktop/celular. Candidata/domínio: páginas, 20 assets, endpoints privados 401 e Inngest autenticado/71 funções. UI autenticada: duas campanhas, pesquisa Lista 02 retorna uma, filtro concluídas retorna duas, atualização 5 min, limite e restrições reais visíveis.
- Estatísticas: custo omitido pela Graph; solicitação explícita COST retornou 10/2388184 e orientação de cobrança via parceiro. Campo indisponível fica “Não informado”, sem custo estimado inventado. Nenhuma mensagem enviada, campanha retomada ou cobrança efetuada para testar.

Detalhes e limites: [Campanhas e diagnóstico](meta-campanhas-painel-2026-12-10.md).

## 10/12/2026 — Rotas de catálogo na API da ConnectyHub

Release `3a3d1b53` (sobre `8923e062`), ativa no slot a em 10/12/2026 (`/api/health` confirmado; slot b mantém `8923e062` para rollback). Novas rotas nativas: `GET/POST /api/v1/catalog/products`, `GET/PATCH/DELETE /api/v1/catalog/products/{id}`, `POST /api/v1/catalog/products/{id}/visibility`, `GET/POST /api/v1/catalog/collections`, `PATCH/DELETE /api/v1/catalog/collections/{id}`. Leitura exige `instances:read`; alteração, `instances:write`. Preços em reais; edição parcial mantém campos e fotos atuais; edição de coleção devolve o id novo (`previousId` = enviado) e recusa esvaziar (409 `collection_would_be_empty`); erros do WhatsApp traduzidos (`catalog_not_enabled` para 2498052, `collection_id_outdated` para 2498055). OpenAPI regenerado (186 endpoints; 23 caminhos nativos). O proxy `/provider/business/catalog/*` continua disponível.

Verificado: TypeScript, ESLint, testes das formas (preço, mescla, coleção, erros) e da documentação; candidata e domínio respondem 401 sem chave ou com chave inválida, `/docs/api/openapi.json` lista as rotas, sem erros no log. As respostas da UAZAPI usadas são as mesmas do ensaio no número interno. **Pendente:** chamada real com chave de API (nenhuma chave foi criada para teste).

## 10/12/2026 — Catálogo do painel enviado ao WhatsApp Business

Release `8923e062` (sobre `f93761f5`), branch `claude/meta-chat-fidelity-20261209`, ativa no slot b em 10/12/2026 (`/api/health` confirmado; slot a mantém `f93761f5` para rollback). Candidata testada antes: páginas 200/307, catálogo e mídia 401 sem sessão, sem erros no log. Exportar do painel cria/atualiza o produto no catálogo do WhatsApp (nome, descrição, preço em milésimos, promoção, link, `retailer_id` = id do item, oculto se inativo; foto do WhatsApp mantida quando a foto não mudou); categoria vira coleção; botão "Remover do WhatsApp" apaga só lá; falhas por produto aparecem no aviso e ficam em `whatsapp_catalog_last_error`. Importar mapeia coleção → categoria existente.

- Ensaio na UAZAPI no número interno (5511910188233) depois que o titular criou o catálogo no app (antes, os três números respondiam erro 2498052 = sem catálogo): criar, ler, editar, coleção criar/adicionar/remover/apagar e apagar produto funcionaram; produtos e coleções de teste apagados (fica só o "carro" do titular).
- Regras do WhatsApp descobertas no ensaio: **cada edição de coleção devolve um id novo** (o antigo responde 2498055) e **coleção não pode ficar vazia** (2498053). O código lê a posição dos produtos no catálogo ao vivo, faz inclusões antes de remoções, segue o id novo e apaga a coleção que ficaria vazia.
- Ivan e Pizzaria seguem sem catálogo (2498052); a exportação neles falha com aviso até criarem o catálogo no app.
- **Status dos leads:** `status_posts` passou a chegar (3 Status de leads do Ivan às 12h41–12h46 UTC em `whatsapp_lead_statuses`); nenhuma ação, porque as chaves seguem desligadas. Só Status de quem é lead são registrados.
- **Pendente:** rotas próprias de catálogo na API da ConnectyHub (hoje o proxy já expõe `/business/catalog/*`); exportação real pelo painel com sessão do titular.

## 10/12/2026 (madrugada) — Saída por botão de modelo, Status dos leads e carrossel no Atendimento

Release `1efc4103` (sobre `22830b3e`), branch `claude/meta-chat-fidelity-20261209`, ativa no slot b em 10/12/2026 (`/api/health` confirmado); slot a mantém `22830b3e` para rollback. Candidata testada antes de ativar: páginas 200/307, mídia de modelo e Status 401 sem sessão, sem erros no log. **Pendente:** conferir na tela o carrossel do Atendimento com sessão do titular.

- **Correção de consentimento:** a resposta rápida "Sair da lista" de modelo oficial em número com coexistência chegava pela UAZAPI como `TemplateButtonReplyMessage` (`selectedID` "cartao_N:Sair da lista") e não registrava a saída no lead do Atendimento (o contato Meta já ficava `opted_out`). 11 leads do Ivan Montibeller (09–10/12) foram marcados com `opt_out_lead_contact` (cópia anterior em `/opt/connectyhub/app/backups/optout-template-button-20261210/leads-before.csv`); nenhum recebeu mensagem automática depois do pedido, só conversa humana. O código agora trata essa resposta como saída e mostra o botão e o cartão escolhidos ("Quero conhecer · cartão 3 (…)") para equipe e agente.
- **Status dos leads:** chaves "Ver os Status", "Reagir com emoji" e "Comentar" por número na rotina de postagem e no Follow-up inteligente (mesmos campos de `whatsapp_traffic_routines`). A ação passou a depender só dessas chaves (desligar tudo: `LEAD_STATUS_INTERACTION=false`); nenhuma rotina tem as chaves ligadas. Webhooks UAZAPI de ConnectyHub Interno, Ivan Montibeller e Pizzaria Macedo&Dias receberam `status_posts` (antes: 12 eventos, mesmos URL e filtros). Instâncias da Vision (clientes da API) não foram alteradas. **Pendente:** confirmar a chegada do primeiro `status_posts` e o registro em `whatsapp_lead_statuses` (0 linhas até 03h UTC de 10/12) antes de ligar para clientes.
- **Atendimento:** modelos e carrosséis aparecem como no WhatsApp (cabeçalho, texto, rodapé, botões, cartões deslizáveis com miniatura); imagem em tamanho cheio decifrada da CDN do WhatsApp (`?part=card:N`, MAC conferido, só `*.whatsapp.net`); nomes dos botões vêm do envio oficial correspondente quando o WhatsApp os omite.
- **Causa encontrada:** o filtro de cartão (`sanitizePaymentAuditPayload`) apagava sequências numéricas dos links de mídia do WhatsApp ao gravar a mensagem; mensagens antigas de modelo ficam só com a miniatura. Links `*.whatsapp.net/v/…` e caminhos `/v/t…` agora são preservados.
- Decisão registrada: no painel e nos agentes, disparo em massa só pela API oficial (nada de campanhas pela UAZAPI); na API pública, `/sender/*` continua liberado, sob responsabilidade do cliente. O painel já cumpre: `/api/whatsapp/uazapi` exige chave interna em produção e o painel só lista pastas de campanhas.

Verificado: TypeScript, ESLint, testes de opt-out, Status, rotinas, Atendimento e decifragem (2 falhas antigas em `attendance-history` e `attendance-reply-signal` também falham sem as mudanças).

## 09/12/2026 (noite) — API pública na UAZAPI 3.1.2 e rotação de token bloqueada

Release **`22830b3ea90c6f95bebc65b255f36d53d1c008c7`** ativa em **a/3130**, confirmada no domínio; fallback **`dfa6d0e6bcf4914f569612386da2e2cb019820ab`** em b/3131. Mesma branch `claude/meta-chat-fidelity-20261209`. Sem migration ou configuração.

Spec UAZAPI do repositório atualizada de 2.1.1 para **3.1.2** (fornecida pelo titular); spec pública regenerada: 176 endpoints, cobertura 150/141 no proxy/9 bloqueados/0 lacunas. Proxy é lista de bloqueio: `POST /instance/token/rotate` estava acessível a clientes e desligaria a instância da ConnectyHub; bloqueado com `GET /status`. Proxy aceita PATCH (respostas rápidas e coleções). Evento `blocks` (inexistente na 3.1.2) substituído por `status_posts`, entregue só a endpoints que o nomeiam; instâncias do painel passam a assinar `status_posts` quando o webhook for configurado.

Verificado: TypeScript, ESLint, 250 testes de API/gateway/webhooks + teste de caminhos do proxy; candidata e domínio servem `/docs/api/openapi.json` com UAZAPI 3.1.2, `status_posts` e `quick-replies`, sem `instance/token/rotate`; PATCH no proxy responde 401 sem chave (antes 405). **Pendente:** reconfigurar webhooks das instâncias existentes; implementar os serviços do plano em blocos. [Plano de serviços](uazapi-spec-3.1.2-lacunas-2026-12-09.md).

## 09/12/2026 (noite) — Chat Meta oficial mostra mensagens como entregues no WhatsApp

Release **`dfa6d0e6bcf4914f569612386da2e2cb019820ab`** ativa em **b/3131**, confirmada no domínio; fallback **`42562a0ece5dfa741b4bda7589a2a9ca90ffe247`** em a/3130. Branch `claude/meta-chat-fidelity-20261209`, checkout `C:/Users/conne/Documents/ConnectyHub-chat-fidelity`, derivado de e9dc090d (produção anterior + documentos). Sem migration, configuração ou função Inngest nova.

Pedido do titular após teste com o número do Ivan (final 4838): o carrossel aparecia como "Cobertura Bombinhas" repetido e áudios só como download. Agora o balão do Chat Meta desenha modelo com imagem de cabeçalho, corpo com formatação WhatsApp, rodapé e botões; carrossel como cartões deslizáveis com imagem, texto e botões; áudio, imagem e vídeo tocam no chat (tipos passivos permitidos, `inline` com CSP sandbox e nosniff; demais seguem como anexo). Envios novos gravam `templateRender` (corpo e imagens locais); mensagens antigas são ligadas às imagens guardadas pelo `media_id` usado no envio. Ecos do app WhatsApp Business passam a guardar a mídia. Atendimento (UAZAPI) recebeu apenas a formatação WhatsApp; o carrossel não chega estruturado por esse canal.

Verificado: TypeScript, ESLint, 168 testes Meta (única falha `retry_after` pré-existente e dependente do horário), 4 testes novos, prévia local com a mensagem reconstruída, candidata/público (health, páginas, APIs 401 sem sessão). **Pendente:** conferência logada da conversa da Vilma em produção (a leitura do banco foi negada nesta sessão, então a ligação das imagens antigas não foi confirmada no registro real) e exibição do carrossel no Atendimento, que depende de amostra do payload UAZAPI. Primeira tentativa de build falhou por queda de rede no Docker Hub; a segunda passou.

## 09/12/2026 — Retomada automática de campanhas publicada e observada

Release **`42562a0ece5dfa741b4bda7589a2a9ca90ffe247`** ativa em **a/3130**, confirmada no domínio; fallback **`2af3fb0fccb68441f4a0edbb1c47230c4c03af85`** em b/3131. Migration **0271** ensaiada, aplicada e registrada; backup privado `/opt/connectyhub/app/backups/meta-auto-resume-20261209T2234Z`.

Limite 80008 e atualização de modelos pendente, comprovadamente antes da reserva de mensagem, geram espera progressiva e retomada pelo servidor. Painel apresenta motivo, contagem local e **Pausar retomada**. Cron retoma somente campanhas elegíveis, sem alterar destinatários; pausa manual e cancelamento desarmam. Falhas de cobrança, desconexão, alteração do modelo e resultado incerto não são repetidos automaticamente. Consultas do contador continuam no banco local.

Campanha do Ivan habilitada conforme pedido: hash dos 250 destinatários preservado, **97 pendentes/153 processados**, incluindo cinco falhas individuais não reenfileiradas. Primeiro ciclo automático real registrado às **19:49:01 Brasília**; Meta ainda respondeu **80008**, provocando reagendamento automático para **19:59:01**. Conferência às **19:50:39** manteve os mesmos totais. Retomada e reagendamento reais verificados; desbloqueio da Meta e conclusão das entregas continuam pendentes.

22 testes selecionados, 46 verificações de interface, TypeScript, ESLint, build/162 páginas e smokes candidata/público passaram. Bundle servido, Inngest assinado/71 funções e contador autenticado conferidos. [Detalhes e limites](meta-campaign-auto-resume-2026-12-09.md).

## 09/12/2026 — Consultas Meta reduzidas e pausa explicada no painel

Release **`2af3fb0fccb68441f4a0edbb1c47230c4c03af85`** ativa em **b/3131**, SHA público confirmado; fallback **`ac2a7cdc1fe7699e1be6124e45bf549bae0b1066`** em a/3130. Migration **0270** ensaiada, aplicada e registrada; backup privado `/opt/connectyhub/app/backups/meta-cache-20261209T2220Z`.

Cache privado de modelos por organização/WABA/credencial por dois minutos, atualização concorrente coordenada, invalidação por criação/webhook e espera compartilhada para limite Meta 80008. Não usa aprovação vencida. Contadores continuam consultando o banco local. Pausas têm motivo/código/horário e próxima tentativa no painel; confirmação respeita a espera. Erro de consulta antes da reserva mantém contato pendente.

Recuperação autorizada de um contato comprovadamente não enviado: **97 pendentes**, **153 tentativas anteriores preservadas**, campanha **pausada**. Conferidos hashes dos outros 249 registros e de todas as chaves; uma auditoria, zero destinatários em processamento. Cinco falhas individuais não foram reenfileiradas. A consulta real ainda recebeu limite e informou espera até **19:47:50 Brasília em 09/12**; prazo associado à campanha e visível na revisão. Desbloqueio depende da Meta; nenhum envio ou retomada foi executado nesta tarefa.

Testes de cache, SQL, worker e regressões passaram, além de 39 verificações de UI, TypeScript, ESLint e build/162 páginas. Smokes candidata/público conferiram biblioteca, interações, listas, proteção de acesso, vinte assets e Inngest autenticado/71 funções. CUA autenticado confirmou motivo, 97 pendentes, próxima tentativa e confirmação desmarcada. [Detalhes e limites](meta-campaign-rate-limit-2026-12-09.md).

## 09/12/2026 — Revisão em modal e acompanhamento das campanhas publicados

Release **`ac2a7cdc1fe7699e1be6124e45bf549bae0b1066`** ativa em **a/3130**, com SHA confirmado no HTTPS público; fallback **`1e2c09f1b3c44689229bfde34ac90554b7084d84`** em b/3131. Base preserva as listas de contatos já publicadas e demais mudanças da release anterior. Sem migration.

Rascunhos mostram **Aguardando confirmação** e ação azul **Revisar e enviar**. Revisão em modal responsivo com resumo, prévia e confirmação fixa; corrigida a coluna vazia causada pelo aviso de personalização fora do agrupamento da prévia. Preparação e confirmação exibem espera, bloqueiam repetição e mostram erro. Ao confirmar, abre acompanhamento com contadores persistidos, barra de processados e consulta a cada cinco segundos na aba visível. Aceitas, entregues, lidas, falhas e resultados inconclusivos ficam distintos; falha de leitura preserva últimos dados e sinaliza atraso. Fechar o acompanhamento não altera a campanha.

Validação: 36 verificações novas de UI, 17 de agendamento, 11 de personalização, 19 testes selecionados, ESLint, TypeScript e build de produção aprovados. Smokes candidata/público passaram para páginas, APIs protegidas, biblioteca, listas, interações, vinte assets e Inngest autenticado/71 funções. Novo bundle confirmado no domínio. CUA autenticado abriu a revisão da campanha existente com 250 contatos e oito imagens, mantendo confirmação desmarcada e envio desabilitado. **Não houve disparo real de teste**; a evolução de entregas foi validada com servidor simulado e depende do envio confirmado pelo titular para observação real. [Detalhes e evidências](meta-campaign-review-live-2026-12-09.md).

## 09/12/2026 — Consultas centralizadas em Planos e catálogo unificado publicados

Release **`d9268bf3df3ae948c945f03b6f9a6828cae095f8`** ativa em **b/3131**, SHA e HTTPS público conferidos. Fallback **`c4b16c89745e70fc681567c408782dae33ee5803`** em a/3130, preservando a personalização de campanhas Meta. Migration **0267** ensaiada com rollback, aplicada e registrada; backup privado `/opt/connectyhub/app/backups/catalog-20261209T192009Z`.

**Admin → Planos → Consultas e Pesquisa** reúne Fornecedores e serviços, Pacotes de créditos e Consumo e custos. Catálogo de **661 itens** (648 APIBrasil + 13 anteriores, sem duplicar conectores). Editor individual permite custo contratado, operação, venda em reais e margem-alvo; calcula créditos e contribuição estimada e oferece uso interno com sandbox. Gravação transacional, auditada e com controle de edição concorrente. Travas fixas de 50% de tarifa/fornecedor substituídas por sugestão; orçamento, disponibilidade, proteção de pacotes e divergência de custo preservados. `/admin/consultas` redireciona para a operação em Planos; menu antigo removido.

Cliente recebe catálogo único com busca, grupos, categoria, disponibilidade, descrição e créditos, sem campos de fornecedor, custo ou documentação externa. DTO público usa lista explícita de campos; códigos técnicos legados ficam por compatibilidade. Uso interno administrativo não debita carteira de cliente nem aparece no histórico ou resultado da API do cliente. **Inventário não é conector**: 17 serviços mapeados, nove disponíveis e oito pagos inativos; 644 itens APIBrasil ainda sem conector. Precificação de inventário não ativa serviço.

Validação: 63 testes selecionados, incluindo regressão Meta, passaram; 23 testes de catálogo/lançamento repetidos após a proteção final de histórico. ESLint e TypeScript locais, build Docker/Next completo (162 páginas), smokes candidata e público aprovados: 661 itens, 17 serviços, 20 assets, cinco OpenAPI, rotas privadas protegidas e 71 funções Inngest assinadas. UI isolada desktop/móvel verificou preço/conversão/filtros. CUA autenticado de produção confirmou fornecedores, editor e operação; catálogo público compartilhado conferido. A sessão administrativa redireciona `/dashboard/consultas` para admin, portanto a tela completa de cliente foi validada na prévia isolada e pela projeção da API, não por impersonação em produção.

Saldo existente **1.000**, reserva **zero**, preços e habilitações anteriores preservados. Nenhuma consulta externa, compra, recarga, mensagem ou alteração comercial de teste em produção. SerpApi mantém política anterior habilitada/custo zero; demais pagos continuam desligados. Revisão editorial residual: textos legados da página comercial (destaque SerpApi e nomes em pacotes) ainda citam fontes; o novo catálogo e o painel do cliente usam a projeção sem fornecedores. [Detalhes da implementação](consultas-catalogo-unificado-2026-12-09.md).

## 09/12/2026 — Personalização por nome nas campanhas oficiais publicada

Release **`c4b16c89745e70fc681567c408782dae33ee5803`** ativa em **a/3130**, confirmada no HTTPS público; fallback **`36c3bac465da9864b10fbfc7e595dd8c64a93016`** em b/3131. Cada destinatário recebe o nome associado ao seu telefone na lista quando a variável usa **Nome de cada contato da lista**. Saudações como `Olá, {{1}}!` já selecionam essa opção; outros campos permitem escolher nome ou texto fixo. Prévia por destinatário e alternativa explícita para contatos sem nome. Preparação bloqueada quando falta nome e não há alternativa; campanhas antigas não são convertidas silenciosamente.

Sem migration: tipos de parâmetros/nome, função de criação e retorno completo da reserva foram conferidos no banco da VPS. Quarenta testes, ESLint, TypeScript, onze verificações de personalização e dezessete de agendamento na interface isolada passaram; revisão visual desktop/móvel e build de produção/160 páginas aprovados. Smokes da candidata e domínio confirmaram páginas, 20 assets, APIs protegidas e Inngest autenticado/71 funções. Bundle público com a nova opção respondeu HTTP 200. Nenhuma campanha real criada ou iniciada, nem mensagem enviada para teste; entrega real pela Meta permanece dependente do disparo confirmado pelo titular. [Detalhes e orientação para campanhas antigas](meta-campaign-personalization-2026-12-09.md).

## 09/12/2026 — APIBrasil: portfólio e quatro conectores publicados

Release **`36c3bac465da9864b10fbfc7e595dd8c64a93016`** ativa em **b/3131**, SHA e HTTPS público conferidos. Fallback **`1abbaa313e2cdb6c6a5e8e863afb7420afe7f6bb`** preservado em a/3130. Migration **0266** ensaiada com rollback, aplicada e registrada atomicamente; backup privado `/opt/connectyhub/app/backups/apibrasil-20261209T043200Z`.

Portfólio de **648 produtos / 18 categorias** visível no administrativo, painel, página comercial e documentação. Quatro conectores preparados: FIPE/placa, CEP/IBGE, cadastro CNPJ e comparação cadastral autorizada, com políticas, tarifas, carteira e agentes existentes. **Os outros 644 produtos são inventário, ainda sem implementação executável.** Três pacotes em rascunho, visíveis como ofertas em preparação: R$49/4.900, R$199/19.900 e R$499/49.900 créditos. Proteções de margem rejeitam tarifas/pacotes abaixo dos pisos de lançamento e pausam serviços quando o custo confirmado supera o estimado.

Cofre APIBrasil publicado; CUA autenticado confirmou campo Bearer Token vazio e deixou a tela aberta nele. `tools/list` confirmado pelo código novo e pelo botão administrativo em produção: **23 ferramentas**, sem consulta paga. Cadastro PJ e saldo são requisitos por serviço; painel APIBrasil observado com **R$0,00** e aviso de cadastro PJ para diversos produtos. Nenhuma credencial, cartão, recarga, compra, mensagem ou consulta pessoal foi cadastrada/executada nesta rodada.

Flag `INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED=true` permite ao administrador configurar/habilitar individualmente os fornecedores; **todas as quatro políticas APIBrasil continuam desabilitadas, sem homologação nem orçamento, e os outros fornecedores pagos permanecem desligados**. Flags comerciais/free/external anteriores preservadas. Não existe bloqueio adicional por uma suposta licença de revenda. Saldo existente 1.000, reserva zero, permissões e compras anteriores preservados.

Verificação: testes de adaptadores, autorização administrativa, banco/cobrança, margem, custos divergentes e regressões de consultas aprovados; TypeScript e ESLint passaram. Build Docker/Next completo, 160 páginas. Smokes candidata e público: 17 serviços documentados (9 disponíveis/8 pagos inativos), portfólio 648/4 conectores, três prévias de pacotes, 20 assets, cinco OpenAPI, autenticação privada e 71 funções Inngest assinadas. Caddy validado e IndexNow aceito. CUA confirmou pacotes, catálogo, cofre e MCP. **Não houve homologação real dos quatro retornos pagos; próxima etapa depende de token, conta habilitada, saldo e conferência por serviço.** [Escopo, tarifas, hipóteses e limites](apibrasil-integracao-2026-12-09.md).

## 08/12/2026 — Expansão de consultas pagas publicada, fornecedores bloqueados

Release **`1abbaa313e2cdb6c6a5e8e863afb7420afe7f6bb`** ativa em **a/3130**, HTTPS público verificado; fallback **`7ff2cc39c4c4de7405317e787f429be0649104f0`** em b/3131. Migration **0265** ensaiada com rollback, aplicada e registrada; backup privado `/opt/connectyhub/app/backups/intelligence-paid-20261209T021817Z`.

Catálogo contém 13 serviços: nove anteriores disponíveis e quatro pagos preparados, desativados. Twilio Lookup: operadora/tipo e comparação de identidade fornecida pelo titular; ZeroBounce: entregabilidade de e-mail; Serpro CPF v3: situação cadastral e comparação do nome informado. Não há descoberta de dados privados pelo telefone, patrimônio ou score financeiro. Admin → Planos → Consultas e Pesquisa → Serviços pagos mostra fontes, requisitos e tarifas propostas; cofre da Sala de Manutenção inclui os três fornecedores na área de Consultas. Documentação, API, painel, página comercial e agentes reconhecem o catálogo e bloqueiam serviços indisponíveis. Planos ativos não podem incluir os novos serviços sem configuração e disponibilidade; rascunhos podem selecioná-los.

Custos externos novos permanecem desconhecidos, fornecedores desabilitados e ativação global paga false. Flags comerciais/free/external existentes preservadas; BigDataCorp continua desligada. Nenhum contrato, compra, crédito, mensagem ou chamada paga realizada. Saldo de consulta existente de 1.000, reserva zero e nove permissões preservados; nenhum pacote ativo recebeu serviços novos. Concessão manual/compra legada permanece limitada aos nove serviços anteriores; pacote com seleção explícita pode acrescentar permissões após habilitação.

Verificação: 171 testes selecionados (170 na bateria mais um bloqueio adicional pela API), suíte adicional de manutenção/Google com 14 testes, TypeScript, ESLint, builds Docker/Next e smokes candidata/público aprovados. Smokes conferiram 13 serviços, cinco OpenAPI, 20 assets, autenticação privada e 71 funções Inngest assinadas. CUA autenticado confirmou cartões e campos de credenciais na primeira publicação; revisão visual final do filtro corrigido ficou pendente por perda de conexão do navegador. O filtro tem mapeamento testado e código publicado. Homologação real dos novos fornecedores continua pendente. [Detalhes, fontes e limites](consultas-pagas-2026-12-08.md).

## Planos de Consultas e Pesquisa — publicado em 08/12/2026

Release **`4fbe740db7178de5ce8e9162992d5ed4edc15161`** ativa em **a/3130**, HTTPS público e CUA administrativo verificados. Inclui a base 99663dbe, preservada no slot b/3131 para retorno. Migrations **0263/0264** aplicadas e registradas, com backup privado em `/opt/connectyhub/app/backups/intelligence-plans-20261209T010939Z` e ensaio transacional de 0263.

**Admin → Planos → Consultas e Pesquisa** permite criar/editar pacotes, preço, créditos, modalidade, situação e serviços selecionados; **Custos e tarifas** exibe custos externos, custo operacional informado, sugestão por margem-alvo e pacotes associados. Site, contratação, painel, API, agentes e lotes usam configuração persistida. Compras guardam os serviços e condições aceitos; permissões são cumulativas, e descontos de assinaturas são limitados aos serviços e período pagos. Concessões manuais e compras legadas preservadas. Valores dos quatro pacotes e saldo existente de 1.000 créditos inalterados.

Verificação: 160 testes em 23 suítes, TypeScript, ESLint e build Docker/Next aprovados; candidata/público com nove tarifas dinâmicas sem custos internos expostos; cinco OpenAPI; Inngest assinado 71 funções. UI local desktop/móvel e admin autenticado de produção conferidos. Flags de venda/free/external preservadas habilitadas; ativação de fornecedor pago continua proibida, BigDataCorp desligada. Nenhum pagamento, compra, crédito, mensagem ou consumo externo real disparado na tarefa. Custos operacionais ainda precisam ser preenchidos pelo titular para estimativas completas. [Detalhes e limites](planos-consultas-2026-12-08.md).


## 08/12/2026 — Avisos de Créditos de Consulta publicados

Release **`e0c9448cd493f173d2a65ec147fa84d085c77489`** ativa em **b/3131**, confirmada por HTTPS público; slot anterior a/3130 preserva `aa486e239150ef141efe8866b5e7bfaa29ac4ed6`. Migration **0262** ensaiada com rollback, aplicada e registrada; trigger ativo e execução direta negada a anon/authenticated. Backup privado: `/opt/connectyhub/app/backups/intelligence-notices-20261208T204358Z`.

Concessão manual agora deixa intenção de WhatsApp na mesma transação do crédito. Compra aprovada usa a mesma chave de notificação de checkout/webhook/conciliação, com conferência do lançamento de consulta antes de anunciar liberação. Mensagem específica informa quantidade, saldo de consulta após a liberação e separação de IA. Reutiliza remetente, preferências/opt-out, fila e proteção de entrega incerta existentes; processamento periódico a cada cinco minutos. [Regras e rollback compatível](lancamento-consultas-2026-12-08.md).

**70 testes selecionados passaram**, incluindo SQL transacional, rollback da concessão se a intenção não puder ser gravada, compra repetida, outbox, preferências e voz. TypeScript, ESLint sem erros (warning preexistente de `addMonths`) e build/160 páginas passaram. Smokes candidata/público: páginas, documentação, cinco OpenAPI, 20 assets, API/admin protegidos, nove serviços e Inngest assinado/71 funções. Caddy validado e IndexNow aceito. Flags comerciais e de fornecedores preservadas; nenhuma compra ou pagamento real iniciado.

A concessão real relatada pelo titular foi localizada, com 1.000 Créditos de Consulta e ausência de aviso. Recuperada somente a intenção dessa concessão. O ciclo automático enviou às **21:00:13 UTC / 18:00:13 Brasília**, em uma tentativa: evento `sent`, identificador do provedor presente, `delivery_uncertain=false`, remetente da plataforma e botões. Registro de saída confirmou HTTP 200, vínculo ao lead/conversa, mensagem arquivada e link de Consultas preservado. Fila consumida; apenas uma concessão permanece no ledger, saldo de consulta 1.000 e saldo de IA inalterado. Evidência confirma aceitação/envio pelo provedor, não leitura no aparelho. Compra real Asaas continua sem homologação nesta entrega.

## 08/12/2026 — Navegação pública das APIs publicada

Release **`aa486e239150ef141efe8866b5e7bfaa29ac4ed6`** ativa em **a/3130**, confirmada pelo health HTTPS público; fallback **`27ff5d052ceaebd9e2e56ccfd314fd4026b73618`** saudável em b/3131.

Seletor horizontal compartilhado acima da referência, com cinco APIs sempre disponíveis e ícones SVG relacionados ao produto. Índices laterais separados por API, tópicos de Meta/Voz/Consultas com âncoras próprias, links diretos e histórico preservados. Guia dedicado de Consultas recebe o mesmo seletor. Espaçamento das âncoras corrigido para não esconder títulos sob a barra fixa.

Doze testes existentes, TypeScript, ESLint dos arquivos alterados e build de produção/160 páginas passaram. Smokes da candidata e domínio passaram: páginas e guias, cinco OpenAPI válidos, 20 assets, rotas privadas protegidas, nove serviços disponíveis e Inngest assinado/71 funções. Caddy validado e IndexNow aceito. CUA local em desktop e celular conferiu troca direta, busca/endpoint WhatsApp, tópicos, recarga e histórico; CUA em produção confirmou as cinco APIs e o título de Consultas abaixo da barra fixa após a publicação final (margem de 176px).

Sem migration ou alteração de execução, cobrança e fornecedores. Nenhuma consulta real, compra, envio de mensagem ou alteração de agente realizada nesta entrega.

## 08/12/2026 — Saldos no topo e concessão administrativa publicados

Release **`0a75654c5cb1fc6a0c97dcf9e7987aa7df8a62b7`** ativa em **a/3130**, confirmada pelo health HTTPS público; fallback **`019bc1df1bb6aad1f47d7b6b27cfa305da400fd1`** saudável em b/3131. Separados os indicadores de Créditos de IA e Créditos de Consulta no cabeçalho cliente. Controle administrativo inclui concessão de consultas com quantidade/motivo e botão azul. Instruções de habilitação adicionadas à Qualificação do agente.

Migration **0261** ensaiada com rollback, aplicada e registrada; concessão atômica/idempotente/auditada, sem alterar IA, assinatura, plano ou agentes. Permissões reais conferidas: execução negada a anon/authenticated, permitida a service_role, com administrador validado na RPC. Backup privado em `/opt/connectyhub/app/backups/intelligence-credits-20261208T184807Z`. Nenhum crédito enviado a cliente.

**29 testes selecionados passaram**, incluindo SQL real em PGlite, duplicação/conflito, isolamento da carteira de IA, preservação de suspensão/tier, rollback por falha de auditoria e autenticação/origem da rota. TypeScript, ESLint dos alterados e build/160 páginas passaram. Smokes da candidata e do domínio passaram: 20 assets, páginas/docs/OpenAPI, nove serviços, Inngest assinado/71 funções, GET/POST da nova rota administrativa sem autenticação retornando 401; rota temporária de revisão retorna 404. Caddy validado e IndexNow aceito. Flags comerciais e políticas de fornecedor preservadas.

CUA autenticado confirmou controle do Ivan com saldo de consultas zero, opção de concessão e botão azul; cabeçalho cliente com os dois saldos e catálogo de nove serviços carregado em Agentes → Qualificação → Verificações automáticas. Conferência cliente usou o acesso assistido administrativo normal e retornou ao Admin OS ao terminar. Nenhuma concessão real, consulta, compra ou alteração de agente foi executada. Envio pelo formulário exercitado apenas em prévia local com dados fictícios; execução financeira validada nos testes SQL, sem crédito real de homologação.

## 08/12/2026 — Consultas e Pesquisa: lançamento comercial publicado

Release **`019bc1df1bb6aad1f47d7b6b27cfa305da400fd1`** ativa em **b/3131**, confirmada pelo health HTTPS público. Fallback a/3130 preserva `3fd2698404683c257b785b866260a91d4ff7ba47`. Migration **0260** ensaiada/aplicada/registrada; cache privado com RLS e RPCs financeiras exclusivas do servidor. Backup privado em `/opt/connectyhub/app/backups/intelligence-launch-20261208T174304Z`.

Por nova autorização do titular, quatro planos agora **ativos**: R$29/2.900 avulso; R$99/9.900, R$299/29.900 e R$999/99.900 mensais. Flags comercial, fontes gratuitas e chamadas externas verdadeiras; **ativação administrativa de fornecedores pagos permanece bloqueada**. BigDataCorp desativada e fora do catálogo público. SerpApi habilitada somente na franquia Free Plan de 250/mês, chave no cofre, custo externo zero, teto compartilhado de 40/hora e 240/mês e verificação de saldo antes de cada busca. Nenhuma recarga automática ou plano pago contratado. BrasilAPI e ViaCEP habilitados com teto atual de 60 chamadas/hora cada; cache de CNPJ/CEP por organização por até 24h e consultas externas sem lotes.

Página comercial redesenhada, documentação dedicada `/docs/api/consultas` destacada entre as demais APIs e condições publicadas. Painel cliente com catálogo, compra, credenciais, listas, histórico e documentação; configurações dos agentes mostram somente serviços executáveis, mantêm verificação opcional e compra de saldo. Nenhum agente existente foi ativado ou regra de cliente alterada.

**79 testes selecionados passaram** (49 do módulo + 30 regressões de cobrança), ESLint dos arquivos alterados e TypeScript passaram. Build real/160 páginas passou. Smokes candidata e domínio: páginas/docs/OpenAPI/20 assets 200, rotas temporárias 404, API privada 401/403, nove serviços executáveis e BigDataCorp ausente. Inngest assinado confirmou 71 funções e registro existente com sucesso (`modified=false`). Caddy validado e IndexNow aceito.

Fontes reais: SerpApi retornou resultado em uma busca às 17:40:43 UTC; saldo confirmado depois em 249/250. Adaptadores CNPJ e CEP executados no container candidato às 18:01:32 UTC retornaram os identificadores públicos esperados. CUA autenticado no painel cliente confirmou os quatro pacotes disponíveis, saldo de consultas separado de IA e links de compra/documentação. Página comercial e navegação da documentação conferidas em produção; versões móveis conferidas localmente.

**Limites:** nenhum pagamento real no Asaas foi feito, nem conversa real com lead/consulta debitada de cliente para homologação. Pagamento, carteira, API e agente foram exercitados em testes de integração locais; chamadas reais dos fornecedores testadas separadamente. Conferência administrativa autenticada em produção depende da sessão do titular; sessão cliente não foi elevada. [Entrega, evidências e operação](lancamento-consultas-2026-12-08.md).

## 08/12/2026 — BrasilAPI corrigida, publicada e reativada

Teste controlado no container de produção, mesma origem/CNPJ: fetch padrão do Node retornou 403 e `x-vercel-mitigated: deny`; com `User-Agent: ConnectyHub-Consultas/1.0 (+https://www.connectyhub.com.br/consultas-e-pesquisa)` e Accept JSON retornou 200, CNPJ esperado e razão social. Identificação transparente do aplicativo, recomendada no repositório da fonte: https://github.com/BrasilAPI/BrasilAPI/issues/835 (relato também em /issues/826). Não foi necessário trocar fornecedor, usar proxy ou credenciais pagas. Alternativa gratuita pesquisada: Minha Receita, https://docs.minhareceita.org/; não integrada porque a causa da BrasilAPI foi reproduzida e corrigida.

Correção restrita ao cabeçalho do conector BrasilAPI, sem alterar endpoint, limites, bloqueio de lotes, cobrança ou flags pagas. Política BrasilAPI reativada após publicação e smokes, com verificação transacional de que planos continuam em rascunho e fornecedores pagos desativados. Sem nova migration.

Release **`3fd2698404683c257b785b866260a91d4ff7ba47`** ativa em **a/3130**, confirmada por HTTPS público; fallback **`7fb4c0497cfd3a23ae4289e6118549bec9c09c61`** saudável em **b/3131**. Quinze testes selecionados em três arquivos e ESLint passaram; build Docker/TypeScript/159 páginas passou. Smokes candidata/público passaram, incluindo 20 assets, autenticação, documentação e Inngest assinado/71 funções. Caddy validado e IndexNow aceito.

Conector da revisão publicada (fonte extraída por `git show` e transpilada, sem alterar o container) executado no container ativo com rede real em 08/12/2026 16:58:43 UTC: CNPJ público de teste retornou correspondente, com razão social, em uma chamada. Carregamento de credenciais pagas foi proibido no harness; as três flags comerciais/pagas foram verificadas falsas. Essa conferência valida o adaptador e transporte reais, não o fluxo HTTP autenticado de consulta. CUA encontrou sessão de cliente, corretamente redirecionada de admin para dashboard; nenhuma troca de conta, permissão, crédito ou consulta de cliente foi feita. Teste administrativo completo pelo navegador ainda não repetido nesta rodada; tela e handler foram validados na rodada anterior com ViaCEP.

Estado final: BrasilAPI e ViaCEP habilitadas; BigDataCorp e SerpApi desativadas; reposição automática falsa em todos; quatro planos em rascunho. As flags `INTELLIGENCE_COMMERCIAL_ENABLED`, `INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED` e `INTELLIGENCE_EXTERNAL_CALLS_ENABLED` permanecem falsas; `INTELLIGENCE_FREE_PROVIDERS_ENABLED=true`. Custos externos das fontes gratuitas zero. A pendência de 403 da rodada anterior está resolvida para as chamadas identificadas testadas; não equivale a garantia de disponibilidade futura da fonte.

## 08/12/2026 — Complemento de Consultas publicado: manutenção, ViaCEP e documentação

Release **`7fb4c0497cfd3a23ae4289e6118549bec9c09c61`** ativa em **b/3131**, confirmada por HTTPS. Fallback **`9d59710a8eb7ea9c5af45b513cea871cc1c59763`** saudável em **a/3130**. Credenciais BigDataCorp/SerpApi integradas ao cofre existente (plataforma, criptografadas, precedência sobre ambiente, erro de descriptografia bloqueia execução). Categoria Consultas e Pesquisa na Sala de Manutenção; fontes sem chave identificadas como externas gratuitas. Teste administrativo real ViaCEP/CEP e BrasilAPI/CNPJ, sem carteira, com autenticação, mesma origem, allowlist fixa e limites em banco (10/min por administrador, 20/min plataforma); auditoria sem entrada ou resposta cadastral. Bloqueio de lotes para ambas as fontes.

Documentação de Consultas passa a integrar a seleção das demais APIs, com painel de downloads e título atualizado. Catálogo/API incluem `br.address.lookup`. Migration 0259 ensaiada com rollback e aplicada/registrada atomicamente; backup privado em `/opt/connectyhub/app/backups/intelligence-free-20261208T162603Z`. Habilitadas somente fontes gratuitas; vendas e fornecedores pagos permanecem desligados. Fontes: https://viacep.com.br/ e https://github.com/BrasilAPI/BrasilAPI (consulta pontual; sem varredura massiva). Custos gratuitos no fornecedor não alteram tarifas propostas ao cliente. Homologação comercial continua pendente.

**Verificação final:** 54 testes em dez arquivos, ESLint dos alterados e TypeScript local passaram. Build Docker/TypeScript real, 159 páginas, passou. Interface local em 1440/390 px: navegação de documentação e teste de fonte, sem overflow/erro JS não tratado. Smokes da candidata e domínio passaram: 20 assets, docs/OpenAPI, rotas privadas, preview sem autenticação 403 e ausência da rota temporária de revisão 404. Inngest assinado mantém 71 funções; nenhum novo job nesta rodada. Caddy validado, IndexNow aceito.

CUA autenticado confirmou a categoria Consultas e Pesquisa na manutenção e os três campos pagos vazios (Access Token/Token ID BigDataCorp e chave SerpApi). Consulta real ViaCEP pelo painel retornou Praça da Sé, São Paulo, CEP 01001-000 em 08/12/2026 16:41:02 UTC, `sandbox:false`, `creditsCharged:0`; evento de auditoria confirmado, sem armazenar entrada/resultado cadastral no log. Documentação publicada conferida com seleção Consultas e downloads. Abas deixadas abertas.

**Estado efetivo:** ViaCEP habilitado; BrasilAPI desativada depois de a consulta CNPJ retornar HTTP 403 na VPS, inclusive com Node/fetch do container. O conector existe, mas não foi homologado operacionalmente; não reativar apenas pela existência do código. BigDataCorp e SerpApi desligados, `auto_replenish=false` em todos, quatro planos `draft`. As três flags de vendas/ativação paga/chamadas pagas seguem falsas; somente `INTELLIGENCE_FREE_PROVIDERS_ENABLED=true`. Nenhuma credencial paga cadastrada, compra, consulta paga ou mensagem enviada. Carteiras e requisições comerciais permanecem vazias. Uso cliente/API/agentes continua condicionado à habilitação/carteira; o teste gratuito validado é administrativo.

## 08/12/2026 — Consultas e Pesquisa publicada para avaliação, vendas bloqueadas

Release **`9d59710a8eb7ea9c5af45b513cea871cc1c59763`** ativa em **a/3130**, confirmada por HTTPS público. Fallback **`af1a35622e1a2334add72add9074928a45adb814`** saudável em **b/3131**. Migrations **0257/0258** ensaiadas com rollback e aplicadas/registradas atomicamente após autorização do titular; PostgREST notificado. Backup privado em `/opt/connectyhub/app/backups/intelligence-20261208T153846Z`.

Página/funil, carteira separada, API própria, agentes opt-in, listas CSV/XLSX, admin e documentação publicados. As três flags de comércio, ativação de fornecedores e chamadas externas estão explicitamente falsas no build/runtime. Quatro planos `draft`; BrasilAPI, BigDataCorp e SerpApi desativados, sem reposição automática. Não houve compra nem consulta externa.

Build Docker/TypeScript com configuração real passou, 158 páginas. Smokes da candidata e HTTPS público passaram, incluindo 20 assets, catálogo/documentação, rotas privadas e SHA. RLS e permissões financeiras conferidos no banco real. Inngest registrado na aplicação existente, 71 funções ativas, incluindo listas e retenção. CUA autenticado confirmou `/admin/consultas`, indicadores zerados e três controles de ativação desabilitados; a aba foi deixada aberta. Painel cliente autenticado, pagamentos, processamento real de listas/R2 e fornecedores ainda não homologados nesta publicação. Contatos/indicadores e recompra dependem de contratos/datasets/APIs. [Entrega, verificações e limites](entrega-intelligence-2026-12-08.md).

## 08/12/2026 — Envio e acompanhamento de modelos Meta publicados

Release **`af1a35622e1a2334add72add9074928a45adb814`** ativa em **b/3131**, confirmada por HTTPS público. Fallback **`0e3d3a67333b5ce2cb0198200f6f3b84bbb58a81`** saudável em **a/3130**. Migration **0256 — meta_template_reviews** ensaiada com rollback e aplicada/registrada atomicamente; PostgREST notificado, RLS e permissões conferidas.

Editor e Prontos da Meta abrem modal imediato com progresso indeterminado, espera explícita e confirmação somente após recibo. Retorno automático para Meus modelos, prazo informativo de até 24 horas da Meta e avisos condicionados ao telefone/preferência/conexão do titular. Falha preserva formulário; resultado incerto bloqueia duplicação; refresh malsucedido após recibo não vira falha de criação.

Novos envios confirmados passam a ser acompanhados por organização/WABA/modelo. Cron a cada cinco minutos e webhook de status; decisão relida da Meta, persistida e aviso enfileirado uma vez em RPC transacional. Consultas à Meta encerram após decisão. Avisos usam obrigatoriamente o canal institucional da ConnectyHub (transporte UAZAPI existente), respeitando opt-out e controles de entrega incerta. Sem backfill de modelos anteriores ou mudança nas preferências financeiras existentes.

**Verificado:** 69 testes em oito arquivos, 22 verificações do fluxo novo e 24 regressões de interface, TypeScript/ESLint e build/150 páginas passaram. Smokes candidata e domínio público passaram; chunk do modal público conferido por HTTPS/200. Inngest assinado com 69 funções; registro modificado com sucesso, cron novo não arquivado. Primeira execução automática confirmada em 08/12/2026 03:49:59 UTC, status Completed, com tabela de acompanhamento vazia na conferência. Canal institucional consta conectado/configurado. Nenhum modelo, campanha ou WhatsApp de teste enviado; homologação de entrega real permanece pendente. [Detalhes e limites](meta-modelos-envio-acompanhamento-2026-12-08.md).

## 07/12/2026 — Agendamento de campanhas oficiais publicado

Release **`0e3d3a67333b5ce2cb0198200f6f3b84bbb58a81`** ativa em **a/3130**, confirmada por health HTTPS público e conferência autenticada. Fallback **`7bbc6a43e37356425203aef074f8700d2f80358a`** saudável em **b/3131**. Sem migration ou novo cron; preservados banco, fila e campanhas existentes.

Nova campanha oferece Após confirmar ou Programar data e hora, atalho Amanhã, fuso do dispositivo explícito e resumo do horário. Revisar campanha salva rascunho e abre revisão; somente Confirmar agendamento autoriza. Status Programada identifica campanhas futuras, com pausa/cancelamento. Permite várias campanhas no mesmo dia/horário e rejeita datas passadas/inválidas ou além de 365 dias. Hora persistida em UTC. Worker recebeu defesa adicional contra envio antecipado, além do filtro scheduled_at <= now() já existente no banco.

**Verificado:** 28 testes/4 arquivos, 17 verificações do agendamento e 24 regressões de navegador local; TypeScript/ESLint, build de 150 páginas e smokes candidata/público passaram. Inngest assinado/68 funções, Caddy validado e IndexNow aceito. Cron real conferido não arquivado, a cada minuto; três execuções recentes concluíram com processed: 0 (fila sem destinatários elegíveis, não prova de entrega). CUA na conta do Ivan confirmou controles/data/fuso e layout de 390 px sem overflow; viewport restaurado e formulário temporário cancelado, preservando a aba original.

Nenhuma campanha real criada ou confirmada, nenhum modelo submetido e nenhuma mensagem enviada nesta entrega. Início ocorre a partir do horário, em lotes de 20 e conforme fila/limites; não promete entrega simultânea. Modelo precisa estar aprovado antes de preparar. Homologação com envio real continua pendente. [Fluxo, limites e evidências](meta-campanhas-agendamento-2026-12-07.md).

## 07/12/2026 — Modelos em duas etapas, importação e relatórios publicados

Release **`7bbc6a43e37356425203aef074f8700d2f80358a`** ativa em **b/3131**, confirmada por health HTTPS público. Fallback **`1da0e5a54446ee71a3a14b2d2582c2c6aa2d5df2`** saudável em **a/3130**. Migration **0255 — meta_campaign_contact_names** ensaiada com rollback e aplicada/registrada atomicamente; PostgREST notificado. RLS preservado, nova RPC restrita ao serviço e contrato anterior mantido.

Editor cliente/admin dividido em Conteúdo e Mensagem e envio, com validação intermediária e preservação de imagens/campos ao voltar. Aviso de pagamento compacto no cabeçalho; marcas Meta/ConnectyHub nos respectivos canais. Campanhas ganham modelo CSV para download e importação de nomes/telefones; nomes são armazenados/exportados sem personalizar variáveis automaticamente. Relatórios ganham barras, rosca, comparação e filtros por campanha/número; respostas de pesquisa/lista têm total, paginação e exportação contextualizada.

**Verificado:** 63 testes distintos em 14 arquivos, 24 verificações de navegador local, TypeScript/ESLint e build Docker com 150 páginas. Smokes da candidata e domínio público passaram (assets, rotas protegidas, documentação, contrato e Inngest assinado/68 funções). Caddy validado e IndexNow aceito. CUA autenticado na conta do Ivan confirmou duas etapas, cabeçalho, relatório vazio, modelo de importação e prévia móvel em 390 px; testes locais cobriram também 320 px. Rascunho original do usuário preservado, formulário temporário cancelado. Nenhum modelo submetido, campanha criada ou mensagem enviada nesta conferência.

**Pendências explícitas:** relatório não integra todos os analytics da Meta. Contagem por botão/cartão, cliques consolidados, análise de pesquisas por pergunta, atribuição campanha → IA → site e geolocalização ainda não estão entregues. O relatório cobre as últimas 50 campanhas; recibo de leitura não mede cada imagem. Não havia respostas reais de pesquisa/lista no banco durante a conferência; homologação ponta a ponta continua pendente. [Auditoria, limites e próximos passos](meta-modelos-etapas-relatorios-2026-12-07.md).

## 07/12/2026 — Identificação Meta na API oficial publicada

Release **`1da0e5a54446ee71a3a14b2d2582c2c6aa2d5df2`** ativa em **a/3130**, confirmada por HTTPS. Fallback `bfb75abaae94849bfae3d71480a3d6894fd3e02b` preservado em b/3131. Mudança visual, sem migration ou alteração de envio/cobrança/permissões.

Símbolo vetorial Meta azul servido localmente (`/brand/meta-symbol.svg`), com origem registrada em `public/brand/meta-source.txt`. Componente `MetaLogo` reutilizado no cabeçalho cliente/admin, navegação desktop/móvel/busca e aba/cabeçalho da documentação oficial. A API recebe título visível API oficial Meta e subtítulo explica WhatsApp oficial. Proporção preservada e imagem decorativa acompanhada de texto acessível.

TypeScript/ESLint e build VPS/150 páginas passaram. Conferência visual local em desktop/390 px; candidata passou por health, vinte assets, rotas protegidas, documentação, OpenAPI/guia e Inngest assinado/68 funções. Domínio público confirmou health/SHA, smokes oficiais e SVG/200 com MIME image/svg+xml. CUA na conta do Ivan confirmou imagens carregadas no menu (18 px) e cabeçalho (32 px); documentação confirmou aba (20 px) e título (36 px). Caddy validado e IndexNow aceito. Nenhuma mensagem, chave ou projeto de API criado nesta conferência.

## 07/12/2026 — API oficial e autenticação publicadas na VPS

Release **`bfb75abaae94849bfae3d71480a3d6894fd3e02b`** ativa em **b/3131**, confirmada por health HTTPS público e pela origem. Fallback **`b7799a29cbb8527526d97d7fdbd42816ce3741f7`** permanece saudável em **a/3130**. Migration **0254** ensaiada com BEGIN/ROLLBACK, aplicada e registrada atomicamente; PostgREST notificado para recarregar o schema. RLS ativo nas três tabelas, authenticated sem leitura/operação direta, service_role autorizado, trigger de recibos ativo.

Build Docker/TypeScript passou com 150 páginas. Smoke candidata e público: painéis protegidos/307, dez consultas/envios API sem credenciais recusados/401, documentação/guia/OpenAPI/200, sete caminhos no contrato, vinte assets/200, health com SHA correto e Inngest GET assinado/68 funções. PUT no endpoint Inngest existente retornou **Successfully registered / modified=true**, sem segundo app. Caddy validado, IndexNow aceito.

CUA autenticado no painel do Ivan confirmou menu/API oficial, projeto carregado e configuração inicial disponível. Acesso administrativo com essa sessão foi corretamente redirecionado ao painel do cliente; controles administrativos autenticados foram verificados apenas localmente nesta entrega. Documentação pública na aba oficial, exemplos e downloads conferidos ao vivo. Nenhuma chave criada, número autorizado, webhook externo cadastrado, modelo submetido ou OTP/mensagem enviado durante esta publicação. Configuração por projeto e homologação de entrega real continuam separadas do deploy. [Escopo e detalhes](api-oficial-autenticacao-2026-12-07.md).

## 07/12/2026 — API oficial e autenticação implementadas localmente

Por autorização do titular, iniciado o produto sem esperar Technology Partner. Implementados painéis de usuário/admin para API oficial (números autorizados, chaves, webhook, limites e pausa), categoria Autenticação no editor, contrato REST oficial e documentação pública com OpenAPI/guia. Reutiliza o produto `connectyhub_api`, as conexões Meta e a cobrança existentes; não muda preços nem amplia permissões Meta.

Migration **0254 preparada, ainda não aplicada na VPS**. Preview local em `http://127.0.0.1:8792`, componentes reais com dados fictícios. **Nenhum deploy, OTP/modelo enviado ou webhook externo cadastrado.** Oitenta testes selecionados passaram, incluindo SQL/PGlite, isolamento, revogação, idempotência, limites, eventos e ocultação de OTP; UI conferida em desktop/390/320. TypeScript/ESLint e build Next/webpack (150 páginas) passaram. Homologação real e servidor MCP continuam pendentes. [Escopo, evidências e procedimento restante](api-oficial-autenticacao-2026-12-07.md).

## 07/12/2026 — Treinamento Blueprint localizado e Technology Partner adiado

O titular decidiu adiar Technology Partner até cumprir os requisitos e priorizar desenvolvimento com as habilitações atuais de Tech Provider. Consulta autenticada pelo botão Go to training da Partnership Home abriu a trilha [Meta Business Partner](https://www.facebookblueprint.com/student/collection/675312-meta-business-partner): quatro cursos (fundamentos, estratégia, implementação e avaliação/otimização) e quiz final de dez questões. Os cursos seguintes e o quiz aparecem bloqueados até cumprir os anteriores. A etapa posterior de certificação é separada do quiz de proficiência.

Primeiro curso localizado e deixado aberto: [Foundations of Meta Business Messaging](https://www.facebookblueprint.com/student/collection/675312/path/721313). Nenhuma aula concluída, resposta enviada, credencial obtida ou solicitação de parceria submetida nesta conferência. Somente registro documental; sem implementação ou deploy. Próxima frente de produto mantém autenticação e API oficial conforme o plano, sem tratar permissões pendentes como concedidas.

## 07/12/2026 — Antecipação das solicitações: preparação e bloqueios reais

Após autorização para solicitar primeiro e desenvolver em paralelo, incluído `whatsapp_business_manage_events` na preparação do aplicativo: agora **Ready for testing**, zero chamadas de teste. **Nenhuma nova submissão enviada.** Menus Add to App Review de eventos e `catalog_management` estão desabilitados. A revisão de insights `1123065153928058` segue em análise, preservada; a UI não informou causa exclusiva do bloqueio dos novos pedidos.

Partnership Home acessada no portfólio ConnectyHub: cadastro Complete, desenvolvedor/App Review Complete, mas Technology Partner com apenas **1/4 critérios**. Indicadores do programa: **1/10 contas ativas**, **0/2.500 mensagens diárias médias**, **Blueprint pendente**, qualidade atendida. Claim badge desabilitado. Não equivale a autorização de revenda ou crédito. Suporte do programa restrito a inscritos; formulário de compliance consultado não se aplicava à nova solicitação e foi cancelado. Nenhum chamado enviado ou termo aceito. [Ações, evidências, limitações e próximos passos](meta-solicitacoes-execucao-2026-12-07.md).

## 07/12/2026 — Planejamento das APIs e verificação das habilitações Meta

Documentados [produto API oficial/QR, autenticação e MCP](plano-api-oficial-qr-mcp-2026-12-07.md), [matriz de permissões e pacote de solicitações](meta-api-permissoes-e-revisao-2026-12-07.md) e [contrato técnico proposto](contrato-api-oficial-mcp-proposta-2026-12-07.md). **Somente documentação; sem mudança de código, configuração, preços ou release.** Endpoints novos e MCP próprio ainda são propostas. A implementação existente `src/lib/meta/ads-mcp.ts` consome o MCP da Meta; não é servidor MCP ConnectyHub.

Consulta autenticada ao app `1002348522666389`: publicado, Tech Provider 2/2 etapas, Business Verification e App Review WhatsApp **Approved**. Permissões principais WhatsApp/Business **Ready to publish**, com histórico **Renewed** em submissão aprovada de 21/11. A solicitação `1123065153928058` para `read_insights` e `instagram_manage_insights` está **Review in progress**, atualizando o registro histórico de novembro em que ainda estava Not submitted. `catalog_management` está **Ready for testing**; não presumir acesso avançado a clientes. `whatsapp_business_manage_events` e `manage_app_solution` aparecem com Add to App Review.

Termos Tech Provider versão 31/07/2026 relidos autenticado: restrições de revenda continuam; eventual direito adicional exige acordo aplicável. Nenhuma comprovação de Solution Partner/Reseller add-on ou linha de crédito obtida nesta consulta. Preservado caminho próprio sem parceiro ponte. Nenhum pedido submetido, termo aceito ou cliente/ativo alterado. Próximo lote proposto: autenticação no editor/adaptador e preparação da frente de catálogo; habilitação comercial própria em paralelo. Homologação externa continua obrigatória antes de vender como recurso pronto.

## 07/12/2026 — Formatos compactos e prévia fixa publicados

Release **`b7799a29cbb8527526d97d7fdbd42816ce3741f7`** ativa em **a/3130**, confirmada por HTTPS; fallback **`df4d09852aaa31108ce80800758b3859d1ab64cb`** saudável em **b/3131**. Mesma branch/checkout `codex/meta-visual-editor-20261207`. Sem migration/configuração nova.

Texto, Imagem, Carrossel e Pesquisa em uma só linha, ícones coloridos e seleção azul, 44 px no desktop e aproximadamente 50 px no celular. Prévia do editor fica presa abaixo do cabeçalho enquanto o formulário rola, com altura adaptada à janela. Corrigidos ancestrais que bloqueavam sticky, somente na área Meta do shell. No celular, barra compacta Ver mensagem abre a prévia atual sem cobrir permanentemente os campos com um telefone.

**Verificado:** quatro larguras (1440/1024/390/320), rolagem em três alturas desktop (900/768/600), barra/diálogo em dois tamanhos móveis, sete cenários existentes de interações, TypeScript/ESLint, build com 145 páginas, smoke da candidata e público, Inngest assinado/67 funções. CUA na conta do Ivan confirmou os quatro botões alinhados e prévia fixa após duas rolagens; em 390 px confirmou botões sem corte e abertura/fechamento da prévia. Aba de conferência separada, rascunho anterior preservado. Nenhum modelo submetido nem mensagem/campanha enviada. [Detalhes e evidências](meta-editor-compacto-previa-fixa-2026-12-07.md).

## 07/12/2026 — Pesquisas, listas e botões de link/telefone publicados

Release **`df4d09852aaa31108ce80800758b3859d1ab64cb`** ativa em **b/3131**, confirmada por HTTPS; fallback **`8429c3194fb11b5c6fc41119d8b4036f4ca584db`** saudável em **a/3130**. Branch `codex/meta-visual-editor-20261207`, checkout isolado `meta-visual-editor-20261207`. Migration **0253** aplicada e registrada atomicamente após ensaio BEGIN/ROLLBACK; RLS e privilégios conferidos.

Editor compartilhado cliente/admin mantém o azul e acrescenta Pesquisa via WhatsApp Flows (1–5 perguntas, escolha ou texto, prévia), link e telefone nos botões de Texto/Imagem/Carrossel, respeitando três ações nos modelos simples e duas por cartão. Destinos ficam salvos para reutilização automática na campanha; cliques usam o rastreamento existente. Conversas recebem Lista de opções (até dez itens, janela de 24h). Respostas atribuídas à mensagem/conta/contato ficam no atendimento/CRM e em Relatórios, com filtro e CSV. Descadastro é persistido antes do relatório, para que uma falha deste não adie o bloqueio.

**Verificado:** 129 testes distintos/21 arquivos, 29 cenários locais de navegador, TypeScript/ESLint, build Docker/145 páginas, smokes da candidata e público, Inngest assinado/67 funções, fallback saudável e IndexNow aceito. CUA na conta do Ivan/final 4838 confirmou Pesquisa e prévia, campos de link/telefone e relatório carregado sem erro (vazio, sem respostas reais ainda). Editor deixado vazio em Pesquisa com sugestões padrão.

**Limites:** nenhum modelo enviado à Meta, nenhuma mensagem/campanha disparada nesta entrega. Aprovação, elegibilidade do Flow e entrega/resposta reais aguardam homologação do titular. Lista foi testada no atendimento local com transporte simulado. Pesquisa não é enquete nativa do aplicativo. Importador/editor genérico de Flows, CTA URL avulso, vídeo/PDF nos templates, catálogo e demais recursos do inventário não fazem parte desta publicação. [Implementação e evidências](meta-pesquisas-listas-acoes-2026-12-07.md). [Inventário e pendências](meta-recursos-mensagens-2026-12-07.md).

## 07/12/2026 — Botões de carrossel e descadastro oficial publicados

Release **`8429c3194fb11b5c6fc41119d8b4036f4ca584db`** ativa em **a/3130**, confirmada por HTTPS; fallback **`a6256fc50986dd1b4dcbe87e35b33f62d4269a4f`** saudável em **b/3131**. Branch `codex/meta-visual-editor-20261207`, checkout isolado `meta-visual-editor-20261207`.

Migration **0252** aplicada e registrada após ensaio BEGIN/ROLLBACK. A função compartilhada `opt_out_lead_contact` aceita a origem `meta_whatsapp`, antes recusada com INVALID_SOURCE; preserva escopo por empresa e decisão inicial. Privilégios verificados: service_role permitido, authenticated recusado. Nenhum contato real alterado no ensaio/aplicação.

Editor compartilhado cliente/admin: dois botões no carrossel (Quero conhecer / Sair da lista), Adicionar botão visível em Texto/Imagem/Carrossel, atalho de descadastro e indicação do efeito. Texto/imagem mantêm três respostas rápidas; carrossel até duas por cartão. Reconhecimento explícito de Sair da lista e reconferência de preferências após preparar mídia/template, antes de reservar cobrança/enviar. Worker preserva bloqueios, inclusive destinatários já reservados na fila.

**Verificado:** 103 testes em 15 arquivos (92 das suítes principais, incluindo novo caso SQL, mais 11 de anexos/histórico/coexistência), 25 cenários locais de navegador, TypeScript/ESLint, build com 145 páginas, smoke da candidata e público, Inngest GET assinado/67 funções, fallback saudável e IndexNow aceito. CUA no painel do Ivan/final 4838 confirmou três botões em Texto/Imagem, dois em cada cartão na prévia de Carrossel, remover/recolocar Sair da lista e explicação de descadastro. Editor de QA deixado vazio em Carrossel, sem uploads/submissões.

**Limites:** nenhum modelo real enviado para aprovação nem campanha/mensagem disparada. Clique real via WhatsApp e entrega ficam para homologação do titular. Modelos já aprovados não recebem botões retroativamente. [Implementação e evidências](meta-botoes-descadastro-2026-12-07.md). [Levantamento oficial dos demais recursos e diferenças entre campanha/conversa](meta-recursos-mensagens-2026-12-07.md): Pesquisa/Flows, lista interativa e demais ampliações permanecem pendentes de implementação; não foram liberados nesta publicação.
## 07/12/2026 — Assinatura da mensagem e formatação ampliada publicadas

Release **`a6256fc50986dd1b4dcbe87e35b33f62d4269a4f`** ativa em **b/3131**, confirmada por HTTPS; fallback **`f1f246c6d40fe9be7e3ff6f36eb2b43b8c0405e8`** saudável em **a/3130**. Branch `codex/meta-visual-editor-20261207`. Sem migration/configuração nova.

Campo opcional **Assinatura / rodapé** com até 60 caracteres no editor compartilhado cliente/admin. Texto e Imagem geram FOOTER nativo; no Carrossel a assinatura entra uma vez em itálico no final do BODY, antes dos cartões, contando no limite de 1.024 caracteres. A prévia mostra essa diferença e o servidor valida o mesmo contrato. Novos controles de monoespaçado, listas com marcadores/números e citação, além de negrito/itálico/tachado; texto escapado, sem HTML injetado.

**Verificado:** 48 testes em oito arquivos, 20 cenários de navegador local, TypeScript/ESLint, build/145 páginas, smoke geral/mídia na candidata e público, Inngest assinado/67 funções. CUA no painel do Ivan via acesso assistido confirmou campo, barra, lista de duas linhas, rodapé no modelo Texto e assinatura em itálico no Carrossel/prévia ampliada. Editor de teste deixado vazio, nenhum arquivo/dado persistido nesta conferência.

**Limites:** nenhum modelo enviado à Meta nem campanha criada/alterada/disparada; payload e reutilização na campanha testados automaticamente, aprovação/entrega reais ainda não homologadas. [Detalhes, referências e evidências](meta-assinatura-formatacao-2026-12-07.md).

## 07/12/2026 — Upload múltiplo e editor horizontal de carrossel publicados

Release **`f1f246c6d40fe9be7e3ff6f36eb2b43b8c0405e8`** ativa em **a/3130**, confirmada por HTTPS. Fallback **`31dba342240a1a8c15e44b34a0f6b862219bd227`** saudável em **b/3131**. Branch `codex/meta-visual-editor-20261207`; sem migration ou configuração nova.

Editor compartilhado cliente/admin recebe várias imagens numa seleção, até dez; cria os cartões, preenche texto editável com o nome sem extensão e mantém fotos em um único bloco horizontal. Permite trocar, remover e reorganizar; texto personalizado é preservado na troca. Progresso e retentativa somente dos arquivos que falharam, preservando os demais. Azul ConnectyHub e prévia WhatsApp mantidos.

**Verificado:** TypeScript/ESLint, 27 testes em seis arquivos, 14 cenários locais de navegador; build com 145 páginas; smoke geral/mídia na candidata e público, Inngest assinado/67 funções. Na conta do Ivan via acesso administrativo assistido: três PNGs selecionados juntos, três uploads/leituras privados reais, nomes automáticos, edição refletida no celular e navegação lateral. Os três arquivos sintéticos foram removidos com guardas de identidade e ausência de vínculos, incluindo registros e cota. Editor deixado vazio em Carrossel.

**Limites:** não houve envio de modelo para aprovação nem disparo. Homologação da aprovação/entrega Meta permanece pendente; notificação por WhatsApp de aprovação/reprovação continua não implementada. [Detalhes e evidências](meta-modelos-midia-2026-12-07.md).

## 07/12/2026 — Imagem, carrossel e aparência WhatsApp publicados

Release **`31dba342240a1a8c15e44b34a0f6b862219bd227`** ativa em **b/3131**, confirmada por HTTPS. Fallback **`69f5361b6551bf224e4dab3e9063b52edc2433ad`** saudável em **a/3130**. Branch `codex/meta-visual-editor-20261207`. A release inclui o botão **Importar lista**, publicado antes em 69f5361b.

Estúdio compartilhado cliente/admin com formatos visíveis Texto, Imagem e Carrossel. JPG/PNG até 5 MB, 2–10 cartões com reordenação, prévia com fundo desenhado e cores WhatsApp; azul ConnectyHub mantido no painel. Imagens privadas vinculadas ao modelo, amostras de aprovação por Resumable Upload e media IDs resolvidos/renovados pelo servidor no envio. Campanha não pede URL nem novo arquivo para modelos criados com mídia pelo estúdio. Modelos externos sem originais vinculados continuam indisponíveis para esse envio.

Migration **0251_meta_template_media** aplicada/registrada no `supabase-db`, após ensaio transacional com rollback. RLS e acesso service_role nas duas tabelas; bucket privado e política restritiva contra acesso direto anon/authenticated. Backend S3 existente preservado. Testes reais confirmaram que os quatro arquivos sintéticos não eram acessíveis por URL pública; todos foram removidos após a conferência, com liberação da cota.

**Verificado:** build/TypeScript/ESLint, 58 testes em 10 arquivos, 12 cenários de navegador local incluindo campanha com imagem automática; candidata/público com páginas/assets 200, áreas protegidas 307, APIs 401, papel de parede SVG 200 e Inngest autenticado/67 funções. No painel do Ivan/final 4838 por acesso administrativo assistido: formatos visíveis, upload privado real, imagens de 800 px carregadas na prévia, dois cartões e navegação horizontal na ampliação. A primeira leitura de uma imagem falhou; reabertura e três uploads novos funcionaram, sem causa confirmada para a falha isolada. Editor deixado vazio em Imagem para o titular testar.

**Limites:** nenhum modelo real submetido para aprovação, nenhuma mensagem/campanha disparada. Aprovação e entrega Meta continuam aguardando homologação pelo titular; contratos externos foram testados com mocks. Notificação automática de aprovação/reprovação por WhatsApp não foi implementada. [Detalhes e evidências](meta-modelos-midia-2026-12-07.md).

## 07/12/2026 — Editor visual Meta e prévia de celular publicados e conferidos

Release **`917ab9cda31113d9e29fa23f93c0f51001599b26`** ativa em **b/3131**; fallback **`0829628446457238863b0a3df4e4cd687b07f19f`** saudável em **a/3130**. Branch `codex/meta-visual-editor-20261207`, checkout `C:/Users/conne/.codex/worktrees/meta-visual-editor-20261207/ConnectyHub`. Incorpora a atualização de atendimento 08296284, publicada por outro chat enquanto o editor era corrigido. Sem migration/configuração nova.

O titular apontou corretamente que a publicação anterior levou só a biblioteca, deixando o editor visual no localhost. Agora o componente compartilhado cliente/admin tem estúdio azul, celular de 360 px com ampliação, variáveis no cursor, exemplos, formatação e botões em tempo real. Prontos da Meta e Meus modelos também oferecem a prévia. Download JSON preservado.

**Observado em produção:** conta do Ivan/final 4838 via acesso administrativo assistido, Criar meu modelo com celular visível; texto, variável/exemplo e botão refletidos na prévia ampliada. Biblioteca oficial carregada e modelo real aberto com celular. Nenhum modelo enviado para aprovação e nenhuma mensagem/campanha disparada. Build/TypeScript/lint, 20 testes Meta + 17 da atualização preservada, sete cenários locais de navegador e smoke de candidato/público aprovados. Imagem/carrossel do protótipo ainda aguardam integração real de criação/envio. [Evidências e limites](editor-meta-visual-2026-12-07.md).

## 06/12/2026 — Estabilização integral dos agentes nas 33 profissões (Ondas 1–4, publicado)

Release **`79bb900a9138122d8239a0b4e273e41b745dd193`** ativada em **b/3131**, às **12h30 BRT**, confirmada por HTTPS em `https://www.connectyhub.com.br/api/health`. Fallback **`a3d523ab21eb486a78f6feaf4ca669456ca551ba`** preservado e saudável em **a/3130** (base já inclui o log estruturado da migration `0250` do commit `742a325b`). Branch `feat/agent-stabilization-20261206`, worktree `ConnectyHub-agent-stabilization`; não publicar o checkout principal antigo sobre esta linhagem.

- **Onda 1 (confiabilidade de conversa e identidade configurável):** eliminados falsos opt-outs, falsos handoffs, falsos silêncios, corrupção de texto/e-mail/chave Pix e spam de áudio/PTT fora de contexto; liberado modo configurável de divulgação de IA (`aiDisclosureMode`: `"clone_persona"` padrão ou `"disclose_when_asked"`) sincronizado entre WhatsApp, loja e Direct/Messenger.
- **Onda 2 (vendas Asaas, entregas, agenda e 33 profissões):** checkout **Asaas** consolidado com Pix, Cartão de Crédito e Boleto (`POST /payments`, sem migration); novas ferramentas `alterar_entrega` e `cancelar_pedido`; composição de alimentos (`foodComposition`), frete local/nacional e endereços brasileiros (`SQS`, `Servidão`, `Quadra/Lote`, `S/N`), horários escalonados, rastreio multi-pedido, reagendamento atômico na agenda (`replace_booking_id`), guarda de frete grátis condicional e 12/12 presets individuais em 1ª pessoa.
- **Onda 3 (agente onipresente, crescimento de ticket e recorrência):** Modo Coexistente preservando `agent_id`, contexto de página anterior e retornos A→B→A sem flicker, respeitando intervenção humana e devolvendo nomes reais de produtos/jornada ao WhatsApp; order bumps automáticos para comida (`foodCompositionStartingCents`), **Downsell** proativo em objeções de preço, upsell em entrega local preservando meio de pagamento original; *"A Mesma de Sempre"* com histórico de visitas e compra vs serviço; benefícios do lead com liberação em cancelamento; follow-up/abandono cobrindo página pública da loja/produto e agendamentos.
- **Onda 4 (Direct/Messenger, qualificação, Eliane e regressão permanente):** paridade em Instagram Direct e Facebook Messenger (perfil da profissão, `aiDisclosureMode`, base/catálogo, sinais de mídia, handoff real, balões curtos e desacoplamento de `whatsapp_opt_out`); qualificação sem acento/pontuação sensível e com contexto da loja no arquivo do lead (`storefrontJourney`); Eliane e `eliane-ecosystem-sync` atualizados para todas as instâncias ativas e cliques `/r/`; suíte permanente das 33 profissões (`tests/all-33-professions-regression.test.ts`).
- **Verificações e limites:** `tsc --noEmit` (0 erros), ESLint `--max-warnings=0` (0 erros/warnings), 26 suítes Vitest (460/460 testes), estresse lógico das 33 profissões (58/58), simulação real no Gemini `gemini-3.6-flash` (0/34 quebras em 8 profissões, 0/34 spam de áudio, 4/4 cenários proativos Onda 3) e build Docker na VPS aprovados. Candidata (`b/3131`) e HTTPS público: `/api/health` 200 com SHA `79bb900a`, páginas/assets 200, protegidas 307, APIs 401, Inngest GET assinado 200/67 funções, fallback `a/3130` saudável (`a3d523ab`) e IndexNow aceito. Sem novas migrations (preserva `0250` já aplicada em 05/12). **Pendências explícitas:** nenhum disparo real de WhatsApp ou cobrança real Asaas foi executado durante o deploy (homologação ao vivo com clientes reais permanece sob observação do titular); integrações PagBank e Mercado Pago seguem fora desta rodada.

## 05/12/2026 — Correção de timeout no reset assistido de lead (migration 0250 aplicada)

Migration **`0250`** (`0250_lead_reset_performance_and_timeout.sql`) aplicada e registrada no `supabase-db` às **20h52 BRT**. Aplicativo mantido na release **`a3d523ab`** (slot `a/3130`); branch `fix/lead-reset-timeout-20261205`, worktree `ConnectyHub-lead-reset-fix`.

- **Causa raiz verificada:** as tentativas de `POST /rest/v1/rpc/reset_lead_data_assisted` às 19h15 e 19h17 BRT falharam após 8s com HTTP `500` de 100 bytes (`SQLSTATE 57014`, `statement_timeout=8s` herdado do papel `authenticator`), agravadas por *sequential scans* em `connectyhub_webhook_deliveries` (1,24 GB / 277 MB heap sem índice iniciando em `webhook_event_id`), `conversation_messages`, `lead_message_archive`, `lead_record_archive`, `whatsapp_webhook_events`, `intelligence_events` (`payload->>'conversation_id'`) e `usage_events` (`agent_run_id::text`), além de revarredura completa de FKs em todas as passagens.
- **Alterações aplicadas no banco:** backup de schema salvo em `/var/backups/connectyhub/manual/lead-reset-perf-20261205/schema_pre_0250.sql`, ensaio transacional com `ROLLBACK` aprovado, criação online (`CREATE INDEX CONCURRENTLY`) de 11 índices validados (`indisvalid=t`, `indisready=t`), otimização BFS no loop de FKs e comparação UUID nativa em `usage_events` dentro de `public.reset_lead_data`, e `SET statement_timeout = '30s'` em `public.reset_lead_data_assisted` (preservando revogação de `reset_lead_data` para `anon`/`authenticated`/`service_role` e acesso exclusivo de `reset_lead_data_assisted` para `service_role`).
- **Validação e limites:** 17 testes Vitest/PGlite aprovados (incluindo `0250` + `0146` + `0226`); ensaio com `ROLLBACK` e `safeupdate` no lead `5210fb33-5191-4ad9-929a-8ea67559435d` (Pizzaria Macedo&Dias, 1.867 eventos de inteligência e 23 tabelas) concluído em **2,46s** (vs. timeout >8s anterior). Nenhum dado real de lead foi excluído; reteste real pelo botão **Resetar lead** na interface fica a cargo do titular (reabrindo acesso assistido caso a sessão de 30 minutos tenha expirado). Log estruturado de erro em `src/app/api/dashboard/leads/reset/route.ts` preparado no branch para o próximo deploy de app.

## 05/12/2026 — Nova Home ("Clone-se + Caixa de Ferramentas"), 3 chats no desktop e botão animado da Eliane (publicado)

Release **`a3d523ab21eb486a78f6feaf4ca669456ca551ba`** ativada em **a/3130**, às **19h04 BRT**, confirmada por HTTPS em `https://www.connectyhub.com.br/api/health`. Fallback **`90082d1c017963aee85a89c53856f7ce59491a70`** mantido em **b/3131** (sobre a base **`0ab2f56b`**). Branch `feat/home-clone-toolbox-20261205`, worktree `ConnectyHub-home-preview`.

- **Home pública redesenhada (`src/components/marketing/connectyhub-home.tsx` + `brand-icons.tsx` + `multichannel-phone-demo.tsx`):**
  - Hero com vídeo original dos robôs (brilho e máscara suavizados), botão de Start futurista com LED circulante rolando suavemente até `#planos`, ícones oficiais coloridos das redes visíveis no desktop e ocultos no celular, e badges `7 dias grátis`, `Sem cartão` e `Sem programar` em **1 única linha horizontal** no celular e no desktop.
  - Simulador realista multicanal (WhatsApp, Instagram Direct e Facebook Messenger com texto, citação, foto, vídeo, áudio e estados ao vivo): **3 celulares lado a lado rodando ao vivo no desktop** e 1 celular com abas e troca automática no celular.
  - Caixa de Ferramentas assistida em 5 abas com autoplay/pausa e títulos coloridos por módulo (preservando âncoras `#redes-sociais` e `#estudio-voz`); **6 diferenciais em 1 única linha horizontal no desktop** (`lg:grid-cols-6`); **card panorâmico integrado** reunindo `55 idiomas ativos + vendas rodando 24h` com os 4 cards de automações em 1 linha horizontal (`lg:grid-cols-4`); seção Do Iniciante ao Corporativo com toggle `Iniciante | Business` restrito ao celular; vitrine de Soluções dedicadas; menu enxuto (`xl:flex`) e remoção do Toast FOMO fictício e do bloco repetido Bot vs Clone.
  - **Botão flutuante animado da Eliane:** removida a barra fixa `.whatsapp-dock` do rodapé e substituída por avatar circular compacto no canto inferior direito tocando `/brand/eliane-whatsapp-loop.mp4` (97 KB, 240×240 sem áudio) + poster `/brand/eliane-whatsapp-poster.jpg`, ícone WhatsApp e pílula `Falar com Eliane`.
- **Permissões e cookies compactos (`connecty-tracker.tsx` e `google-analytics.tsx`):** barrinha escura translúcida de 1 linha (solicitação unificada em 1 toque para Push/GPS, dispensa por sessão e preservação integral dos eventos enviados ao arquivo do lead) + aviso de cookies compacto no mesmo padrão visual, sem sobreposição.
- **Verificações:** ESLint (`--max-warnings=0`), TypeScript (`tsc --noEmit`), 37 testes Vitest, conferência visual em desktop (`1440×900`) e celular (`390×844`) e build Docker na VPS aprovados. Candidata (`a/3130`) e HTTPS público: `/api/health` 200 com SHA `a3d523ab`, Home e assets 200, protegidas 307, APIs 401, Inngest GET assinado 200/67 funções e IndexNow aceito. Sem migrations, alterações de cobrança ou disparos externos.

## 04/12/2026 — Edição de grupos e análises detalhadas (publicado)

Release `d60c013e0e68901f64d86e9277a86809439650b6` publicada em b/3131 às aproximadamente 13h18 BRT, para admin e clientes. Fallback `5e7b94560e7ba32a3dbdeb1fd4808efe7d70c938` preservado em a/3130. Inclui edição atômica de grupos, reagrupamento com comprovantes locais, seleção aderente, destaque do resultado, abas de análise e métricas opcionais Instagram sem duplicar visualizações cruzadas.

Validação: 273 testes sociais aprovados, TypeScript, ESLint e build concluídos. Migration 0249 aplicada com backup e ensaio com rollback; 30 grupos existentes preservados. Candidata e domínio público passaram health com SHA correto, páginas públicas 200, rotas admin/cliente protegidas 307, APIs de grupos/insights sem sessão 401, asset 200 e GET Inngest assinado 200 com 67 funções. Conferência autenticada do admin confirmou controles de agrupamento, métricas reais Instagram, prévia carregada com controles e sem erro de vídeo/console. Fluxos de edição e reagrupamento admin/cliente foram exercitados com fixtures, sem salvar alterações nos grupos reais.

`FACEBOOK_VIDEO_PUBLISHING_ENABLED=true` confirmado na versão ativa. Formato completo homologado com vídeo técnico não publicado de 96 segundos; teste e arquivo removidos, sem postagem social pública. Consulta real retornou retenção Facebook com 41 pontos e taxa de pulos Instagram; público e países Facebook não retornaram para o conteúdo consultado. Rótulo IA no vídeo completo continua exigindo Meta Business Suite. [Escopo, evidências e limites](melhorias-publicacoes-2026-12-04.md).


## 04/12/2026 — Agrupamento visível, reprodução e análises por conteúdo (publicado)

Implementado no checkout `ConnectyHub-social-expansion`: modo Agrupar conteúdo com caixas, linhas destacadas, seleção persistente entre filtros/páginas, contador, revisão e selo Agrupado. Grupos existentes preservados; confirmação continua nos endpoints autorizados por organização, uma publicação por rede. Removido o limite visual obsoleto de quatro redes; contrato existente aceita até sete (X permanece somente admin).

Detalhes usam prévia em celular, vídeo direto com controles, player oficial sob clique para YouTube/TikTok e alternativa explícita quando só há capa ou vídeo privado/restrito. Comparativo por rede com métrica selecionável e cobertura; dados ausentes nunca viram zero. Relatórios do YouTube existentes passam a mostrar distribuições em gráficos. Facebook ganha consultas opcionais de retenção, países e idade/gênero, verificando propriedade do vídeo e permissões antes de consultar. Segmentos Facebook preservam a escala do provedor; não são sobrepostos artificialmente ao percentual do YouTube. Demografia Facebook é contagem de visualizações; YouTube é participação. Instagram/TikTok não recebem curvas fictícias nem demografia de conta atribuída ao vídeo.

Validação local: 42 testes em 11 arquivos aprovados; navegador com fixture sem acesso às APIs de produção confirmou seleção de duas redes, confirmação, linha agrupada, comparativo e reprodução do MP4 com avanço do tempo. TypeScript e ESLint sem erros; suíte adicional de métricas/cache/preview com 52 testes em 12 arquivos aprovada; build de produção concluído. Não houve publicação social, alteração de grupo real, migração ou mudança de permissões. Release `5e7b94560e7ba32a3dbdeb1fd4808efe7d70c938` ativada em a/3130; fallback `3b131637dc61f250334e08c73f5f1343f9148090` preservado em b/3131. Candidata e HTTPS público: health com SHA correto, três rotas públicas 200, duas rotas protegidas 307, APIs de grupos/insights sem sessão 401, asset 200 e GET Inngest assinado 200 com 67 funções. Retorno real dos novos relatórios opcionais Facebook e reprodução de cada vídeo externo continuam dependentes da rede e ainda não foram homologados com conteúdo real nesta entrega; a conferência de interface usou fixture local.

Fontes: [Facebook Video Insights](https://developers.facebook.com/docs/graph-api/reference/video/video_insights/), [Instagram Media Insights](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights), [player TikTok](https://developers.tiktok.com/docs/en/embed-player). Consulta 04/12/2026. Consultas detalhadas continuam com cache de até uma hora.


## Threads e LinkedIn — conferência dos portais, 04/12/2026

Titular reafirmou **X exclusivo do admin** e autorizou concluir liberações Threads/LinkedIn para clientes. Portais autenticados conferidos, sem nova submissão possível nesta consulta e sem alterar flags globais, credenciais ou acessos de clientes.

- **Threads:** Meta contabiliza `threads_basic` 18 chamadas, `threads_content_publish` 3 e `threads_manage_insights` 4; os três constam **Completed** em Testing. O agregado do caso de uso permanece Testing in progress por permissões adicionais não implementadas, que não integram o escopo desta fase. `Add to App Review` continua desabilitado. A revisão `1123065153928058` permanece **Review in progress** para `read_insights` e `instagram_manage_insights`, sem Threads na solicitação. A coexistência com a revisão atual sugere bloqueio de nova submissão, mas o painel não apresentou justificativa explícita para o botão desabilitado. Não cancelar a análise existente nem forçar o botão. Falta gravação própria do fluxo Threads e envio das três permissões quando disponível; não reutilizar a demonstração TikTok.
- **LinkedIn:** app `265201065`, Community Management API **Development Tier / Review in progress**, etapa **1 of 2 — Access Form Review**. Portal informa possível contato no e-mail empresarial em 10–14 dias úteis para documentação adicional; isso não é prazo garantido de aprovação. Não há complemento solicitado na tela. Tentativa de abrir `Share on LinkedIn` mostrou restrição: outro produto solicitado/adicionado exige exclusividade por motivos legais e de segurança; nenhum acesso foi solicitado ou concedido por esse clique.
- **Etapa posterior LinkedIn:** documentação oficial exige Development aprovado, integração demonstrada e gravação para solicitar **Standard**, destinado à produção. Desenvolvimento limita 500 chamadas/app/dia e 100/membro/dia. Conector atual implementa Páginas, não perfis pessoais. Faltam aprovação inicial, OAuth/piloto real e pedido Standard; não ligar globalmente apenas com a aprovação Development.
- Preparação e textos de revisão: [liberacoes-threads-linkedin-2026-12-04.md](liberacoes-threads-linkedin-2026-12-04.md). Nenhuma nova publicação, cobrança ou mensagem ao suporte nesta conferência.

## TikTok — revisão reenviada e recebida, 04/12/2026 às 09h36 BRT

Solicitação de produção do app ConnectyHub `7702129647836678196` enviada com autorização explícita do titular. Portal confirmou **“Seu aplicativo foi enviado para análise”**, banner **“Esta versão do ConnectyHub está em análise”** e histórico de Rejeitado para Em análise em 04/12 às 09h36. [Solicitação](https://developers.tiktok.com/app/7702129647836678196/pending#app-review).

- Anexo único: `ConnectyHub-TikTok-Demo-Final-20261204.mp4`, gravação manual do titular, 3m18s, aproximadamente 10 MB. Substituídos os quatro anexos anteriores; URL completa, OAuth, consentimento, Direct Post privado, Publicada e resultado no TikTok descritos no formulário. Ícone oficial 1024 do projeto recolocado porque o formulário o exigiu ao voltar ao rascunho.
- Mantidos Login Kit e Content Posting API com Direct Post; escopos solicitados `user.info.basic`, `video.publish`, `video.list` e `video.upload` incluído pelo portal sem controle individual de remoção. Explicado expressamente que o OAuth não solicita `video.upload` e o aplicativo não usa esse fluxo separado. `video.list` suporta vídeos públicos próprios; este teste privado demonstra a explicação de métricas indisponíveis, não resultados públicos.
- **Pendente:** decisão da análise, incluindo suficiência da evidência para `video.list`. O portal alerta possíveis atrasos por volume, sem prazo firme. Não aprovado nem liberado para todos os clientes; flags e pilotos de produção preservados. Nenhum deploy, nova publicação social ou ampliação de acesso nesta submissão.

## TikTok Buffalo — teste manual pós-correção confirmado, 04/12/2026 às 09h25 BRT

Gravação do titular `Gravação de Tela 2026-12-04 092627.mp4` conferida com URL/interface completas, OAuth oficial e retorno, consentimento, envio privado, estado Processando visível, transição para Publicada e abertura do vídeo na própria conta TikTok. Post `a673cab2-641a-4fc0-aea9-f6cda1b71c52`, entrega `feaa3b83-4c0e-4e7d-9f82-f0dc757917b4`, legenda `teste de publi 03`, SELF_ONLY: aprovado às **09h25m20,039s**, confirmação published às **09h25m39,725s**, sem erro: **19,686 segundos** até a confirmação persistida. A UI muda para Publicada em aproximadamente 2m53s da gravação e os detalhes mostram a explicação de métricas privadas sem erro de ID. Vídeo TikTok `7715423948065803540` visível com a mesma legenda em aproximadamente 3m10s. Health público mantém release `3b131637dc61f250334e08c73f5f1343f9148090`.

Isso homologa uma publicação real privada e a melhora de latência nesse teste; não garante esse tempo para todos os envios nem comprova liberação pública do app. A página nativa TikTok mostrou aviso transitório antes de carregar; uma segunda aba antiga da ConnectyHub mostrou Rascunho ao retornar no fim. Não confundir essa aba com a que exibiu a transição completa, nem afirmar que toda a gravação ficou sem qualquer aviso. Cópia compacta integral e versão encerrada após o resultado no TikTok preparadas em Downloads/tiktok-revisao-20261204-manha; original preservado. Revisão do provedor ainda não reenviada nesta conferência.

## Publicação social responsiva e métricas TikTok privadas — publicado, 04/12/2026 às 00h29 BRT

Release **3b131637dc61f250334e08c73f5f1343f9148090** ativa em **b/3131**, health HTTPS público confirmado. Fallback **7813f7631f073f6cc594b0379d182a390ac48244** preservado em a/3130. Branch `codex/social-expansion-20261203`; nenhuma migration ou mudança de credenciais/permissões.

- Aprovação/retry autorizado persiste antes de emitir evento de processamento imediato; falha de emissão preserva a aprovação e a recuperação por cron. Worker social separado da manutenção/analytics, cron de **um minuto**, concorrência limitada, leases originais preservados. TikTok em processamento recebe próxima consulta em 15 segundos, com até três acompanhamentos curtos por execução. Erros mantêm backoff; envios incertos não são repetidos automaticamente. O tempo do provedor continua variável.
- Painéis cliente/admin abrem em **Todas**, incluindo fila/processamento; aba **Em processamento** separa entregas atuais de agendamentos futuros e canceladas. Atualização a cada dez segundos durante pendências e ao voltar à aba; demais casos permanecem em 30 segundos. Publicada exige confirmação real.
- Métricas da lista e dos detalhes ignoram protocolos TikTok `v_pub_url~...` como IDs públicos. Publicação privada confirmada permanece Publicada, com explicação da indisponibilidade de métricas; API mantém validação rigorosa de IDs. Não houve alteração retroativa artificial do estado nem nova postagem de teste.
- **50 testes/10 arquivos passaram**, TypeScript e ESLint aprovados; build de produção com 144 páginas concluído. Smoke candidata: health/pública 200, página privada 307, API sem sessão 401; Inngest GET assinado autenticado com **67 funções**. Registro do mesmo app atualizado após ativação; banco Inngest confirmou cron/evento/concorrência do novo worker e execução natural iniciada em 04/12 às 00h30m59s, sem erro de registro do app.
- **UI real Luna/Buffalo, Chrome connectyhub02:** abas Todas/Em processamento presentes, teste das 00h04 listado Publicada. Detalhes de `teste 02`, tanto Visão geral quanto TikTok, mostram **Publicação confirmada** e a explicação de vídeo privado, sem **Identificadores de publicação inválidos**. Aba corrigida deixada aberta. X continua ausente do filtro cliente.
- Limite: latência do próximo envio completo ainda deve ser medida no teste manual do titular; os testes anteriores foram executados na versão anterior. Nova gravação sem o erro e reenvio da análise TikTok seguem pendentes. Não afirmar app aprovado para todos os clientes.

## TikTok Buffalo — publicação privada confirmada, 04/12/2026 às 00h00 BRT

Nova tentativa do titular: post `48d251f2-9b20-4d51-8f71-da4cb94779b2`, entrega `7979c6ed-0af5-424a-b0bb-fbc7b96b903a`, privacidade `SELF_ONLY`. Aprovada em 03/12 às 23h52m11s; TikTok aceitou o envio no ciclo de 23h55. Titular confirmou o vídeo na conta antes da próxima consulta. Em 04/12 às **00h00m05s**, o worker consultou o resultado e persistiu **published**, sem erro; como privado, resultado sem URL pública, usando o identificador de envio retornado pela API. Não foi necessário reenviar nem alterar manualmente o estado.

O processamento/consulta do provedor ocorre a cada cinco minutos; a página consulta o banco a cada 30 segundos quando visível. A ausência temporária na lista foi explicada pela lacuna de queued/processing já registrada abaixo. A confirmação no banco está verificada; a renderização final no navegador do titular não foi inspecionada nesta consulta. Correção da lacuna de UI e nova demonstração manual completa continuam pendentes; não confundir sucesso do piloto privado com aprovação geral do app.

## TikTok Buffalo — gravação manual e recusa do envio, 03/12/2026 às 23h45 BRT

Titular gravou o fluxo real de Luna/Buffalo até a aprovação. Interface e URL completas visíveis, autorização oficial TikTok e retorno presentes. Conexão renovada às 23h39m57s com `user.info.basic`, `video.list` e `video.publish`. A entrega `fad1be00-efcd-4409-96ab-b89f90c844fc`, aprovada às 23h41m27s, foi processada às 23h45 e terminou **failed** com `unaudited_client_can_only_post_to_private_accounts`; nenhum ID/link de publicação. O teste usou **Seguidores**, incompatível com a restrição **Somente eu/SELF_ONLY e conta privada** do cliente API ainda não auditado. Não reenviado nem alterada a privacidade nesta conferência. TikTok geral continua dependente de aprovação.

Cópia integral da gravação reduzida de 178,8 MB para 8,8 MB, original preservado; falta gravar publicação concluída antes do reenvio da revisão. Lacuna de UI: envios imediatos queued/processing não aparecem nas abas atuais durante a espera; falhas atendem à aba Com erro. Diagnóstico documentado, sem nova alteração de código/release. [Evidência e próximo teste](tiktok-demonstracao-buffalo-2026-12-03.md).

## X exclusivo do admin e redes visíveis ao cliente — publicado, 03/12/2026

Release **7813f7631f073f6cc594b0379d182a390ac48244** ativa em **a/3130**, confirmada por HTTPS às **23h22 BRT**. Fallback **3eaba714761ad1b9617e2fa5036ea1803b291cf7** preservado em b/3131. Branch/checkout `codex/social-expansion-20261203` / `ConnectyHub-social-expansion`, preservando a linhagem de produção.

- Decisão do titular: **X somente na operação administrativa própria**. Removido dos cartões, filtros e destinos do cliente; OAuth, leitura e aprovação do cliente recusam X. O worker/uso de tokens também exige a organização interna configurada, mesmo se a flag global ou lista de piloto incluir outra empresa por engano. Orçamento anterior US$ 5 para testes e recarga automática desligada preservados; nenhuma recarga ou nova publicação nesta entrega.
- Facebook/Instagram, YouTube e WhatsApp mantidos nos fluxos existentes; conexões e permissões próprias continuam necessárias. Threads e LinkedIn aparecem como **Em breve** para clientes. TikTok geral passa a respeitar aprovação/piloto; preservados os pilotos ConnectyHub Interno e Buffalo Mass. Pizzaria estava `reconnect` e não foi reativada.
- Flags de produção: `X_ADMIN_ORGANIZATION_ID` aponta somente à organização interna; `X_OAUTH_ENABLED=false`, consumo pago e piloto interno mantidos. `TIKTOK_OAUTH_ENABLED=false`; listas exatas de OAuth e consentimento de insights incluem somente Interno/Buffalo. Concessões atuais não foram ampliadas automaticamente: video.list depende de nova autorização do titular no fluxo de teste. Threads/LinkedIn e OAuth de insights global permanecem sem liberação geral.
- **94 testes direcionados aprovados**, TypeScript, ESLint e build/144 páginas aprovados. Smoke candidata: públicas 200, privadas 307, APIs sem sessão 401, flags conferidas no container. Ativação guardou SHA anterior; health público confirmou a nova versão. Sem migration. Notificação IndexNow aceita.
- **Sessão real de Luna, Chrome connectyhub02:** Conexões sem X, Threads/LinkedIn Em breve, YouTube conectado e TikTok conectado à Veste Brasil. Filtro de Publicações sem X. Consulta direta de conteúdo X autenticada recusada com “X é exclusivo do painel administrativo da ConnectyHub.” **Admin próprio:** X/Threads/TikTok/YouTube continuam conectados; LinkedIn Em breve. Nenhum novo envio social foi aprovado nesta verificação.
- Google Auth Platform conferido: youtube.readonly/upload, analytics.readonly, adwords, content e escopos Tag Manager exibem verificados. Isso comprova os escopos, não todos os produtos do Google nem vínculos completos de cada cliente. Google da Buffalo continua autorizado com seleção de conta pendente.
- **TikTok: produção Not approved**, comentário atual do revisor exige URL/interface completas e navegação manual sem agentes de IA ou automação. Titular escolheu Buffalo/Luna e conta de teste Veste Brasil. URL completa ativada no navegador correto, gravador preparado e clipe neutro de seis segundos criado em Downloads. **A gravação manual completa e o reenvio ainda não foram feitos**. [Roteiro e pendências](tiktok-demonstracao-buffalo-2026-12-03.md).

## Expansão social — publicada para pilotos, 03/12/2026

Release **3eaba714761ad1b9617e2fa5036ea1803b291cf7** ativa em **b/3131**, confirmada por HTTPS às **22h04 BRT**; fallback **1dd96a7607aa109408a00bc65daa6f16e9e63e40** preservado em a/3130. Inclui a produção anterior 1059d39b. Checkout isolado `ConnectyHub-social-expansion`, branch `codex/social-expansion-20261203`; não publicar o checkout principal antigo sobre esta versão.

- Threads, X e LinkedIn (Páginas) implementados para autorização, vídeo e métricas de publicação, com isolamento por empresa e disponibilidade condicionada à configuração/aprovação. **0248 aplicada e registrada** após backup e ensaio com rollback. Credenciais X/LinkedIn/Threads cifradas no cofre e verificadas.
- **X:** titular concluiu pagamento manualmente; saldo US$ 5 confirmado no console, teto US$ 5 e recarga automática desligada. Uso pago habilitado somente no piloto ConnectyHub Interno; habilitação global permanece desligada. OAuth da @ConnectyHub autorizado; **vídeo publicado em 03/12 às 21h35 BRT**, recibo 2128649251144061262 e reprodução visual confirmados no X. Métricas públicas retornaram e foram persistidas às 21h35min49s; alcance e tempo assistido não informados. Piloto homologado para esta conta, sem afirmar liberação comercial de todos os clientes.
- **Threads:** callbacks e credenciais salvos; piloto de publicação/métricas restrito à ConnectyHub Interno. Convite de Threads Tester enviado e aceito pela @connectyhub.ai, com termos autorizados pelo titular. **OAuth concluído às 22h09 BRT**, perfil 30747042591562436, três permissões concedidas e tokens cifrados. **Vídeo publicado às 22h15 BRT**, recibo 17992365141109054, reprodução visual e métricas de visualizações/curtidas/comentários/compartilhamentos confirmadas e persistidas. Alcance, salvamentos e tempo assistido ausentes, sem inventar zeros. Piloto homologado para esta conta; liberação geral de clientes ainda depende da revisão. Revisão Threads não enviada (botão desabilitado na última conferência). **LinkedIn:** callback salvo, Community Management em análise. **Google Business Profile:** pedido recebido sob protocolo **5-4392000041883**, após confirmação do titular sobre os 60 dias. Conector ainda pendente.
- **319 testes sociais aprovados, dois ignorados**, TypeScript, ESLint e build aprovados. Nova candidata verificada com proteção de rotas, assinatura inválida de exclusão rejeitada (400), piloto restrito e Inngest autenticado/66 funções. Candidata: páginas públicas 200, áreas privadas 307, API privada 401; Inngest assinado 200/autenticado/66 funções. Versão pública confirmada. UI desktop e celular conferida. Publicação real dos pilotos X e Threads confirmada; LinkedIn ainda sem postagem real validada.

[Plano, evidências e pendências](expansao-redes-sociais-2026-12-03.md).

## Histórico sem respostas e agentes desligados — publicado, 03/12/2026

Release **33274835f3e1d81b58da0578c4489621244c4641** ativa em **a/3130**, às **16h52 BRT**, confirmada por HTTPS. Fallback **bbb4f6435d0f5c63b44b224c550399b02b8108ee** em **b/3131**. Fonte: branch `codex/whatsapp-history-safety-20261203`, checkout `ConnectyHub-whatsapp-history`; não publicar o checkout principal antigo sobre esta versão.

- Lotes de histórico (inclusive `event=messages` com `batchHistoryStatus`) não acionam respostas, notificações ou retomada automática. Mensagens sem horário válido, anteriores à criação da instância ou atrasadas mais de 15 minutos não iniciam atendimento. Opt-out explícito preservado. Horários de IA configurados podem aguardar mensagens que eram novas ao chegar; nunca liberam histórico importado.
- Estado atual de agente/instância/execução conferido antes de geração e envio. Desativação, desconexão ou cancelamento interrompem o próximo envio; pedidos já aceitos pelo provedor não são desfeitos.
- Novos agentes cliente/interno, cópias e novas instâncias/instâncias recuperadas começam desligados, preservando as demais preferências. Configurar e ativar em Comportamento é uma ação explícita; conectar o número não ativa o atendimento.
- **Ivan:** execução pendente cancelada com backup privado; agente e instância permanecem desligados. Às 16h52: zero execuções pendentes/em andamento; último envio da IA às 16h02min57s, 23 saídas em 11 conversas no incidente. Não reativado nesta correção.
- **309 testes direcionados**, ESLint, TypeScript e build aprovados; candidata/público com autenticação preservada e Inngest autenticado/66 funções. Sem mensagens reais de teste, novas gerações, migration ou ajuste financeiro. Consumo do incidente ainda sem conciliação nesta intervenção. Uma falha textual preexistente de teste de interface está documentada.

[Diagnóstico, contenção, limites e publicação](whatsapp-historico-ativacao-2026-12-03.md).

## Landing compacta e menus públicos unificados — publicado, 03/12/2026

Release **bbb4f6435d0f5c63b44b224c550399b02b8108ee** ativa no **slot b/3131**, às **13h41 BRT**, com SHA confirmado por HTTPS. Fallback **3ba3791f76ba0d6d7fec445add72560c6e8a4e51** em **a/3130**, já compatível com os contratos de vídeo/publicação. Branch `codex/video-orders-20261203`, checkout `ConnectyHub-video-orders`.

- Landing com cards e espaçamentos menores, comparação referência/clone lado a lado no celular e botão de ampliação, quantidades de edição/clone em duas colunas. Medição pública: 400px de largura, altura 7.736 → 5.370px (~31% menor); 1440px, 6.996 → 5.253px (~25% menor).
- Soluções agora tem apenas Desenvolvimento sob medida e Produção e edição de vídeos. Planos na landing de vídeos aponta para #valores; demais páginas preservam /#planos. API usa o mesmo PublicSiteHeader da home, soluções, desenvolvimento e vídeos, incluindo menu móvel, Entrar e Teste grátis.
- ESLint e build/TypeScript aprovados. Navegador real no domínio público em 320/400/768/1440px: sem overflow horizontal nem erros JS; ampliação e valores mistos conferidos. Menus das cinco páginas públicos conferidos em 400/1440px; clique Planos permanece na landing e mostra contratação. Candidata/público: páginas/asset 200, áreas protegidas 307 e APIs 401; API docs 200, fixture QA 404. Inngest assinado 200, autenticado, 66 funções. Sem novas migrations, mudanças comerciais, cobranças ou postagens.

[Escopo e evidências](layout-videos-menu-publico-2026-12-03.md).

## Portfólio, oferta de vídeos e publicação separada — publicado, 03/12/2026

Release **3ba3791f76ba0d6d7fec445add72560c6e8a4e51** ativa no **slot a/3130**, às **13h11 BRT**. HTTPS público confirmou a versão; fallback **c2c93e1a500fad26e249b597626829cf583fdd53** preservado em **b/3131**. Branch `codex/video-orders-20261203`, checkout `ConnectyHub-video-orders`. Esta entrega substitui as pendências comerciais e de portfólio do registro inicial de hoje; não publicar o checkout principal antigo sobre esta versão.

- Topo e VSL mantidos; corpo reduzido com **36 produções completas**, começando por Magno/Eliane, categorias distintas, carrossel e comparação de fotografias/folhas/referências com clones. Autorização pública confirmada pelo titular para a pasta Edição video AI. **79 assets públicos e 36 respostas Range** verificados; originais preservados.
- **Oferta habilitada** e catálogo direto ativo: VIDEO_EDIT R$250, VIDEO_CLONE a partir de R$600 e SOCIAL_PUBLISHING R$99/mês por empresa. Compra única: 5% a partir de 4, 8% a partir de 8, somando tipos; mensal: 5%/10%/15% consecutivos, sem acumular. Termos aceitos são registrados na compra. Gravação não incluída; sem promessa de 90s integrais de geração, fidelização ou expiração automática de saldo.
- Cliente e admin mantêm fluxos separados de materiais/briefing, produção, revisão, entrega e saldo pago por produção. Publicação é produto independente: pagamento confirmado e vigente libera somente as ferramentas sociais da empresa, com biblioteca de 2 GB/100 arquivos, sem agente/IA/gestão humana. Planos que já incluem publicação não exigem compra duplicada. O checkout retorna ao vídeo selecionado quando veio de uma entrega.
- Migrations **0245, 0246 e 0247** aplicadas e registradas. Backup prévio `/var/backups/connectyhub/manual/video-completion-20261203/`. SQL, TypeScript, ESLint e build aprovados; **151 testes passaram**, um preexistente ignorado. Candidata e HTTPS público: páginas 200, áreas privadas 307, APIs 401, assets acessíveis. Inngest GET assinado autenticado com **66 funções**, sem execução de eventos. Interface real conferida em desktop/390px, 36 trabalhos/11 edições, valores mistos e sem erros JS.
- **Limite de homologação:** não houve pagamento real, cadastro com envio de OTP ou postagem em rede; esses resultados externos permanecem pendentes de teste real. Disponibilidade das redes depende das permissões/aprovações vigentes dos provedores. Em rollback para c2c, desabilitar as ofertas e produtos novos antes da troca, preservando dados e migrations.

[Detalhes, valores e acervo](videos-portfolio-publicacao-2026-12-03.md).

## Serviços de vídeo — publicado para testes, 03/12/2026

Release **c2c93e1a500fad26e249b597626829cf583fdd53** ativa no **slot b/3131**, às 10h29 BRT. Saúde HTTPS pública confirmou o SHA; **ae5db575402d8f0ebbafb3fddd4c8205fe99e939** preservada no **slot a/3130**. Código na branch `codex/video-orders-20261203`, worktree `C:/Users/conne/Documents/ConnectyHub-video-orders`; não publicar o checkout principal antigo sobre esta versão.

- Cadastro específico de serviços → checkout existente fora do painel → Meus vídeos após aprovação. Compra única e mensal, mistura de edição e clone; conta de serviços sem concessão de SaaS/teste de agente. CTA/configurador integrados à landing, topo e VSL preservados.
- Cliente `/dashboard/meus-videos`: materiais originais, informações do conteúdo/imóvel, observações, envio, acompanhamento e entregas. Admin `/admin/producao-videos`: fila de pedidos enviados, briefing e devolução de prévias/finais. Saldo pago contado por produção e protegido em transação, sem duplicar por anexos ou ajustes.
- Migrations **0243 e 0244** aplicadas e registradas. Bucket `video-service` privado; uploads em blocos de 8 MB, download autenticado com Range. Backup anterior em `/var/backups/connectyhub/manual/video-services-20261203/` (schema e catálogo). Ensaio 0243 com ROLLBACK antes da aplicação. 0244 exige reconciliação de cobrança emitida antes de cancelar renovações.
- **108 testes focados** passaram, incluindo SQL isolado, quota, idempotência, cancelamento, privacidade/download, navegação e regressões de cobrança/cadastro. ESLint e build de produção aprovados. Interface com fixtures e candidato real conferida em desktop e 390 px. Candidato e HTTPS público: páginas 200, protegidas 307, APIs 401/403, 19 assets 200, rota temporária de QA 404. Inngest GET assinado: autenticado, 66 funções; sem executar funções.
- Storage real: upload assinado de 8 MB, download com hash idêntico, acesso público bloqueado e remoção do objeto de teste confirmada (zero objetos verification remanescentes). Nenhum arquivo original de cliente foi modificado.
- **Oferta desabilitada**, preços ainda propostos, condições vazias e produtos VIDEO_EDIT/VIDEO_CLONE em rascunho/direct. Zero compras e pedidos reais gerados no teste. Admin pode configurar a oferta após a aprovação comercial. Não houve pagamento real, envio de mensagem ou postagem social. Cadastro completo/OTP e compra real por cliente comum ainda precisam de homologação.
- Publicação social reaproveita o acesso dos planos existentes e abre o estúdio com cópia da entrega; produto separado de publicação depende de preço/termos. Portfólio completo aprovado em prévia permanece separado desta publicação; não foram publicadas mídias privadas de clientes. [Fluxo, implementação e limites](servicos-videos-2026-12-03.md).


## Grupos, canais e status unificados dentro de Publicações — publicado, 02/12/2026

Produção **eeef3b399083f023af052e51437a6052b66ecfb9**, slot **b/3131**, às 21h18 BRT; fallback **fb83a50c** preservado no **a/3130**. Sem nova migration (preserva migration `0241`). Reorganização de navegação nos painéis Admin e Cliente conforme decisão do titular:

- **Nova aba dedicada em Redes sociais / Publicações:** `/admin/redes-sociais/whatsapp` e `/dashboard/redes-sociais/whatsapp` (**Grupos, canais e status**) reúnem a gestão de grupos/canais, publicação no Status e criação de automações exclusivas de WhatsApp ao lado de Publicações, Calendário, Biblioteca e Contas conectadas (também listado no menu lateral em Redes sociais e como 3ª opção em **Criar publicação → Somente WhatsApp**). Conta de revisão Meta segue isolada sem acesso à rota `/dashboard/redes-sociais/whatsapp`.
- **Remoção da duplicidade em Automações:** removida a aba de grupos/canais/status de `/admin/automacoes` e `/dashboard/automacoes`, mantendo Automações focada em relacionamento/cobrança/pedidos e unificando todo conteúdo de redes sociais (incluindo WhatsApp) em Publicações.
- **Verificações:** `tsc --noEmit` (0 erros), ESLint `--max-warnings=0` (0 avisos), `tests/social-access.test.ts` (6/6) e testes sociais/WhatsApp aprovados; smoke candidata (`3131`) e HTTPS público (`www.connectyhub.com.br`) com 4 rotas públicas `200`, 6 rotas protegidas `307` (incluindo `/admin/redes-sociais/whatsapp` e `/dashboard/redes-sociais/whatsapp`), APIs `401` e Inngest autenticado (`200`, 66 funções). Nenhum disparo externo realizado. Branch `feat/stories-and-whatsapp-publishing-20261202`, checkout `ConnectyHub-video-flow`.

## Stories (Instagram/Facebook), WhatsApp em Publicações e paridade no Admin Automações — publicado, 02/12/2026

Produção **fb83a50c547992ff72317c33ed0d107279e73086**, slot **a/3130**, às 19h37 BRT; fallback **b04ec139** preservado no **b/3131**. Entrega das 4 fases aprovadas no fluxo compartilhado cliente/admin:

- **Fase 1 (Paridade no Admin Automações):** `/admin/automacoes` passa a carregar o workspace real de grupos, canais e status do WhatsApp da plataforma (`AdminWhatsappCampaignsConsole`) na primeira aba **Grupos, canais e status**, equiparando o painel admin ao painel do cliente.
- **Fase 2 (Instagram Stories e Facebook Stories no Estúdio de Vídeo):** o cartão unificado **Meta · Instagram e Facebook** permite selecionar **Reels**, **Stories** ou ambos independentemente, com validações técnicas dedicadas (3s–60s, até 100 MB no Instagram Stories; 3s–60s e 9:16 no Facebook Stories), prévia dedicada no mockup de celular (sem legenda escrita, conforme comportamento das APIs) e envio pela fila independente (`media_type=STORIES` / `video_stories`). TikTok permanece apenas em feed, sem botão falso para Stories (não suportado pela TikTok Content Posting API v2).
- **Fase 3 (WhatsApp Status, Grupos e Canais no Estúdio de Vídeo):** novo destino **WhatsApp** em **Onde publicar**, com seleção automática quando há uma instância conectada (seletor exibido apenas quando há mais de uma), checkboxes para **Status** (`whatsapp_status`, até 90s / 64 MB) e **Grupos e Canais** (`whatsapp_groups`, até 64 MB com busca e seleção múltipla), entregas independentes via UAZAPI (`fetchWhatsappOutbound`, checkpoint por grupo/canal e proteção contra reenvio incerto) e integração total com a retenção automática de 24h (o vídeo só entra na contagem de 24h após confirmação de todos os destinos, incluindo Stories e WhatsApp).
- **Fase 4 (WhatsApp em Fotos e Carrosséis):** `MetaOrganicConsole` ganhou o bloco opcional **Também publicar no WhatsApp** conectado à nova rota `GET/POST /api/dashboard/social/whatsapp-share`, permitindo enviar a mídia atual e legenda para **Status**, **Grupos** e **Canais** mediante clique explícito.

Migration **0241** (`0241_social_stories_and_whatsapp_targets.sql`) aplicada no `supabase-db` após backup privado (`/var/backups/connectyhub/manual/stories-whatsapp-20261202/social_tables_pre_0241.dump`) e ensaio transacional com rollback: amplia `social_deliveries_target_check` para os 8 destinos e `approve_social_post` para até 8 entregas. **230 testes em 47 arquivos Vitest** (incluindo testes unitários de Stories/WhatsApp e teste PGlite da migração `0241`), TypeScript (`tsc --noEmit`), ESLint (`--max-warnings=0`) e build Docker na VPS aprovados; smoke candidata/público (4 rotas públicas 200, 4 rotas protegidas 307, 2 APIs protegidas 401, Inngest autenticado com 66 funções e fallback `b/3131` saudável) aprovado. **Pendência externa explícita:** nenhum post real foi disparado para contas externas de Instagram Stories, Facebook Stories ou WhatsApp Status/Grupos durante o deploy; a validação ao vivo com mídia real permanece sob conferência do titular. Branch `feat/stories-and-whatsapp-publishing-20261202`, checkout isolado `ConnectyHub-video-flow`. [Evidências](publicacao-stories-whatsapp-2026-12-02.md).

## Estúdio de publicação de vídeos em 3 etapas e limite de 2 GB — publicado, 02/12/2026

Produção **b04ec13993b07f0f901991e041c838b2bd56a6ca**, slot **b/3131**, às 16h17 BRT; fallback `082872f4` preservado no **a/3130**. Inclui correções visuais e de rótulos sobre `082872f4` (15h54 BRT): balõezinhos `(i)` em azul `#2F5BEA` com texto branco explícito e contraste branco restaurado no celular/abas (contornando a regra legada `.text-white` de `globals.css`), remoção do fallback `external_account_label` ("Conta de anúncios") dos cartões Facebook/Instagram e clareza no controle `Exibir também no feed do perfil` do Instagram Reels; somado ao refinamento de cards em 2 colunas, bloco Meta unido, quadro da capa logo abaixo do celular e mensagens sem o termo "API".

Novo fluxo compartilhado cliente/admin em 3 etapas reais (stepper horizontal em linha única no celular), prévia imediata em celular 9:16 alternável por rede, barra fina de upload/validação no topo e correção de mensagens contraditórias, reload e respostas fora de ordem. Biblioteca, envios recentes e escolha de armazenamento removidos da criação (aba Biblioteca e análise IA preservadas). Controles ponta a ponta adicionados: TikTok (`is_aigc`, `video_cover_timestamp_ms`), YouTube (`paidProductPlacementDetails`, `categoryId`), Instagram Reels (`share_to_feed`, `thumb_offset`) e Facebook Reels (`is_ai_generated`).

Retenção automática em 24h aplicada a novos vídeos do fluxo (sem converter arquivos `keep`), com previsão de exclusão exibida após confirmação em todos os destinos. Migration **0240** aplicada após backup privado (`/var/backups/connectyhub/manual/video-studio-2gb-20261202/`) e ensaio com rollback: libera até **2 GB** para vídeos temporários (`delete_after_publish`) sem relaxar limites permanentes (`keep`). 73 testes em 14 arquivos (incluindo PGlite), lint, tipos e build de 141 páginas aprovados; smoke candidata/público (6 rotas públicas, 30 assets, proteção de rotas/APIs e Inngest autenticado/66 funções) aprovado. Nenhum post enviado às redes reais; publicação externa nas redes permanece sob conferência do titular. Branch `feat/video-publishing-studio-20261202`, checkout isolado `ConnectyHub-video-flow`. [Evidências](publicacao-video-studio-2026-12-02.md).

## TikTok conectado sem seletor — publicado, 01/12/2026

Produção **c612a6d002ac601115975001bee904fa64f526b6**, slot a/3130, às 13h00 BRT; fallback 9c69985e no b. Removidos seletor e Salvar escolha apenas do TikTok no componente compartilhado cliente/admin. Migration 0239 vincula atomicamente o perfil único no OAuth/verificação e corrige seleção ausente em conexão ativa; não amplia permissões nem publica conteúdo. Backup privado e ensaio com rollback aprovados; aplicação alterou uma linha. YouTube preservado.

26 testes, lint, build/tipos e 141 páginas aprovados; smoke candidata/público: 30 rotas, 26 assets, Inngest autenticado/66 funções. UI publicada Buffalo Mass: Conectada · vestebrasilshop.com.br, sem seletor ou Salvar escolha. OAuth real novo e publicação externa não executados. Mudança global de empresa segue pendente e separada. Branch `codex/video-publishing-flow-20261201`, checkout isolado `ConnectyHub-video-flow`. [Evidências](tiktok-conta-unica-2026-12-01.md).

## Publicação de vídeo simplificada — publicada, 01/12/2026

Produção **9c69985e2d6477d7a34ce8288abed93356d034d8**, slot b/3131, às 12h18 BRT; fallback ac668a53 no a/3130. Continuar para revisão agora valida e salva o rascunho numa ação; pendências indicam o campo a completar. Upload preserva título/legenda, alterações invalidam revisão/consentimento e contas autorizadas sem seleção mostram orientação explícita. Confirmação final preservada, sem escolha automática de privacidade ou consentimento. Correção compartilhada dos painéis; sem migration.

43 testes, lint, tipos/build de 141 páginas e smoke candidata/público aprovados (30 rotas, 26 assets, Inngest autenticado/66 funções). Prévia local com APIs simuladas chegou à revisão com um salvamento e invalidou consentimento após edição; celular 390 px sem overflow. Produção autenticada Buffalo Mass carregou vídeo existente e opções reais da Veste Brasil, exibindo privacidade e autorização faltantes. Nenhum post enviado; publicação externa e vídeo completo de revisão TikTok continuam pendentes. Branch `codex/video-publishing-flow-20261201`, checkout isolado `ConnectyHub-video-flow`; código não sobreposto à árvore principal com alterações anteriores. [Evidências](publicacao-video-fluxo-2026-12-01.md).

## Aviso de cookies visível — publicado, 01/12/2026

Produção **ac668a53b2086b34b689672e97a1af1b2ceebc9a**, slot a/3130, às 11h42 BRT; fallback f6b45a2a no b. Aviso e botão Cookies agora ficam acima da barra fixa de atendimento, com margens seguras, altura limitada e quebra de linha nos botões. Regras de consentimento preservadas. Build/tipos, cinco testes de Analytics, lint e smoke candidata/público aprovados (30 rotas, 26 assets, Inngest/66 funções). UI publicada conferida em desktop e duas larguras de celular, incluindo recusa e reabertura. Sem migration. [Evidências](cookies-visibilidade-2026-12-01.md).

## Recursos aprovados para todos os painéis — publicado, 30/11/2026

Produção **f6b45a2a76f084342c0bacfc8061d1db3213774c**, slot b/3131, às 21h11 BRT; fallback c51b6e5e no a. A correção anterior foi ampliada conforme esclarecimento do titular: exclusões históricas de contratos não retiram recursos do plano, incluindo Meta/WhatsApp no personalizado de André. Editor permite herança ou acréscimo, preservando histórico, preços, franquias, papéis, limites e créditos.

Flags Merchant OAuth, Tag Manager OAuth e cadastro de lojas Merchant habilitadas; domínio confirmado na MCA. Cliente precisa autorizar sua conexão/subconta. Meta já estava em modo global live; consentimentos e ativações por conta preservados. Novas métricas Meta, TikTok e AdSense for Platforms continuam com suas pendências externas.

80 testes, lint, tipos e build de 141 páginas aprovados. Smoke candidata/público: 30 rotas, 25 assets, Inngest autenticado/66 funções. André em acesso assistido: Meta Ads, Publicações, Novo agente WhatsApp e autorizações Merchant/GTM disponíveis, sem bloqueio de contrato. Sem envios ou criação de ativos. TikTok: recusa relida exige navegação humana e proíbe demonstração por agente/automação; vídeo novo não gravado nem enviado. [Evidências, escopo e limites](recursos-aprovados-todos-paineis-2026-11-30.md).

## Google uniforme nos painéis — publicado, 30/11/2026

- Produção **c51b6e5ec0bbb786ba8913f7bb985337f926b2cd**, slot **a/3130**, às 20h40 BRT; fallback 35afcbda no b. Branch `codex/google-release-tiktok-20261130`, checkout isolado `ConnectyHub-google-release`, baseada na produção 5ce8b537. Sem migration; preserva correções de reservas IA e checkout Macedo.
- Google Ads/Central Google e Gestor IA Google disponíveis em todos os planos ativos, incluindo exclusões antigas de contratos personalizados. Termos aceitos preservados; acesso da empresa, papel, OAuth próprio e créditos continuam exigidos. Meta não recebeu liberação contratual global. IDs de ações/rascunhos conferem empresa e plataforma.
- Corrigido fallback de variáveis de ambiente que reaparecia após o isolamento da empresa. André, em acesso assistido, abriu Google sem upgrade e sem herdar identificadores Google da plataforma; precisa conectar sua conta. Operação própria segue online, anunciante 2011480762 ENABLED e conversão SIGNUP existente. Nenhuma campanha/gasto/consumo IA executado.
- 72 testes distintos, lint e tipos aprovados; build 141 páginas. Smoke candidata/público: 30 rotas, 25 assets, Inngest autenticado/66 funções. Não equivale a homologação em sessão comum de cada usuário nem a teste de análise IA com campanhas.
- Meta de 21/11 aprovado: permissões próprias presentes e leitura de posts/métricas observada; Buffalo Mass precisa renovar escopos e André tem bloqueio contratual Meta. Publicação atual pela nova fila não homologada. Novos `read_insights`/`instagram_manage_insights` em análise. TikTok recusado, roteiro manual pronto; captura humana e reenvio pendentes. [Relatório e evidências](google-acesso-uniforme-2026-11-30.md), [revisões externas](aprovacoes-apps-2026-11-30.md), [roteiro TikTok](tiktok-gravacao-manual-2026-11-30.md).

## Recuperação de reservas de IA — 29/11/2026

- Auditoria de 11 carteiras: uma com 407 gerações antigas em `uncertain`, sem resultado, consumo, débito vinculado ou recurso assíncrono. Backup privado de esquema e registros em `/var/backups/connectyhub/manual/credit-recovery-20261129/`; ensaio com rollback aprovado.
- Migration 0238: liberação atômica, idempotente e exclusiva do servidor para gerações incertas há pelo menos 24 horas, sem evidência de consumo. Preserva reservas recentes, resultados recuperáveis, débitos existentes e recursos assíncronos; registra consumo do fornecedor desconhecido, risco assumido pela plataforma e cobrança zero. Liquidação tardia não reabre operação encerrada.
- Painel preparado para distinguir saldo total, reservado e disponível; estimativa de respostas usa disponível. Percentual positivo inferior a 1% deixa de aparecer como zero. Regra existente de aviso abaixo de 20% da referência fica explícita.
- Recuperação automática em cron próprio a cada cinco minutos, separada das notificações; resultados conhecidos continuam na liquidação normal. Testes SQL e de conta compartilhada aprovados. Publicação e verificação visual ainda em andamento nesta revisão.
- [Evidências e limites](recuperacao-reservas-ia-2026-11-29.md).


## Conexões em cartões compactos — ativas e conferidas, 29/11/2026

- **Produção `63efafa36895f9619541d1f64f4c34d6616f8ba5`, slot b/3131**, ativada às 13h29 BRT. Anterior `f051a34a` preservada no slot a. Sem migrações, alterações OAuth ou publicação social; piloto preservado.
- Google e Bing entram na grade dos demais provedores, com marca/status/conta e somente “Gerenciar”. Configurações ficam em modais; relatório Bing continua na Busca orgânica. Cliente posiciona Bing imediatamente depois de Google, na mesma linha em desktop e celular. Aviso de privacidade vem após os cartões.
- Conferência real autenticada em admin e Buffalo Mass por acesso assistido; sessão assistida encerrada. Em 390 px, área principal admin caiu de 1327,8 para 813,6 px (**38,7%**). Google/Bing com topo igual e largura igual. Emulação de 360 px: modais Google e Bing com clientWidth/scrollWidth de 328/328, sem transbordamento, tanto no admin como no cliente. Refresh de leitura, abertura/fechamento e link `#bing` testados. Link “Ver métricas” retornou 7 impressões/0 cliques em 28 dias após a mudança. Nenhuma reconexão/desconexão foi executada nos testes visuais.
- ESLint, build/TypeScript e 141 páginas aprovados; smokes de candidato e produção confirmam páginas/APIs protegidas, 20 assets, marca Bing, 65 funções Inngest autenticadas e flags preservadas. Evidências sanitizadas em `docs/evidencias/conexoes-compactas-20261129/`. Capturas locais não versionadas por conterem detalhes das contas. Aba dedicada de emulação de celular deixada aberta conforme pedido; aba principal restaurada ao desktop.

## Bing por empresa e identificação das conexões — ativos e verificados, 29/11/2026

- **Produção `f051a34ac464f874a814c5ffd7c2d620703a48b7`, slot a/3130**, ativada às 13h13 BRT. Anterior funcional `ccf05ebae4243d8afbedca38ad98e83cac067de6` no slot b. Migração aditiva 0237 aplicada após ensaio com rollback, backup e conferência de privilégios/RLS. Aplicativo Bing registrado com autorização; ID/segredo cifrados na configuração de plataforma, tokens separados por empresa.
- Consentimento somente leitura confirmado pelo titular e concluído para ConnectyHub Interno, site `https://connectyhub.com.br/`. Falha inicial de validação do campo adicional `scope` corrigida de acordo com o contrato documentado; pedido continua `webmaster.read`, com prova de leitura GetUserSites antes de salvar e adaptador sem métodos de escrita.
- Dados reais: 90 dias, **15 impressões / 0 cliques / 11 consultas / 3 páginas**; 28 dias, 7 impressões; 7 dias, 3 impressões. Refresh real exercitado com expiração local antecipada somente na operação interna: autorização renovada, cifrada e reutilizada pela interface; lease liberado. Resultado disponível em Conexões → Ver métricas / Busca orgânica.
- Buffalo Mass/Luna conferida por acesso administrativo assistido, antes e depois do grant interno: Conexões e Busca orgânica mostram Bing não conectado, sem herdar site ou métricas. **Falta consentimento da própria conta Bing com site verificado para obter métricas reais dessa empresa**; não houve teste de login direto de cliente. Sessão assistida encerrada.
- Cartão duplicado “Conexões dos clientes” removido da página do admin; entrada lateral preservada (1 link, 0 cartão duplicado). Google com marca no admin e marca existente conferida no cartão/modal cliente; Bing com marca compartilhada. Telas desktop e 390 px inspecionadas em produção, sem overflow horizontal de página; overrides removidos.
- 52 testes direcionados, ESLint, build/TypeScript e 141 páginas geradas aprovados. Smokes candidato e domínio público: quatro páginas protegidas, oito APIs protegidas, callback inválido não autenticado, 20 assets e logotipo Bing válidos; Inngest autenticado com 65 funções. Piloto social preservado nas duas organizações/250 MiB, sem alteração dos demais OAuth e sem publicação social nesta etapa. [Relatório e evidências](bing-conexao-2026-11-29.md).

## Retenção de criativos e interface móvel — ativos e verificados, 29/11/2026

- **Produção `9685a33132ebd559772cd69e26225aa4ba4ab333`, slot a/3130**, ativada às 10h52 BRT. Anterior `1083e33c` no slot b para rollback. Migração aditiva 0236 aplicada após backup, RLS/RPCs e histórico conferidos. Piloto permanece nas duas empresas autorizadas, até 250 MiB; sem alterações OAuth nesta entrega.
- Arrastar MP4 e escolha de manter/excluir disponíveis nos componentes compartilhados. Sem manter, arquivo elegível para remoção 24h após confirmação de todas as publicações, preservando rascunhos, agendamentos, falhas, resultados incertos e reutilizações. Arquivos antigos não inscritos. Posts e métricas permanecem. Não foi habilitada expiração global no R2.
- Rotina automática a cada cinco minutos registrada no Inngest (65 funções). Cota liberada somente após exclusão real/HEAD 404, com recibo para impedir desconto duplicado. Às 13:45 UTC, cron real preservou os dois uploads sintéticos ainda não publicados. Ensaio posterior simulou elegibilidade somente nesses dois recibos: DELETE/HEAD 404 reais e cota retornando exatamente ao baseline das duas empresas. Prazo de 24h e entrega foram ensaiados em SQL com rollback, sem aguardar 24h nem publicar nas redes.
- Uploads reais por seletor de arquivo no admin/ConnectyHub Interno e cliente/Buffalo Mass-Luna via acesso assistido; bibliotecas verificadas após limpeza. Nenhuma postagem, mensagem ou análise paga criada. Dados anteriores preservados. Acesso assistido encerrado. Correção final impede perder a escolha de retenção durante carregamento e foi conferida nos dois painéis.
- Mobile a 390 px com quatro abas visíveis, ações compactas e ajuda expansível; sem sobreposição ou overflow observado. Aparelho físico e gesto nativo de arraste não testados; handlers de drop testados e seletor nativo usado em uploads reais.
- Google Analytics da Buffalo usa sua própria autorização registrada em 24/11, cuja lista retorna apenas a propriedade `457488378`/connectyhub, ainda sem seleção. Não houve fallback para a conexão interna nem troca de conta. Titular precisa conectar uma conta Google que tenha acesso ao GA4 da Buffalo.
- Bing: site ConnectyHub cadastrado e painel externo acessível; lista OAuth Client vazia na conta consultada. Integração OAuth por empresa ainda não implementada. Cliente recebeu acesso externo claramente identificado, sem falso estado de conexão. IndexNow/sitemap não substituem autorização para métricas.
- 70 testes direcionados aprovados e um grande opt-in não executado; TypeScript/ESLint/diff-check e build VPS/139 páginas aprovados. Smoke final candidato/público: SHA, saúde, quatro páginas protegidas/307, seis APIs/401, vinte assets/200 e Inngest autenticado. [Retenção e evidências](retencao-midias-sociais-2026-11-29.md); [mobile, Google e Bing](mobile-google-bing-2026-11-29.md).

## Upload visível e status WhatsApp — ativos e verificados, 29/11/2026, 09h37 BRT

- **Produção `a9ad04ce`, slot a/3130**, ativada às 09h32 BRT; anterior `70c7b006` preservada no slot b. Sem migration, troca de conexão ou alteração OAuth/flags. Piloto de upload permanece nas duas empresas autorizadas, até 250 MiB.
- Botão **Carregar vídeo** destacado no compositor e na biblioteca, admin/cliente, com seletor nativo do dispositivo e estados de acesso/preparação. Envio não publica nem aprova rascunho. Interface móvel a 390 px conferida; aparelho físico não testado.
- Dois uploads sintéticos reais concluídos: ConnectyHub Interno pelo compositor e Buffalo Mass/Luna pela biblioteca, via acesso administrativo assistido. Ambos `ready`, selecionáveis na UI, 2.935 bytes cada, SHA-256 original, R2/HEAD 200 e formato/duração identificados. Zero posts/entregas criados durante a verificação; nenhuma análise de IA ou mensagem WhatsApp. Arquivos seguros preservados na biblioteca. Acesso assistido encerrado.
- Cartão WhatsApp antes usava literal “Conexão independente”. Agora consulta somente estado/nome/número por empresas autorizadas. Admin confirmou **Conectada · Coexistência**, final 8233; Buffalo sem conexão oficial confirmou **Não conectada**, sem confundir QR com Cloud API. Falha de consulta não vira falso desconectado; webhook pendente permanece destacado. Isso representa estado registrado, não teste de entrega de mensagens.
- 34 testes direcionados distintos aprovados nas duas rodadas (27 + 14, com sete em comum); TypeScript/ESLint, build VPS/139 páginas e smoke candidato/público aprovados. [Upload e recibos](upload-interface-2026-11-29.md); [causa e validação WhatsApp](whatsapp-status-conexoes-2026-11-29.md).

## Métricas sociais — ativação e revisão em andamento, 29/11/2026

- **Meta enviada e recebida em 29/11, 08h55 BRT**: após login da administradora Eliane e confirmação específica do titular para Meta Platform Terms/Developer Policies, submissão `1123065153928058` enviada. Portal confirmou **Review in progress**, com novas permissões `read_insights` e `instagram_manage_insights` e vinte acessos existentes em renovação. Meta informa que a maioria das análises ocorre em até vinte dias, podendo demorar mais; não é aprovação nem prazo garantido. Evidências locais `output/revisoes-sociais-20261129/meta-submitted.txt` e `meta-submitted.png`. Bloqueio de login e pendência de envio abaixo resolvidos. Nenhuma nova postagem social, campanha, cobrança ou alteração de código nesta etapa.
- **Atualização 08h49 BRT: OAuth Meta da conta de revisão concluído com Magno Macedo**, no outro perfil Chrome indicado pelo titular. Titular confirmou os acessos e Product Catalog Terms no momento da aceitação. Preservados buffalomass.life e @buffalomasseliteclub. Banco/API confirmam connected/22 escopos, incluindo read_insights e instagram_manage_insights. Modal real do cliente de revisão, via acesso assistido: Instagram Reel 1 view/alcance 1/0,3 h/média 356,3 s; Facebook Reel 6 views/0,1 h/média 210,4 s, sem alerta de grant pendente. Acesso assistido encerrado e URL admin/clientes reconfirmada. Probe servidor: cinco métricas de imagem Instagram HTTP 200; tempo assistido Facebook 420746 ms e média 210373 ms/HTTP 200. Métricas exclusivas de Reel não se aplicam à imagem consultada (400/100); alcance Facebook vazio continua indisponível.
- **Envio Meta ainda bloqueado por autenticação administrativa**, não por métricas: sessão Eliane expirou; seletores de perfis salvos não completaram login. Sessão Magno no portal confirma papel Testador e redireciona da submissão para Meus apps. Necessário login da administradora Eliane no portal já preparado; não foi alterado papel nem enviada revisão nesta atualização. Os registros abaixo sobre grant faltante são históricos e foram superados pela renovação acima.
- **TikTok reenviado e recebido às 08h35 BRT de 29/11**: portal confirmou `Your app has been submitted for review` e `In review`; inclui `video.list`, explicação de 980 caracteres e quatro vídeos, preservando os três anteriores e anexando `connectyhub-tiktok-video-list-20261129.mp4`. A retirada da versão anterior foi necessária para incluir a permissão. Sandbox funcional não equivale a aprovação de produção. Evidência local em `output/revisoes-sociais-20261129/tiktok-submitted.txt`.
- Meta permanece em rascunho preparado. O seletor Facebook oferece o perfil salvo Magno Macedo, mas abrir esse perfil não concluiu login. A troca encerrou a sessão Facebook da Eliane; a tela de autenticação ficou preservada para o titular. Nenhuma credencial do aplicativo foi revogada; conexão da conta de revisão segue conectada com o grant original. É necessário entrar no perfil que administra buffalomass.life, renovar o consentimento da conta de revisão e voltar ao perfil administrador do app para enviar.
- **70c7b0064005ef85f374cf68b26a2990c00761b8 ativa no slot b/3131 desde 08h24 BRT**, rollback d31c464c no slot a. Build VPS/139 páginas; 262 testes aprovados e dois testes grandes opt-in não executados; TypeScript, ESLint direcionado e diff-check aprovados. Smoke candidata/público: SHA correto, duas páginas protegidas/307, seis APIs/401, vinte assets/200, Inngest autenticado/64 funções. Piloto de upload continua duas empresas/250 MiB. Evidência `tmp/social-review-smoke-public-70c7b006.json`.
- Versão oferece tags YouTube com limite real de 500 caracteres (separadores e aspas de termos compostos), preservando hashtags na descrição; campo conferido autenticado no admin e Buffalo Mass via acesso assistido. YouTube cliente real mantém 27 visualizações, 0,1 h, média 27 s, retenção e origens. Nenhuma publicação nova neste teste. Sessão assistida encerrada.
- A conta dedicada Meta agora usa o modal atual, restrito a Facebook/Instagram da própria empresa, sem acesso adicional a outras redes/admin/mutações. Lista e modal reais conferidos pelo acesso assistido; **insights continuam faltando no grant desta conta**. A reconexão foi cancelada porque a sessão Facebook da Eliane não oferece buffalomass.life; grant original restaurado condicionalmente e confirmado connected/18 escopos, sem novo OAuth. Necessária sessão do administrador da Página antes da submissão.
- TikTok Sandbox: `video.list` acrescentado e salvo. Proprietário confirmou a tela de leitura e termos; OAuth oficial concluído na ConnectyHub Interno, conta ConnectyHub/@connectyhub.ia selecionada. Grant real `video.list,video.publish,user.info.basic`; Buffalo Mass preservada com os dois escopos anteriores. Flag de pedido adicional habilitada somente na organização interna, não globalmente. Vídeo DADOS retornou **86 views / 7 curtidas / 1 comentário / 0 compartilhamentos**. Ainda é Sandbox, sem aprovação geral de publicação pública.
- DADOS foi reagrupado pela UI com as quatro versões existentes, após confirmação de conteúdo/conta. **30 grupos / 69 membros**, grupo de quatro redes persistente após reload; modal total **455 views / 17 curtidas+comentários / 3 comentários** (coletas mostradas por rede; a lista pode ter coleta mais recente). Nenhum post original modificado. Demais vídeos TikTok ainda precisam de conferência/associação aos grupos históricos.
- Meta: vídeos atualizados de 72,8 s anexados e salvos nas duas permissões: read_insights vídeo 2066571667344196; instagram_manage_insights vídeo 1777290453358242. Capturas de consentimento 24/11 e interface real 29/11 identificadas no vídeo; não é gravação contínua. Solicitação ainda não enviada, aguardando validar grant do revisor. Google marca verificada/acesso a dados em análise; conferência de 29/11 sem nova exigência visível, sem retirada ou nova submissão.

- Na reconferência, a renovação YouTube retornou os mesmos dois escopos em ordem inversa. O trigger 0234 comparava arrays por ordem e apagou 25 grupos com YouTube (restaram cinco). **0235_social_group_scope_order aplicada**: compara conjuntos de escopos, preservando invalidação por mudança real de permissão/conta ou desconexão. Treze testes de armazenamento/agrupamento aprovados. Ensaio transacional no servidor com rollback, seguido de aplicação e teste de inversão de ordem com rollback, mantiveram **30 grupos / 68 membros**.
- Os 25 grupos removidos foram recuperados do backup automático `connectyhub-20261129T064009Z.tar.gz`, exclusivamente para ConnectyHub Interno, mantendo IDs/autores/datas e validando conexões e contas atuais por RPC. Backup anterior à correção e extração restrita em `/opt/connectyhub/app/backups/social-0235-20261129`, permissões 600. Nenhuma publicação original, credencial ou dado de outra empresa restaurado. Esta correção de banco não altera o SHA do aplicativo ativo d31c464c.
- Após autorização do proprietário, **d31c464c8fff8b95c6254e2e56f72cf17e56d414 ativa no slot a/3130 desde aproximadamente 07h47 BRT**. Rollback b/3131 preserva 614d39f4. Health público/SHA, duas páginas protegidas (307), seis APIs (401), vinte assets (200) e Inngest autenticado (64 funções) conferidos. Evidência local: `tmp/meta-tiktok-smoke-public-d31c464c.json`.
- Admin autenticado: Facebook do grupo DADOS mostra 252 visualizações, 0,6 h assistidas e média de 8,5 s; grupo mantém 369 visualizações nas três redes disponíveis. Buffalo Mass/Luna, pelo acesso administrativo assistido oficial: YouTube com 27 visualizações, três curtidas, 0,1 h, média de 27 s, retenção e origens. Acesso assistido encerrado; não equivale a login direto de cliente. Piloto preservado em duas organizações/250 MiB, sem nova migration ou alteração OAuth nesta ativação.
- Proprietário ampliou a autorização para preparar/publicar correções e materiais de demonstração e enviar as revisões necessárias das quatro redes. Em resposta específica confirmou as declarações Meta de responsável, pedidos governamentais e uso permitido. Na submissão 1123065153928058, descrições de read_insights/instagram_manage_insights e instruções do revisor atualizadas; tratamento de dados e vinte certificações de renovação confirmados. **Envio ainda não comprovado**: revisão dos vídeos e acesso do revisor em andamento. Nenhuma aprovação externa presumida.
- O registro de preparação abaixo é histórico; sua pendência de ativar d31c464c foi resolvida. TikTok/Google ainda exigem conferência da revisão e homologação independente.

## Métricas Meta/TikTok — preparação verificada, 29/11/2026

- Auditoria ao vivo: Meta `read_insights` + `instagram_manage_insights` continuam **Not submitted** na submissão `1123065153928058`. Ambos têm descrição/screencast anexados e chamadas de teste Completed; Allowed usage, Data handling e Reviewer instructions ainda precisam de conclusão/revisão. Nenhum envio ou alteração de permissões nesta rodada.
- TikTok app `7702129647836678196` segue **In review** para Login Kit/Content Posting API, sem Display API/`video.list`. Revisão não retirada. Flag OAuth de insights continua desligada. Aprovação de publicação não implica aprovação de leitura.
- Operação interna: sete métricas Instagram reais/HTTP 200; Facebook `video_insights` retorna 2.003,968 s totais e média 8,527 s do Reel testado. Alcance vazio mantido indisponível. Buffalo Mass sem Instagram selecionado e sem grants Meta de insights; TikTok conectado sem `video.list`.
- Ajuste **preparado no servidor, não ativado**: candidata `d31c464c8fff8b95c6254e2e56f72cf17e56d414` no slot a/3130. Leitor compartilhado admin/cliente resolve vídeo do post, verifica proprietário e lê tempo total/médio do Facebook, com fallback para vídeo convencional e falhas independentes. Sem migration. Produção permanece `614d39f4`/slot b; piloto preservado. 174 testes aprovados, TypeScript/ESLint aprovados; interface sintética admin/cliente verificada com quatro redes, tempos assistidos, totais parciais e falta de grant. Build VPS/139 páginas e smoke da candidata aprovados: duas páginas/307, seis APIs/401, vinte assets/200, Inngest autenticado/64 funções e flags preservadas. Build local limitado pela falta de configuração de banco para sitemap. Ainda sem teste real de métricas TikTok ou da candidata autenticada em produção.
- [Evidências, textos e roteiro de liberação](meta-tiktok-metricas-liberacao-2026-11-29.md). Próximos atos dependentes do proprietário: ativação da correção, submissões/revisões externas e consentimento das contas. Nenhuma postagem, campanha, novo gasto ou mudança OAuth.

## YouTube Analytics — ativado e verificado nos dois painéis, 29/11/2026

- Proprietário autorizou **somente a ativação da YouTube Analytics API** no projeto `gen-lang-client-0089240657`. Console confirmou **Ativado**. OAuth, escopos solicitados, revisão Google e publicação de vídeos não foram alterados.
- Diagnóstico anterior de consentimento obrigatório estava incompleto: as duas conexões existentes têm `youtube.readonly` + `youtube.upload`. A documentação atual aceita `youtube.readonly` para `reports.query` não monetário, confirmado por **HTTP 200 nos seis relatórios** em ConnectyHub Interno e Buffalo Mass, com canal pertencente à autorização verificado antes da consulta.
- Após o proprietário responder **“Autorizar ativação da correção”**, **614d39f42ee9f707b3178b0a6a04fa408dad4f34 ativa no slot b/3131 desde 07h13min42s BRT**. Health público `ok`/SHA exato; slot a preserva **9cab97fd** para retorno. Reconhece o grant existente, renova cache detalhado legado sem apagar grupos, interpreta colunas por nome e preserva relatórios independentes quando outro falha. Sem migration e sem mudança de flag OAuth.
- Fonte corrigida executada em diagnóstico somente leitura nas duas empresas: vídeo `OgWDua-Qv4k` retornou 27 visualizações, 300 segundos assistidos, média de 27 segundos, 100 pontos de retenção, quatro origens; países/demografia vazios. `jiFEewgUGZU`: uma visualização, métricas assistidas zero informado, retenção/países/demografia vazios. Não interpretar vazio como zero nem prometer paridade integral com YouTube Studio.
- Google Console reconsultado: marca verificada; acesso a dados em análise. Esse estado de revisão permanece distinto da leitura funcional com as conexões existentes. Não foi feita nova submissão. [Diagnóstico, validação e limites](youtube-analytics-liberacao-2026-11-29.md).
- **167 testes aprovados**, dois testes opt-in de binários grandes não reexecutados; TypeScript/ESLint e build VPS de **139 páginas** aprovados. Quatro cenários UI com APIs sintéticas (admin/cliente, desktop/celular), zero erros/overflow. Smoke candidata **e público**: SHA correto, duas páginas/307, seis APIs/401, 20 assets/200 e Inngest autenticado/64 funções.
- **Produção autenticada conferida:** admin e Buffalo Mass/Luna pelo acesso administrativo assistido exibem 27 visualizações, 0,1 h (300 segundos arredondados), média 27 s, retenção e origens do vídeo `OgWDua-Qv4k`, sem falso aviso OAuth. Cliente 390 px: modal 359 px, overflow zero. Sessão assistida encerrada e viewport restaurado. Não equivale a login direto de cliente. No admin, grupo DADOS mantém Instagram/Facebook/YouTube e **369 visualizações = 116 + 252 + 1**, 9 curtidas + comentários e 2 comentários.
- Banco reconferido: cache detalhado versão 1 nas duas empresas, `missingPermissions=[]`, 300/27 e 100 pontos de retenção persistidos; **30 grupos / 68 membros** preservados. Zero posts/entregas desde a ativação. Piloto continua em duas empresas; Facebook convencional, sincronização de insights e OAuth adicionais desligados. Nenhuma nova migration, publicação nas redes, campanha ou upload.
- Limites observados: primeira listagem Buffalo encontrou verificação concorrente da conexão; reload após a renovação carregou as 28 entradas. Um React #418 apareceu na troca de acesso assistido, ocorrência já registrada na versão anterior, sem bloquear a leitura final; não declarar console real integralmente limpo. Países/demografia não retornaram linhas nos vídeos testados; revisão Google continua em análise.

## Histórico social agrupado e preservado — 28/11/2026, 23h17 BRT

- **9cab97fd8be545d8505ec6694d1313bab5cc9b7d ativa no slot a/3130 desde 22h56min08s BRT**. Slot b mantém faea4464 saudável. Sem nova migração; usa 0234. Build VPS/139 páginas, 177 testes/37 arquivos, TypeScript e ESLint direcionado aprovados. Smoke público repetido após a correção dos dados: versão exata, duas páginas protegidas/307, seis APIs/401, 20 assets/200, Inngest autenticado/64 funções.
- Correção compartilhada admin/cliente reúne recibos locais válidos com importados em grupos explicitamente confirmados, sem inferir identidade pela legenda ou ocultar destinos adicionais. TikTok preparado na mesma linha/modal; quatro redes comprovadas com fixture sintética em ambos os painéis, inclusive cliente 390 px sem overflow. Isso não comprova aprovação nem publicação real nas quatro redes.
- **30 grupos / 68 publicações persistidos na ConnectyHub Interno**, oito de três redes e 22 de duas. Diferentemente do ensaio histórico abaixo, os vínculos solicitados foram mantidos. Publicações originais preservadas. Exemplo DADOS: **368 visualizações = Instagram 115 + Facebook 252 + YouTube 1**, 9 curtidas + comentários, 2 comentários, visão geral e abas individuais verificadas.
- Proprietário autorizou selecionar o canal YouTube ConnectyHub na conexão interna existente. Seleção salva pela UI; sem novo OAuth. Buffalo Mass conservou canal e versão da conexão. Contadores básicos YouTube disponíveis, Analytics/consentimento continuam pendentes.
- Buffalo Mass/Luna conferida pelo acesso administrativo assistido, depois restaurado. **Três registros locais e 28 entradas após completar a leitura do provedor**; a observação anterior de somente três não cobria a lista importada. O par de teste de 03/11 não foi unido: recibo TikTok sem ID de vídeo utilizável e entrega YouTube com dados API removidos. Não restaurar dados removidos nem atribuir à conexão atual por semelhança do arquivo.
- Zero novos posts/entregas desde 22h20 BRT; nenhum upload, publicação social, campanha ou gasto novo. Piloto permanece apenas Buffalo Mass + ConnectyHub Interno, 250 MiB. Facebook convencional, sincronização e OAuth adicionais desligados. TikTok interno não conectado; Buffalo sem `video.list`. Aprovações Meta/TikTok/YouTube e homologação de publicação continuam externas; portais não reconsultados nesta rodada.
- [Relatório e evidências](agrupamento-historico-social-2026-11-28.md). Histórico abaixo registra etapas anteriores e não substitui este estado.

## Complemento social ativado e reconferido — 28/11/2026, 21h12 BRT

- Com autorização explícita do proprietário, **0234_social_content_groups aplicada** e **faea4464f8fed70d2a3f925c984fe9eb5063aa80 ativa no slot b/3131**, desde aproximadamente 21h01 BRT. Health público `ok`; slot a mantém **502a7469** saudável para retorno. Backup privado do schema/tabelas afetadas, catálogo do dump conferido e ensaio transacional com rollback realizados antes da aplicação. Não foi ensaiada restauração integral.
- RLS/ACL e histórico 0234 conferidos: tabela/RPC acessíveis somente ao serviço; seis APIs públicas sem sessão retornam 401, páginas protegidas redirecionam ao login, 20 assets/200, Inngest assinado com 64 funções. Worker executou depois da ativação e retornou fila vazia (`cleanup.checked=0`, `validation.pending=0`). Isso complementa, sem substituir, o upload real longo já homologado abaixo.
- **Admin real:** agrupamento dos dois posts correspondentes de Facebook/Instagram confirmado, persistido após reload e desfeito ao terminar. Detalhe mostrou 367 visualizações (115 Instagram + 252 Facebook), 2 comentários, totais parciais identificados e abas individuais. Zero grupos de teste restantes; posts originais preservados.
- **Buffalo Mass/Luna por acesso assistido oficial:** lista isolada de três conteúdos, detalhe YouTube com 2 visualizações/0 curtidas/0 comentários e relatórios avançados explicitamente indisponíveis por autorização Analytics. Editor com 250 MB; controle **Pizzaria Macedo&Dias** continua em 100 MB/10 minutos. Admin e cliente conferidos em 390 px, sem overflow horizontal; viewport e sessão de admin restaurados.
- Allowlist exata preservada: **Buffalo Mass + ConnectyHub Interno, 250 MiB/arquivo**. Facebook convencional, sync e OAuth adicionais continuam desligados. Nenhum post, entrega social, upload ou gasto adicional criado nesta ativação. Não houve novo ensaio R2; os testes reais anteriores permanecem evidência do upload.
- Dois erros React #418 foram observados na navegação entre sessões assistidas; não houve erro adicional na recarga final do módulo social. Causa ainda não isolada, sem bloqueio das verificações; não declarar console integralmente limpo. Detalhes na evidência de ativação.
- Dependências externas preservadas: insights Meta não submetidos na última conferência, TikTok em análise/`video.list` pendente, YouTube Analytics/consentimento pendentes. Facebook convencional e publicação simultânea ainda exigem homologação remota autorizada. Login direto do cliente e E2E de 2 GiB/60 min não comprovados.
- [Entrega e evidências](etapas-sociais-restantes-2026-11-28.md). Registros abaixo são históricos; a pendência anterior de aplicar 0234/ativar esta candidata foi resolvida.

## Complemento social e teste HTTP longo — 28/11/2026, 20h50 BRT

- **Produção continua 502a7469**, piloto restrito a ConnectyHub Interno/Buffalo Mass e 250 MiB. Nenhuma postagem social, OAuth ou campanha alterada.
- **faea4464 preparada no slot b/3131, não ativada**: agrupamento manual confirmado/desfeito de importados, relatórios adicionais YouTube e conector Facebook convencional bloqueado por flag. **0234 não aplicada**; ativação depende de decisão do proprietário, pois o aceite anterior citava 0232/0233 e piloto. 502a7469 continua no slot a; imagens/releases anteriores preservadas.
- **173 testes/36 arquivos**, TypeScript, ESLint e build VPS com **139 páginas** aprovados. UI sintética admin/cliente em desktop/celular conferida; smoke candidata: dois redirects de login, seis APIs/401, 20 assets/200, Inngest assinado/64 funções. Facebook convencional, sync e OAuth adicionais continuam desligados.
- Pendência HTTP >120 s **resolvida para o cenário exercitado**: upload real sintético 71,04 MiB/20 min/4K, na operação interna. Inngest confirmou `ready=true` após **304,321 s**; UI, R2, tamanho, ETag e SHA-256 conferidos. Não comprova 2 GiB em produção nem publicação nas redes.
- Mídia sintética removida: R2 204/404; transação exata por UUID/organização/hash liberou **74.490.801 bytes/1 arquivo**; recibo preservado/cancelado, zero posts novos. Estimativa cumulativa dos testes abaixo de US$ 0,02, não fatura medida; autorização US$ 0,10 mantida.
- Permanecem aprovações/grants Meta/TikTok/YouTube, homologação remota do Facebook convencional/publicação nas redes e login direto de cliente. Registros históricos abaixo podem conter pendências agora resolvidas.
- [Detalhes, evidências e limites](etapas-sociais-restantes-2026-11-28.md).

## Piloto social — E2E real e limpeza concluídos, 28/11/2026

- Proprietário autorizou até **US$ 0,10** adicionais para os testes depois da conferência da franquia R2. Supera o bloqueio histórico descrito abaixo. Piloto continua exclusivo de **ConnectyHub Interno e Buffalo Mass**, até **250 MiB/arquivo**, sem publicar nas redes ou ampliar OAuth.
- Em produção **502a7469**, upload real sintético de **241,44 MiB / 20 min** passou nos dois painéis: pausa/reload/retomada, 31 partes, R2, validação completa, SHA-256 igual ao original, identificação horizontal 640×360 e seleção na biblioteca. Inngest retornou `validation.ready=true` às 19h46min30s e 19h51min28s BRT. Teste Buffalo Mass/Luna usou acesso administrativo assistido; não equivale a login direto do cliente.
- Só dois recibos, um por organização, nenhum novo post social. Biblioteca do cliente não exibiu a mídia do admin. Análise com IA desabilitada acima de 100 MiB; nenhuma cobrança de IA. A sessão assistida foi encerrada e o admin restaurado.
- Dois objetos sintéticos removidos após verificação de ausência de referências: DELETE 204/HEAD 404. Itens de teste retirados da biblioteca e **506.341.058 bytes/2 arquivos** liberados pela RPC, em transação; recibos preservados. Dados reais preservados. Health final `ok`/502a7469. Nenhum novo deploy nesta rodada.
- Custo incremental de armazenamento estimado conservadoramente em até US$ 0,015; fatura final não medida. O valor de US$ 0,11 anterior pertence ao uso prévio da conta. Cartão Cloudflare atualizado por solicitação expressa, com confirmação visual; dados financeiros não registrados aqui.
- Piloto técnico autorizado concluído; plano social integral continua com pendências: aprovações/grants Meta/TikTok/YouTube, login direto de cliente, E2E de publicação, worker HTTP acima de 120 s, Facebook convencional, vínculo de importados e métricas avançadas. O ensaio separado de 1,89 GiB/60 min não amplia o limite comercial nem comprova upload de 2 GiB em produção.
- [Relatório e evidências](piloto-upload-social-2026-11-28.md). Registros abaixo são históricos.

## Piloto social restrito — publicado e reconferido, 28/11/2026

- Proprietário autorizou ativar o piloto somente em **Buffalo Mass e ConnectyHub Interno**, até **250 MiB por vídeo**, com mídia sintética e sem custos adicionais. R2 exige confirmação prévia de franquia. Nenhuma ampliação OAuth ou publicação social autorizada.
- **0232/0233 aplicadas**, após backup e ensaio com rollback; RLS/ACL conferidos. Flag global ligada no arquivo de configuração com allowlist exata de duas empresas; insights sync e OAuth adicionais desligados.
- Release **8aabd0b2** ativada às 19h06 BRT, smoke candidata/público aprovado. UI real confirmou métricas Instagram no admin e detalhe YouTube na Buffalo Mass, via acesso assistido.
- Controle na **Pizzaria Macedo&Dias**, fora do piloto, encontrou formulário errado/desabilitado com “0 MB”. API bloqueava corretamente, mas overview usava flag global. **Rollback ao slot b / 26caaf923783790721a32a91d44051fceb66e71b confirmado às 19h10**; zero uploads novos.
- Correção **502a7469db2f237c02e40fef62782a59feeff43c ativa no slot a às 19h20 BRT**: overview aplica allowlist por empresa. **153 testes / 30 arquivos**, lint, build VPS com tipos/138 páginas e quatro cenários UI aprovados. Smoke candidata/público: SHA exato, rotas protegidas, 20 assets, Inngest autenticado. 26caaf92 preservada no b.
- Reconferência real: Pizzaria com upload convencional habilitado; Buffalo Mass e ConnectyHub Interno com retomável de 250 MB. Contas de cliente acessadas pelo fluxo assistido oficial; retorno ao admin confirmado. Registro SDK atualizado no Inngest self-hosted: 64 funções ativas, incluindo worker de upload, sem erro de registro. Isso não comprova processamento de arquivo pelo worker.
- Worker executou automaticamente às 19h23/19h24: histórico confirmou `cleanup.checked=0`, `validation.pending=0`. Caminho do agendador até a fila vazia observado; arquivo real e streaming longo pelo proxy ainda não homologados.
- **Franquia R2 conferida após login:** armazenamento 16,68 GB-mês contra 10 incluídos; faturamento mostra 7 GB-mês faturáveis/US$ 0,11 no ciclo 13/11–13/12. Operações A/B ainda cobertas. O login não bloqueia mais, mas não há cobertura gratuita para armazenamento adicional. Solicitada autorização limitada a US$ 0,10 exclusivamente para testes; **ainda não concedida**. Vídeo sintético de 241,44 MiB/20 min **não enviado**; zero registros de upload e health 502a7469 reconfirmados. E2E com R2 e sessão direta do cliente pendentes.
- [Evidências, autorização, rollback e pendências](piloto-upload-social-2026-11-28.md). Registros abaixo são históricos. O plano integral continua em execução.

## Homologação isolada do upload social na VPS — 28/11/2026

- MP4 sintético **1,89 GiB / 60 min / 1080p30** reproduziu timeout de 120 s; após correção local, inspeção completa passou na VPS em **339,293 s**, com 1 CPU e sem rede. Recibos preservados; containers e vídeos sintéticos do ensaio removidos. Produção permaneceu saudável em `26caaf923783790721a32a91d44051fceb66e71b`.
- Preparados prazo maior somente no worker, lease de 25 min, exclusividade global no banco, heartbeat Inngest e piloto restrito por empresa. **Sem deploy, migrations ou flags ativadas**.
- **150 testes / 29 arquivos**, lint, build com TypeScript/**138 páginas** e quatro cenários de UI admin/cliente desktop/mobile aprovados. Buffalo Mass/Luna conferida em produção por acesso administrativo assistido, somente leitura das publicações existentes; sessão devolvida ao admin. Não comprova login direto nem upload novo com cliente real.
- Entitlement real conferido em Buffalo Mass e ConnectyHub Interno: **250 MiB por vídeo / 20 GiB de armazenamento**. Tetos comerciais preservados; 2 GiB é capacidade técnica candidata, não franquia liberada.
- [Relatório, recibos e proposta de piloto](homologacao-upload-social-2026-11-28.md). Próximo bloqueio: autorização de candidata/migrations/ativação restrita e uso R2 para teste completo; aprovações das redes continuam pendentes. Não declarar a tarefa integral concluída.

## Upload retomável social — continuação local e canário R2, 28/11/2026

- Preparado nos componentes admin/cliente: blocos de 8 MiB, pausa/retomada após reload, reserva por conta, limpeza de abandonados e validação assíncrona completa. Teto candidato 2 GiB/60 minutos sujeito ao plano, processamento e rede. IA permanece até 100 MiB.
- Migration **0233**, flag `SOCIAL_LARGE_UPLOADS_ENABLED=false`, sem aplicação/ativação em produção. YouTube lê blocos verificados e exige offset confirmado. Planos, preços e aprovações das redes preservados.
- **145 testes / 28 arquivos**, tipos, lint e build de **138 páginas** aprovados; vídeo real sintético de 101 MiB/601 segundos validado; quatro cenários de UI admin/cliente desktop/mobile com pausa/reload/retomada. APIs de UI simuladas; falta cliente real autenticado.
- Canário **R2 real** de 8.389.632 bytes: partes, repetição, finalização reconciliada, Range assinado e público passaram. Exclusão confirmada por HEAD 404. Nenhum arquivo de cliente/post social utilizado.
- [Evidências, limites e preparação](upload-retomavel-social-2026-11-28.md). Branch isolada sem deploy; registros anteriores continuam referência até nova verificação de produção.


## Publicações e métricas das quatro redes — implementação local, 28/11/2026

- Branch isolada `codex/social-insights-20261128`, base `26caaf923783790721a32a91d44051fceb66e71b`; nenhuma mudança de produção nesta etapa. Lista e detalhes compartilhados admin/cliente, quatro redes, totais com cobertura, abas individuais, gráficos reais quando há série, variantes por destino e diagnóstico de vídeo com rotação.
- Cache/histórico privado preparado na migration **0232**, ainda não aplicada. Invalidação na troca de conta/permissão e desconexão, proteção contra resposta tardia e retenção de 30 dias. Ampliação OAuth e coleta de fundo permanecem desligadas por padrão.
- Portais reais: insights Meta **Not submitted**; TikTok Production **In review**, sem `video.list` na solicitação atual. Analytics YouTube exige conferir habilitação/revisão e obter o grant adicional; não foi confirmado como aprovado.
- **123 testes / 22 arquivos**, tipos, lint e build de **137 páginas** aprovados. Quatro cenários de interface nos dois shells (1440/390 px), sem overflow/erros, com APIs fictícias; FFmpeg/FFprobe exercitados com mídia real. Os limites operacionais de upload continuam **100 MB / 10 minutos**. Upload retomável, vínculo de importados, métricas avançadas, piloto cliente real e release permanecem pendentes.
- [Implementação, evidências e próximos passos](implementacao-social-insights-2026-11-28.md). Os registros de releases anteriores abaixo continuam sendo o estado de produção até nova ativação confirmada.

## Lojas Merchant e preparação AdSense — publicado, 28/11/2026

- Release **c85fc5b17e7b4d65ed7263e69eb07d82cf98845c** ativa no **slot a**, às **14h25 BRT**. Anterior **13ebe78e9f11b8e32434c940239f1375eb97e9da** preservada no b. Código no checkout isolado `ConnectyHub-google-hub`, branch remota `codex/google-hub-20261127`; não publicar o checkout principal sem reconciliar essa linhagem com a produção.
- Implementados cadastro opcional de subconta Merchant por gestor, convite ao e-mail confirmado, vínculo exclusivo por alias da organização, recuperação de tentativa interrompida e preparação de site/fonte. Token da plataforma só atende a subconta exata consentida; não há fallback genérico ou listagem de outras lojas para cliente. A operação própria mantém **5919581629** e a fonte **10801003754**. Migração de contas próprias preexistentes requer revisão, sem substituição automática.
- API real confirmou MCA **5919658312** com domínio raiz reivindicado e agregação estabelecida da subconta própria. Filtro remoto por provedor/alias/agregação respondeu corretamente. **Zero lojas clientes criadas** nesta rodada; criação, convite e sincronização precisam de homologação em uma loja real autorizada após liberação Google. Sincronização continua opt-in separado da preparação.
- AdSense preparado para cadastro e metadados de verificação opcionais nas páginas clientes, sem script de veiculação. O titular escolheu **100% da receita AdSense do editor para o cliente / 0% ConnectyHub**, após a participação padrão do Google. Com autorização explícita, formulário oficial de interesse no **AdSense for Platforms / Transparent** enviado; Google confirmou recebimento, sujeito à elegibilidade. Isso não é contrato, habilitação AFP nem aprovação de sites.
- **60 testes distintos** relevantes, tipos e lint aprovados. Build de 136 páginas. Smoke candidata e público: **32 rotas, 25 assets, SHA correto e Inngest autenticado/63 funções**; raiz sem carregador ou metadados AdSense. UI admin real conferida visualmente: conta multicliente, domínio confirmado, revisão pendente, conta própria selecionada, Merchant automático pausado e AdSense opcional com 100% do cliente. Sessão real de cliente não homologada.
- Migration **0231** ensaiada com rollback e aplicada com histórico; índice único impede compartilhamento de subconta gerenciada entre organizações. Backup de esquema `/var/backups/connectyhub/manual/pre-0231-20261128T170534Z-schema.sql`; hash e verificações no relatório. SELECT para anon/authenticated permanece negado.
- Runtime confirmou **GOOGLE_MERCHANT_OAUTH_VERIFIED=false**, **GOOGLE_TAGMANAGER_OAUTH_VERIFIED=false**, **GOOGLE_MERCHANT_STORES_ENABLED=false**, **GOOGLE_ADSENSE_AFP_APPROVED=false**, sem host/URL AFP. Revisão OAuth continua em análise. Pendente: revisão Google e piloto Merchant; contrato/habilitação AFP, conta/site do cliente e futura implementação/homologação de veiculação e consentimento de publicidade. Nenhum anúncio, campanha, gasto ou adesão de cliente ativado.
- [Fluxos, regras, solicitação externa, evidência e pendências](google-lojas-multicliente-2026-11-28.md). Registros anteriores abaixo são históricos.

## Preparação Google para clientes e Merchant avançado — publicado, 28/11/2026

- Release **13ebe78e9f11b8e32434c940239f1375eb97e9da** ativa no **slot b**, cerca de 13h10 BRT. Anterior **93c4b7d97fae1355ea21b3043957f94b57fb6675** preservada no a. Sem migration. Checkout isolado `ConnectyHub-google-hub`.
- Analytics e Search Console salvos separadamente; cartões opcionais disponíveis mesmo sem conexão principal; revisão consultada antes do token. Gestor pode desligar e reabrir configurações locais após revogação/indisponibilidade Google. GTM exige desligar a medição antes de trocar conta ou preparar outras tags; nova instalação continua explícita. Merchant valida site/fonte antes de ativar automação e distingue frete ausente de falha de permissão.
- **56 testes distintos**, tipos e lint aprovados. Build de 136 páginas. Smoke candidata e público: 30 rotas, 25 assets, SHA correto e Inngest autenticado com 63 funções. Admin real confirmou os dois botões de configuração, salvamento Search Console preservando Analytics, Merchant com entrega pendente, AdSense desconectado e GTM publicado sem instalação. Cenários cliente cobertos por testes; piloto com sessão real de cliente continua pendente.
- Com autorização expressa do titular para a conversão permanente, enviado pedido Merchant **Parceiro → Criador de loja**. O Google primeiro mostrou análise e depois confirmou **“A configuração da conta avançada foi concluída”**. Nova conta multicliente **5919658312**, com a conta própria **5919581629** listada como subconta; site e fonte existentes preservados. Painel mantém a subconta própria selecionada, não troca automaticamente para a administradora.
- As flags **GOOGLE_MERCHANT_OAUTH_VERIFIED** e **GOOGLE_TAGMANAGER_OAUTH_VERIFIED** continuam desligadas. Conta avançada concluída **não é aprovação OAuth**. Ainda faltam revisão dos cinco escopos, implementação/homologação do vínculo e reivindicação das lojas na estrutura multicliente, catálogo real elegível e piloto cliente GTM. AdSense em páginas compartilhadas depende de implementação/habilitação específica de plataforma. Propriedades GA4/Search Console e conversões Ads não são provisionadas integralmente pelo fluxo atual.
- Merchant automático desligado, sem produtos; AdSense sem autorização/anúncios; GTM sem instalação na página da plataforma. Nenhuma campanha, verba ou gasto ativado. [Mapa completo, evidência e sequência de liberação](google-preparacao-clientes-2026-11-28.md).


## Revisão OAuth Merchant e Tag Manager enviada — confirmado, 28/11/2026

- Vídeo real de demonstração publicado no YouTube como **não listado**, com consentimento e legendas em inglês, duração **2min34s**: https://youtu.be/AaQ-CdfpySU . Demonstração anterior dos serviços já verificados preservada nas informações complementares: https://youtu.be/XA-VpOEPEGo .
- Formulário enviado no projeto **gen-lang-client-0089240657**. A Central de verificação confirmou literalmente: **“O acesso aos dados do seu app está em análise.”** Branding permanece verificado. Envio confirmado não é aprovação dos cinco novos escopos: content, tagmanager.readonly, tagmanager.edit.containers, tagmanager.edit.containerversions e tagmanager.publish.
- Merchant **5919581629**: criação real e leitura da fonte API **10801003754** confirmadas. Sincronização automática permanece desligada, sem produtos enviados. Catálogo próprio sem itens elegíveis e frete ainda não configurado (404); nenhuma política física ou oferta fictícia criada para o SaaS. Envio/atualização/remoção de produtos continuam sem homologação externa.
- GTM **6408796632**: contêiner dedicado **289272516 / GTM-KJ8L8RM2**, versão **2**, preparada, revisada e publicada pela integração. Publicação confirmada no Google e no banco às **12h26 BRT**; inclui G-MN9Q0V72D7. O contêiner **não foi instalado no site** e o automático permanece desligado. O contêiner inicial GTM-PHBHHSZP continua distinto.
- Merchant/GTM continuam opcionais por organização. As flags **GOOGLE_MERCHANT_OAUTH_VERIFIED** e **GOOGLE_TAGMANAGER_OAUTH_VERIFIED** permanecem desligadas até aprovação real. AdSense continua desconectado, sem anúncios instalados. Nenhuma campanha, verba ou gasto ativado.
- Sem alteração de código, migration ou release nesta etapa; produção preservada em **93c4b7d97fae1355ea21b3043957f94b57fb6675**, slot a. Os registros anteriores abaixo são históricos; as pendências de vídeo/envio e preparo/publicação GTM foram superadas por esta verificação. Instalação GTM, catálogo Merchant e monetização compartilhada AdSense continuam pendentes.


## Tag Manager conectado à operação própria — verificado, 28/11/2026

- Titular autorizou os quatro grants GTM e os termos da conta/Tratamento de Dados. Consentimento concluído e dez escopos totais confirmados na conexão Google, preservando Merchant/Ads/Analytics/Search Console/YouTube anteriores.
- Conta Tag Manager **6408796632 / ConnectyHub** criada no Brasil, compartilhamento anônimo desmarcado. Contêiner Web inicial **289265490 / GTM-PHBHHSZP**, www.connectyhub.com.br, criado vazio. Conta selecionada pela Central Google; API e banco confirmaram `accounts/6408796632`, config vazia e automático false. Nenhuma versão de tags preparada/publicada pela integração e nenhum código instalado no site.
- Merchant **5919581629** selecionado e reivindicado, sincronização desligada; Ads **2011480762** preservado. AdSense continua sem autorização/conta e sem anúncios no site.
- Pendências: revisão dos novos escopos Merchant/GTM não enviada por falta de vídeo de demonstração; flags de liberação aos clientes permanecem desligadas. Homologação de preparo/publicação/instalação GTM ainda não realizada; cliente escolhe cada etapa. AdSense compartilhado ainda sem implementação/aprovação específica, e catálogo Merchant sem produtos elegíveis configurados. Estado de conexão não equivale a funções externas homologadas.
- Sem alteração de código ou release nesta etapa; produção **93c4b7d97fae1355ea21b3043957f94b57fb6675**, slot a.

## Correção do registro Merchant publicada — 28/11/2026, 12h10 BRT

- Release **93c4b7d97fae1355ea21b3043957f94b57fb6675 ativa no slot a**; anterior f6708ee7752171a353e1488c5d5fde810dcb913e preservada no b. Sem nova migration. Build de 136 páginas; 18 testes, tipos e lint; smoke candidata/público com 30 rotas, 25 assets e Inngest autenticado/63 funções aprovados.
- Admin autenticado confirmou Merchant 5919581629 selecionado/site reivindicado/automático pausado. Corrigido bootstrap e diagnóstico GCP_NOT_REGISTERED. Shipping 404 continua pendente de configuração, sem política física inventada para SaaS.
- Titular concluiu identidade do Tag Manager. Fluxo chegou à tela final com quatro permissões ainda não concedidas; confirmação assíncrona solicitada para a concessão efetiva. Não clicar em Continuar antes da resposta. AdSense permanece desconectado e sem anúncios. Vídeo da revisão OAuth continua ausente; revisão não enviada.

## Merchant conectado e registro da API concluído — 28/11/2026

- Consentimento `content` concedido pelo titular; projeto Cloud 989076448907 registrado na Merchant API com contato administrativo existente. API confirmou registro, conta **5919581629**, site reivindicado e lista de pendências vazia. Conta selecionada pela Central Google e persistência confirmada. Ads **2011480762** e permissões anteriores preservados.
- Sem fontes/produtos, sincronização automática desligada. Frete retorna 404 por configuração ausente; devoluções vazias. Não foram criadas políticas físicas para o SaaS nem ofertas mensais no Shopping.
- Tag Manager chegou a nova confirmação de identidade por chave de acesso; depende do titular. AdSense ainda sem grant/conta, sem anúncios instalados. Revisão OAuth de Merchant/GTM continua bloqueada por vídeo obrigatório ausente, não enviada.
- Correção **93c4b7d97fae1355ea21b3043957f94b57fb6675** permite registro inicial antes de listar contas e identifica `GCP_NOT_REGISTERED` sem pedir reconexão. 18 testes em quatro arquivos, tipos e lint aprovados. **Build candidato em andamento no slot a; ainda não publicado.** Produção permanece f6708ee7752171a353e1488c5d5fde810dcb913e no b. Retomar sessão de preparo 31794, validar smoke antes de ativar. Sem nova migration.

## Serviços Google opcionais — publicado, 28/11/2026

- Release **`f6708ee7752171a353e1488c5d5fde810dcb913e` ativa no slot b**, 11h51 BRT; anterior `5185712d56e031ede8cea7ec6fda8baaf4545561` preservada no a. Checkout isolado `ConnectyHub-google-hub`, branch `codex/google-hub-20261127`. Migration **0230 aplicada e registrada**, com backup de esquema e ensaio transacional.
- Merchant, AdSense e GTM com autorização incremental individual, seleção por empresa e controles separados de ativação. Automação desligada por padrão. AdSense não injeta anúncios. Merchant/GTM bloqueados para clientes até aprovação real das novas permissões; leitura AdSense disponível mediante autorização/conta própria. Não equivale a monetização de páginas no domínio compartilhado, ainda pendente.
- Cloud: três APIs ativadas, seis escopos salvos com autorização; cinco sensíveis ainda não verificados. Justificativa salva; **revisão não enviada porque falta vídeo de demonstração**. Não ativar flags de verificação antes da aprovação.
- Merchant próprio **5919581629** criado, site verificado/reivindicado, dados comerciais autorizados salvos; sem produtos/sincronização. OAuth Merchant chegou à confirmação de identidade por chave de acesso: depende do titular, grant/seleção/registro API ainda pendentes. Planos SaaS atuais mensais não enviados como ofertas Shopping.
- 39 testes, tipos/lint/build de 136 páginas aprovados. Smoke candidata e público: 30 rotas, 25 assets, SHA e Inngest autenticado/63 funções. Admin real confirmou novos cartões opcionais; Ads **2011480762** e grants anteriores preservados. Sem teste autenticado de cliente comum ou homologação externa de envio Merchant/publicação GTM/receita AdSense. [Relatório e limites](google-servicos-opcionais-2026-11-28.md).

## Google Ads conectado sem atividade: estados corrigidos — publicado, 28/11/2026

- Release **`5185712d56e031ede8cea7ec6fda8baaf4545561` ativa no slot a**, às 10h42 BRT; anterior `121b732a04d4d66af1f92708cfaff4faf8908362` preservada no b. Checkout isolado `ConnectyHub-google-hub`, branch `codex/google-hub-20261127`. Sem migration; não publicar checkouts antigos sobre essa versão.
- Corrigida a combinação indevida de ausência de conversão com falha de conexão: conta própria **201-148-0762 online**, zero campanhas/atividade, passa a mostrar **Google Ads conectado · leitura disponível** e **Sem atividade de anúncios**, sem nota artificial. Pendência de tag/eventos continua explícita e separada; não bloqueia leitura de campanhas e métricas disponíveis.
- Relatório executivo e gestor IA mostram conexão, campanhas, conversões e motivo da ausência de análise. No Google, o antigo Alcance misturado passa a **Impressões orgânicas / Google Search Console**; consulta retornou 22. Relatórios de Analytics e busca orgânica continuam independentes da análise de anúncios pagos.
- 44 testes relevantes, tipos/lint e build com 136 páginas aprovados. Smoke candidata/público confirmou SHA, 26 rotas, 25 assets e Inngest GET autenticado/62 funções. Recarga do admin autenticado confirmou os novos estados e anunciante ENABLED. Validação de cliente comum não realizada nesta rodada.
- **Continua pendente:** ação de conversão, tag/eventos no site e validação de coleta/atribuição. Nenhuma campanha, verba, pagamento, conversão ou credencial criada nesta correção. Paridade integral Site Kit/Google for WooCommerce mantém os limites anteriores. [Relatório](google-ads-status-2026-11-28.md).


## Conta anunciante habilitada e selecionada — verificado, 27/11/2026

- Após o titular concluir o cadastro, o Google Ads mostrou **Tudo pronto** e **Conta: Ativa** para **201-148-0762**. A API inicialmente retornou `CUSTOMER_NOT_ENABLED`, mas a consulta seguinte passou com HTTP 200, `manager=false`, `status=ENABLED` e nome `connectyhub`.
- Anunciante **201-148-0762** selecionada pela Central Google; mensagem de sucesso no painel e persistência no banco confirmadas. A MCC **575-343-2299** deixou de ser a fonte selecionada da operação própria. GA4/Search Console/PageSpeed preservados.
- Painel Ads autenticado retornou **online**, **zero campanhas**, **nenhuma ação de conversão ativa/pausada**, estado **Aguardando dados** e sem nota artificial. Google retornou o identificador de tag **AW-18585646946**, mas tag/eventos/rótulos de conversão ainda não foram instalados/configurados.
- Faturamento observado no console: **R$ 0,00 de fundos disponíveis**, **nenhum pagamento registrado**, recarga automática desativada. Isso descreve o console no momento; não confirma ausência de autorização temporária no emissor do cartão. Nenhuma campanha, orçamento ou pagamento efetuado pelo agente.
- Pendências: preparar tag e ações de conversão, verificar disparos e atribuição; só depois configurar campanhas/verba conforme instrução do titular. Termos específicos de formulário de lead e de chamadas não foram aceitos nesta verificação. Recursos adicionais de Merchant/AdSense/GTM continuam com os limites registrados abaixo.
- Sem nova release: produção permanece `121b732a04d4d66af1f92708cfaff4faf8908362` no slot b. Clique final de sincronização não teve retorno verificável por perda da sessão do navegador; leitura real da conta e do painel e seleção persistida foram confirmadas independentemente.

## Central Google, conta anunciante e PageSpeed — publicado, 27/11/2026

- Produção **`121b732a04d4d66af1f92708cfaff4faf8908362` ativa no slot b**, às 16h02 BRT; anterior `17577e59498b4c9f38174ebc2934625090224bee` preservada no a. Checkout isolado `C:/Users/conne/Documents/ConnectyHub-google-hub`, branch `codex/google-hub-20261127`. Sem migration. Não publicar checkouts antigos sobre essa versão.
- Central Google publicada em `/admin/google` e `/dashboard/google`: descoberta de contas Ads diretas/descendentes, propriedades/fluxos GA4 e Search Console verificado, PageSpeed e pré-verificação de catálogo. Autorização por gestor/empresa, escolha de anunciante revalidada na API, reconexão preserva metadados e não escolhe automaticamente outra empresa quando a seleção anterior deixa de estar acessível.
- Conta própria **575-343-2299 é MCC**. Anunciante **201-148-0762** localizada no Google como cadastro incompleto, ainda indisponível na API. Com aceite expresso do titular, cadastro avançou pelo Perfil da Empresa e opção de configurar somente a conta, até confirmação de faturamento. Google informa autorização temporária de **R$ 50** e Termos do Ads; etapa financeira não enviada, depende do titular. Nenhuma campanha/orçamento/pagamento criado. Contas Vision não foram selecionadas.
- Ads agora mostra **Configuração em andamento**, sem nota artificial ou crítico de desempenho durante preparação; falhas reais continuam distintas. IA bloqueada sem configuração/dados. Admin real conferido com `assessment=configuration`, `score=null`.
- GA4 próprio **478860449**, fluxo **10288620382**, ID **G-MN9Q0V72D7** e Search Console **https://www.connectyhub.com.br/** salvos pelo painel e confirmados no banco. Isso configura relatórios; não instala automaticamente conversão Ads no site raiz.
- PageSpeed ativado no Google Cloud com autorizações expressas dos termos e chave. **ConnectyHub PageSpeed** restrita à PageSpeed Insights API, armazenada criptografada no cofre da plataforma, campo opcional avançado de App ConnectyHub Google. Consulta real no painel às 16h04 BRT: performance **53**, acessibilidade **96**, boas práticas **77**, SEO **100**; sem experiência real suficiente. Catálogo próprio consultado sem produtos públicos ativos.
- Tipos/lint/build de 136 páginas aprovados. Testes totalizaram 100 casos distintos em rodadas; timeout isolado PGlite aprovado na repetição (detalhes no relatório). Smoke candidata/público: SHA, 26 rotas, 25 assets e Inngest GET autenticado/62 funções. Validação administrativa real concluída; sessão de cliente comum ainda não validada.
- **Paridade integral com Site Kit/Google for WooCommerce permanece pendente**: Merchant/AdSense/GTM sem grants na conexão atual; não há sincronização contínua de catálogo/Shopping/PMax, publicação GTM, relatórios/veiculação AdSense nem provisionamento completo GA4/conversões. AW próprio depende da anunciante disponível. Bing e demais pendências anteriores não foram alterados. [Relatório e limites](central-google-2026-11-27.md).

## Operação própria, conexões, CRM e relatórios — publicado, 27/11/2026

- Produção **`17577e59498b4c9f38174ebc2934625090224bee` ativa no slot a**, cerca de 13h03 BRT; anterior `798d120f2a50fa0d9b633b6c4e028444cf669ab3` preservada no b. Checkout isolado `C:/Users/conne/Documents/ConnectyHub-admin-operation`, branch `codex/admin-operation-20261127`. Não publicar checkouts antigos sobre essa release. Sem migration.
- Conexões próprias restauradas em Operação; Minhas compras removida somente do admin. CRM dos leads próprios transferido ao botão CRM do lead junto de Assumir / Detalhes / Conta no atendimento interno. Modal mostra dados coletados, origem, dispositivo, localização, consentimento push e histórico da conversa; ausência de coleta explícita.
- Analytics ampliado a 14 relatórios, filtros de período, comparação, paginação/CSV; Search Console admin/cliente com 6 dimensões, filtros, sitemaps e inspeção do índice. Cliente usa OAuth e propriedade da própria empresa. Admin próprio consultou dados reais; não equivale a todos os recursos dos consoles Google.
- Resultados de divulgação usam tokens, ativos, snapshots e leads da operação própria; consultas Meta corrigidas, conteúdo social separado da busca orgânica Google. Google Ads próprio é conta administradora sem anunciantes diretamente vinculados retornados; falta conta anunciante e conversão. Painel e gestor de tráfego mostram pendências, sem tratar IDs de conta/GA4 como rastreamento de conversão configurado.
- GA4: 14 consultas reais aprovadas; Search Console: relatórios, sitemap e home indexada confirmados; Meta: 2.474 visualizações de conteúdo/92 interações na consulta. Bing não conectado para estatísticas; apenas IndexNow existente. OAuth Bing por empresa ainda não implementado. Insights Meta externo continua sujeito à nova revisão não enviada; YouTube próprio precisa conectar canal; TikTok em análise.
- 117 testes principais aprovados, mais validação de 33 testes afetados após correções, tipos/lint e build de 134 páginas aprovados. Smoke candidato/público confirmou SHA, 25 assets, proteção de rotas e Inngest GET autenticado/62 funções. Admin autenticado conferido em produção, sem envio ou campanha de teste. Validação visual de cliente comum pendente porque a proteção automática do navegador rejeitou o link de acesso; não foi contornada.
- [Relatório, evidências e limites](painel-operacao-relatorios-2026-11-27.md).

## Recursos aprovados para clientes e administrativo — publicado e conferido, 27/11/2026

- Google OAuth/YouTube/Analytics/Ads verificados; Ads API em Exploração já aceita produção. Meta publicação/comentários aprovados; novo pedido de Insights ainda não enviado. TikTok permanece em análise e foi excluído das alterações.
- Implementados menu Google Ads e relatórios GA4 dos clientes, contexto administrativo de tráfego/IA, isolamento de tokens por empresa e preparo separado de Facebook no admin. 103 testes, tipos e lint aprovados; relatório GA4 novo consultou a propriedade própria com o grant real.
- Release **`432493079c8a194cb08b09fa8a4d5026afef9eb4` ativa no slot a**, anterior `688bdb006a34d6f17134887ad927149957eba5a6` preservada no b. Build/132 páginas, smoke candidato/público, 25 assets, autenticação e Inngest GET assinado aprovados. Sem migration. Checkout `ConnectyHub-approved-integrations`, branch `codex/approved-integrations-20261127`.
- Meta próprio: eventos de mensagens confirmados e quatro canais de envio preparados, zero bloqueados. Agente continua pausado/com revisão humana, sem novos envios. Diagnóstico Business Manager e evento `mention` permanecem com pendências específicas; não bloquearam os requisitos do atendimento. Facebook Login de clientes foi conferido e já inclui permissões aprovadas; grants antigos exigem reconexão.
- Google Ads próprio: leitura da conta e Search Console funcionam, controle IA habilitado. Sincronização de campanhas retornou `REQUESTED_METRICS_FOR_MANAGER`: a conta selecionada ConnectyHub é gerenciadora, sendo necessário selecionar/vincular uma conta anunciante. ID de conversão ausente e criação de campanhas pela API ainda não implementada. YouTube próprio ainda precisa conectar canal; clientes precisam selecionar sua propriedade GA4.
- Validação visual autenticada de usuário comum pendente: proteção automática do navegador recusou a navegação pelo link de acesso. Admin, regras de acesso e leitura real GA4 conferidos; não houve publicação, mensagem ou anúncio de teste.
- [Auditoria, matriz e limites](recursos-aprovados-2026-11-27.md); [estado das aprovações](aprovacoes-apps-2026-11-27.md).

## Cobrança do WhatsApp oficial em saldo próprio (R$) — implementado e publicado, 26/11/2026

- Autorização de Magno: o cliente não cadastra cartão na Meta; o que a Meta cobra custa 2× ao cliente e o que ela não cobra é grátis. O saldo é em reais, separado dos créditos de IA, e aparece separado no painel do cliente e no Financeiro do admin.
- Migration **0228 aplicada e registrada** em 26/11 (13h17 UTC). Backup prévio `/var/backups/connectyhub/manual/pre-0228-20261126T131457Z.dump`, com SHA-256 `6411fcf5…`. Dois ensaios em transação desfeita cobriram reserva, cobrança única, gratuidade, falha, diferença de categoria, quitação pela recarga, relatório, tarifa, expiração e permissões.
- Tabela do Brasil gravada: R$ 0,3217 marketing e R$ 0,035 utilidade/autenticação/atendimento, multiplicador 2. Conferir a tabela oficial BRL. Há quatro pacotes ocultos de recarga, de R$ 50 a R$ 500.
- **Nenhum número é faturado pela ConnectyHub ainda**: os dois conectados estão em `customer_meta`. A troca é feita no Admin Financeiro, só depois de a linha de crédito (Solution Partner ou parceiro) estar compartilhada com a WABA. Falta piloto com envio real e compra real de recarga.
- Release **`b2635c8b1a9846d14cdb5c7d7cd7f82a9f51e750` ativa no slot b** desde 26/11, por volta de 10h50 BRT. A anterior, `54575794`, está preservada no slot a para retorno. Smoke da candidata: SHA, telas `/dashboard/creditos` e `/admin/financeiro` protegidas por login, e novas APIs retornando 401 sem sessão. `PUT /api/inngest` registrou a nova função horária `connectyhub-meta-message-charges`. As telas ainda não foram conferidas com login. Código na branch `claude/whatsapp-message-billing-20261126`, a partir da produção `54575794`/`2b192c8a`. 79 testes relacionados, tipos e lint aprovados. As 8 falhas restantes da suíte completa também existem na base. [Regras, fluxo e limites](cobranca-whatsapp-oficial-2026-11-26.md).

## Publicações unificadas e conexões — publicado e observado, 24/11/2026

- Autorização de Magno: reorganizar publicação e conexões dos painéis admin/usuário com referência no Meta Business Suite. Menu Redes sociais destacado; lista com miniaturas, filtros, estados, calendário mensal e Criar publicação. Editor único de vídeo com Facebook, Instagram, TikTok e YouTube, legenda comum ou por rede; campos específicos preservados. Fotos/carrosséis/stories acessíveis na mesma área pelo editor Meta.
- Reconectar, Trocar contas e Desconectar explícitos; WhatsApp independente e preservado. Retorno OAuth admin vai para /admin/meta/social. Desconexão social remove apenas credenciais sociais/Ads da organização autorizada, sem revogar o grant inteiro nem remover o WhatsApp.
- Release **b1abeefedc2a55a319c83ff249c516de47c44bf1 ativa no slot a**; anterior f5409278fcb8230b2ec7063537b69bbcdabc8427 preservada no slot b. Sem migration. Checkout isolado ConnectyHub-admin-support, branch codex/social-publishing-workspace-20261124.
- 78 testes/11 arquivos, tipos/lint e build de produção com 131 páginas aprovados. Smoke candidato/público confirmou SHA, 25 assets, proteção de rotas/API e Inngest autenticado somente leitura. Chrome admin mostrou 47 conteúdos iniciais, mídia real Meta, editor, calendário e controles. Mobile 390 × 844 sem overflow; viewport restaurado.
- Na operação própria, Facebook/Instagram autorizados; YouTube/TikTok disponíveis para conectar, ainda sem conexão nessa organização. Componente compartilhado admin/cliente; validação autenticada desta rodada foi admin. Sem envio externo, campanha, geração de IA, desconexão real ou alteração de ativos. Não há conversão automática de vídeo; entrega nas redes continua sujeita a formato, autorização e processamento independente.
- [Relatório](publicacoes-unificadas-2026-11-24.md). Evidências em output/social-workspace-20261124/ do checkout principal. Publicação simultânea nas quatro redes não foi homologada com envio real nesta entrega.

## Caixa de entrada Meta e conexões separadas — publicado e observado, 24/11/2026, 01h14 BRT

- Autorização de Magno: organizar o atendimento conforme a referência do Meta Business Suite e separar Instagram/Facebook do WhatsApp oficial opcional. Nova caixa de entrada compartilhada por admin/usuário com Mensagens, Comentários e Publicações; mídia/legenda original junto dos comentários, respostas e paginação da rede.
- Resposta humana pública ou privada disponível, com escopo da empresa, gestor, plano/contrato, ativação do canal e janela de mensagens preservados. Registro anterior ao envio, chave idempotente e tratamento explícito de resultado incerto; nenhum envio de teste na Meta, campanha, geração de IA, pagamento ou ativação de automação.
- Gestão social admin em `/admin/meta/social`; WhatsApp oficial preservado em `/admin/meta`. Cartões separados nas conexões. Portfólios, ativos, credenciais e regras existentes preservados.
- Release **`f5409278fcb8230b2ec7063537b69bbcdabc8427` ativa no slot b**; anterior `dab097d11ed6d7843bfe75a6d6ad33374c4fc5b9` no slot a. Sem migration. Checkout `C:/Users/conne/Documents/ConnectyHub-admin-support`, branch `codex/meta-social-workspace-20261124`; mudanças não relacionadas do principal não incluídas.
- 80 testes passaram; tipos/lint aprovados; build de produção com 129 páginas. Smoke candidato/público: SHA, 25 assets, autenticação e Inngest autenticado. Código novo consultou 24 posts Instagram e 19 Facebook, com mídia; propriedade e comentários verificados em ambas as redes. Chrome confirmou vídeo, carrossel, legenda, comentário/resposta e campos de envio vazios; viewport mobile sem overflow horizontal.
- Limite: envio externo manual ainda não homologado nesta entrega; histórico local limitado a 100 atendimentos/mensagens e mídia/comentários sujeitos ao acesso da Meta. Não equivale a todas as funções do Business Suite. [Relatório](meta-caixa-entrada-2026-11-24.md), evidências em `output/meta-inbox-20261124/` do checkout principal.

## Cadastro PF/PJ e menus — publicado e observado, 23/11/2026, 22h34 BRT

- Após o mapeamento, titular autorizou implementar a regra: PF escolhe explicitamente o nome da primeira empresa; PJ recebe a empresa com o nome empresarial do cadastro completo. Nome pessoal deixa de ser fallback. Nome da empresa continua editável no painel. Empresas existentes preservadas; Ivan não foi provisionado manualmente.
- Conta sem empresa agora tem navegação restrita e caminho de criação; Dados e cobrança funciona sem organização. Cadastro incompleto mantém a conclusão obrigatória. Plano vencido mantém as restrições existentes. Criação posterior não reinicia prazo de teste nem concede créditos vencidos, inclusive na revalidação do telefone.
- Release `dab097d11ed6d7843bfe75a6d6ad33374c4fc5b9` ativa no slot a, migration aditiva 0227 aplicada com EXECUTE somente service_role. Slot b `f07f299ef273869c418190b9915c0e9633afc5cf` preservado. Implementação isolada em ConnectyHub-admin-support, branch codex/cadastro-pf-pj-20261123; alterações não relacionadas do checkout principal não incluídas.
- 96 testes passaram em 13 arquivos, lint e tipos da aplicação aprovados; build/TypeScript de produção e 126 páginas concluídos. Smoke candidato/público confirmou SHA, 25 assets, login, proteções e Inngest autenticado (somente leitura).
- Chrome: Ivan abriu Empresa, formulário vazio e Dados e cobrança sem erro; continua com zero empresas e zero vínculos. Connectyhub16 manteve quatro menus restritos e tela de planos. Retorno ao administrador confirmado. Nenhuma criação real PF/PJ, envio, cobrança ou alteração de plano usada como teste. [Relatório e evidências](cadastro-pf-pj-2026-11-23.md).
- Esta autorização posterior substitui a pausa anterior dos ajustes de navegação, preservada abaixo como histórico.

## Infraestrutura como painel de operação, com Inngest e Supabase embutidos — 20/11/2026

- **Atual:** release `e885b9df6cb0c197165c4f672adf8f5dfc483c1e` ativa no **slot a**; retorno `7b9c2109` no slot b. Smoke aprovado.
- **Tela:** cards da lista sem texto de configuração; projeto abre em **Visão geral** (relógios, armazenamento, consumo) com
  abas Inngest, Supabase, Publicações, Migrations, Auditoria e Configuração (checagens, vínculo de cliente, operações).
- **Consoles embutidos:** `ops-studio`, `ops-inngest`, `ops-vision-studio`, `ops-vision-inngest` .connectyhub.com.br (DNS curinga)
  no Caddy com `forward_auth` para `https://www.connectyhub.com.br/api/admin/ops/verify`; o painel assina cookie `ch_ops`
  (domínio .connectyhub.com.br, 8 h, HMAC derivado de CREDENTIAL_ENCRYPTION_KEY) em `/api/admin/ops/grant` só para admin da
  plataforma. Caddy injeta Basic do dashboard Kong (Studio) e Bearer do Inngest; remove X-Frame-Options/CSP e define
  `frame-ancestors https://www.connectyhub.com.br`. Backup `Caddyfile.before-ops-consoles-20261120T230145Z`.
  Conferido: sem login 401, cookie forjado 401, grant sem login 403; logado, Inngest e Studio da Vision abrem no iframe.
  Observação: o Bearer antigo do bloco `inngest.connectyhub.com.br` não corresponde às chaves atuais do Inngest (o dashboard
  não valida esse cabeçalho).

## Limpeza do disco, retenção do Inngest e remoção da Betel — 20/11/2026

- **Disco:** 96% (277/290 GB). ~200 GB eram histórico do Inngest (spans/traces/history/events). Script
  `deploy/ops/inngest-retention.sh` (em `/opt/connectyhub/ops/`) apaga em lotes o que tem mais de N dias, só execuções
  concluídas; fila/estado no Redis intocados. ConnectyHub: 37 GB → 4,9 GB, disco 97% → 86%; tarefas seguem rodando.
  Vision: 146 GB → 29 GB (77 mi de registros; ~10 GB/dia de histórico, por isso 3 dias ainda somam ~29 GB). **Disco 96% →
  44% (164 GB livres)** em 20/11 ~21h BRT; Inngest da Vision saudável (321 execuções em 15 min). Rotina diária em `/etc/cron.d/connectyhub-inngest-retention`
  (06:30/06:45 UTC, guarda 3 dias). Durante o VACUUM FULL houve erros transitórios de inserção de trace (tabela travada).
- **Banco da Vision:** CPU 0,75 → 1,5 (`docker update` ao vivo + `/opt/vision/demo/supabase/compose.json`, backup
  `compose.json.before-db-cpu-20261120`).
- **Betel (projeto inexistente, autorizado pelo titular):** 13 funções dos apps `betel-ai`/`betel-ai-rehearsal` arquivadas no
  Inngest da ConnectyHub e Inngest reiniciado (0 chamadas depois); blocos `betel.*` removidos do Caddy (backup
  `Caddyfile.before-betel-removal-20261120`, validado e recarregado); 6 arquivos em `/opt/connectyhub-managed-portal/` apagados;
  menções no código removidas. **Empresa Betel Leiloes (66cb4c5a…) apagada** com todos os dados (conversas, leads,
  faturas, pagamentos, créditos etc.), após backup de 50 tabelas em
  `/opt/connectyhub/backups/betel-leiloes-20261120.tar.gz` (chmod 600). Conta de login do dono (d***@gmail.com,
  c3deb3ba…) também apagada a pedido do titular, com perfil, sessões e identidade (perfil em
  `betel-leiloes-20261120-profile.csv`). Arquivos em storage/R2 da Betel não verificados.
- **Empresas repetidas:** 528 `empresa-cliente-%` = 5 usuários Gmail com 103 empresas cada, todas criadas em 29/06/2026
  e inativas — provável erro em lote. Nada apagado; investigar a origem.

## Admin: menu enxuto, Conexões dos clientes corrigida, setores no cadastro de agente — 20/11/2026

- **Atual:** release `d4968cd4b3b76974cfebca1504f8782355d2c238` ativa no **slot a**; retorno `540c3f59` no slot b. Smoke aprovado.
- **Conexões dos clientes:** “fetch failed” em todas as tabelas era a URL do PostgREST com 528 ids em um `.in()`;
  agora em lotes de 80 (`inOrganizationBatches`). Conferido logado: 2 conexões ativas, 1 pendência, 3 alertas.
- **Menu admin:** saem Resumo executivo, Pendências e aprovações e Setores (páginas seguem acessíveis por busca/links).
  Cadastro de agente interno sugere setores existentes e reaproveita setor ativo com o mesmo nome.
- **Observação:** 583 organizações no banco, 528 com slug `empresa-cliente-%`, para 26 usuários com vínculo —
  provavelmente sobras de testes de cadastro. Nada apagado.
- **Agentes internos:** todos pausados/needs_review. Avaliados OpenBot (licença não comercial, sem API) e OpenClaw (MIT,
  self-hosted, cron/webhooks/MCP); proposta de piloto OpenClaw isolado aguardando decisão do titular. Memória e eventos:
  1.200 itens; proposta de lista compacta paginada com filtros, ainda não feita.

## Google: conexão do admin, conta Ads da ConnectyHub e verificação enviada — 20/11/2026

- **Atual:** release `540c3f59717482a566a38cbdaba383f63d3aed43` ativa no **slot b**; retorno `c0e9f9d7` no slot a (texto de
  orientação do Google no admin aponta para “Conectar Google”; clientes, para Conexões). Antes: `c0e9f9d7`. Conexão Google
  não escolhe mais conta sozinha quando o login acessa várias (mantém escolha anterior válida; senão limpa e pede);
  admin tem seletor “Conta Google Ads deste painel”; “Testar conexão” do admin usa a empresa interna e deu 4/5 OK
  (falta só Conversion ID, recomendado). Releases anteriores do
  dia: `57028823` (admin “Conectar Google”, renovação do token com o cliente OAuth do YouTube, guarda de prefetch),
  `ab554b07` (Google usa a empresa interna c5b8e371 “ConnectyHub Interno”, como a Meta; antes pegava empresa de teste
  “connectyhub” com trial vencido), `b981893c` (rota de seleção de ativos também), `97ba3d2f` (conta administradora
  mostrada como conectada em vez de erro). Smoke em todas aprovado.
- **Google Ads da ConnectyHub:** conta de administrador **ConnectyHub 575-343-2299** criada pelo titular (reCAPTCHA e
  confirmação de identidade feitos por ele). Conta comum **201-148-0762** ficou em rascunho (assistente exige campanha
  e cartão); pedido de vínculo 201-148-0762 → MCC enviado e **pendente** até o titular concluir a conta com cartão.
- **Conexão do admin feita em 20/11 ~05h20 BRT** com connectyhub01 (consentimento inglês, “Selecionar tudo”). O callback
  escolheu sozinho a 1ª conta acessível (Vision Home 280-124-1888); corrigido pela rota de seleção para **5753432299**.
  Callback e teste corrigidos em `c0e9f9d7`; texto de orientação em `540c3f59`.
- **Vídeo de demonstração:** https://youtu.be/Gwkq93rqXag (não listado, canal ConnectyHub, verificações do YouTube sem
  problema), sem dados de clientes. **Verificação Google enviada** (escopos `adwords` e `analytics.readonly`; questionário
  respondido: não pessoal, não interno, não só teste, não plugin SMTP). Central de verificação: “O acesso aos dados do seu
  app está em análise”. Até aprovar: tela “app não verificado” e limite de 100 usuários. Basic da Google Ads API ainda não
  pedido (projeto sem faturamento). Google Meu Negócio (business.manage) fora deste pedido.

## Conexões unificadas, Google Ads/Analytics e tag Google nas lojas — 20/11/2026

- **Atual:** release `4e3b7a9377833c7754f63e5c0f41c31d1b10cb45` ativa no **slot b** (~04h20 BRT); retorno `4fd0de00` no slot a.
  Smoke candidato/HTTPS aprovado (health/SHA, 20 assets, 307/401, Inngest 61 funções, coexistência). Migration
  **0225** `google_store_tags` aplicada e registrada; backup de schema
  `/opt/connectyhub/backups/migrations/pre-0225-20261120T040626Z-google-store-tags.sql`; anon sem acesso.
- **Menu do cliente:** Conta = Empresa, Conexões, Minhas compras. Dados e cobrança, Créditos e recargas e Planos são abas
  de Minha conta (menu do e-mail/avatar; selo de créditos abre Créditos e recargas). `/dashboard/meta` e
  `/dashboard/redes-sociais/contas` redirecionam para Conexões (mantêm `?connection=` do OAuth social). Admin:
  “Conexões sociais” virou “Conexões”. Conexões tem quadros por serviço; diagnósticos Meta só para admin da plataforma.
- **Meta (lido no App Review em 20/11):** aprovados `ads_management`, `ads_read`, `ads_mcp_management`,
  `business_management`, `pages_manage_ads`, `leads_retrieval`, `instagram_basic`, `instagram_manage_messages`,
  `pages_messaging`, WhatsApp. Em revisão (orgânico/comentários): `instagram_content_publish`, `pages_manage_posts`,
  `instagram_manage_comments`, `pages_manage_engagement`, `pages_read_user_content`. Marketing API Access Tier: acesso
  limitado (Standard ainda não solicitado). Criação de campanha Meta existe (`campaign-execution.ts`); Google não.
- **Google (projeto gen-lang-client-0089240657, em produção, marca verificada):** ativadas Google Ads API e Analytics
  Admin API (Data e Search Console já ativas); URI `/api/dashboard/integrations/google/callback` adicionada ao cliente
  OAuth “ConnectyHub YouTube”, reaproveitado pelo código quando não há GOOGLE_ADS_CLIENT_ID; escopos `adwords` e
  `analytics.readonly` (sensíveis, **aprovação pendente**) e `webmasters.readonly` (não sensível) salvos com justificativa,
  **sem envio para verificação** (falta vídeo de demonstração). Até aprovar: tela “app não verificado” e limite de 100
  usuários. Developer token aposentado pelo Google em 09/09/2026; código não exige mais. **Nível de acesso Google Ads API:
  **Explorer** aprovado em 20/11 (~04h40 BRT), após pedido enviado pelo agente com autorização do titular: contas de
  produção, 2.880 operações/dia, gestão de campanhas e relatórios. Basic não pedido: projeto **sem conta de faturamento**
  (nenhuma conta de faturamento ativa no Google Cloud; criar exige cartão do titular; vincular ao projeto Gemini muda
  a Gemini API para uso pago). Vídeo de demonstração não gravado: a conta Google da ConnectyHub só acessa contas Ads da
  Vision (Vision Humo, Vision Business Group), sem conta Ads própria; admin de plataforma é redirecionado para /admin e o
  Google Ads do admin ainda lê refresh token da manutenção (mensagens citam Developer Token). Console mostra aviso de possível
  violação de política em vários projetos da conta: Protasio Motos suspenso por problema na conta de faturamento
  012A66-471B0D-EF182A; HoraSpace suspenso sem detalhe. Projeto Connectyhub ativo e verificado. Lido em 20/11, sem ação.
- **Tag Google nas lojas:** cliente informa G-/AW-/rótulo em Conexões; loja carrega gtag só após consentimento, sem
  caminhos de checkout; eventos page_view, view_item, add_to_cart, begin_checkout e conversão escolhida. Compra via
  servidor (como CAPI da Meta) ainda não existe para Google. Não testado com loja real.

## Coexistência pelo painel — publicada, cadastro real pendente, 19/11/2026

- **Atual:** release `372821670f36e830d083d53edb9ec1b45b3594e7` ativa no **slot b** desde 20/11 ~00h BRT; retorno
  `d6405a61` no slot a. No celular: título/subtítulo das páginas menores (<640px), abas Prompt/Qualificação/
  Comportamento numa linha com botão de salvar só com ícone (ponto laranja = pendente). Mesmo smoke aprovado;
  conferência visual logada pendente (navegadores do agente sem sessão). Release anterior `d6405a61`: Na página de agentes (cliente e admin) saíram a barra de resumo de 11 campos
  e o card de três passos depois de configurado; “Salvar tudo” fica fixo na linha Prompt/Qualificação/
  Comportamento, com aviso curto só quando há pendências. Mesmo smoke aprovado. Release anterior `b0bbedcf`: Menu lateral do cliente e do admin com uma
  única entrada **Atendimento**: WhatsApp oficial e Direct e Messenger ficam só como abas dentro dela, com
  ícones das redes, e continuam na busca do menu. Smoke no candidato (health/SHA, 20 assets, 307/401,
  Inngest assinado 61 funções, opção de coexistência) e HTTPS aprovados. Conferência visual logada pendente:
  o perfil do Chrome usado pelo agente não tem sessão no painel.
- **Tentativa real do titular (19/11, ~17h BRT) bloqueada pela Meta:** o fluxo chegou ao passo
  “Confirmar conta do WhatsApp Business” da conta “Eliane Dias - ConnectyHub” e falhou com
  “está no portfólio de negócios da app à qual estás a associar, pelo que não pode ser associada
  aqui” (#3441128, session 01a1f56c-9e8a-723a-a16e-77b6385be8c9). A conta está no mesmo
  portfólio dono do app; o Embedded Signup só associa portfólios de clientes. Parou antes do QR:
  número inalterado no celular/UAZAPI, janela de 24 h não iniciada, nenhuma conexão gravada
  (só a tentativa não consumida). A documentação oficial não descreve o caso do próprio
  portfólio. Gestor do WhatsApp conferido em seguida, só leitura (Chrome do titular): conta
  2133522687196167 “Propriedade de ConnectyHub”, número ID 1256673514200983 “Ligado”, com apenas
  a aba Perfil (sem configurações de API). “Associa a tua conta do WhatsApp” está desativado
  (“uma conta de mensagens só pode ser associada a uma conta do WhatsApp”); Soluções de parceiros
  vazio. Não há opção direta para colocar o número na API. Restam: chamado no suporte Meta
  (erro #3441128, app 1002348522666389, session acima) ou portfólio separado para o número
  (não recomendado). Aviso “método de pagamento em falta” continua.

- `Conectar WhatsApp` em `/admin/meta` e `/dashboard/chat-meta` oferece número novo ou
  número que já está no app WhatsApp Business (Embedded Signup v4,
  `whatsapp_business_app_onboarding`). Coexistência exige `is_on_biz_app=true` + `CLOUD_API`
  segundo a Meta, nunca chama `/register`, aceita a instância QR da própria empresa e pede
  uma vez a sincronização de contatos e histórico em até 24 h. Ecos do celular viram só
  registro na caixa oficial, sem CRM, opt-out ou IA. O canal oficial não responde
  automaticamente; a Eliane/UAZAPI continua sendo a única resposta de IA.
- Migration **0224** aplicada e registrada às ~16h30 BRT, com backup do schema
  (`/opt/connectyhub/backups/migrations/pre-0224-20261119-coex-schema.sql`), ensaio com
  rollback e grants conferidos (anon/authenticated sem acesso). Conexão do remetente de
  teste preservada (`coexistence=false`). Antes disso, a 0223 já existia no banco sem registro
  em `schema_migrations`; não foi alterada.
- Release **`e46f4ecd46908b770aa0d3938967ffb4fed06423`** (coexistência `36cd0b70` + merge de
  `codex/home-whatsapp-instancia`) ativa no **slot b**; retorno: `5d83d650` no slot a. Smoke no
  candidato e por HTTPS: health/SHA, 20 assets, painéis 307, APIs/cadastro 401, webhook sem
  assinatura 401, `/contato/whatsapp` → `wa.me/5511910188233`, Inngest autenticado/61
  funções, bundle com a nova opção. Builder parado.
- Testes: 12 novos + 64 Meta/home dirigidos passaram; lint limpo; `tsc` só com o erro
  antigo de `tests/api-meta-analytics.test.ts`. Suíte completa: 4.618 aprovados e 23 falhas.
  12 arquivos falham igual na base `9f82d38e`; os outros 5 passam isolados (instabilidade
  por carga).
- Lido no portal Meta (somente leitura, pela sessão “Trocar número da ConnectyHub no Google e
  Meta”): app 1002348522666389 como **Tech Provider, 2/2 etapas**, negócio verificado, App Review
  do WhatsApp aprovado. `whatsapp_business_management`/`messaging` aparecem como Ready to publish.
  Os 5 pedidos em revisão são de Facebook/Instagram, e a documentação não exige outra liberação
  para coexistência. Painel ganhou orientações ao escolher coexistência: app 2.24.17+,
  desconexão dos aparelhos (até 4 depois; sem Windows/WearOS), histórico de 6 meses uma vez
  em 24 h e sem grupos, recursos fora da API, 20 msg/s, inatividade de ~14 dias.
- **Ainda não comprovado:** campos do webhook do app (`smb_message_echoes`, `history`,
  `smb_app_state_sync`, `account_update`) foram registrados como assinados em 09/11, mas não
  relidos ao vivo nesta entrega. A leitura com credenciais de produção foi bloqueada pela política
  de permissões. Falta o titular fazer o
  cadastro de +55 11 91018-8233 pela opção nova (QR e códigos no celular dele) e confirmar
  `is_on_biz_app=true`/`CLOUD_API`. Depois disso, reconectar o QR da Eliane/UAZAPI e o WhatsApp
  Web, porque a Meta desvincula os aparelhos conectados. Forma de pagamento do WhatsApp Manager
  ainda pendente; nenhuma campanha enviada.
- [Implementação, requisitos Meta e limites](meta-coexistencia-painel-2026-11-19.md).

## Número público único +55 11 91018-8233 — 19/11/2026

Decisão do titular registrada em [contexto-projeto.md](contexto-projeto.md). Verificado nesta data:

| Local | Antes | Depois | Verificado |
|---|---|---|---|
| Admin, agente interno Eliane/Atendimento (UAZAPI) | — | 5511910188233 conectado (pelo titular) | sim, leitura do painel |
| Google Perfil da Empresa 15654835879579276835, telefone | (47) 98855-6936, não aprovado com erro de publicação | (11) 91018-8233 | sim, releitura sem pendência |
| Google Perfil, chat WhatsApp principal | wa.me/5547988556936 | wa.me/5511910188233 | sim, releitura sem pendência |
| Site, botão WhatsApp da home | wa.me/5547988556936 fixo no código | `/contato/whatsapp`, que segue a instância conectada no admin | sim, produção e navegador |
| Site, rotas de contato de vídeos/software | já seguiam a instância do admin | idem, normalizador comum com nono dígito | sim, 302 para 5511910188233 |

Release `5d83d650b3f7e34e240073b25b32abb918564f7e` (branch `codex/home-whatsapp-instancia`,
base produção `9f82d38e` do redesign) ativada no **slot a**; `9f82d38e` preservada no slot b.
6 testes dirigidos passaram; lint dos arquivos alterados limpo; `tsc` só acusa erro
preexistente em `tests/api-meta-analytics.test.ts`. Smoke candidato: 10 páginas 200,
painéis 307, API privada 401, Inngest autenticado com 61 funções. IndexNow aceito.
A home agora acompanha o número do agente de plataforma (`billing_whatsapp_agent_id`) com
`admin_whatsapp` + `platform_whatsapp`; trocar o número no admin muda os links sem deploy.
Fallback em queda do banco: 5511910188233. Uma visita de teste foi registrada em
`custom_software_visits` por um GET de verificação na rota de software sob medida.

Não alterado por decisão do titular: telefone do portfólio Meta (+55 47 98811-8255,
negócio verificado). Não alterados: Página do Facebook (telefone (47) 98855-6936 e botão
WhatsApp +55 47 8855-6936), Instagram (contato só editável no app), contas WhatsApp antigas
offline "Eliane - ConnectyHub" (47 8855-6936) e "Magno" (47 8857-7996), e o remetente de
teste da revisão Meta 1092207727013801 (+1 555-649-4174, WABA 1077354978498958).
Na Meta, o número novo está na conta App WhatsApp Business 2133522687196167 (renomeada
pelo titular), **ainda não na Cloud API**: o "Conectar número" do painel usa o cadastro
comum e a Meta recusou o número do app Business. Coexistência no painel admin e cliente
em desenvolvimento em sessão própria. WhatsApp Manager sem forma de pagamento.

## Google OAuth, perfil e contato — correções publicadas, 09/11/2026

Release `fa4e3d9a6aea4c5e3168cdf17e7f468d997767e6`, **slot b**, ativada às
17h58 BRT. Incorporou a base de coexistência `3e6e95df`; anterior `fd45da28`
preservada no slot a. Build/TypeScript/lint e smoke candidato/público passaram:
15 páginas com canônicas, 25 assets, painéis/APIs privados protegidos, política,
redes sociais, Inngest autenticado com 61 funções e contatos com nono dígito.
IndexNow aceitou novamente 15 URLs (HTTP 200). Nenhuma campanha paga ativada.

Política de privacidade detalha as proteções efetivamente implementadas.
Título/descrição da home, redes sociais oficiais no rodapé e Organization.sameAs
atualizados. Telefone provisório confirmado: **(47) 98855-6936**; home e rotas de
contato de vídeos/software apontam para `https://wa.me/5547988556936`.

Perfil da Empresa: descrição e site salvos; Instagram, YouTube e TikTok oficiais
conferidos. WhatsApp novo salvo sem pendência. **Telefone ainda em análise pelo
Google, com prazo exibido de até sete dias.** Captura real do site adicionada:
upload concluído; na última grade do painel não havia pendência visível, sem
validação independente da exibição pública. Logo/capa existentes preservados.

YouTube: publicação técnica privada real concluída na operação ConnectyHub
Interno e confirmada no Studio; conexão temporária depois removida com confirmação
de revogação. Nova demonstração em inglês, não listada:
https://youtu.be/6OQgMwbvOOI . Link salvo no pedido de revisão Google.
Com autorização explícita, email enviado às 17h54 de connectyhub01@gmail.com
para api-oauth-support@google.com, informando política/vídeo e pedindo retomada.
Gmail confirmou envio; não há confirmação de leitura, retomada ou aprovação.
Google/YouTube, Meta e TikTok **continuam sem aprovação final comprovada**.

Detalhes e evidências: [Google, perfil e revisão](google-review-e-perfil-2026-11-09.md).
Os registros anteriores abaixo descrevem etapas anteriores; este é o último
estado de publicação verificado nesta tarefa.


## Analytics e SEO — publicados e verificados, 09/11/2026

GA4 `478860449` / `G-MN9Q0V72D7` recebe visitas públicas com consentimento.
Release desta etapa `951e351d9ac0d2d1c9bb64a471ca815412de39ff`, **slot a**, ativo em 09/11
às 17h08 aproximadamente; anterior `3b07775a` no slot b preservado para retorno.
Tag e página `/admin/analytics` publicadas e validadas. Visita controlada
gerou page_view HTTP 204, sem query, sem duplicação na navegação SPA; após recusa
não houve nova coleta. Admin autenticado mostrou 1 ativo na Data API real.

Identidade dedicada de leitura, chave no cofre criptografado, sem papel IAM Cloud
ou acesso Ads; Analytics Data API e Search Console API ativadas com autorização.
Acesso GA4 Leitor e Search Console Restrito somente à propriedade com www.
Search Console API real respondeu 0 cliques/3 impressões; tela `/admin/seo`
confirmada em produção com os mesmos totais. `/admin/trafego` exibiu fonte online,
11 dias carregados e 3 impressões. Nenhuma campanha paga ativada.

15 páginas públicas com HTTP 200 e canônicas verificadas; áreas privadas protegidas.
Google e Bing processaram o sitemap em 09/11: 15 URLs em cada. Home e página de
vídeos tiveram indexação solicitada; a correção de canônica da home ainda depende
de novo processamento do Google. IndexNow aceitou 15 URLs (200), com notificação
automática após deploy saudável. GET Inngest assinado preservou 59 funções.

Relatórios consolidados GA4 podem levar 24–48h; submissões não comprovam posição
ou citações em IA. Conversões além de page_view, URLs legadas e integração Ads
seguem pendentes. Detalhes e evidências em
[publicação Analytics/SEO](analytics-seo-publicacao-2026-11-09.md).

## Coexistência gerenciada para Vision — preparação em 09/11/2026

Migration privada 0223 aplicada com ensaio de rollback e grants verificados.
Webhook Meta e domínio SDK preparados; piloto restrito a uma instância da Vision.
36 testes dirigidos passaram. Release em preparação, cadastro do número e teste
real do Global pendentes. Nenhuma campanha enviada.
[Detalhes e limites](meta-coexistencia-api-2026-11-09.md).


## Produção e edição de vídeos — publicada, 08/11/2026

Página https://www.connectyhub.com.br/solucoes/producao-de-videos publicada no
release `ed21a005769691e9a511f173b2ebfb0c15048706`, slot a. Cabeçalho do site
preservado, com submenu Soluções para desenvolvimento e produção/edição.
Oferta aprovada: edição R$200 e avatar/IA a partir de R$600, até 90s de vídeo final;
cenas de IA definidas na proposta. Especiais e recorrência sob orçamento.

VSL própria 1080p/720p e pôster no R2; HTTP/Range/MIME/cache verificados.
Build e smoke candidato/público aprovados: páginas, assets, proteção de painéis,
GET assinado Inngest (59 funções) e WhatsApp global. Reprodução móvel e
navegação pública conferidas. Não houve envio de mensagem ou pagamento.
Slot b anterior `3fb7961c` preservado para retorno, sem rollback de banco.

Código e evidências versionados na branch `codex/video-services-preview`, sobre
a revisão que estava ativa; master remoto divergente preservado. Nenhuma
migration ou treinamento de agente alterado. Resposta real da Eliane sobre
o novo serviço ainda não homologada. [Relatório](producao-videos-previa-2026-11-08.md).

## Painéis: navegação, rascunhos, automações e cores — release preparada, 07/11/2026

Titular aprovou a prévia e autorizou produção após refinamento das cores.
Preparado conjunto isolado sobre a revisão ativa, com 69 testes focados e lint
aprovados. Inclui salvamento restrito/versionado das automações e navegação móvel
nos dois painéis. Sem migration, ativação de automações ou testes de envio.
A preparação não comprova publicação. Ver resultado posterior e detalhes em
[cores e publicação](cores-e-publicacao-paineis-2026-11-07.md).

## Preparação técnica para revisão — 03/11/2026 (ainda local)

Migration 0222 acrescenta exclusão dos dados de API na desconexão, limpeza de
recibos em 29 dias e de autorizações sem revalidação por seis dias. Tombstones
bloqueiam retorno de dados por workers antigos e retomada de envios apagados;
guardas de conexão impedem aprovação concorrente após desconexão. Originais,
rascunhos do usuário e resultados/datas internos permanecem separados.
Manutenção no job existente revalida diariamente contas ativas e executa a
limpeza independentemente das filas Meta. Agendamento limitado a 28 dias.
Site público, políticas e controles explicam publicação, desconexão e retenção.
52 testes sociais e um teste adicional de manutenção passaram; TypeScript e
lint passaram. Ainda falta aplicar SQL, publicar, verificar em produção e
gravar/submeter as demonstrações. Não é aprovação externa.

## Auditoria de aprovação YouTube/TikTok — 03/11/2026

Conferência autenticada dos portais, sem submissão, alteração de permissões ou
publicação de vídeo nesta auditoria:

- TikTok app `7702129647836678196`: **Production / Draft**, botão Submit for
  review disponível; histórico visível registra somente Created App de 29/10.
  Produção tem descrição/URLs vazias, nenhum produto/escopo configurado e exige
  demonstração em vídeo. Não está aprovado nem consta envio para análise.
- Google projeto `gen-lang-client-0089240657`: Central de verificação informa
  que a verificação não é necessária enquanto o status é Teste. Público-alvo
  confirma **Testando / Externo**, com apenas `connectyhub01@gmail.com` como
  usuário de teste. Não há liberação pública verificada. Alerta genérico de
  possível violação em vários projetos permanece; não prova bloqueio deste app.
- Consulta somente leitura ao banco de produção, limitada à BuffaloMass:
  TikTok `vestebrasilshop.com.br` consta `connected`, mas última verificação é
  de **29/10/2026 20:19 UTC**, não um teste de validade do token em 03/11.
  Nenhuma conexão YouTube, nenhum `social_posts` e nenhum `social_deliveries`
  nessa organização. O OAuth Veste Brasil avançou após o registro abaixo,
  porém a publicação privada não foi concluída.

Evidências locais em `tmp/social-app-setup/`: `tiktok-draft-20261103.png`,
`google-verification-20261103.png` e `google-testing-20261103.png`.
Pendências: concluir requisitos técnicos/documentais e demonstrações reais,
submeter os apps e depois validar aprovação e publicação por destino. Não
classificar a multiplataforma como homologada ou liberada para todos os clientes.

## Aprovação pública YouTube/TikTok — preparação em 29/10/2026

Google Search Console confirmou **Propriedade verificada** por Tag HTML para
`https://connectyhub.com.br/` e **Propriedade verificada automaticamente** para
o endereço canônico `https://www.connectyhub.com.br/`, na conta
`connectyhub01@gmail.com`, após autorização específica do titular. As URLs,
domínio e logo do branding OAuth foram preenchidos novamente e conferidos após
navegar para outra página; os escopos `youtube.readonly` e `youtube.upload`
também foram salvos. App permanece externo em **Testando**, sem revisão enviada.

Para publicar a comprovação, release **712ba98ddcbd857a326ede1ee335bff8c1feebe9**
preparada e ativada no slot **b/3131**, às 19:55 UTC. Código de aplicação igual
ao publicado anteriormente, acrescido do ícone oficial de 1024 px/documentação;
`GOOGLE_SITE_VERIFICATION` configurado em build.env e production.env privados.
Backups dos dois arquivos: sufixo `.before-google-verification-20261029T194605Z`.
Slot **a** preserva `35626c226ce62be48dfa4eacd17da86306e0395c` para retorno.
Sem migration. Build/TypeScript passaram; candidato confirmou login/assets,
401/307 nas rotas privadas, schema social e Inngest assinado com 59 funções.
HTTPS público confirmou SHA e metatag. Builder parado ao concluir. Não remover
a configuração de verificação em futuras releases; rollback anterior não inclui
a metatag e exige manter a comprovação antes de depender da verificação Google.

TikTok Production: formulário importado do Sandbox, mas **não salvo**. Save
aponta erro obrigatório de vídeo demonstrativo. A aba foi preservada; não há
submissão nem aprovação. O Sandbox continua salvo e suas credenciais continuam
no cofre. Cadastro de app e OAuth real não demonstram publicação funcional.

Ajustes locais, fora dessa release: opções atuais do criador carregadas
automaticamente, invalidação de respostas antigas, privacidade/consentimento
renovados e controles de conteúdo comercial; textos de privacidade/termos com
YouTube/TikTok e links oficiais. TypeScript, ESLint e 47 testes sociais passaram;
prévia local com dados fictícios confirmou carga automática, interações
indisponíveis, escolha obrigatória de divulgação e rótulos, bloqueio de
SELF_ONLY para parceria paga e ausência de erros de navegador.

Pendências antes da revisão: retenção/exclusão de dados de API após revogação e
para histórico antigo, publicação e validação do fluxo revisado, demonstração
real com envio de vídeo, descrição pública do recurso, prefixo R2 de produção
TikTok e revisão de escopos. Não declarar conformidade ou liberação concluídas.

Conta TikTok @connectyhub.ia observada pública; nenhuma privacidade alterada.
Titular escolheu **outra conta privada de testes** para a demonstração; aguardam-se
o @ e o login direto no navegador. Vídeo técnico original de cinco segundos
preparado apenas como arquivo local, sem áudio/dados de clientes; não publicado.
Gravação exigida pelos provedores ainda não existe. [Requisitos e roteiro](redes-sociais-publicacao-2026-10-29.md#preparação-da-revisão-pública--29102026).
Ao encerrar, o controle do Chrome passou a exigir atualização da extensão do
ChatGPT; retomar após atualização. Abas de trabalho tinham sido marcadas para
continuidade antes desse bloqueio. Servidor de prévia local encerrado.

Retomada às 17:11 BRT: titular indicou **@vestebrasilshop.com.br**, conectada no
outro perfil Chrome (ConnectyHub). A conta também estava pública; após autorização
específica, Conta Privada foi ativada e o estado marcado confirmado na tela.
Privacidade original: pública; comentários exibiam Todos e passaram a Seguidores
com a alteração do TikTok. Manter o registro para restaurar após os testes,
sem tornar públicos vídeos de teste. @connectyhub.ia não teve sua privacidade
alterada. O controle voltou a funcionar pelo navegador, sem contornar bloqueios.

Veste Brasil confirmou o cadastro como target user do Sandbox ConnectyHub Testes;
portal recarregado confirmou duas contas: connectyhub.ia e vestebrasilshop.com.br.
Isso **não é conexão OAuth do painel**. No navegador da Veste Brasil, a página
`/dashboard/redes-sociais/contas` redirecionou ao login da ConnectyHub. Titular
orientado a entrar na conta de teste BuffaloMass nesse mesmo perfil; aguardando.
Nenhum vídeo publicado, token de usuário novo salvo ou credencial copiada entre
perfis. Próximo passo: login no painel, consentimento da nova conta e conexão,
antes de qualquer publicação de teste autorizada separadamente.

## Publicação multiplataforma — publicada para testes, 29/10/2026

Implementados editor unificado, biblioteca R2, diagnóstico técnico FFprobe/FFmpeg,
análise Gemini única para quatro destinos com créditos existentes, OAuth
YouTube/TikTok, aprovação versionada, agenda, fila e confirmação por destino.
A revisão de release parte do código ativo `0c19c471`, preservando as correções
publicadas de cobrança e WhatsApp. Migrations novas: 0220 e 0221.

Validação local: 104 testes em 12 arquivos aprovados; TypeScript e build Next
passaram; prévia cliente/admin em desktop e celular sem erros ou overflow.

Release `35626c226ce62be48dfa4eacd17da86306e0395c` ativada no slot **a**,
com saúde e SHA confirmados por HTTPS público. Slot b preservado com
`0c19c47156ae96e2730058f38804297485dd1b65` para retorno. Builder parado após
concluir o deploy. Migrations 0220/0221 aplicadas e registradas; backup de schema
+ registro de migrations em `/opt/connectyhub/app/backups/social-before-20261029T155202Z-*`.
As tabelas têm RLS e acesso negado a anon/authenticated; REST com service role
confirmou o schema. Não havia conexões, posts ou entregas sociais ao instalar.

No container final: login/assets OK; páginas privadas redirecionam ao login;
API social sem sessão retorna 401; GET Inngest assinado autenticado, app
`connectyhub`, 59 funções (sem criar outro app). FFprobe/FFmpeg aceitaram MP4
sintético de 3 segundos e rejeitaram o mesmo arquivo truncado. Navegador sem
sessão confirmou login com retorno para a nova área. Dashboard autenticado e
publicação real ainda dependiam do piloto do titular nessa etapa. Na configuração
assistida posterior, o navegador autenticado confirmou a área Contas conectadas
da BuffaloMass, ainda com YouTube/TikTok em preparação.

Configuração assistida em 29/10: credenciais Google/YouTube e TikTok Sandbox
salvas no cofre de plataforma, criptografadas e conferidas por descriptografia
sem exibição dos valores. Não foi necessário outro deploy. [Escopo e evidências](redes-sociais-publicacao-2026-10-29.md).

Google: cliente web `ConnectyHub YouTube` criado no projeto
`gen-lang-client-0089240657`, callback de produção exclusivo e YouTube Data API v3
ativada, após autorizações específicas do titular. Branding, URLs públicas e
domínio salvos; aplicativo externo permanece em testes, com
`connectyhub01@gmail.com` como usuário de teste. Console exibe alerta genérico
de possível violação de política em vários projetos; não se comprovou bloqueio
deste projeto. Isso não equivale a aprovação pública ou verificação do domínio.

OAuth YouTube real validado no painel BuffaloMass usando o canal **ConnectyHub**
(`UCZxrEBjTBx4HDDBlaCLR_Qw`), por correção expressa do titular: o antigo canal
YouTube BuffaloMass está excluído. Conta autorizada, canal selecionado e botão
Verificar conexão retornou sucesso; banco confirmou tokens criptografados e
canal correto às 19:11 UTC. Nenhum vídeo enviado. Após o teste, o painel confirmou
"Conta desconectada e autorização revogada"; conexão temporária encerrada.

TikTok: cadastro de desenvolvedor concluído pelo titular; organização ConnectyHub
`7702151276024464392` e app `7702129647836678196` criados com autorização explícita.
Sandbox `ConnectyHub Testes` (`7702121750129084422`) salvo com ícone oficial
redimensionado convencionalmente para 1024 px, URLs públicas, Login Kit,
callback de produção e Content Posting API/Direct Post. Produção permanece
rascunho, sem submissão/revisão. Titular entrou em @connectyhub.ia, cadastrada
como conta alvo do Sandbox. Consentimento específico autorizado; OAuth TikTok,
seleção da conta e Verificar conexão passaram no painel BuffaloMass. Banco
confirmou status connected, tokens criptografados, seleção e scopes
user.info.basic/video.publish às 19:18 UTC. Após o teste, o painel confirmou
desconexão e revogação; nenhum vídeo enviado.

Prefixo `https://www.connectyhub.com.br/` verificado no portal TikTok. Arquivo
público de comprovação servido por regra exata persistente no Caddy; validação,
reload e GET HTTPS 200 com conteúdo exato confirmados. Backup:
`/opt/connectyhub/proxy/Caddyfile.before-tiktok-20261029T185801Z`. Prefixo de mídia
`https://pub-9f5b2802265a4ee2b52bc4e080f3941e.r2.dev/meta/organic/` também confirmado
Verified no Sandbox, após upload do arquivo público de assinatura e conferência
HTTPS do conteúdo exato. Produção precisa da configuração correspondente e da
revisão. Análise paga, publicação externa, agendamento real e renovação de tokens
ainda não homologados. OAuth real das duas redes foi validado e encerrado.


## Identificação dos contatos no atendimento — 26/10/2026

Publicado `04314db0` no slot a às 18h42 BRT, anterior `eda1eebf` no b preservado.
Migration 0218 aplicada após backup de schema espelhado e ensaio com ROLLBACK.
Consulta exclusiva do serviço usa o vínculo comprovado do aviso enviado para
exibir o nome cadastrado da conta/responsável em contatos internos sem nome CRM.
Preserva nomes existentes, não faz busca genérica entre clientes por telefone e
não regrava leads ou mensagens. Associações ambíguas não recebem nome presumido.

Avatares indisponíveis mostram iniciais e aceitam nova URL válida. Indicador
`lead respondeu` depende da mensagem de entrada, sem tratar contato `new` como
resposta. Lista, cabeçalho e contexto de Andre Sampaio conferidos no navegador,
assim como Magno Gomes na lista, iniciais AS/MG e ausência do falso selo nos avisos.
114 testes distintos, tipos, ESLint, build, candidato/HTTPS, APIs protegidas,
19 assets e GET assinado Inngest com 59 funções validados. Prévia isolada confirmou
fallback das fotos e recuperação por URL nova. Nenhum envio ou cobrança de teste.

Nesta solicitação, o titular também confirmou a cobrança da recarga previamente
autorizada da Vision e o envio do aviso ao cliente; não se trata de teste financeiro
real disparado pelo agente. [Detalhes e limites](identificacao-atendimento-2026-10-26.md).

## Pendências históricas de cobrança encerradas — 26/10/2026

Publicado `eda1eebf` no slot b às 18h18 BRT; anterior `48e27288` no slot a
preservado para retorno. Migration 0217 e encerramento pontual aplicados às 18h08,
após backup privado conferido e ensaio com ROLLBACK. Dois usos sem tarifa de 27/09
encerrados sem débito retroativo e dois avisos de 14/09 encerrados sem reenvio.
Histórico e evidência original preservados; travas impedem cobrança posterior
dos usos e retorno dos avisos à fila. Comparação transacional confirmou que
pagamentos, contratos, carteiras, livro e tentativas/políticas de recarga não mudaram.

Financeiro agora mostra cliente, data em Brasília e orientação específica para
cada pendência; encerramentos aparecem em histórico separado, sem fingir entrega
confirmada ou custo de IA conhecido. RPC de detalhes exclusivo do serviço e
página restrita a admin. Consulta incompleta não aparece como saúde confirmada.
46 testes, tipos, ESLint, build de 120 páginas, candidato/HTTPS, 19 assets, APIs
protegidas, GET assinado Inngest (59 funções) e tela autenticada validados.
Rotina das 18h10 apresentou oito contadores zerados, nenhuma nova tentativa de
recarga e nenhum envio de aviso. Quatro encerramentos conferidos no navegador.

Observação independente dos testes: rotina normal registrou às 18h00 a recarga
previamente autorizada da Vision de R$47/5.000 créditos, tentativa e pagamento
aprovados, efeitos concluídos e uma única compra de créditos no livro às 18h00:19.
Nenhuma cobrança ou mensagem foi disparada como teste. Recarga observada não
certifica Pix Automático, liquidação bancária nem resolve dívidas anteriores.
VPS com cerca de 8 GiB livres/98% ocupado; nenhuma limpeza realizada.
[Escopo, verificações e limites](encerramento-pendencias-cobranca-2026-10-26.md).

## QR Code ampliado automaticamente — 26/10/2026

Implementado no componente compartilhado de conexão dos agentes internos e dos
clientes: QR recebido pela geração, reset ou consulta de status abre a janela
ampliada automaticamente. Fechamento manual é respeitado nas atualizações da mesma
tentativa; nova geração pode abrir novamente. Conexão concluída, tentativa encerrada
ou modo por telefone escondem o QR. Doze testes existentes passaram e ESLint sem
erros. Conferência no navegador com o componente real e dados fictícios confirmou
abertura automática após geração, nova geração reabrindo, fechamento por botão e
Escape, atualização do mesmo QR respeitando fechamento e modo por código sem QR.
Publicado 48e27288 no slot a às 17h47 BRT; build, tipos, páginas, assets, APIs sem
sessão e GET assinado Inngest (59 funções) validados no candidato e no domínio
público. Slot b com b4775d7b preservado para retorno. Nenhuma conexão real foi
resetada para testar a interface.

## Correções da auditoria de cobrança — 26/10/2026

Publicado código final b4775d7b no slot b às 17h34 BRT, migrations 0213–0216
aplicadas após backup privado e ensaio com ROLLBACK. Aplicação, APIs sem sessão,
assets, navegador autenticado e GET assinado Inngest com 59 funções validados;
mesmo app ressincronizado. Slot a (d2d2651c) preservado para retorno. Textos do
Financeiro distinguem entrega incerta, remetente bloqueado e pendência de tarifa.

Avisos bloqueados não consomem tentativas; claims descartam lembretes antigos.
Pix inicial recebido libera o ciclo independentemente da autorização recorrente;
origem canônica corrigida. Recargas usam saldo disponível, respeitam teto/consentimento
e têm job independente, com monitor de pendências no admin e na fila.

Eliane reconectada e credencial confirmada às 17h08. Agenda de 17h20 retomou quatro
avisos, aceitos pelo provedor, e descartou três desatualizados. Nenhum bloqueado ou
esgotado restante; duas entregas antigas incertas retidas. Às 17h25, ciclo de 12
contratos sem falhas, Pix conferido sem pendência e recarga conferida sem erro ou
cobrança. Monitor encerra Failed explicitamente pelos dois avisos incertos.

Testes focalizados: 127 aprovados; tipos/build aprovados. Suíte completa: 4.491
aprovados e 15 falhas anteriores reproduzidas em checkout da base. Nenhuma cobrança
ou mensagem de teste. Total de tentativas de cartão permaneceu quatro; zero recargas.
Homologação financeira real pendente; Betel recusada pelo banco, avisos incertos,
Pix diretos sem vínculo e duas operações sem tarifa exigem tratamento específico.
[Detalhes e evidências](correcao-confiabilidade-cobranca-2026-10-26.md).

## Auditoria de cobrança — 26/10/2026

Leitura de produção, Asaas e Inngest, aproximadamente 16h14–16h29 BRT, com aplicação
`b8faced7` no slot b. **Cobrança ainda não certificada como integralmente saudável.**
Sete avisos recentes de Vision/Pizzaria falharam por falta de remetente elegível e
esgotaram cinco tentativas; remetente financeiro da plataforma arquivado. Dois
avisos antigos permanecem em entrega incerta. As duas rotinas financeiras tiveram
576 execuções concluídas cada nas 48 horas consultadas, mas conclusão da rotina
oculta falhas de negócio. Recarga ignora erro do RPC de reserva em seu resultado.

Reproduzidos localmente: origem interna do proxy rejeita criação de Pix Automático;
primeiro Pix RECEIVED sem mandato ACTIVE não recebe fulfillment; erro de claim da
recarga resulta em zero tentativas. RPC instalado da recarga usa saldo bruto sem
reservas. Zero recargas executadas, zero mandatos Pix Automático ativos e zero
tentativas de cartão com dia automático registrado: homologações pendentes.

Betel: bloqueio temporário da campanha ausente após correção 0210; tentativa
pontual de 23/10 recusada, cobrança ainda OVERDUE no Asaas e acesso paid_expired.
Vision: recarga autorizada no cartão 7842, 5.000 créditos/R$47, gatilho100 e teto
R$47/mês; verificada pelo worker, ainda acima do gatilho. Mensalidade permanece
desativada por origem administrativa, acesso por exceção. Nenhuma condição alterada.

Dois pagamentos aprovados conferidos no Asaas, com fulfillment; saldos fecham com
o livro de créditos e não há duplicidade por pagamento/consumo nas consultas.
Webhook ativo/não interrompido. Três Pix diretos sem vínculo local exigem conciliação
comercial, sem presumir que pertençam a mensalidades. 370 testes existentes e três
experimentos locais concluídos. Sem débito, mensagem, reparo ou deploy nesta tarefa.
Correções e homologações permanecem pendentes.
[Achados, prioridades, evidências e limites](auditoria-cobranca-2026-10-26.md).

## Voz expressiva e custo do Estúdio nos agentes — 23/10/2026

Publicado às 14h38 BRT: `469f91cb`, slot a/3130; anterior `910dbe12` no b.
Cliente/admin e agentes internos compartilham modelo, estilo v3, intensidade,
ajustes compatíveis e prévia com estimativa. Preferência opcional versionada:
agentes existentes mantêm síntese/cobrança até escolha explícita e salvamento.
Nova geração usa preparação e tarifa do Estúdio, incluindo mínimo/arredondamento,
com snapshot de preço e atribuição do consumo ao agente. Nenhuma tarifa alterada.

Migration 0211: recibos privados com claim único e recuperação do metering,
sem repetir síntese incerta. Backup local/remoto de schema conferido; ensaio com
rollback e ACL/RLS aprovados. Não atualiza registros de agentes. 130 testes,
TypeScript, ESLint, UI simulada em 1366/390 px e build de 120 páginas aprovados.
Candidata/HTTPS: SHA/saúde, 19 assets, bundle, APIs protegidas e Inngest assinado
com 58 funções. Builder parado. Teste estático antigo de painel tem marcador
obsoleto já ausente em HEAD; documentado separadamente.

Sem áudio pago ou mensagem de teste. Avaliação auditiva/latência real pendente
para a prévia escolhida pelo cliente. Recibo incerto exige conciliação, sem
regeneração automática. Disco da VPS continua com pouca folga: 8,9 GiB livres,
97% ocupado ao concluir; nenhuma limpeza realizada nesta entrega.
[Implementação, evidências e limites](voz-expressiva-agentes-2026-10-23.md).

## Renovação de campanha corrigida e tentativa pontual conferida — 23/10/2026

Publicado `910dbe12`, slot b/3131; slot a com `77265430` preservado. Migration
0210 aplicada e registrada após backup local/remoto e ensaio com rollback.
Após fulfillment de campanha pago por cartão com consentimento comprovado,
remove somente o bloqueio temporário da assinatura e audita a autorização.
Reserva SQL também respeita desativação administrativa. Reparada uma assinatura
legada pelo mesmo verificador; demais contas e registros financeiros preservados.

129 testes, ESLint, build Linux/TypeScript/120 páginas aprovados. Candidata e
HTTPS público: SHA/saúde, 19 assets, APIs protegidas, Inngest assinado/58 funções.
Builder parado. Janela D−3/D−2/D−1 preservada; vencidos não ganham retry automático.

Após publicar, a última instrução do titular autorizou uma tentativa pontual
da fatura vencida. Uma chamada de débito, recusada pelo Asaas com orientação
para verificar limite do cartão. GET posterior: cobrança pendente, sem pagamento.
Tentativa local rejected; fatura aberta, assinatura past_due e nenhum fulfillment
ou concessão de créditos dessa renovação. Nenhuma segunda tentativa.
[Implementação, evidências e limites](diagnostico-renovacao-campanha-2026-10-23.md).

## Chat: áudio sem JSON técnico na transcrição — 22/10/2026

Publicado às 15h39 BRT: `77265430`, slot a/3130; anterior `3c5bfb17` no b.
Registro do print confirmado em leitura: descritor de arquivo serializado em
texto/content, sem transcrição. Consulta direcionada encontrou 23 áudios nesse
formato em cinco organizações, incluindo clientes. Admin e cliente compartilham
o mesmo componente/mapeamento corrigido. Histórico é saneado na leitura,
novas entradas separam texto de metadados e MIME/URL do formato antigo são
interpretados. Player mostra ausência de transcrição e erro/retry; balões quebram
texto sem alargar a conversa. Registros originais preservados.

86 testes de regressão, TypeScript/ESLint e navegador 1366/390 px aprovados,
com reprodução simulada e conferência em memória do registro real. Build de
120 páginas; candidata/HTTPS com SHA/saúde, 19 assets, APIs admin/cliente e mídia
protegidas, Inngest assinado (58 funções). Builder parado. Sem migration,
mensagens enviadas, exclusões ou transcrição paga. Arquivo antigo não baixado;
reprodução real ainda depende de sua disponibilidade. [Evidências e limites](chat-audio-metadados-2026-10-22.md).

## Voz: controles compatíveis com cada modelo — 22/10/2026

Publicado às 12h14 BRT: `3c5bfb17`, slot b/3131; anterior `5a0c0c2f` no a.
Multilíngue v2 mantém todos os ajustes; Rápida/Expressa v2.5 mostram velocidade,
estabilidade e semelhança; v3 mostra estabilidade de três níveis ou intensidade
do estilo expressivo. Ajustes ocultos são omitidos nas requisições do painel,
com valores preservados no rascunho para voltar ao modelo. Ajuda distingue
atuação, fidelidade e filtros; exagero de estilo em zero recomendado. Sem
implementação de sotaques nem alteração dos contratos legados do backend.

Catálogo real `/v1/models` consultado somente em leitura. 22 testes, TypeScript,
ESLint e navegador com APIs simuladas em 1366/390 px aprovados. Build de 120
páginas; candidata/HTTPS com saúde/SHA, 19 assets, APIs protegidas e Inngest
assinado (58 funções). Builder parado. Sem migration ou áudio pago. Teste
auditivo fica para o titular. [Evidências e limites](voz-controles-modelos-2026-10-22.md).

## Configuração dos agentes WhatsApp internos alinhada — 20/10/2026

Publicado às 20h55 BRT: `5a0c0c2f`, slot a/3130; anterior `1d6ffdb4` no b.
Cadastro interno oferece atividade e responsáveis humanos com os controles
compartilhados do cliente. Edição preserva nome interno/persona separados,
sincroniza responsáveis no agente e conexão e impede recuperar contatos antigos
por rascunhos. Seletor de canais expõe a restrição real: Meta exige agente de
empresa. Prompt, qualificação, personalidade, voz e comportamento já eram comuns.

241 testes, TypeScript/ESLint, build de 120 páginas e navegador local com APIs
simuladas em 1366/390 px aprovados. Candidata e HTTPS público: saúde/SHA, 19
assets, APIs protegidas, bundle e Inngest assinado com 58 funções. Builder parado.
Sem migration, alteração em massa, mensagens ou geração paga de teste. Registro
do agente ativo preservado. Conferência visual autenticada em produção não
concluída porque a conexão do Chrome ficou indisponível; interação conferida
localmente. [Alterações, evidências e limites](agentes-internos-configuracao-2026-10-20.md).

## Voz: ajuda contextual e importação TXT visível — 19/10/2026

Publicado às 11h16 BRT: `1d6ffdb4`, slot b/3131; anterior `ed4c048e` no a/3130.
Ícones de interrogação explicam modelos, seis estilos, ajustes, pausas, emoções,
reações, prévia, efeitos, formato, histórico e atuação por referência. Modelo e
estilo selecionados também têm descrição visível. Ajuda por mouse/foco/Enter/toque,
com dicas longas limitadas à tela. Importar TXT é botão real com borda, fundo,
ícone e suporte a teclado; mantém a importação existente.

TypeScript/ESLint e navegador com APIs simuladas em 1920/1366/390 px aprovados,
incluindo importação pelo seletor real, textos de ajuda, seis estilos e dicas
sem transbordamento. Sem geração paga ou envio de áudio. Build de 120 páginas e
smokes candidata/HTTPS aprovados: SHA, 19 assets, bundle, APIs protegidas e Inngest
assinado (58 funções). Sem migration ou mudança de tarifa. Builder parado.
[Detalhes e evidências](voz-ajuda-contextual-2026-10-19.md).

## Voz: aviso de emoções bloqueadas e troca direta — 19/10/2026

Publicado às 10h49 BRT: `ed4c048e`, slot a/3130; anterior `7abaae00` no b/3131.
Aviso destacado junto de Emoções/Reações explica a limitação do modelo e oferece
Trocar para Voz Expressiva v3. Mantém clone/texto, salva a escolha no rascunho e
respeita indisponibilidade do catálogo e bloqueios de geração/carregamento.
Pausas em segundos continuam sujeitas à validação do v3, sem alteração silenciosa.

TypeScript, ESLint e navegador com APIs simuladas (1920/390 px) aprovados;
troca/habilitação, persistência, clone/texto, catálogo indisponível e ausência de
geração paga conferidos. Build de 120 páginas, candidata e HTTPS público
aprovados: SHA, 19 assets, novo aviso no bundle, APIs protegidas e Inngest assinado
(58 funções). Sem migration, tarifa alterada ou áudio gerado. Builder parado.
[Detalhes e limites](voz-aviso-emocoes-2026-10-19.md).

## Voz: efeitos e interpretação por áudio — 17/10/2026

Etapas 5 e 6 (parte técnica) publicadas às 11h12 BRT: `7abaae00`, slot b/3131;
anterior `ed4d0640` no a/3130. Efeitos de fala pelo catálogo real, qualidade MP3
32/64/128, preservação em prévia/rascunho/reuso e nova tela Usar minha interpretação
com gravação/upload, voz de destino, cotação e histórico paginado. Prévia automática
de texto longo usa 64 kbps como o resultado final. Cobrança existente preservada.

Migration `0209` aplicada às 11h01 BRT, somente ampliação da view privada do
histórico. Backup `/var/backups/connectyhub/manual/pre-0209-20261017T140155Z`.
159 recibos/72 operações preservados; 84 registros na view. Serviço lê (200),
anônimo negado (401). Catálogo ElevenLabs e modelo de conversão conferidos por
GET autenticado (200); nenhum áudio enviado. Upload/operações e tarifa confirmada
de transformação disponíveis na configuração da produção.

80 testes, TypeScript, ESLint, navegador com APIs simuladas e microfone sintético
(1920/1366/390 px), build de 120 páginas e smoke candidata/HTTPS aprovados.
19 assets, bundle dos controles, proteção das APIs e Inngest assinado (58 funções)
conferidos. Builder parado. Sem geração paga: a escuta com o clone do André foi
adiada pelo titular para testar o conjunto depois. Reverberação pode prolongar
transições de partes longas. Antes de rollback, concluir jobs novos ou manter
worker que interprete efeitos/formato; não restaurar banco.
[Implementação, publicação e limites](voz-efeitos-referencia-2026-10-17.md).

## Voz: interpretação, prévia e roteiros recuperáveis — 17/10/2026

Primeira entrega publicada às 10h41 BRT: `ed4d0640`, slot a/3130; versão anterior
`d63e71ae` preservada no b/3131. Editor com pausas/emoções no cursor, perfis de
interpretação no v3 (incluindo clones), prévia paga de até 600 caracteres com
cotação, rascunho pessoal versionado e histórico paginado com roteiro e ajustes
das novas gerações. Recibos antigos continuam acessíveis sem inventar texto;
repetições anteriores preservam idempotência e jobs antigos preservam divisão.

Migration aditiva `0208` aplicada às 10h24 BRT com backup privado em
`/var/backups/connectyhub/manual/pre-0208-20261017T132453Z`. Preservados 159 recibos
e 72 operações. RLS/grants/trigger, REST do serviço e bloqueio anônimo conferidos.
56 testes, ESLint, TypeScript, UI simulada em 1920/1366/390 px e build de 120 páginas
aprovados. Candidata e HTTPS público: saúde/SHA, 19 assets, bundle, autenticação
e Inngest assinado com 58 funções aprovados. Builder parado.

Nenhuma geração paga nos testes; qualidade emocional e semelhança do clone do
André ainda dependem de escuta real. Não habilitados v4, efeitos/novos formatos
nem atuação por áudio de referência. Antes de rollback, concluir novos jobs
longos com script ou manter worker compatível; não restaurar o banco.
[Implementação, evidências e limites](voz-interpretacao-editor-2026-10-17.md).

## Histórico de voz em aba separada — 17/10/2026

Após aprovar a largura/layout, o titular pediu um histórico discreto como na
referência enviada. Implementadas abas Configurações/Histórico, acesso por Conta,
busca/filtros e lista de até 50 registros com rolagem interna. Abaixo do editor
fica somente o áudio gerado ou selecionado. Uso e créditos preserva os gráficos.

Publicado `d63e71ae` às 09h44 BRT no slot b/3131, rollback `ad9f4662` no a/3130.
ESLint, TypeScript, 20 testes, navegador desktop/mobile com 50 registros simulados
e build de 120 páginas aprovados. Candidata e domínio público: saúde/SHA, 19 assets,
bundle das abas, acesso anônimo negado e Inngest assinado (58 funções) conferidos.
Builder parado. Sem geração paga, migration ou mudança de cobrança. Confirmação
visual final pelo titular pendente.
[Detalhes e evidências](voz-historico-abas-2026-10-17.md).

## Estúdio de Voz: histórico recuperado e tela mais ampla — 17/10/2026

Publicado `ad9f4662` às 09h25 BRT no slot a/3130; rollback `40182900` no b/3131.
Falas curtas e audiolivros recuperados dos recibos do projeto ao abrir a página;
player/download autenticados, atualização de andamento e aviso de falha na
consulta. Largura ampliada, editor independente da altura dos ajustes e botão
Gerar fala azul/visível.

Os três MP3 mais recentes da Vision foram lidos do Storage (HTTP 200, tamanhos e
assinatura conferidos). Nenhum áudio novo ou débito de teste. 20 testes, ESLint,
TypeScript, navegador desktop/mobile e build de 120 páginas aprovados. Candidata
e HTTPS público conferidos: saúde/SHA, 19 assets, bundle do histórico, negação de
acesso anônimo e Inngest assinado (58 funções). Builder parado. Sem migration.
Confirmação visual pelo titular pendente; reuso do texto antigo não é possível
porque os recibos não o guardam.
[Correção, evidências e limites](voz-historico-layout-2026-10-17.md).

## Clonagem de voz: botão e gravações visíveis — 15/10/2026

Publicado `40182900` no slot b/3131; rollback `2e3f3ef8` no a/3130.
Botão azul com contraste, gravações com nome/tamanho/player/remoção, validação
de quantidade e tamanho antes do envio, progresso e resultado junto à ação.
Repetição após erro mantém a chave de idempotência. Build/TypeScript, ESLint,
5 testes de voz, navegador desktop/mobile e smoke candidato/HTTPS aprovados.
Sem clonagem real ou envio de áudio do cliente durante a validação.
[Relatório e limites](voice-clone-upload-2026-10-15.md).

## Horários fixos por rotina WhatsApp — 15/10/2026

Publicado `2e3f3ef8` no slot a/3130; fallback `9db04b5f` no b/3131.
Clientes podem definir 1 a 5 horários diários com minutos, em Brasília, por
rotina/agente. Admin recebe os mesmos controles em seu plano finito. Rotinas
existentes continuam no modo automático até edição. Novas sugerem 09:00.
A IA recebe os horários, mas o servidor determina os instantes da fila.
Planejamento ignora horários já passados; próxima data mantém os horários.
Entrega segue a fila existente, sujeita a atraso de processamento/conexão.

Migration `0207` aplicada às 15h47 BRT: backup de esquema/função em
`/var/backups/connectyhub/manual/pre-0207-20261015T184716Z`. Uma rotina e sete
posts pendentes preservados, zero conversões automáticas. Coluna validada via
REST (200). Edição cancela somente posts pendentes da própria rotina na mesma
transação e libera replanejamento imediato.

55 testes focados, TypeScript, ESLint, navegador cliente/admin desktop/mobile
e build passaram. Saúde, rotas sem sessão, Inngest e bundle público conferidos.
Builder parado. Sem envio real/IA paga nos testes; confirmação pelo titular e
entrega em grupo autorizado pendentes.
[Escopo e evidências](rotinas-horarios-fixos-2026-10-15.md).

## Combinações com áudio explícitas na lista — 15/10/2026

Correção `9db04b5f` publicada no slot b/3131, fallback `c0e443bf` no a/3130.
O áudio antes aparecia em uma caixa após selecionar o formato. Agora a lista
mostra diretamente Carrossel com botões + áudio, Enquete + áudio e Texto + áudio,
além das respectivas opções sem áudio. Editor cliente e estúdio admin ajustados;
formato base e include_audio preservados, sem migration ou alteração automática
das rotinas salvas. Carrossel mantém escolha explícita de 2, 3 ou 4 produtos.

TypeScript, ESLint e navegador local desktop/mobile passaram; payloads conferidos
com e sem áudio, incluindo troca de opção. Build, candidato e HTTPS público
validados. Bundle público de Automações contém os rótulos novos. Builder parado.
Sem envio externo ou geração de áudio real. Confirmação na sessão do titular
pendente. [Detalhes](carrossel-quantidade-audio-2026-10-15.md).

## Carrossel com quantidade explícita e áudio opcional — 15/10/2026

Publicado `c0e443bf` no slot a/3130, fallback `c8b44d98` no b/3131.
Rotinas oferecem carrosséis de 2, 3 ou 4 produtos, seleção manual exata ou
automática com quantidade visível. Produtos ativos/mídia/organização conferidos
no servidor; não reduz a quantidade silenciosamente quando falta produto válido.
Carrossel, enquete e texto têm áudio opcional. A fala usa os cartões/pergunta
reais, voz configurada e medição existente. Áudio gerado uma vez por publicação,
persistido e reutilizado nos destinos; envio após o conteúdo, com IDs estáveis.
Falha parcial ou geração incerta fica para revisão. Admin recebe os controles
no estúdio avançado e usa a organização da instância com escopo de consumo platform.

Migration `0206` aplicada às 13h56 BRT com backup em
`/var/backups/connectyhub/manual/pre-0206-20261015T165645Z`.
Preservadas uma rotina e 14 publicações pendentes. Registros antigos mantêm
quantidade nula (até quatro) e áudio desmarcado até edição pelo titular.
Novos campos participam do cancelamento transacional dos posts ao editar.

Testes de campanhas, SQL, isolamento, voz e transporte passaram (última bateria:
70 testes). TypeScript, ESLint, prévias cliente/admin desktop/mobile e build
de produção passaram. Candidato e HTTPS público validados, incluindo proteção
das rotas administrativas/de clientes sem sessão; builder parado.
Nenhuma mensagem ou geração de áudio/IA real foi executada nos testes.
Confirmação visual pelo titular e envio real em grupo autorizado pendentes.
[Escopo, evidências e limites](carrossel-quantidade-audio-2026-10-15.md).

## Rotinas WhatsApp independentes e carrossel explícito — 15/10/2026

Publicada a versão `c8b44d98` no slot b/3131, fallback `174e10c1` no a/3130.
Automações agora cria rotinas separadas de Status, Grupos e Canais, com conteúdo,
produtos, programação e pausa próprios. Campos progressivos e programação por
listas (duração diária, quantidade, data e horário). Rotinas antigas combinadas
permanecem identificadas como compartilhadas, sem divisão/ativação automática.

Grupos têm formato Carrossel explícito, incluindo legenda manual no envio único.
Planejamento mantém esse formato e usa o transporte existente com mídia e botões.
Organização/instância dos destinos conferidas; não depende de a IA escolher
carrossel. Data inicial respeitada e novos períodos calculados em 7/30 dias.
Migration `0205` permite o formato e cancela posts pendentes daquela rotina,
na mesma transação, quando seu conteúdo/destinos/programação mudam.

Backup prévio em `/var/backups/connectyhub/manual/pre-0205-20261015T161945Z`.
Aplicação da migration preservou uma rotina e 14 posts pendentes. 48 testes,
TypeScript, ESLint, prévia desktop/mobile e build de 120 páginas passaram.
Candidato e HTTPS público passaram em saúde/versão, páginas, Inngest, métricas
e negação de GET/POST sem sessão nas rotas de canais. Builder parado.

Não houve envio de mensagens, criação/ativação de campanha ou gasto de IA em
produção para testar. Envio real e confirmação visual pelo titular pendentes.
Carrossel privado é suportado pelo provedor, mas o seletor no follow-up automático
ainda não foi implementado. [Escopo e evidências](rotinas-whatsapp-destinos-carrossel-2026-10-15.md).

## API WhatsApp da Vision após liberação de contrato — 15/10/2026

Contrato da Vision permitido até 11/11 às 22h21 BRT, mas cliente API seguia
pausado sem marcador de cobrança. Chave/webhook já estavam ativos e a instância
conectada. Com a credencial existente da Vision, consumo e instâncias retornavam
403 `api_client_inactive`. Reparo transacional autorizado às 11h45 BRT reativou
somente o cliente API e registrou auditoria; contrato, faturas, carteira e
vínculo de infraestrutura preservados. As mesmas consultas passaram a 200.

Identificado/reproduzido healthcheck capaz de apagar o marcador de suspensão ao
gravar metadados antigos. A sequência histórica exata não foi comprovada por
auditoria. Correção `174e10c1` lê metadados atuais após a consulta e usa a versão
da linha para impedir sobrescrita concorrente; contempla cliente, webhook e
instância. Regras de pausas administrativas e chaves revogadas preservadas.

Publicada às 12h02 BRT no slot a/3130, fallback `d7c403cc` no b/3131. 27 testes,
TypeScript, ESLint e build passaram. Candidato e HTTPS público validados em
saúde/versão, autorização, Inngest, métricas e consultas reais autenticadas da
Vision: consumo/instâncias 200, WhatsApp conectado. Builder parado. Sem envio de
mensagens; envio/recebimento real e confirmação pelo titular ainda pendentes.
[Evidências e limites](correcao-api-vision-contrato-2026-10-15.md).

## Hospedagens excluídas fora da lista principal — 13/10/2026

Publicada a correção `d7c403cc` no slot b/3131, fallback `0972dc2b` no a/3130.
A lista administrativa antes consultava somente `infra_projects` e healthchecks;
por isso o cadastro preservado do projeto removido continuava aparecendo com erro após a
exclusão real. Agora a API consulta o estado recente do coletor do host e separa
somente projetos explicitamente `deleted` e sem serviços. Pausa/quarentena e
leitura ausente, inválida ou antiga não ocultam projetos.

Lista principal exclui essas hospedagens; seção recolhida "Hospedagens excluídas"
permite consultar cadastro e auditoria. A página de um projeto excluído mostra
esse estado e o histórico, sem diagnóstico de erro nem comandos de operação.
Overview e detalhe deixam de consultar saúde/jobs dos serviços já removidos.
Cadastro, contratos e auditoria continuam preservados; nenhuma nova exclusão.

111 testes infra, TypeScript, ESLint e build passaram. Candidato e HTTPS público
passaram em saúde/versão, páginas/assets, proteção das rotas, Inngest assinado,
métricas e socket privado. Leitura pelo aplicativo confirmou projeto removido excluído
com zero serviços e Vision ativa com 18, em snapshot recente. Builder parado.
Isolamento/filtragem e ausência de healthchecks após exclusão conferidos por
testes de rotas. Nova conferência visual autenticada pelo titular pendente.

## Exclusão da hospedagem local do projeto removido — 13/10/2026, 12h43 BRT

Exclusão autorizada explicitamente pelo titular no chat, após ele colocar o
projeto em quarentena no painel. Executor confirmou os 15 containers parados,
quatro volumes exclusivos e somente `/opt/<projeto removido>`; operação executada pelo
socket privado com revisão atual, sem comandos genéricos de limpeza. Recibo
`62b2fb44-e6a5-465e-8934-48d4f0ba4822`: `delete/completed`; estado `deleted`.
Confirmados zero containers/volumes remanescentes do inventário e ausência do
diretório. Solicitação e conclusão registradas em `infra_audit` como manutenção
`codex:host-maintenance`, com autorização explícita e vínculo ao recibo.

Disco usado antes: 295.844.343.808 bytes (96%); depois: 258.143.776.768 (84%).
Diferença observada: 37.700.567.040 bytes, aproximadamente 35,11 GB em base 1024.
Disponível após: 52.750.860.288 bytes, aproximadamente 49,13 GB. Valores variam
com a atividade dos demais serviços. R2, DNS, recursos externos, imagens Docker
compartilhadas, cadastro e contratos preservados. Não foi feita limpeza geral.

`hosting.json` confirmou hospedagem excluída e Vision ativa com 18 serviços.
Nova medição exclusiva do projeto removido retornou zero bytes locais. ConnectyHub
respondeu saúde `ok` em HTTPS, versão `0972dc2b`; fontes R2 da Vision permaneceram
válidas. Ajuste `a1ab6379` instalado no coletor ignora as fontes de credenciais de
hospedagens excluídas, evitando invalidar o R2 de outros projetos. Sete testes
Python passaram. O R2 preservado do projeto removido não será mais remedido usando seu
container removido; a última leitura tem data histórica e futuras coletas o
mostrarão indisponível, sem afirmar que os arquivos externos foram apagados.

## Armazenamento por projeto publicado — 13/10/2026

Produção `0972dc2b` no slot a/3130; fallback `f36b370b` no b/3131. Relógios
separados de Cloudflare R2 e disco local mostram quantidade e maiores categorias,
com escala azul adaptativa e sem cota/cobrança inventada. Fontes exclusivas
revisadas: Vision e projeto removido. Demais projetos ficam sem leitura até revisão.

Vision: aproximadamente 83,65 GB locais (53,80 GB automações e 28,70 GB aplicações/
versões), mais 6,59 GB R2. projeto removido: 35,12 GB locais (34,46 GB aplicações/versões),
mais 314,11 MB R2. Leituras de 12h08–12h17 BRT. Disco geral observado em 96%.
Coletor root restrito ao inventário revisado, local horário/R2 seis horas; agregado
sanitizado chega ao app pela montagem somente leitura. Timer ativo e repetição
completa observada. Nenhuma exclusão, cobrança ou alteração de vínculo executada.

106 testes infra e seis Python, TypeScript, ESLint, build e prévia desktop/mobile
passaram. Candidato e HTTPS público passaram nos checks de saúde/versão, proteção,
Inngest, métricas e leitura de armazenamento como UID 1000. Builder parado.
Visual autenticado pelo titular ainda pendente. [Escopo, números e limites](infraestrutura-armazenamento-2026-10-13.md).

## Relógios por cliente publicados — 13/10/2026, 11h33 BRT

Produção `f36b370b` no slot b/3131; fallback `716243b9` no a/3130. Minha infraestrutura
agora exibe relógios de CPU, memória e limitação de CPU dos serviços do projeto.
CPU/RAM destacam o maior uso de cota conhecida, com nome do serviço e cobertura;
não representam cota global do cliente. Totais, maiores consumidores, barras,
explicação dos alertas e ordenação complementam a leitura. Dados ausentes ficam
neutros. Disco por projeto continua sem medição. Isolamento das APIs preservado.

Titular confirmou o vínculo da Vision por captura do acesso administrativo assistido;
consulta confirmou vínculo/liberação ativos. 102 testes infra, TypeScript, ESLint e
build de 120 páginas passaram. Prévia fictícia desktop/mobile e estado sem leitura
conferidos; proteção, saúde/versão, Inngest e métricas passaram no candidato e HTTPS
público. Builder parado. Nova visualização autenticada pelo titular ainda pendente.
Nenhum limite, serviço, contrato ou vínculo alterado nesta entrega.
[Evidências e interpretação dos relógios](infraestrutura-clientes-2026-10-13.md).

## Correção do vínculo de infraestrutura publicada — 13/10/2026, 10h05 BRT

Produção `716243b9` no slot a/3130; fallback `a4760fd4` no b/3131. Seletor agora
mostra uma conta principal por titular, com busca por empresa/nome/e-mail e lista
limitada em altura. Consulta REST real confirmou 26 clientes a partir de 581
associações (579 organizações elegíveis), incluindo André e Samuel uma vez cada.
Dados duplicados históricos foram preservados; nenhum cadastro ou vínculo alterado.

Erro `Origem inválida.` corrigido usando a origem pública configurada em vez do
endereço HTTP interno do standalone; cabeçalhos de proxy não autorizam a requisição.
114 testes infra/origem, TypeScript, ESLint e build de 120 páginas passaram. Prévia
local desktop/mobile conferida com dados fictícios. Candidato e HTTPS público
passaram em saúde/versão, páginas/assets, autorização, Inngest assinado e métricas.
Builder parado. Salvamento autenticado coberto por regressão com RPC simulada;
vínculo real pelo administrador ainda pendente. [Evidências](infraestrutura-clientes-2026-10-13.md).

## Vínculo manual de infraestrutura publicado — 13/10/2026, 09h15 BRT

Implementado o cadastro de projetos, vínculo manual a empresas e liberação de
Minha infraestrutura no painel do cliente. O administrador escolhe o vínculo;
nenhuma organização foi vinculada automaticamente. Contrato/cobrança continuam
no fluxo existente, sem suspensão por `past_due` nem retomada automática.

Migration 0204 aplicada e registrada com backup privado; cinco projetos sem
vínculo e com acesso cliente desabilitado. Executor privado instalado e ativo,
com inventário exclusivo de Vision (18 containers ativos) e projeto removido (15).
Pausa/retomada/quarentena/exclusão verificadas somente em recursos descartáveis;
nenhum cliente real desligado ou excluído. Recibos persistidos e duplicidade de
propriedade bloqueada. Exclusão é local, preserva R2/DNS/backups externos e cadastro
comercial; a da Vision permanece bloqueada para revisão adicional.

86 testes infra e 9 Python passaram; prévia em computador/celular conferida com
dados simulados. Aplicação `a4760fd4` publicada no slot b/3131, fallback `504f191a`
no a/3130; executor do host em `78a47de9`. Build de 120 páginas, TypeScript e
ESLint passaram. Candidato e HTTPS público passaram em health/home/login,
proteção das novas rotas, Inngest assinado (58 funções), métricas atuais e socket
consultado como UID 1000. Builder parado ao fim, sem limpeza de dados de clientes.
Não houve validação com sessão real de cliente nem vínculo real para homologar;
essa escolha cabe ao administrador. Disco por projeto e remoção de recursos
externos continuam fora desta entrega. [Registro e limites](infraestrutura-clientes-2026-10-13.md).

## Mostradores da VPS no Admin publicados — 13/10/2026, 08h11 BRT

Produção `504f191a`, slot a/3130, fallback `0fb345fe` no b/3131. Admin →
Infraestrutura mostra disco, RAM e CPU com ponteiros/faixas de atenção, histórico
de até uma hora, consumo por serviço e filtros/ordenação por sistema, CPU e RAM.
Coletor somente leitura com timer de 30 s; app recebe apenas JSON sanitizado
montado read-only. Endpoint exclusivo de administrador; dados antigos ficam
desconhecidos e falha preserva última leitura com aviso. Disco é total do host,
sem atribuição por pasta/cliente. Não mede créditos financeiros.

71 testes infra + 4 Python, TypeScript, ESLint e build de 119 páginas passaram.
Prévia desktop/mobile sem overflow; candidato e produção com health/home/login
200, Admin anônimo 307, API capacidade 401/no-store e Inngest assinado
200/58 funções. JSON real lido dentro do app: 67 serviços, timer ativo.
Navegador de produção sem sessão; conferência autenticada pelo titular pendente.
Nenhuma limpeza ou ajuste dos limites dos serviços. [Entrega e evidências](painel-capacidade-vps-2026-10-13.md).

## Diagnóstico de lentidão e capacidade da VPS — 13/10/2026

Inspeção somente leitura após relato de lentidão desde 12/10 na ConnectyHub e
Vision Home: disco **95% ocupado, 16 GiB livres de 290 GiB**. RAM disponível
9,4 GiB na primeira amostra; histórico de CPU ainda com folga média. Docker
aponta 24,11 GB de imagens potencialmente recuperáveis, sem exclusão autorizada
ou executada. Volumes Inngest Vision/ConnectyHub somam aproximadamente 79 GiB,
principalmente histórico/telemetria. Banco Inngest Vision limitado a 0,25 CPU e
512 MiB, com throttling em 99/100 períodos na amostra de 10 s; gargalo observado
nesse serviço, sem comprovar causa integral da lentidão nos painéis/home.
HTTP público respondeu 200; navegação autenticada e carregamento completo de
mídia/JS não auditados. Nenhuma mudança em produção, limpeza ou upgrade.
[Evidências, limites e próximos passos](diagnostico-capacidade-vps-2026-10-13.md).

## Controle manual da Vision e contratos personalizados — 12/10/2026

Produção **0fb345fe**, slot b/3131, fallback 5e61d212 no slot a/3130.
Migration 0203 aplicada/registrada. Corrigido o bloqueio "Contrato já vinculado":
admin pode liberar acesso ao contrato vigente por prazo explícito, sem quitar
faturas ou repetir franquia. Start/Pro/Scale selecionáveis e troca transacional;
modo catálogo impede reaplicação do contrato antigo no checkout/renovação.

Vision Business Group ativada no **mesmo contrato v1 até 11/11/2026 às 22h21 BRT**,
sem mudança em carteira/cobranças (comparação no banco). Resolver allowed=true,
admin_manual_access; UI confirmou Ativo/Personalizado e saldo 127.001. Assinatura
financeira past_due preservada: liberação de acesso não significa pagamento.
Troca para Start ensaiada com ROLLBACK; não foi aplicada à Vision.

53 testes passaram, TypeScript/build sem erros, health 200, Inngest assinado
200/58 funções e endpoints admin negando anônimos. Detalhes, regras de conciliação
e evidências: [controle manual](controle-manual-contratos-2026-10-12.md).

## Asaas nas duas empresas confirmado — 12/10/2026 19h45 BRT

Após reconexão pelo titular, BuffaloMass e Pizzaria Macedo&Dias estão connected
em produção, com registros isolados e mesmo ID/URL/segredo canônico de webhook.
GET Asaas com cada credencial confirmou webhook único, ativo e sem interrupção.
Cinco sessões Asaas e nove pedidos auditados sem vínculos de organização incorretos
nem IDs/referências cruzados. Sem eventos webhook dessas empresas nas últimas 24h;
conciliação de novo pagamento real permanece não homologada. Nenhuma cobrança ou
mutação externa. Aplicação permanece `53592f11` slot b.
[Resultado e limites](asaas-conta-compartilhada-2026-10-12.md).

## Exclusão de responsáveis dos agentes — 12/10/2026 19h40 BRT

Produção `53592f1116feac2ed36f9c7b4c7a2a401c06e502`, slot b/3131;
fallback `fa3d4781990c629fe45b0f282dad97889576089b`, slot a/3130.
Lista explícita de responsáveis prevalece sobre campos antigos. Salvar substitui
os destinatários do comportamento, sem repor excluídos; múltiplos responsáveis
continuam disponíveis. Regra central para admin/clientes, sem migração SQL.

50 testes dirigidos, TypeScript, lint e build aprovados. Smoke público/candidato:
health/SHA, login/JS 200, GET/PATCH agents sem sessão 401; Inngest assinado 200,
58 funções/autenticado. Builder parado. Um teste textual ampliado preexistente
falhou por procurar a antiga aba channels; detalhes no relatório.

Max/Pizzaria tinha somente Eliane Dias na lista salva e três números no campo
antigo. Sincronização pontual com backup privado e proteção de concorrência;
releitura após publicação confirmou um responsável, um destinatário, zero extras.
Editor real também mostrou somente Eliane, com Adicionar disponível. Nenhum aviso
ou mensagem enviado. [Causa, testes e evidência](agentes-exclusao-responsaveis-2026-10-12.md).

## Conta Asaas compartilhada entre empresas — 12/10/2026 19h16 BRT

Produção aplicação `fa3d4781990c629fe45b0f282dad97889576089b`, slot a/3130;
fallback `d01a8d6e7608fb410e8f6bff74ee527a2c01ee5c`, slot b/3131.
Migration 0201 aplicada/registrada; hardening SQL `d602c225` também aplicado.
Empresas de usuários distintos podem usar a mesma conta Asaas: registro canônico
criptografado por ambiente/ID remoto mantém o token do webhook nas reconexões.
Chaves, sessões e pedidos continuam isolados por organização; falhas preservam
conexão anterior e desconexão local não remove o webhook das outras empresas.

135 testes passaram (duas empresas/chaves, concorrência, desconexão/reconexão,
isolamento da conciliação, Pix/checkout/cartão), TypeScript, ESLint e build.
Smoke candidato/público: health/SHA, login/JS, conexão sem sessão 401, webhook GET
405; Inngest assinado 200/58 funções/autenticado. Consulta real somente GET após
ativação confirmou webhook BuffaloMass habilitado, não interrompido e único na
URL esperada. Registro canônico preserva segredo legado local; Asaas não expôs
segredo remoto. Pizzaria Macedo&Dias permanece disabled, sem chamada ao provedor.

Não criamos cobranças, pagamentos, cancelamentos ou estornos. Cenários das duas
empresas são testes isolados/simulados. O titular reconectará a pizzaria usando a
mesma conta; reconexão real e entrega financeira ponta a ponta ainda pendentes.
[Relatório, migração e limites](asaas-conta-compartilhada-2026-10-12.md).

## Criativo → orgânico/pago, campanhas Meta e carteira — 12/10/2026 18h39 BRT

Produção `d01a8d6e7608fb410e8f6bff74ee527a2c01ee5c`, slot b/3131;
fallback `8f24904b4f5cd39a7c33f594647af56fe3d37644`, slot a/3130.
Análise primeiro em Publicações e Meta Ads, admin e todos os planos ativos:
foto/carrossel/vídeo com prévia, produto da própria empresa, nota e adequação
orgânico/pago. Nota baixa não bloqueia as vias. Orgânico gera rascunho com legenda
e hashtags; pago reaproveita diagnóstico e prepara proposta, prévia e aprovação.
Roteiros removidos da interface/API/prompt e pauta. Histórico financeiro preservado.

Executor inicial de tráfego para site, feeds Facebook/Instagram, JPG/carrossel JPG/
MP4, CBO/ABO e público amplo por país/idade. Criar pausado, conferir estrutura e
obter aprovação explícita de verba antes de ativar. Interesses/públicos personalizados,
outros objetivos e posicionamentos ainda não implementados neste executor.

Teste externo PARCIAL: campanha/conjunto/criativo próprios criados, mas Meta recusou
primeiro anúncio por ausência de pagamento válido (100/1359188). Zero anúncios,
campanha PAUSED, sem ativação nem gasto. UI informa bloqueio e permite retomada
explícita preservando IDs; timeout continua incerto sem repetição automática.
Não apresentar criação de anúncio ou ativação como homologada com entrega real.

IA do cliente reserva/liquida na carteira responsável pelas tarifas centrais,
inclusive trial/acesso assistido; operação própria internal usa internal_shadow.
Piloto real de carrossel: 20,7526 créditos, duas mídias, débito único, reserva zero.
Cliente com limite mensal atingido bloqueado antes de gerar, sem débito.
Migrations 0198/0199/0200 aplicadas; RPC/tabelas financeiras restritas ao servidor.
93 testes dirigidos, TypeScript e ESLint aprovados. Smoke candidato/público:
health SHA correto, login/assets 200, APIs privadas 401, Inngest assinado 200/58 funções.
Builder parado após release. Saída do acesso assistido da revisão corrigida sem
ampliar acesso do avaliador ao admin/estúdio.

UI real: análise própria concluída e rascunho orgânico confirmado draft; caminho
pago abriu proposta com mídia/contexto reaproveitados. Sem publicação social.
Evidência `output/meta-campaigns-20261012/analise-duas-vias.png`; relatório e limites
em [meta-campanhas-execucao-2026-10-12.md](meta-campanhas-execucao-2026-10-12.md).
Aprovações externas do App Review permanecem independentes deste release.

## Estúdio, pesquisa com Google Search e aprovação de proposta — 12/10/2026 17h14 BRT

Produção `843231c3a9523af676b27196706f0508b6cf5153`, slot a/3130;
fallback `160e6f12fe33621be075eb6de37ebbf9c95eb68d`, slot b/3131.
Gemini + Google Search publicado no estúdio compartilhado de Meta Ads e Publicações:
pesquisa recolhível por nicho/país/plataforma, fontes/data/histórico por empresa e uso
no roteiro. Sem Tavily/AdSpy. Recursos disponíveis em todos os planos ativos,
preservando papéis, créditos e bloqueios explícitos da organização.

Prévia real de imagem/vídeo, simulação de posicionamento, modos IA automática/guiada
e aprovação da proposta com versão/hash/snapshot. Ainda NÃO cria/ativa anúncios.
Aprovação é proposal_only; execução Meta/Google e validação final dos posicionamentos
continuam pendentes. Pesquisa representa sinais públicos, não popularidade medida.

Migrations 0196/0197 aplicadas com backup; tabelas/RPCs restritas ao servidor.
46 testes em oito arquivos mais regressão UTF-8 passaram; TypeScript, lint,
build, smoke público/candidato e Inngest assinado (58 funções) passaram. Builder parado.
Pesquisa real interna: quatro buscas, oito fontes, custo R$ 0,359211 registrado como
internal_shadow, sem débito de cliente. Recuperação do histórico não repetiu consumo.
Prévia JPG/MP4 e aprovação de proposta interna verificadas. Painel BuffaloMass foi
validado em sessão administrativa assistida; testes cobrem owner comum e demais planos,
mas não houve login manual de cliente não administrativo. Nenhum anúncio criado/ativado.

Registro completo e limites: [estúdio e pesquisa](meta-tendencias-revisao-2026-10-12.md).
Esta publicação não altera os pedidos Meta em análise nem comprova Advanced Access.

## Criativos e propostas de campanha com IA — 12/10/2026 15h18 BRT

Produção `b4bc49e1e0b9ea22bb5eaccd805d9d08a6b27bec`, slot a/3130;
fallback `c554b5faf59d415ba3e5926bed19b08feea3905a`, slot b/3131.
Primeira incorporação do ViralCheck publicada em Publicações/Calendário e Meta Ads,
no admin e cliente: análise opcional real de imagem/vídeo, score editorial com
critérios/evidências, melhorias, legendas, roteiro/fala, histórico por empresa,
relatório exportável e rascunho orgânico. Proposta de campanha por prompt ou mídia,
com CBO/ABO, moeda explícita, verba total e quantidade de anúncios.

29 testes dirigidos, TypeScript, ESLint, build, smoke público/candidato e Inngest
assinado passaram (58 funções). Migration 0195 aplicada e registrada; backup de
esquema privado before-0195-schema.sql. Builder parado. Original ViralCheck intacto.
Quatro inferências reais internas concluídas: vídeo, campanha por prompt, imagem
com campanha USD 50/3 anúncios e roteiro. Consumos internal_shadow registrados,
sem débito de cliente. Exportação baixada e lida; rascunho Reel criado sem aprovação
ou envio. Cliente BuffaloMass exibiu histórico separado em sessão administrativa
assistida; não equivale a validação real de sessão não administrativa.

Ainda NÃO cria/ativa anúncios na Meta. Não tratar a proposta como campanha lançada.
Faltam executor oficial com aprovação de verba, comparação com métricas orgânicas
reais, radar de tendências, reserva específica de créditos e recuperação assistida
dos resultados incertos. Saldo é pré-conferido; resultado só é entregue após metering
central. Nenhum anúncio, gasto publicitário ou envio social neste trabalho.
Revisões Meta não foram alteradas. Detalhes e evidências em
[Incorporação do Viral Check](meta-creative-studio-viralcheck-2026-10-12.md).

## Publicação orgânica validada nas duas redes — 12/10/2026 13h55 BRT

Produção `3915c1f1eded02c2545eff3056e6b591223142a4`, slot b/3131;
fallback `3842f3d129a7012b06cca68023e5383ad2a4bf8a`, slot a/3130.
Editor Post/Reel/Story/Carrossel/Vídeo e calendário disponíveis no admin e cliente.
Correções de acesso restrito à revisão, elegibilidade de Story e finalização de
upload Facebook publicadas. 27 testes dirigidos, tsc, ESLint, build, smoke público
e GET Inngest assinado (58 funções) passaram. Builder parado; sem migração.

Cinco publicações isoladas concluídas em Facebook e Instagram: imagem, carrossel,
Reel, Story e imagem agendada. Agendamento 13h43 entregue pela fila às 13h45;
Story/Reel terminaram às 13h50. Posts e vídeos conferidos nas redes; Story
Instagram reproduzido e gravado. Sem anúncios, pagamentos ou gastos.
Reconexão dos ativos próprios e dos ativos isolados concluída separadamente,
com pages_manage_posts e instagram_content_publish nas configurações USER e BUSU.
Vídeos finais completos em output/meta-publicacoes-20261012/edit, incluindo
login, upload, aprovação, entrega real e calendário. Ainda NÃO ANEXADOS/NÃO
ENVIADOS para os dois novos escopos: última checagem do portal 13h40 mostra
0/1 e Add to App Review desabilitado. Pedido anterior 1078832598351314 continua
em análise e foi preservado. Não confundir escopos de teste com Advanced Access.
Detalhes, IDs, vídeos e limitações em
[Publicações e Calendário](meta-publicacoes-calendario-2026-10-12.md).

## Publicações e calendário publicados — 12/10/2026 12h10 BRT

Produção `26a84311d6149f863b9ae8433104c8a59f67393b` no slot b/3131;
fallback `a46a0a607473633c75049641cdc555cefc30a0cb` no slot a/3130.
Editor compartilhado por admin/cliente com Post, Reel, Story, Carrossel e Vídeo,
upload de imagens/MP4, mídias ordenadas e calendário mensal por organização.
Fila existente retoma processamento assíncrono com progresso persistido por
rede, reserva condicional e bloqueio de repetição quando o resultado é incerto.
24 testes, TypeScript, ESLint e build passaram; smoke público e consulta
Inngest assinada confirmaram saúde/autorização e 58 funções. Builder parado.
Nenhum novo registro explícito Inngest; rota/configuração preservadas.

Conta isolada meta-review: editor abriu, dois rascunhos salvos, seleção do dia
20/10 às 09h persistiu e apareceu no calendário. Nenhum rascunho aprovado,
publicação social, anúncio ou gasto. Admin usa o mesmo editor, mas a sessão
Chrome disponível era cliente; validação visual de admin ainda pendente.
Evidências em output/meta-publicacoes-20261012.

Ainda faltam autorização pontual para acrescentar pages_manage_posts e
instagram_content_publish, reconexão e testes de postagem real. Upload local
foi bloqueado pela extensão no perfil connectyhub02; habilitação solicitada.
Roteiros, justificativas e mídias de teste preparados; vídeos integrais novos
não concluídos. Pedido anterior 1078832598351314 permanece em análise e não foi
alterado. Não confundir painel publicado com Advanced Access ou entrega real.
Ver [implementação, limites e pendências](meta-publicacoes-calendario-2026-10-12.md).

## App Review enviado; em análise — 12/10/2026 11h09 BRT

Após confirmação expressa do titular, aceite jurídico final marcado e Submit
concluído. Portal Meta confirmou Review in progress para 1078832598351314
(app 1002348522666389). Inclui 13 novos pedidos de WhatsApp, Instagram,
Messenger/Pages, Ads MCP, ads_management e Lead Ads, mais cinco renovações.
Demonstrações e declarações preservadas. Não há mais pendência de contadores,
vídeos ou aceite para esse envio. Aprovação por permissão ainda pendente.
Evidência: output/meta-review-20261012/em-analise.png. Acompanhamento ativo
atualizado para decisão/solicitações dos avaliadores. Sem anúncios, gastos,
pagamentos, liberação global ou publicação de código nesta etapa.
Ver [solicitação e escopos enviados](meta-ads-mcp-lead-ads-2026-10-11.md).

## App Review pronto; confirmação jurídica final pendente — 12/10/2026 07h08 BRT

Meta contabilizou requisitos: cinco etapas 100%, Requests/Renewal completed e
Submit for review habilitado. MCP e pages_manage_ads mostram Completed, anexos
e declarações preservados. Clique inicial abriu modal final dos Meta Platform
Terms e Developer Policies. Aceite final solicitado ao titular nesta conversa;
checkbox desmarcado, pedido 1078832598351314 ainda NÃO enviado. Após autorização
pontual, concluir envio e confirmar em análise. Não repetir testes ou vídeos.
Acompanhamento ativo atualizado. Sem anúncios/gastos ou publicação de código.
Ver [registro da revisão](meta-ads-mcp-lead-ads-2026-10-11.md).

## Meta Ads por empresa publicado e validado — 12/10/2026 01h50 BRT

Produção `a46a0a607473633c75049641cdc555cefc30a0cb` no slot a/3130;
fallback b/3131 `693917f9c66e6c57b25a91f9be6d775f39a08469`. Build,
TypeScript, ESLint e 41 testes dirigidos passaram. Smoke público confirmou
health/SHA, login/asset/loja e 401 nas APIs sem sessão. Inngest assinado
confirmou 58 funções, registro confirmado e builder parado.

Admin e cliente usam o mesmo relatório por organização em Meta Ads, com
conta autorizada, período e fuso/moeda da Meta. Insights, importações CRM e
recibos Pixel/CAPI aparecem no mesmo painel, sem confundir atribuição com
importações ou eventos de teste. A análise opcional por IA usa esse relatório
e permanece desabilitada sem métricas de campanhas. MCP/Lead Ads preservam
companyId na sessão assistida. O consolidado multicanal antigo permanece
fora desta alteração.

Verificação no navegador após publicação: operação interna com 3 leads e 2
eventos CAPI de teste; usuário isolado de avaliação com 4 leads e 7 eventos,
sem mistura entre empresas. Consultas de 7/30 dias e período personalizado
validadas. As duas contas não têm métricas de campanhas no período: resultados
pagos reais e geração da análise por IA ainda não foram validados externamente.
Nenhum anúncio, pagamento, mensagem ou novo evento de conversão foi criado.

Grant de revisão recebeu somente as rotas exatas do relatório de leitura.
Inventário da revisão reduzido à conta de testes act_38906178892358750;
servidor também aplica essa restrição pelo app_metadata confiável, inclusive
após reconexão. Não houve mudança de permissões no portal Meta nesta entrega.
A disponibilidade externa continua sujeita ao Advanced Access e ao acesso
da conexão. Ver [fontes, testes e limites](meta-analytics-por-cliente-2026-10-12.md).

## Pixel e CAPI por cliente publicados e testados — 12/10/2026 00h24 BRT

Produção `1d6b9d9bf035fb51b6fbcb27ac2f503e1a012e9b` no slot b/3131;
fallback a/3130 `d7f21f9e`. Migration 0194 aplicada com RLS e isolamento por
organização. Build/TypeScript, ESLint, 32 testes e smoke de health/SHA,
login/assets/loja/autorização passaram. Inngest assinado confirmou 58 funções;
registro confirmado e builder parado.

Seleção do Pixel nas Integrações e no Meta Ads do admin/cliente, consentimento,
revogação, eventos de loja/produto/carrinho/checkout e Purchase após confirmação
financeira implementados. Fila CAPI automática, idempotência, retentativas,
diagnóstico e event_id compartilhado com o Pixel do navegador.

Validação externa: Pixel isolado `3238629089675785` recebeu PageView,
ViewContent e AddToCart via loja; Pixel próprio `2723052154518590` recebeu
PageView. Todos com recibo 1 e status Processado no portal da Meta. Recusar ou
revogar consentimento interrompeu a medição. Ambos permanecem em modo de teste.
Nenhum anúncio, pedido, pagamento ou gasto foi iniciado. Compra real,
deduplicação navegador/servidor em modo normal e sites externos ainda não
foram validados. Painel antigo de métricas do admin ainda requer unificação
com a conexão por empresa; não confundir com o novo componente Pixel.

App Review não alterado nesta entrega; disponibilidade para clientes externos
continua sujeita ao Advanced Access e aos ativos/permissões de cada conexão.
Ver [implementação, evidências e limites](meta-pixel-conversoes-2026-10-12.md).

## Vídeos Meta finalizados e anexados — 11/10/2026 23h25 BRT

Concluídos vídeos reais de autorização + Ads MCP (109,13 s) e autorização +
formulário + importação Lead Ads (115,00 s). Anexados e confirmados por reabertura
em ads_mcp_management, ads_management e pages_manage_ads; ambos também na lista
geral de Reviewer instructions. Roteiro atualizado, com persistência confirmada
após recarga. Anexos anteriores sociais/WhatsApp conferidos e preservados.

Formulário isolado final `2070453256920538`: lead `29220146710903277` importado
no CRM como `d994ca9e-da6c-4c56-ba8e-e82e3cdf2c25`, resultado 1 importado/0 falhas.
Não houve anúncio, gasto, pagamento ou nova publicação de código nesta etapa.
Produção permanece `abfaf197` no slot b; fallback a em `b807ffc2`.

Portal: Verification, App settings, Data handling e Reviewer instructions
concluídos. Allowed usage pendente: contadores de nove escopos ainda 0/1;
Submit for review desabilitado. **Pedido não enviado, vídeos não estão mais
pendentes.** Acompanhamento a cada 2h atualizado para enviar assim que os requisitos
forem completos, conforme autorização do titular. Não confundir contabilização
com Advanced Access nem liberação geral para clientes. Ver a última seção de
[Ads MCP e Lead Ads](meta-ads-mcp-lead-ads-2026-10-11.md) para evidências e limites.


## Conta de anúncios isolada, pixel e Lead Ads validados — 11/10/2026 22h56 BRT

Produção `abfaf1978007ac7cb146f6b3b9e195b97d5a0e42` no slot b/3131;
fallback a/3130 em `b807ffc292738876d7fd455066e2b864311b25af`. Build, 20 testes
dirigidos de reconexão/segurança, TypeScript, ESLint e smoke público/candidato
passaram. Inngest assinado confirmou 57 funções; builder parado.

Criada conta `38906178892358750` (ConnectyHub - Revisao Meta - Testes), em BRL e
America/Sao_Paulo, no portfólio BuffaloMass `1604084310967369`, acessado como Magno
no Chrome connectyhub02. Pixel `3238629089675785` criado e associado à conta;
associação confirmada no portal e Graph. Sem pagamento, anúncios ou gastos.
Pixel ainda sem instalação/eventos; CAPI por cliente pendente.

Conta de avaliação isolada `4cd0a6bd-4e3c-4773-a9ef-511c802b48df` reconectada com
Página `839794832549513`, Instagram buffalomasseliteclub e nova conta de anúncios.
A exceção USER `1581800719812884`, limitada ao grant confiável de revisão,
resolveu a restrição Graph #3 de leads em modo de desenvolvimento; clientes comuns
permanecem BUSU. Três leads da revisão foram importados com sucesso e consulta
MCP posterior retornou campanhas vazias sem erro. Também corrigida a listagem CRM
para leads Meta sem conversas e preservação dos nomes enviados no formulário.

**App Review `1078832598351314` não enviado.** MCP ainda mostra 0/1 chamadas no
portal (até 24h para contabilização); gravações integrais, anexos e demais
requisitos continuam pendentes. Acesso testador não comprova liberação externa.
Automação de acompanhamento atualizada; detalhes e evidências em
[Ads MCP e Lead Ads](meta-ads-mcp-lead-ads-2026-10-11.md).


## Ads MCP publicado e expansão Pixel planejada — 11/10/2026 21h15 BRT

`08f151331967e52dd733c16cf7b1957a9d491147` ativo no slot b/3131, fallback a/3130
em `63386ecd`. Migration `0193_meta_lead_ads.sql` aplicada. Build, testes dirigidos,
TypeScript, ESLint e smoke público de health/login/asset/auth/Inngest passaram;
57 funções expostas e PUT da URL pública confirmou registro no mesmo app.
Builder parado. MCP oficial testado também pelos botões do painel: ferramentas,
campanhas vazias e oportunidades (score 100, sem recomendações). Execução é somente
leitura; nenhuma campanha/anúncio foi ativado ou gasto iniciado.

Correção de prefetch OAuth publicada após rollback preventivo: navegação
especulativa não pode colocar a conexão em pending. Credenciais preservadas e
conexão própria restaurada/conferida. `ads_management` solicitado no login ainda
não retornou concedido ao token; os três novos escopos MCP/leads retornaram.

Lead Ads: formulário próprio disponível no painel, webhook real recebido e
confirmado como Success na ferramenta oficial. Importação ainda bloqueada pela
Meta com código 3 (autor do lead precisa de papel de teste/admin/desenvolvedor).
Entrega fica registrada como falha, sem cadastro artificial no CRM. Reprodução
na conta isolada dos avaliadores e anexos completos novos ainda pendentes;
App Review não enviado e acesso externo não aprovado nesta etapa.

Titular ampliou o objetivo para gestor de tráfego IA com Pixel/Dataset e CAPI
por cliente. Auditoria encontrou campo legado de Pixel, sem instrumentação nas
lojas. [Mapa completo de serviços e permissões](meta-servicos-permissoes-pixel-2026-10-11.md)
inclui conexão guiada, catálogo, conteúdo/insights, conversões de mensagens e
expansões elegíveis. [Implementação, incidente e testes desta entrega](meta-ads-mcp-lead-ads-2026-10-11.md).

## Anexos Meta concluídos — 11/10/2026 19h54 BRT

Os três vídeos pendentes foram anexados, salvos e confirmados após reabrir cada
formulário pelo link `View uploaded screencast`: `pages_manage_metadata`,
`pages_read_user_content` e `pages_manage_engagement`. Resolvido o problema do
seletor usando Enter no input de arquivo antes de `filechooser.setFiles`; o
clique atingia um input com geometria excessivamente larga e fechava o diálogo.
Não há mais ação manual de upload pendente para o titular nesta rodada.
App Review continua não enviado: os formulários ainda mostram 0/1 chamadas e
`Submit for review` permanece desabilitado. Sem alteração de aplicação/deploy.

## Conta de revisão Meta — três entregas reais, 11/10/2026 19h46 BRT

Organização exclusiva `4cd0a6bd-4e3c-4773-a9ef-511c802b48df` agora reproduz
Messenger, Instagram Direct e resposta pública Facebook com revisão humana.
Página `839794832549513` inscrita em `messages,messaging_postbacks,feed`;
tokens, escopos, perfil Instagram e leitura de publicações validados pela API.
Diagnóstico salvo é parcial e não declara aprovação de App Review.

Allowlist `META_SOCIAL_LIVE_ORGANIZATIONS` expandida apenas para incluir essa
organização, mantendo a organização própria já existente. Modo global permanece
dry_run. Mesma imagem `63386ecd2e4eb59d949678f99dd58f61665cc628` preparada e
ativada no slot **a/3130** para aplicar o ambiente; fallback b tem a mesma imagem
e allowlist anterior. Health/login/auth da candidata e smoke após troca passaram.
Sem alteração de código, rebuild ou migration. Backup do ambiente:
`/opt/connectyhub/app/config/production.before-meta-review-pilot-20261011.env`.

Três envios confirmados HTTP 200, uma tentativa e zero retries; recebimento
visível no Messenger, Instagram e comentário público da Página. Agente exclusivo
permanece online exigindo revisão humana. Regra Facebook restrita a palavra/post
pausada depois do teste; duas regras Instagram e follow-up permanecem pausados.
Ativos/agente internos preservados. Nenhum gasto/campanha/anúncio criado.

Roteiro dos avaliadores atualizado e reaberto para confirmar persistência,
indicando os novos ativos, fluxos reproduzíveis e a limitação de zero posts no
Instagram de teste. App Review **não enviado**: Submit continua desabilitado,
contadores pendentes e três formulários sem vídeo (`pages_manage_metadata`,
`pages_read_user_content`, `pages_manage_engagement`). Upload pelo controle do
navegador continua indisponível; não confundir testes entregues com aprovação.
[Detalhes e evidências](meta-revisao-conta-dedicada-2026-10-11.md).

## Reconexão Meta com Magno — 11/10/2026 19h26 BRT

Após autorização do titular, Magno Macedo (`61582521060298`) foi adicionado como
Testador do app `1002348522666389`; convite aceito no portal de desenvolvedor.
OAuth da conta exclusiva de revisão concluído com 13 escopos, Página
`buffalomass.life` (`839794832549513`) e Instagram `@buffalomasseliteclub`
(`17841423784354535`), no portfólio BuffaloMass `1604084310967369`.
Leitura real pela API oficial exibiu o perfil e zero publicações no navegador.

A configuração de login `1530551425223156` passou a tratar contas de anúncios
como opcionais, preservando os escopos. Nenhuma conta de anúncios foi selecionada
na reconexão, nem anúncio/pixel/pagamento criado. Inventário antigo ainda aparece
na interface; a seleção atual no metadata é a fonte válida para roteamento.
Agente de revisão segue pausado, sem ativação live/webhooks nessa nova Página.
Permissões de testador não significam App Review aprovado: solicitação continua
pendente de requisitos de teste/anexos e reprodução social na conta isolada.
Sem alteração de código ou deploy nesta reconexão.

## Isolamento Meta e conta de testes — 11/10/2026 18h40 BRT

`63386ecd2e4eb59d949678f99dd58f61665cc628` publicado no slot b/3131;
fallback a em `304c52df`, sem migration, builder parado. Webhooks agora só
roteiam por ativos explicitamente selecionados em conexão `connected` e recusam
associação ambígua. Inventários de descoberta não autorizam recebimento.
36 testes dirigidos, TypeScript, ESLint, build e smoke candidata/domínio passaram.

Conta exclusiva dos avaliadores conectada por OAuth de Carla Silva à Página
de teste `522348677619837`, no portfólio `423637757459767`; 13 escopos retornados.
Instagram de teste ainda não retornado pelo OAuth. O titular confirmou
`@podcastpeareia` (perfil ativo com painel profissional). A tentativa pela Página
mostrou erro de associação ao portfólio e a tentativa direta pelo Business Suite,
após login no Instagram correto, terminou em “Ocorreu um erro desconhecido”. Agente de
revisão permanece pausado e sem ativação social live. Os ativos internos não
foram transferidos. App Review ainda não enviado; vídeo Messenger foi confirmado
salvo, mas metadata e duas permissões de comentários Facebook ainda exigem anexos.

## Messenger e Facebook — validação real, 11/10/2026 18h10 BRT

`304c52dfa398d3ec5db582ef0512d1d0aafe9a6d` publicado às 18h06 no slot a/3130,
fallback b em `a00de7b4`, sem migration, builder parado. Notificações Facebook
sem texto passam a consultar o comentário pela credencial da Página/organização;
ativação de webhooks preserva campos já inscritos. 18 testes dirigidos, TypeScript,
ESLint, build e smoke candidata/domínio passaram.

Callback Page verificado e eventos messages/messaging_postbacks/feed inscritos.
Messenger recebido e respondido pelo painel às 17h44; Facebook comentário →
regra → rascunho IA → aprovação → resposta pública às 18h07. Ambos confirmados
HTTP 200, uma tentativa, zero retry e entrega visível nas interfaces da Meta.
Piloto só nos ativos próprios; agente e três regras pausados após teste, follow-up
off, demais organizações continuam dry_run. Dois novos vídeos renderizados e
conferidos, ainda pendentes de anexo manual.

App Review continua **não enviado**. Quatro formulários Facebook com justificativas
e aceites salvos, todos 0/1 teste contabilizado; Meta informa até 24h. Instagram
basic/comments ainda pendentes pelo contador. Reprodução social na conta isolada
dos avaliadores também pendente; não copiar ativos internos para outro workspace
sem resolver roteamento exclusivo e isolamento. [Evidências e limites](meta-messenger-facebook-validacao-2026-10-11.md).

## Layout compacto e validação Meta no admin — 11/10/2026

Atualização às 17h28 BRT: `a00de7b4484815cadb903ae8aecffce2e2c1f3e9`
publicado no slot b/3131, fallback a em `bbda4099`, sem migration, builder
parado. Conta dedicada abre `/dashboard/meta/revisao`, permite criar/editar
seu único agente e salvar regras próprias, com inbox/approvals isolados.
21 testes de acesso/isolamento, TypeScript, ESLint, build e smoke de candidata
e domínio passaram. Navegador da conta real confirmou agente pausado, dois
rascunhos persistidos e zero envios. Nenhum ativo social interno ou histórico
foi transferido para essa conta; envio real nela continua pendente de conexão
social/ativação operacional. Instruções da Meta atualizadas com essa distinção
e reabertura confirmou persistência. Não declarar avaliação reproduzível de
ponta a ponta nessa conta ainda.

Layout `c01806f5` publicado às 16h36 BRT e conferido no navegador: canais
somente nos modais criar/editar, opções de comentários recolhidas, seção
Instagram/Facebook em sanfona fechada por padrão. Comentários exigem regra
ativa correspondente; habilitar o canal sozinho não gera respostas.

Às 17h02 BRT, `bbda4099031abf1b69ac0f2008bbb74dd97c156c` publicado no
slot a/3130, fallback b em `00902d34`, builder parado, sem migration. Inclui
atendimento próprio em `/admin/meta/atendimento`, correção do status online do
agente interno e sanitização dos diagnósticos. Smoke candidata/domínio, build,
TypeScript, ESLint e 54 testes dirigidos passaram nesta última correção.
Valores sensíveis de debug_token removidos de um registro de integração e um
log; nova auditoria não encontrou resíduos nesses campos. Grants passam a usar
somente escopos OAuth, sem confundir requisitos diagnósticos com concessões.

Piloto live restrito à organização interna via allowlist do servidor; demais
organizações continuam dry_run. Com `lunaesindy` como participante, três envios
pelo painel foram confirmados HTTP 200 e vistos no Instagram: comentário →
Direct às 17h04, continuidade revisada às 17h05 e resposta pública IA às 17h07.
As duas regras foram pausadas e o agente interno também, após a demonstração.
Botão aceito pela API não apareceu no Instagram Web; não homologado visualmente.

App Review **não enviado**. Reconsulta após os testes mantém comentários e
instagram_basic em 0/1 chamada contabilizada (portal informa até 24h).
Dois vídeos reais renderizados e verificados. O titular anexou ambos após falha
do seletor automatizado; anexo de comentários conferido ao reabrir, aceite
persistido. Formulário de Direct concluído após aceite/salvamento. Submit final
continua desabilitado. Messenger/Facebook precisam de demonstrações próprias;
a conta isolada já permite inspeção/configuração das automações, conforme acima.
[Detalhes](meta-automacoes-comentarios-2026-10-11.md).

## Piloto Instagram — comentário e Direct reais, 11/10/2026

Perfil `visionhomeoficial` confirmado e autorizado pelo titular para comentar
em `connectyhub.ai` e receber o teste. Quatro escopos de comentários, mensagens
e eventos salvos na configuração Meta `1530551425223156`; reabertura confirmou
dez opções. Após novo login admin, reconexão própria concluída: grants de
instagram_manage_comments, instagram_manage_messages, pages_manage_metadata e
pages_messaging conferidos no Admin OS. Assinatura Instagram comments/messages/
messaging_postbacks ativa e Página própria inscrita em messages/messaging_postbacks.

O titular substituiu o participante por `lunaesindy`, já conectado. Comentário
real às 16h07 BRT processado sem erro; resposta privada enviada em teste isolado
pela Graph API às 16h08, HTTP 200 e recebimento confirmado no Instagram Web.
Resposta do participante chegou e foi processada às 16h09. Texto do template
visível; botão web_url aceito pela API, mas não apareceu no Instagram Web.
Isso não homologou regra automática/continuidade por agente: organização interna
sem agente e modo global dry_run mantido. Vídeo completo e envio App Review
permanecem pendentes. [Detalhes](meta-automacoes-comentarios-2026-10-11.md).

## Agentes unificados e automações Meta — publicado, 11/10/2026

Aplicação `8ce71446c7c7f59e5346798560992b6510df9535` publicada às 15h37 BRT
no slot b/3131. Fallback a/3130 em `d4dd37363c5457c068fbaaf6f81ce24e98ac4ce3`.
Builder parado; nenhuma migration. [Entrega e limites](meta-automacoes-comentarios-2026-10-11.md).

- Agentes: retirados menu duplicado e aba Redes sociais; canais aparecem na
  criação/edição e no editor principal. Seleção exige integração, ativo,
  permissões e webhook. WhatsApp preserva conexão QR/Comportamento.
- Automações: comentário com palavra-chave → mensagem privada/botão;
  qualquer comentário → IA pública; filtros por publicação, revisão,
  simulação sem envio e follow-up privado dentro da janela permitida.
- 253 testes relevantes passaram, além de ESLint, TypeScript e build.
  Candidata/domínio: health/SHA, assets, logout home, autorização e Inngest
  assinado passaram. Conta de revisão continua restrita; cópias privadas de
  autenticação removidas após o smoke. META_SOCIAL_DISPATCH_MODE ausente:
  dry_run preservado, sem homologação de envios externos nesta entrega.
- Sessão do navegador no painel BuffaloMass sem faixa de acesso assistido:
  editor e modais mostram canais e bloqueios reais; nova seção em Automações
  carregou. Um rascunho pausado foi salvo e persistiu após recarga; sua remoção
  está aguardando a confirmação nativa do Chrome, cujo controle travou.
  Nenhuma automação foi ativada nem mensagem enviada.
- Meta: seis pedidos adicionais incluídos no rascunho e descrições salvas:
  instagram_manage_comments, instagram_manage_messages, pages_messaging,
  pages_manage_metadata, pages_manage_engagement e pages_read_user_content.
  Estado **Not submitted**; Submit for review desabilitado. Formulários
  apontam testes 0/1, vídeos e declarações pendentes. WhatsApp + instagram_basic
  também continuam sem envio final. Solicitado perfil Instagram distinto para
  teste real; Messenger exige conta real com papel Tester. Não presumir
  aprovação só porque o app existente aparece Published.

## Central Meta e chat integrado — publicado, 11/10/2026

Aplicação `d4dd37363c5457c068fbaaf6f81ce24e98ac4ce3` publicada às 14h09 BRT
no slot a/3130. Fallback b/3131 em `9660d8994ade14e76d5db7cc3e1fa4d15865189a`.
Builder parado, sem migration nova. [Entrega e matriz de limites](meta-central-social-2026-10-11.md).

- Nova seção Meta do cliente: anúncios, publicações, calendário, chat oficial,
  análise, Direct/Messenger, canais do agente e criativos. Conforme alinhamento
  do titular, campanhas de mensagens e modelos ficam **dentro do Chat Meta**,
  sem menus separados. Links antigos redirecionam para as abas do chat.
- Calendário/biblioteca usam o fluxo existente de rascunho, revisão e agendamento;
  o calendário avisa o limite de 40 publicações recentes. Admin tem acesso direto
  às publicações e recebe a mesma aparência nova do chat.
- Chat com papel de parede compartilhado e balões WhatsApp. Foto apenas quando
  já existe no CRM da própria empresa; não presumir foto via Cloud API.
- Atendimento social agora prepara respostas com prompt/persona/modelo do agente
  e histórico próprio, com medição por execução. Controles de pausa, opt-out,
  aprovação, permissões, contrato e janela padrão de 24h preservados/revalidados.
- 157 testes Meta/multicanal, TypeScript, ESLint e build passaram. Candidata e
  domínio passaram health/SHA, assets, logout home, acesso e Inngest assinado.
  Conta de revisão real: chat/abas 200; Central Meta/API social/admin continuam
  403 pela allowlist. Arquivo temporário privado removido.
- UI cliente em acesso assistido: Central, campanhas no chat, calendário → data
  no formulário, atendimento social e canais do agente conferidos. Desktop e
  celular verificados; viewport restaurado e acesso assistido encerrado. Chat
  admin e histórico de teste no IAB conferidos, sem novos envios externos.
- `META_SOCIAL_DISPATCH_MODE` continua ausente: padrão `dry_run`. Direct/Messenger
  reais ainda exigem homologação e ativação live. Nenhuma aprovação Meta foi
  presumida/alterada. Reels/Stories/carrosséis, insights avançados, execução real
  de Ads/MCP, ferramentas completas do agente social e paridade Metricool são
  pendências explícitas; acesso a uma tela não comprova essas capacidades.

## Chat Meta oficial — publicado para testes, 11/10/2026

Aplicação `9660d8994ade14e76d5db7cc3e1fa4d15865189a` publicada às 13h15 BRT
no slot b/3131. Fallback a/3130 em `1fad48f5`, compatível com o banco novo.
Builder parado. [Detalhes, operação e limites](meta-chat-oficial-2026-10-11.md).

- `/admin/meta` e `/dashboard/chat-meta` agora têm atendimento, vários números,
  quatro sugestões de modelos, campanhas consentidas e relatórios. O admin usa
  sua organização interna; clientes usam exclusivamente a própria organização.
- Migration 0192 aplicada com backup privado `meta-before-0192-20261011.sql`
  (modo 600). Conexão preservada, histórico migrado e RLS/ACL conferidas;
  tabelas/RPCs de campanha não são acessíveis diretamente por authenticated.
- 76 testes relevantes, TypeScript, ESLint e build passaram. Candidata/domínio:
  health com SHA, páginas/assets, logout para home e Inngest assinado passaram.
- Conta real de revisão: números/modelos, isolamento, histórico, nota interna,
  atribuição, sugestões, rascunho idempotente, bloqueio de início sem aceite,
  CSV e cancelamento verificados. Uma campanha/um destinatário cancelados;
  zero mensagens de saída nos testes desta entrega. Upload real de imagem na
  Meta verificado sem enviar a imagem por WhatsApp.
- Interface conferida no desktop/celular; histórico antigo do admin continua
  visível após transferência do remetente, com envio bloqueado sem conexão.
- Função `connectyhub-connectyhub-meta-whatsapp-campaigns` registrada no app
  Inngest existente. Cron real completou com `processed: 0`. Isso verifica a
  execução da fila vazia, não homologa disparo para público externo.
- Número de teste permanece exclusivamente na conta de revisão. Não reimportar
  no admin. Múltiplos números reais e lotes externos ainda precisam de piloto
  controlado e permissões Meta. Nenhuma aprovação do App Review foi presumida
  ou alterada; atualizar instruções de navegação da avaliação para as novas abas.
- Mantidos números separados Cloud API/UAZAPI. Esta versão oferece modelos de
  texto/respostas rápidas; sem coexistência homologada, resposta autônoma por
  IA, modelos com mídia/carrossel/URL ou nova margem/débito por mensagem.

## Meta — conta de revisão publicada; envio aguardando contador Instagram, 11/10/2026

Aplicação `8fd5203b83aec6487abde824dcad737066a9b546` publicada às 11h59 BRT
no slot b/3131; slot a com `aa261387` preservado. Builder parado. Nove testes
de autorização/proxy, ESLint, build e verificações autenticadas/publicadas passaram.

Conta exclusiva `meta-review@connectyhub.com.br`, sem admin e sem integrações
financeiras, limitada a Instagram/WhatsApp oficial até 12/10/2027. Credenciais
no cofre de manutenção e no campo próprio do App Review; nunca neste repositório.
O remetente oficial de teste foi transferido para a empresa de revisão; histórico
anterior permanece interno. Não reimportar o piloto no admin durante a revisão.
Envio real pela conta dedicada confirmado como entregue às 12h01 BRT.

Instagram reconectado com `instagram_basic`, perfil próprio e mídias reais
consultados no admin e no cliente. Três vídeos anexados à Meta. WhatsApp e
renovações completos; verificação, configurações, dados e instruções completos.
**App Review ainda não enviado:** `instagram_basic` continua com 0/1 chamada
contabilizada e `Submit for review` desabilitado. Portal informa até 24h de atraso.
Não confundir o app publicado ou Access Verification enviada com esta solicitação.

Token WhatsApp expira em 10/12/2026 e precisará ser mantido durante a revisão.
Sem lote, margem por mensagem, coexistência ou novos recursos sociais homologados.
Relatório: [demonstrações, conta e pendências](meta-revisao-conta-dedicada-2026-10-11.md).


## Meta — teste real e resposta oficial confirmados, 11/10/2026

Aplicação `d37153a2fae1c7a71cc07e6472605874d975c41b` publicada às 10h50 BRT
no slot a/3130; slot b `2426cede` mantido para retorno. Migration `0191`
aplicada transacionalmente, ACL de service role confirmada. Candidata e domínio
público passaram em health/SHA, assets, proteção de rotas, logout e Inngest.

Destinatário próprio verificado pelo titular. Modelo enviado pelo admin, entrega
+ leitura confirmadas; resposta do aparelho recebida e arquivada. O teste revelou
variação real entre telefone informado e `wa_id`; primeiro texto de resposta
falhou com `131030`. A correção correlaciona somente identidades comprovadas pela
Meta, mantém a janela real de 24h e consulta opt-out em todos os aliases. Resposta
pela versão corrigida entregue às 10h51 BRT. Nenhum fallback UAZAPI.
29 testes relevantes, TypeScript e ESLint passaram; builder parado.

Login social concluído com os ativos próprios autorizados. Página e conta de
anúncios retornaram; escopos concedidos: `ads_read`, `business_management`,
`pages_read_engagement`, `pages_show_list`, `public_profile`. Instagram selecionado
no portal, mas sem `instagram_basic` e sem conta disponível no retorno. Não
confundir seleção do ativo com liberação de publicação, comentários ou mensagens.

Captura real da resposta salva localmente; App Review ainda depende das demais
demonstrações e formulários. Não há confirmação de aprovação das novas permissões.
Sem campanhas de anúncios iniciadas, sem cadastro de pagamento, disparo em lote ou margem
por mensagem. Relatório: [teste real](meta-teste-real-2026-10-11.md).

## Meta — laboratório oficial publicado, 11/10/2026

Aplicação `2426cede7deefd7b08df68d8d0ec1aaca2505d80` publicada às 04h20 BRT
no slot b/3131; slot a com `ca2849e7` preservado. Migrations `0189` e `0190`
aplicadas; correção do índice real do arquivo versionada em `d9cf92f7`.

Admin `/admin/meta` e cliente `/dashboard/chat-meta` publicados, com cofre,
Embedded Signup, modelos, envio individual e chat oficial. Facebook/Instagram
reabertos na interface; admin ganhou escopo interno e publicações próprias.
Dois números mantidos. Sem lote, margem por mensagem ou coexistência ativados.

Confirmado na Meta: token de teste válido e criptografado, renovado sem ampliar
escopos até 10/12/2026 07:15:32 UTC; WABA `1077354978498958`, remetente
`1373711385827414`; configuração de login `1802160894354148`; domínio canônico
autorizado no SDK; webhook `messages` ativo em Graph v25.0. Modelo criado pela
UI `connectyhub_demo_oficial_20261011`, ID `2861965057524081`, já APPROVED.
Aprovação do modelo não equivale à aprovação das permissões do app.

Validação: 93 testes Meta, TypeScript, lint e build; teste transacional real do
arquivo sem duplicação; ACL de tokens/RPCs negada ao cliente; health/SHA,
home/login/assets, logout para `/`, rotas protegidas e GET Inngest assinado
validados na candidata e no domínio. Webhook vazio válido 200, inválido 401.
UI autenticada: conexão do cofre, criação de modelo, abertura do Embedded
Signup e rascunho orgânico criado/arquivado. Builder parado após o build.

Pendente: destinatário próprio e código de verificação para testar entrega,
resposta e gravar demonstrações; confirmação específica do vínculo dos ativos
sociais próprios/Política de Não Discriminação; App Review/Access Verification;
onboarding de número real; desautorização/exclusão; recursos comerciais e
outras redes do plano. Nenhuma mensagem externa ou anúncio foi disparado.
[Escopo, evidência e roteiro](meta-whatsapp-laboratorio-2026-10-11.md).

## Meta — primeira etapa e conexão protegida, 11/10/2026

Commit `ca2849e7` publicado às 03h18 BRT no slot a/3130. Slot b preservado
com `55f2e6e0` para retorno. OAuth Meta passa a vincular o retorno ao usuário
e navegador de origem, expirar em dez minutos e consumir o state uma só vez.
Grava as permissões consultadas na Meta, não presume as permissões pedidas.
Sem migration, alteração de ambiente ou ativação do lançamento Meta.

Validação: 68 testes Meta, TypeScript, ESLint e build Docker aprovados.
Candidata e domínio público: health/SHA, home/login/assets 200, logout 303
para `/`, painéis/API protegidos, GET Inngest assinado autenticado e rotas
Meta sem sessão recusadas com 401. Login Meta real de cliente e operações
WhatsApp ainda não homologados; testes OAuth usam dependências simuladas.

No portal, Access Verification enviada e **In review**; oito casos de uso
adicionados; aceite de Tech Provider independente concluído com autorização
específica do titular. Business Verification aprovada, onboarding 1/2.
As novas permissões de WhatsApp, Messenger, leads e Ads MCP estão em rascunho
**Not submitted** no detalhe de App Review e exigem demonstrações reais.
Não confundir o resumo genérico In review com aprovação desses escopos.

Decisão: dois números no lançamento (UAZAPI para atendimento/follow-up,
outro oficial para campanhas em massa). Cobrança de 2× por mensagem pendente
de acordo compatível com as restrições de revenda dos termos aceitos.
Sem disparo, gasto em anúncios ou conexão de número nesta entrega.
[Registro e pendências](meta-fase-1-conexao-2026-10-11.md) e
[plano completo](plano-expansao-social-meta-youtube-tiktok-2026-10-11.md).

## Logout retorna à home — publicado em 11/10/2026

Commit `55f2e6e0` ativado às 02h21 BRT no slot b/3131; slot a preservado com
`799b20a5` para retorno. O endpoint compartilhado pelos painéis de cliente e
administrador enviava `Location: https://0.0.0.0:3000/login`, reproduzido por HTTP
em produção. Agora encerra a sessão e revoga o acesso assistido como antes,
retornando `303`, `Location: /` e `Cache-Control: private, no-store`.
O endereço relativo mantém o domínio acessado e leva à home.

Validação: sete testes da rota de logout e acesso assistido, ESLint, TypeScript
e build Docker aprovados. Candidata e domínio público conferidos: health/SHA,
home/login/asset 200, logout 303 para `/`, cookie assistido expirado, painéis
307 e API 401 sem sessão, GET Inngest assinado 200 autenticado. Chromium sem
sessão percorreu `/auth/signout` e chegou à home pública com HTTP 200.
Não foi exercitado um login real de cliente/administrador seguido de logout;
a chamada de encerramento da sessão foi coberta pelos testes com dependências
simuladas. Sem migration nem alteração de configuração de produção.

## Estúdio de Voz — fases A a E, publicadas em 02/10/2026

Relatório: [Estúdio de Voz, fases A a E](relatorio-estudio-voz-fases-a-e-2026-10-02.md).
Commits `1e886298`, `8d3e967e`, `00775189`, `f7a87e75`/`813def32`, `655b21da`/`3b4445f0`;
migrations 0184–0187 aplicadas após ensaio com rollback; slot b ativo
(retorno: `release.sh activate a`); Inngest sincronizado. Cobrança pelo centro de
custo (US$ × 6 × 4, 1 crédito = R$ 0,01): voz v2/v3 0,24 crédito/caractere,
Flash/Turbo 0,12, efeitos 288/min, música 360/min, remix 0,24/caractere, agente
de voz 192/min ou custo real × 4. E-books até 240 mil caracteres com reserva do
total antes de gerar. Validações reais com chave QA interna (revogada ao final).
Pendentes: nenhum agente de voz real criado ainda; telefonia (Twilio/SIP), PVC e
transcrição em tempo real não implementados; webhook ponta a ponta não exercitado;
cota Creator da ElevenLabs (131 mil caracteres/mês, renova 20/10) é menor que um
e-book máximo — subir plano antes de divulgar.

## Centro de custo — Fases 2 a 5, publicadas em 02/10/2026

Relatório completo e roteiro de testes: [relatorio-centro-custo-fases-2026-10-02.md](relatorio-centro-custo-fases-2026-10-02.md).
Migrations **0180, 0181, 0182 e 0183 aplicadas e registradas**, cada uma com
ensaio e rollback em produção; backups das funções substituídas em
`/opt/connectyhub/backups`. Versão ativa `0bcdd790` (slot a); retorno pelo slot b
(`749937ee`). Inngest sincronizado ("Successfully registered").

- Fase 2 (`a6deddb5`): tarifas para importador de catálogo e análise de tráfego
  (antes falhavam na cobrança); Voz/Estúdio atribuem o consumo à empresa que usou
  e registram excedente no ciclo; rodadas de ferramenta que falham viram custo
  absorvido; uso sem tarifa aparece no painel.
- Fase 3 (`81fdd67b`): raciocínio baixo em todas as tarefas auxiliares do
  atendimento e automações. Antes, o raciocínio padrão consumia o limite de saída
  e cortava cerca de metade das respostas de memória, análise do lead e
  detecções; o benchmark de humanidade nunca gerou nota. Chave "Prompt
  organizado para cache" (desligado/piloto/todos) criada **desligada**;
  relatório compara cache e humanidade por ordem.
- Fase 4 (`749937ee`): parte do prompt servida do cache é cobrada a 10% (custo
  e créditos, 4x mantido); cliente vê "≈ N respostas" no topo e em Minha conta.
- Fase 5 (`0bcdd790`): faturas reais por mês/fornecedor com comparação ao
  estimado; franquia ElevenLabs lida da conta (Creator, 131.000 caracteres/mês,
  sem excedente; 7.609 usados em 02/10, renova 20/10); conferência diária às 09:00
  com alertas no Financeiro, sem mensagens a clientes.

Validação: testes dirigidos (cálculo, SQL em PGlite com permissões, metering,
runtime do agente e automações), TypeScript, ESLint e build de produção em cada
fase; slots conferidos (health com SHA, páginas, rotas protegidas 307/401) antes
da ativação. Pendências: nenhuma resposta de texto real no WhatsApp após as
publicações até 18:47 UTC; conferir no primeiro tráfego as saídas das tarefas
auxiliares, `promptSections` e o desconto de cache; conferir o Financeiro
logado como admin; executar o roteiro de testes do relatório.

## Centro de custo — Resultado do mês, publicado em 02/10/2026

Fase 1 do plano em [auditoria do centro de custo](auditoria-centro-custo-creditos-2026-10-02.md).
Implementação `14e23c32`, slot `a` ativo, slot `b` mantido para retorno. Migration
**0179 aplicada e registrada** após ensaio com rollback em produção: tabelas
`cost_center_settings` e `platform_fixed_costs` e RPC `cost_center_month_report`,
somente `service_role` (cliente autenticado sem leitura nem execução, conferido).

Admin > Financeiro ganhou **Resultado do mês** (navegação por mês, horário de
Brasília): dinheiro recebido (faturas pagas + pagamentos sem fatura − estornos),
custo de IA em US$ reconvertido pela cotação editável (inicial R$ 5,23), custos
fixos editáveis (VPS US$ 20, UAZAPI R$ 138/100 instâncias, ElevenLabs US$ 22 com
franquia a cadastrar), margem e multiplicador do consumo cobrado, custo e preço por
resposta do WhatsApp, cache, resultado da voz, créditos por origem e custo futuro
do saldo em carteira. ElevenLabs entra pela assinatura; a tabela por caractere é
só referência. Impostos e taxas ficam fora por decisão do titular.

Novos eventos de uso gravam `metering.providerCostUsd` e `costFxUsdBrl`. A resposta
do agente grava `promptSections` (somente contagem de caracteres por parte). O texto
do prompt continua idêntico: a montagem foi dividida em 25 partes nomeadas com
verificação estrutural de equivalência. Nenhuma tarifa, carteira ou uso passado mudou.

Setembro pelo cálculo novo (leitura real): recebido R$ 12,98 (duas faturas Scale
de R$ 497 pagas a R$ 9,99 cada, menos estorno de R$ 7); IA R$ 108,71 (US$ 20,79);
fixos R$ 357,66; resultado −R$ 453,39. Consumo cobrado de clientes 56.253 cr
(R$ 562,53) contra R$ 99,32 de custo, 5,66x. Resposta WhatsApp: 442 cobradas,
≈ 19 mil tokens de entrada, custo R$ 0,19, preço 89 cr (R$ 0,89), cache 10,5%.
Voz: R$ 98,34 cobrados contra assinatura R$ 115,06.

Validação: 23 testes novos/afetados (cálculo, SQL em PGlite com grants e
idempotência, metering), 140 testes que leem o runtime do agente, suíte completa
com 12 arquivos SQL que só falharam por tempo em paralelo e passaram em sequência,
TypeScript, ESLint e build de produção. Prévia do painel com dados reais de setembro
em desktop e 375 px sem rolagem lateral. Slot conferido antes da ativação: health
com o SHA, páginas 200, Financeiro 307 sem sessão, PATCH 401 sem sessão, Inngest 401
sem assinatura. Pendências: conferir o painel autenticado como admin; confirmar
`providerCostUsd` e `promptSections` no primeiro uso real; cadastrar a franquia
ElevenLabs.

## Identidade e seleção do plano personalizado — publicado em 01/10/2026

Implementação `0d2a1814`, publicada às 16:58 BRT: Clientes/Controle, Minha Conta, Planos e resumo executivo
passam a ler nome comercial, preço e franquia do snapshot personalizado vinculado
à assinatura. O código do plano-base continua técnico, sem substituir o nome
comercial por Scale. MRR e lista executiva usam o valor negociado, resolvendo a
pendência registrada na publicação anterior.

Controle oferece somente os contratos da própria conta, seleciona a versão
vinculada e mostra franquia e limites. Uma versão nova é ativada pelo mesmo RPC
transacional, sem repetir créditos do ciclo. Catálogo genérico não pode substituir
acidentalmente um contrato personalizado. A versão já vinculada não dispara nova
concessão. O cadastro ganhou Salvar e ativar, além de Salvar sem ativar; se a segunda
etapa falhar, a interface informa que a versão foi salva sem ativação.

Validação local: TypeScript e lint aprovados, 43 testes em nove arquivos,
incluindo isolamento de contratos entre clientes, termos aceitos versus propostas
novas, concessão idempotente e regressão do painel. Prévia real do componente
conferida em desktop e 390×844, sem overflow horizontal, e fluxo Salvar e ativar
exercitado com dados sintéticos. Consultas somente leitura confirmaram que o
snapshot real retorna preço, franquia e identidade personalizados, sem avisos.
O painel autenticado do cliente em produção confirmou a identidade Personalizado,
valor e franquia contratados, além do saldo ajustado. O controle administrativo foi
conferido na prévia do componente e nas consultas reais; a sessão de navegador
disponível nesta conferência era de cliente, sem permissão de administrador.

Complemento `ed1213e9`: cobranças e faturas usam o snapshot da própria operação
para identificar Personalizado, preservando o nome original do histórico do
catálogo. O aviso de cartão respeita `auto_charge_disabled`, sem prometer débito
automático quando desativado no contrato. TypeScript, lint e 19 testes focados
(apresentação, recusa de cartão e recuperação de faturas) aprovados. Complemento
publicado às 17:13 BRT no slot B/3131. Health público confirmou o SHA
`ed1213e94e358bc377b2f0beb02d6a855710127a`; endpoints administrativos e de conta
continuam retornando 401 sem autenticação. No painel real do cliente, a cobrança
personalizada foi identificada corretamente, o histórico antigo manteve o plano
original e o aviso confirmou a ausência de débito automático. Nenhum pagamento
foi executado. Slot anterior preservado para rollback e builder parado ao concluir.

Ajuste de saldo solicitado e confirmado pelo titular executado com bloqueio de
carteira, registro de ajuste negativo no extrato, referência idempotente e auditoria.
Não altera pagamentos, créditos originalmente recebidos nem consumo real do ciclo.
Backup privado em `credits-before-balance-adjustment.sql`, junto ao backup da
publicação anterior, com cópia local fora do Git. Valor e cliente ficam no registro
privado. Consulta final confirmou saldo-alvo, ausência de reservas e um único
ajuste idempotente. Publicação e conferência visual em produção concluídas.

## Ativação administrativa de contratos personalizados — publicada em 01/10/2026, 16h12 BRT

Implementação `ddf173bf`; complemento SQL `76263092`. A tela lista contas com
contrato, titular, versão ativa e vencimento. O formulário de nova versão fica
recolhido quando já há condições. APIs externas e ferramentas do painel têm
explicações separadas. A ação de ativação mostra previamente créditos e vencimento.

Migrations **0176 e 0177 aplicadas e registradas**: ativação transacional e auditada,
somente por administrador, vinculando snapshot à assinatura e liberando a franquia.
Não marca pagamento como aprovado. Idempotência por versão; alteração durante ciclo
ativo preserva datas e concede apenas eventual diferença positiva de franquia.
Permissões e limites da nova versão entram em vigor com a ativação administrativa.
O botão genérico de ativar/renovar catálogo direciona contas personalizadas para
esse fluxo, evitando substituir seus termos pelos valores do Scale.

A primeira ativação usa o vencimento futuro cadastrado; pagamento fica pendente
em fatura local, sem requisição ao provedor ou débito automático. Mudanças no mesmo
ciclo substituem somente cobranças locais não enviadas, preservando seus registros
cancelados e valores originais. Pagamento em andamento, assinatura externa ou Pix
Automático em estado vivo impedem a ativação integralmente. Pagamentos antigos não
sobrescrevem a versão administrativa; cada nova fatura personalizada recebe sua
própria identidade de concessão de créditos. A renovação paga continua concedendo
a franquia do próximo ciclo uma única vez.

Validação: 62 testes nos grupos de contratos, acesso, campanhas e recursos,
incluindo nova proteção Pix; TypeScript e lint dos arquivos novos aprovados.
Prévia real do componente conferida em desktop e 390×844: listagem, seleção,
ativação, status, cópia de versão e ausência de overflow horizontal.
Backup privado prévio em `/var/backups/connectyhub/manual/pre-0176-20261001/`,
com cópia local fora do Git. Não é backup integral de toda a instalação.
Aplicação `ddf173bff67d0135806a94b8906e308b950c9c4d` publicada no slot **b/3131**;
health local e público conferidos, endpoints administrativos sem sessão retornam 401.
Slot anterior preservado para rollback e builder parado sob lock após a publicação.

Primeiro contrato real ativado pelo formulário às 16h13 BRT, conforme autorização
do titular. Conferência independente confirmou organização e assinatura ativas,
snapshot da versão correta, limite específico e permissões das três APIs; regra
de acesso do cliente permite os recursos faturáveis e o cadastro está completo.
Uma ativação registrada, concessão integral única da franquia e fatura local aberta
com vencimento negociado. Pagamento novo pendente, tentativa antiga recusada
preservada e nenhuma nova tentativa de cartão. Valores e dados do cliente ficam
no cadastro privado. Painel também conferido por acesso administrativo assistido.
Integrações externas, chaves e números conectados ainda exigem configuração e
validação própria; esta publicação comprova liberação comercial, não operação
de ponta a ponta das integrações da plataforma do cliente.

Complemento **0178 aplicado e registrado** após a conferência do painel: a ativação
restaura imediatamente clientes API, chaves e webhooks pausados pelo guard de
cobrança. Pausas manuais, revogações e outras contas permanecem preservadas,
com cobertura de teste SQL. Na conta solicitada havia um cadastro API legado
pausado sem marca do guard: liberação administrativa específica registrada em
auditoria, conforme pedido de ativação das APIs; painel conferido como `ACTIVE`.
Nenhuma chave criada nem webhook disparado. Backup privado das três tabelas API
em `api-before-0178.sql` no mesmo diretório de backup citado acima.

Pendência observada fora da tela de contratos: o resumo executivo do Admin ainda
exibe preço do catálogo Scale na lista de clientes e no MRR, mesmo com snapshot
personalizado ativo. A fatura emitida e a tela de contratos têm o valor negociado
correto. Ajustar os agregados executivos para usar os termos ativos em trabalho
posterior; essa divergência visual não foi tratada nesta publicação.

## Cadastro real de condições individuais — 01/10/2026

Primeira versão real com desenvolvimento e APIs cadastrada pelo formulário administrativo,
após confirmação do titular. Persistência conferida no histórico e em consulta somente
leitura ao banco: escopo, seis campos adicionais e limite explícito de WhatsApp.
Condições comerciais e conteúdo do cliente ficam no cadastro privado, fora deste registro.
O início histórico do projeto foi descrito no escopo; a API aceita vigência técnica
atual ou futura, não retroativa. Não houve emissão de cobrança, pagamento, crédito,
ativação de API ou alteração do ciclo/faturas anteriores. A data de primeiro pagamento
registrada no escopo não agenda por si só cobrança de uma assinatura já existente.
Ampliações de limite dependem do snapshot da nova versão ativado na assinatura;
editar uma proposta não modifica imediatamente o limite vigente. Regularização da
cobrança existente e validação das integrações permanecem etapas separadas.

## Desenvolvimento nos contratos personalizados — publicado em 01/10/2026, 12h55 BRT

O contrato individual passa a descrever também o desenvolvimento de plataformas e
os serviços sob medida: nome/objetivo, escopo e entregas previstas, serviços incluídos
na mensalidade, exclusões/condições e até 12 campos adicionais com nome e descrição.
A seção é opcional e todo o conteúdo é visível ao cliente. O preço continua sendo
a mensalidade total negociada; os textos não criam cobranças ou créditos adicionais.
Na validação da publicação abaixo, o exemplo Vision foi usado apenas em prévia sintética,
sem cadastrar condições reais; o cadastro posterior está registrado acima.

Migration **0175_custom_contract_development.sql aplicada e registrada na VPS**:
adiciona `development_scope` à versão, valida os dados e copia o escopo da versão
escolhida para cada novo pagamento/fatura. Preserva os termos de faturas já emitidas;
o fulfillment existente leva o snapshot pago à assinatura. O painel de planos exibe
separadamente o escopo ativo e as condições disponíveis; checkout lê somente o
snapshot da cobrança, sem buscar uma proposta mais nova para preencher o histórico.
Admin permite copiar uma versão (exigindo novas datas), consultar seus recursos/escopo
e limpa formulário/histórico ao trocar cliente; respostas de consultas antigas são
canceladas. Não há relatório de execução ou marcação automática de entregas concluídas.

Validação local: **43 testes em 7 arquivos** (validação, endpoint administrativo,
transações de contratos, renovação, concessão única, isolamento, limites e permissões),
TypeScript e ESLint aprovados. Prévia com componentes reais e API simulada em
1440 px/390 px confirmou gravação dos campos, cópia de versão, troca de cliente,
oferta e ausência de overflow/erros JavaScript. Evidências locais em
`tmp/contract-development-qa/`. Build Next/webpack de produção aprovado, incluindo
TypeScript e geração de 109 páginas.

Publicação autorizada pelo titular: commit **838218fcd21af6a5c2a8395f67e6a0c34391ac8c**
na master e em produção, slot **a/3130**. Reserva **b/3131** mantém `5d041fed`.
Build Linux/webpack/TypeScript e 109 páginas aprovados; health público confirmou o
SHA. Candidato: `/`, `/login`, `/solucoes-personalizadas` e `/docs/api` 200; áreas
privadas 307 sem sessão, APIs administrativas/cliente 401; oito assets 200; GET
Inngest assinado 200, autenticado e 51 funções (igual ao slot anterior), anônimo 401.
PostgREST confirmou leitura da nova coluna. Builder parado após a ativação.

Backup antes da migration em
`/var/backups/connectyhub/manual/pre-0175-20261001T154547Z/`: schema e tabela de
contratos; cópia privada fora da VPS em `.codex/backups/connectyhub/` com os mesmos
SHA-256 (schema `fb1dae0e…`, contratos `db42bac9…`). Ensaio transacional com rollback
e aplicação definitiva validaram permissões, restrição do escopo e preservação do
fingerprint dos pagamentos. Não houve ensaio de restauração integral do banco.

Conferência autenticada na página publicada: formulário/consulta carregaram, seção
de desenvolvimento abriu e campos adicionais puderam ser adicionados/removidos.
A aba anterior com rascunho do titular foi preservada; tela nova ficou em outra aba.
Nenhum contrato foi salvo: tabela continuou com zero registros. Nenhuma cobrança,
pagamento ou saldo real foi alterado. **Pendente apenas a validação comercial do
primeiro contrato real pelo titular e o percurso do cliente com esse contrato pago**;
os snapshots de oferta, fatura, ativação e renovação passaram em testes locais.

## Recusa no painel e troca de cartão — publicado em 29/09/2026

- **Produção atual:** `9e969fac41819df06bd29fcc27db6782703c49f1`, ativo **a/3130** às 14h20 BRT; reserva **b/3131** `c1a649b054c7ec61b231525c502a4809adde96e8`. Build Linux/TypeScript/109 páginas concluídos, health público com SHA esperado; builder parado.
- Recusa de `payWithCreditCard` classificada por resposta específica e segura, sem persistir texto bruto do gateway. **Migration 0173 aplicada e registrada**: resultado definitivo não volta para pending/unknown só porque a fatura continua aberta. Aprovação/estorno posteriores continuam autoritativos. Backup privado prévio `/var/backups/connectyhub/manual/pre-card-refusal-20260929T171500Z/` (função SQL e os dois registros).
- Tentativa anterior do André corrigida sob trava/transação com pré-condições de identidade, valor, estado e ausência de tentativa mais nova. Asaas consultado no painel: fatura ainda “Aguardando pagamento”; log HTTP 400 com recusa já confirmado. Agora tentativa/pagamento locais `rejected`, provider_status preservado `PENDING`, paid_at nulo; **continua existindo apenas uma tentativa**, R$ 497. Nenhuma nova cobrança, troca real de cartão ou mensagem enviada; reparo do painel marcou o efeito de notificação como tratado e auditou `notification_policy=panel_only`.
- Minha Conta mostra a última tentativa da própria organização, com recusa, orientação segura para conferir limite e data/hora. Suprime recusa antiga quando há tentativa nova ou aprovação/estorno. Botão Pagar continua disponível. Consulta aninhada PostgREST verificada em produção.
- Troca de cartão após recusa está liberada (`billing_card_replacement_block` nulo); tentativas processing/pending/unknown continuam bloqueando. Cadastro e troca usam origem pública configurada, mantendo rejeição a origens externas. Formulário compartilhado tem campos de número/nome/validade/CVV, máscaras, bandeira e aparência de checkout. Salvar continua sem cobrança e preserva o ciclo.
- **Validação:** 141 testes em 12 arquivos passaram; ESLint e TypeScript local passaram. Navegador autenticado na Vision mostrou Recusado, motivo, tentativa de 13h47, Pagar e modal habilitado com Salvar novo cartão. Visual conferido em desktop e 390×844, sem transbordamento horizontal; viewport restaurado. Não inserimos cartão nem testamos tokenização real de outro cartão. O titular deve cadastrar o cartão escolhido e confirmar o pagamento no checkout quando desejar pagar.
- **Pendências fora deste ajuste:** outras comparações diretas de origem em endereço de faturamento, contexto de checkout, Pix Automático, infraestrutura e voz precisam de revisão própria. Não foi alterada a janela automática D−3/D−2/D−1 nem criada cobrança de vencidos ao salvar cartão.

## Diagnóstico da renovação Vision / André Sampaio — 29/09/2026

**Tentativa posterior autorizada pelo titular, 13h47 BRT:** enviada uma única cobrança no cartão salvo de **R$ 497,00**, vinculada à fatura existente. Asaas `pay_tmr74n15dad6qpt2`, tentativa local `601fbac2-142f-4f58-885a-bf18c914cfa1`. Resposta HTTP 400 `invalid_object`; log do Asaas: "Transação não autorizada, verifique o limite disponível no cartão." GET posterior confirmou `PENDING`, sem data de pagamento. Não houve segunda tentativa nem confirmação de pagamento; assinatura permanece `past_due`. Conciliação deixou tentativa `pending` e pagamento local `in_process` / `PENDING`, o que não comprova débito. Nenhuma mudança na regra automática ou no vencimento. Antes de eventual nova tentativa, conferir limite/alternativa e reconciliar a mesma cobrança. Esse era o estado antes do reparo; a classificação e a exibição foram corrigidas na publicação registrada acima.

Leitura de produção: plano Scale mensal de R$ 497,00 venceu em **16/09 às 20h24 BRT**; primeiro cartão cadastrado em **24/09 às 17h09 BRT**, sem substituir anterior. Assinatura `past_due`, fatura de renovação aberta desde 13/09, pagamento local pendente sem ID externo e zero tentativas de cartão registradas. A política/código/SQL só tentam em D−3/D−2/D−1 após 09h; salvar cartão não cobra vencidos nem muda o ciclo. Portanto, a janela passou antes do cadastro, independentemente da migração de 28/09. Nenhuma cobrança, mudança de dados ou regra realizada. Regularização pelo checkout autenticado permanece pendente; não houve consulta ao extrato do provedor. [Diagnóstico e limites](diagnostico-renovacao-vision-2026-09-29.md).

## Acesso administrativo aos clientes corrigido na VPS — 29/09/2026

- **Publicado e testado:** `c1a649b054c7ec61b231525c502a4809adde96e8`, ativo **b/3131**, aproximadamente 13h07 BRT. Reserva **a/3130** preserva a versão de campanhas `c5bd05cac38f8b8a44b3a04ea2a077fee01978ec`. Estado histórico dessa correção; a publicação de cobrança acima é posterior.
- A proteção comparava a origem pública com `request.url`, que no standalone aponta para o contêiner. Resultado: **Acessar painel** retornava "Origem não autorizada." antes de verificar a sessão. Agora usa `NEXT_PUBLIC_APP_URL`, sem confiar em Host/forwarded do chamador; produção sem configuração válida continua bloqueada.
- 47 testes, ESLint, build Linux/TypeScript/109 páginas passaram. No candidato, origem oficial sem sessão → 401, cinco casos de origem inválida/headers falsificados → 403; sondas públicas confirmadas. Teste real no navegador: entrada na Pizzaria Macedo&Dias com faixa de acesso assistido e retorno ao Admin OS concluídos. Sessão administrativa restaurada; nenhuma cobrança, envio, reset destrutivo ou migration executada. Builder parado.
- **Limite:** a validação inicial da migração não cobriu o início de uma sessão assistida. Comparações semelhantes encontradas em outras rotas de cobrança, infraestrutura e voz permanecem pendentes de revisão própria, fora deste fluxo. Reteste pelo titular após a correção ainda não confirmado. [Causa, testes e continuidade](correcao-acesso-assistido-vps-2026-09-29.md).

## Aplicação migrada para VPS e DNS Cloudflare — 28/09/2026

[Relatório de continuidade para o outro chat](relatorio-handoff-migracao-vps-2026-09-28.md). Após o favicon, houve relato de falha de pesquisa no celular, ainda sem esclarecer se é acesso ao site ou pesquisa interna. Domínio, login e health responderam na conferência; defeito específico não reproduzido nem resolvido.

Execução autorizada pelo titular após o diagnóstico. [Plano, evidências e pendências](plano-migracao-vercel-vps-2026-09-28.md). A aplicação passou a atender pela VPS por volta de 14h BRT. Não é necessário proxy Vercel.

- **Aplicação:** Next.js 16.3.2 / Node 24, Docker standalone, imagem atual `connectyhub-app:25ebc41af75ff7dee71d063b6ab1ee3cea293414` (correção de favicon após a migração). Containers `connectyhub-app-a-app-1` e `connectyhub-app-b-app-1` saudáveis; ativo **b**, porta local 3131; reserva a em 3130 com a imagem inicial `fdf2dd198220b9498d8f68cd82beb30040018374`. Limites por app: 2 CPUs / 4 GiB. Caddy atende www e mantém apex → www (307), HTTPS Let's Encrypt com renovação automática. As portas dos apps não são públicas.
- **Favicon corrigido em 28/09:** `src/app/favicon.ico` ainda continha o triângulo padrão da Vercel, enquanto os PNGs eram da marca. Substituído pelo ícone existente da ConnectyHub em múltiplas resoluções, sem criar nova marca. Build Linux, TypeScript e 109 páginas passaram; health, hash SHA-256 do ICO e 20 assets do login conferidos no candidato. Slot b ativado, health e favicon públicos conferidos; URL gerada do ícone mudou para invalidar cache. Builder parado após a publicação.
- **Publicação:** `deploy/release.sh` e [instruções](../deploy/README.md). Preparar imagem por SHA, testar slot inativo, ativar/reverter pelo Caddy. Alternância a → b → a verificada com HTTPS e versão. GitHub `master` continua fonte; **push sozinho não publica na VPS**. Integração Git da Vercel desconectada e confirmada por API. Não executar `vercel --prod` para novas releases.
- **Ambiente:** 40 variáveis Production recuperadas; 41 no runtime incluindo chave estável nova de Server Actions. Valores de criptografia/integração existentes preservados e comparados byte a byte. Segredos em `/opt/connectyhub/app/config`, modo 600, fora do Git; build usa secret mount, imagem final sem `.env`. Exportação temporária cifrada já removida (HTTP 404).
- **DNS:** 16 registros na Cloudflare Free, somente DNS, sem proxy. Apex/www → `13.140.34.227`; subdomínios dos serviços, MX, SPF, DKIM e DMARC preservados. Registro.br confirmado com `kiki.ns.cloudflare.com` e `newt.ns.cloudflare.com`; delegação no servidor autoritativo do `.br` conferida e ativação confirmada no painel Cloudflare. DS não existia na origem. Caches de resolvedores ainda podem diferir; não afirmar convergência mundial instantânea.
- **Banco e filas:** Supabase/Storage/Auth/Inngest/relay permaneceram onde estavam; nenhum dump restaurado, nenhuma migration de negócio executada. GET assinado na aplicação nova autentica e informa as mesmas **51 funções**. Inngest resolve www para a VPS e requisições POST reais já chegam ao Caddy. Janela observada de 10 min: 100 Completed da ConnectyHub; as 25 falhas Betel são de outro app (já havia falhas no diagnóstico). Completed não comprova entrega/pagamento individual. Cadastro `infra_projects.connectyhub.topology` atualizado de `vercel` para `vps`, com cópia prévia.
- **Validação:** build Linux/TypeScript/109 páginas estáticas concluídos; health, site, login e docs 200; 19 assets do login 200; admin/dashboard redirecionam sem sessão; API de conta devolve 401. Banco consultado pelo container e Auth health: 200. 13 testes existentes de autenticação, streaming e webhooks passaram. Titular confirmou painel aberto normalmente; navegador da conferência carregou dashboard com sessão existente, HTTP 200 e conexão direta ao IP da VPS. Isso não substitui teste de todos os papéis/fluxos. Sem erro de aplicação nem HTTP 5xx na amostra inicial; não houve teste real de cobrança/envio provocado pela migração.
- **Backup:** novo backup `connectyhub-20260928T163530Z.tar.gz`, cerca de 1,59 GB, copiado para armazenamento privado local fora da VPS; SHA-256 `6bdfa0d8f624d410c89f55cd15b98f9d94d9006e41c7918fdd318d77e4a1b8a6` idêntico. Configuração pós-migração também copiada e conferida. Rotina diária agora inclui configuração/publicador do app; não houve ensaio integral de restauração nesta execução.
- **Conferência de saída:** em 28/09, equipe Vercel continha somente `novaconnectyhub`, pausado, Git desconectado e zero definições de cron. Tela Storage apresentou apenas criação de recursos, sem stores existentes. Duas instalações Inngest permanecem no Marketplace: uma nativa Hobby (Free), com 0 eventos/execuções no período exibido, e uma integração externa legada. Não removidas; runtime usa Inngest self-hosted. Código pesquisado sem dependências diretas `@vercel/*`, Blob/Edge Config ou URLs `*.vercel.app`. Não foi encontrado dado operacional adicional necessário à migração. Histórico de logs/deployments não foi exportado integralmente; guardar faturas e protocolo antes de eventual exclusão da conta. Health público continuou saudável com o projeto Vercel pausado.
- **Logs:** Caddy em `/data/connectyhub-access.json` no volume persistente, com rotação e exclusão de URI, headers e endereços do cliente. Logs dos containers via Compose. Monitoramento externo e CI automático ainda não foram configurados.

**Pendências:** retestar fluxos externos críticos conforme uso real; tratar encerramento do Pro com a Vercel. Três tentativas de downgrade pelo painel não persistiram: API continuou `plan=pro`, `status=overdue`, sem cancelamento agendado. Não houve pagamento, remoção de cartão nem exclusão do projeto. A migração técnica não apaga débitos ou comprova cancelamento da assinatura. Após autorização explícita do titular, pedido de cancelamento/renovação e esclarecimento de cobrança enviado pelo atendimento autenticado da Vercel em 28/09. Chamado humano de Billing criado às 14h40 BRT, status Open / Severity 3: [Pro plan cancellation and automatic renewal cancellation not taking effect](https://vercel.com/nova-connectyhub-s-projects/~/support/cases/01YlRNbqjB4WT19w). Solicitação inclui cancelamento do Pro/renovação, confirmação escrita, esclarecimento de valores e suspensão das novas tentativas de cobrança durante análise. Abertura do chamado não confirma cancelamento nem suspensão de débitos; aguardar resposta humana. O atendimento automático atribuiu o bloqueio à fatura pendente; não foi efetuado pagamento. O projeto antigo foi pausado às 14h30 BRT (HTTP 200 e `paused=true` na API), após a janela de 30 min dos apontamentos anteriores; integração Git desconectada. Health público da VPS continuou 200 após a pausa. O projeto foi preservado para recuperação, não excluído; pausa não cancela a assinatura. Caches fora das consultas realizadas ainda podem diferir.

## Tráfego no WhatsApp (grupos, canais e status) — 26/09/2026

- Diagnóstico autorizado pelo titular: webhook das 4 instâncias conectadas correto na UAZAPI (eventos incluem groups e newsletter_messages; só `wasSentByApi` excluído) e `GET /webhook/errors` vazio. Mesmo assim, nenhum evento de grupo, canal ou status de contato chegou em 7 dias (grupos até 08/09; status nunca). Pendente: teste real (mensagem num grupo do número do Gustavo e um status postado) para localizar a perda.
- `d5b74b3b` + `ce71ad49`: "Tráfego no WhatsApp" em 3 passos (onde, o quê, quantas vezes) no topo do painel do cliente; painel antigo em "Mais opções". Rotina contínua planeja o dia seguinte a cada hora (Inngest, 62 funções após o registro), status e grupos/canais em planos separados, IA cobrada como `whatsapp_traffic_routine_ai`, posts marcados `traffic_routine:<id>`, "Pular" arquiva um post e desligar arquiva os futuros. Migration **0165 aplicada e registrada** (`whatsapp_traffic_routines`, RLS ligado, acesso só do servidor).
- `a4ebb6a8`/`3bd45be8`: escolha do número (com foto do agente) e cópia de configuração entre números; foto do WhatsApp do agente no painel, Automações, cartões de agentes, dashboard e CRM.
- `7e85cb41`: formato dos posts (automático, produto com botão + áudio na voz do agente, produto com botão) e "Sala de dúvidas": abre os grupos escolhidos nos dias e horário definidos, avisa 10 min antes e fecha dizendo quando reabre; com respostas ligadas, a abertura põe o grupo em "todas" com menção a quem perguntou (40/h) e o fechamento volta para "off". Migration **0166 aplicada e registrada** (backup `/var/backups/connectyhub/manual/pre-0166-20260926T231409Z.sql`). Respostas dependem das mensagens de grupo chegarem pelo webhook (pendência acima).
- `e4259c1a`: sala independente dos posts (a recusa do Gemini às 12h40 de 27/09, "project has been denied access", derrubava a sala junto; titular informou que resolveu). `1f20af0d`: Tráfego com IA em **campanhas** por número (onde, o quê — IA escolhe / um produto / alguns —, como — automático, produto+botão+áudio, produto+botão, texto, enquete — e quando — uma vez agora, 1 semana, 1 mês, contínua); "Mais opções" removido do painel do cliente (fica só o histórico; o painel interno da plataforma mantém as ferramentas antigas). Migration **0167 aplicada e registrada** (backup `/var/backups/connectyhub/manual/pre-0167-20260927T165630Z.sql`): as 2 rotinas viraram "Tráfego contínuo" (Luna ligada, outra pausada). Sala da Luna no Buffalo Administração agendada para 28/09 13h–14h.
- 27/09, grupos (verificado com mensagens reais no Buffalo Administração): a UAZAPI entrega as mensagens de grupo; o sumiço vinha do nosso lado (o remetente chega como `lid` e o `sender_pn` substituía o id do grupo). `eca49709`: id do grupo prevalece. `5f48254b`: uma fila e um contexto por participante (mensagem de um não cancela a resposta do outro) e menção pelo número real. `4dfbbf5b`: grupo só orienta — sem dados pessoais, pedido ou pagamento no grupo (instrução + checkout bloqueado + trava no envio) e chamada no privado de quem demonstra intenção de compra (1 vez por dia por pessoa, nunca responsável nem descadastrado). `f2d25530`: toda resposta no grupo cita a pergunta respondida. Decisão do titular: o responsável humano continua sem resposta do agente também no grupo; testes com um terceiro número. Pendente: reteste da citação com vários participantes.
- `8379a1f6` + migration **0168 aplicada e registrada**: ver/reagir/comentar no status dos leads operacional (busca a cada 5 min + webhook, só leads, ritmo humano, limites 200/40/20 por dia). Primeira busca: 0 status devolvidos pela UAZAPI — um número só vê o status de quem o salvou nos contatos. Pendente: teste real com o número da Luna salvo por um lead.
- Interação com status dos leads (ver, reagir, comentar em todos, por decisão do titular): opções gravadas na rotina; execução depende dos status dos contatos chegarem pelo webhook.

## Rodada final de programação antes dos testes reais — 26/09/2026

- `49b3a2fe`: ferramentas de pedido ligadas para todos os agentes (só `order_tools === false` desliga); token da instância removido de `whatsapp_webhook_events.payload` (113.591 eventos limpos, inclusive chaves aninhadas, 0 restantes; eventos novos chegam sem o token); descadastro volta quando o lead conversa de novo (migration **0164 aplicada e registrada**: gatilho marca `paused_reason = "opt_out"` sem assumir pausa do dono, 5 perfis ajustados, RPC `reinstate_lead_contact`); envios incertos conferidos na UAZAPI a cada 2 min (achou → enviado; sumiu após 3 min → falhou, reenviável, execução do agente refeita uma vez). Conferido em produção: o follow-up "incerto" das 14:42 virou enviado.
- Inngest: `PUT /api/inngest` após o deploy, de 58 para 60 funções (etiquetas e conferência de envios).
- `40dc8594`: atividade "Barbearia e salão de beleza" (retorno padrão de 25 dias com repetição, botão "Agendar horário").
- `2c10bc16`: paga primeiro, agenda depois — produto pago marcado "precisa agendar" recebe até 3 horários reais da agenda logo após a confirmação (oferta válida por 24 h); sem agenda ou sem vaga, avisa que a empresa vai chamar para marcar e registra o pedido pago aguardando horário. Nesse caso a pergunta de aniversário fica para outro momento.
- `bdf613ee`: pergunta única "Onde você entrega?" (Brasil / Minha região / Os dois / Não entrego), mostrando só a configuração correspondente; a opção típica da atividade aparece como "Recomendado" e profissões sem entrega recebem aviso; aviso na lista de produtos com "Aplicar a todos" para levar a ação da atividade aos produtos existentes (site externo e montagem de comida ficam como estão; agendamento exige agenda ativa).
- Grupos e canais (diagnóstico, sem alteração): 22 alvos, 2 ativos (Elite CLUB no Gustavo em "observador" e no número da BuffaloMass em "todas"); só o agente do Gustavo permite grupos. **Nenhum evento de grupo ou canal chegou ao webhook nos últimos 7 dias** nas 5 instâncias, e a última mensagem de grupo registrada é de 08/09. A fila de conteúdo tem 262 ideias, 110 em pesquisa e 34 rascunhos, sem publicação desde 28/08. Pendente: conferir na UAZAPI a configuração do webhook das instâncias (se grupos estão excluídos) antes de reativar respostas e publicações em grupos.

## Follow-up: só em Automações e recuperação de pagamento em 3 tentativas — publicado em 25/09/2026

- `5b5b27d0`: seção de follow-up removida do Comportamento do agente; Automações (`automation_policies`) é o único controle. Agentes novos não ligam follow-up sozinhos.
- `02ef1d72` (em produção): pedido não pago recebe até 3 retomadas (1ª no tempo de carrinho abandonado da loja, 15 min se vazio; 2ª e 3ª com 24 h de intervalo). Cartão recusado passa a ser recuperado oferecendo Pix; Pix vencido é mencionado sem botão morto. Para ao responder, pagar ou humano assumir.
- `bce17e1c` (em produção): desconto opcional na 3ª tentativa, cadastrado pelo lojista em Automações (vazio = nenhum). Aplicado só no envio pela revisão existente, com novo checkout adiado (sem cobrança antecipada). **Migration 0161 aplicada e registrada na VPS em 26/09** (SSH `connectyhub-vps`, container `supabase-db`), autorizada pelo titular: backup prévio `/var/backups/connectyhub/manual/pre-0161-20260926T021851Z.sql` (SHA-256 `813567c6…`), ensaio com rollback, hashes antes `670c38fe…`/`f765b902…` idênticos ao teste local e depois `6afd4263…`/`c7fc3529…` conferidos na transação. PostgREST lê `recovery_discount_percent` (vazio nas duas empresas: nenhum desconto ativo).
- Fase 2 (26/09): follow-ups esperam o horário habitual do lead (mensagens + avisos de leitura dos últimos 30 dias, mínimo 3 dias de evidência), dentro da janela da empresa, no máximo 20 h e uma vez por envio; a 1ª tentativa de pagamento não espera. Limite de 2 contatos por semana por lead para retomadas de conversa e recomendações (pagamento pendente e retornos do lojista fora do limite).
- Lote A (fases 3 e 4, **publicado em 26/09**, `cb6feb88`, migration 0162 aplicada e registrada na VPS com checagem na transação; 102 follow-ups existentes preservados): retornos programados (regra do produto com padrão da atividade, retorno manual com nota e repetição, retorno pedido pelo cliente na conversa, botão próprio em Automações), pós-venda ("como foi?" e produto complementar em 10 dias) e aniversário (pergunta após a confirmação do pagamento, mensagem no dia). Backup prévio `/var/backups/connectyhub/manual/pre-0162-20260926T130101Z.sql`.
- Lote B e aniversário (26/09, publicados): Fase 5 `794d788e` (navegou e não comprou, reativação); Aniversário 1 `1c9d19a9` (pergunta na despedida, uma vez por lead); Aniversário 2 `e2939ce4` (presente configurável em Automações, aplicado antes do pagamento) — migration 0163 **aplicada e registrada na VPS em 26/09** com autorização do titular (checagem na transação; backup `/var/backups/connectyhub/manual/pre-0163-20260926T150129Z.sql`); API lê os campos, `lead_benefits` inacessível à chave pública; as duas empresas em "só parabéns"; Fase 6 (painel de resultados em Automações: enviados, respostas em 48 h, vendas pagas até 7 dias depois do último follow-up).
- Plano completo: [plano-follow-up-inteligente-2026-09-25](plano-follow-up-inteligente-2026-09-25.md).

## Comportamentos do agente, fases A, B e C — publicados em 25/09/2026

Plano: [plano-comportamentos-agente-2026-09-25](plano-comportamentos-agente-2026-09-25.md). Commits `468e4f02`, `0a9058d9`, `638d3ee8` (em produção).

- A: respostas com ferramentas usam a mesma entrega do envio normal (digitando entre blocos, citação, sem corte, sem repetição); intervenção humana (60 min) e temporização inteligente fixas para todo agente ativo.
- B: temporizadores fora do painel; follow-up por agente visível no painel do cliente (agentes novos nascem ligados); botão "Analisar mídias"; figurinhas religadas após reteste real (chegou no 554788577996); mensagem fora da Janela da IA fica na fila e é respondida quando a janela abre (se ninguém respondeu e em até 24 h).
- C: digitando/gravando enquanto a resposta é gerada; ligação recebida recusada e respondida por mensagem (1 vez a cada 6 h); espera o lead terminar de digitar (eventos `presence` já chegam do provedor); prévia de link já estava ativa; etiquetas WhatsApp Business por cron de 5 min (etiqueta "Novo lead" criada e aplicada na conversa de teste do Gustavo).
- Pendente de validação real: formato do evento de ligação (assinatura `call` entra no webhook pelo sync de 30 min) e a espera pelo lead digitando numa conversa real.
- Observação de segurança: `whatsapp_webhook_events.payload` guarda o token da instância enviado pelo provedor.

## Agente da loja sumindo no checkout e 4 ajustes do atendimento — publicados em 25/09/2026

- Versão `a0ffebb3` em produção (inclui `32e2e69a`: sem resumo ou Pix repetido, nome completo no pedido, títulos limpos nas linhas do pedido).
- Causa do agente da loja invisível: quem passou pela loja antes chegava ao checkout com o rastreamento antigo; a resposta atrasada do `/api/track` sobrescrevia o contexto do checkout e o agente reiniciava em loop (dezenas de sessões canceladas por segundo). Agora a resposta só completa dados ausentes e reescrever o mesmo contexto não dispara evento.
- Verificado em produção (celular emulado, loja → checkout em cartão): agente visível, zero atualizações de contexto em 4 s e formulário de cartão carregado.
- Pendente: títulos com "Imagem 2 ..." em 4 produtos ativos da BuffaloMass precisam ser corrigidos no catálogo pelo lojista.

## Download da documentação de Voz — publicado em 24/09/2026

Commit `750ea1fa7cc79c2eee14dff91c7431cfc5985b22` enviado à master pela
pipeline existente; `/api/health` público confirmou HTTP 200/ok e a mesma revisão.
OpenAPI de Voz agora responde `Content-Disposition: attachment` com o nome
`connectyhub-voz-openapi.json`. Topo e lateral oferecem JSON e guia Markdown,
com orientação para enviar ambos a outro aplicativo/chat de programação.

Chromium no domínio de produção baixou os quatro links com os nomes esperados
sem sair da documentação. JSON parseado com 19 caminhos; guia de 9.758 bytes
com autenticação/idempotência. Cópias em `Downloads/ConnectyHub-documentacao-voz`.
Quatro testes existentes, ESLint e build webpack/TypeScript/109 páginas passaram.
Sem alteração de contrato, credenciais, áudio ou cobrança. Registro pós-publicação
mantido local para o próximo pacote, evitando deploy exclusivamente documental.
[Causa e validação](download-documentacao-voz-2026-09-24.md).

## "Pode" que não fechava e CPF inválido — corrigidos em 25/09/2026

Reteste de 25/09 às 11:10: cada remontagem do resumo gerava um código novo e o
"pode" do cliente era recusado; a IA usava a etiqueta do produto como id; a
forma de pagamento era pedida à parte; um CPF digitado errado (dígitos
inválidos) foi aceito e o Asaas recusou o Pix, e o agente prometeu falsamente
que "a equipe" conferiria. Commit `d915fded` publicado com autorização do
titular; health 200/ok às 11:35 BRT; início e login 200. Resumo igual mantém o
código; etiqueta aceita como id; pagamento no pedido único de dados; CPF/CNPJ
validados por dígito verificador; motivo real de falha de pagamento repassado.

## Etapas de ferramentas esgotadas — corrigido em 25/09/2026

Reteste de 25/09 às 10:16: montar_pedido só deu certo na quinta chamada e a
execução falhou sem enviar o resumo pronto. Commit `380f0e2d` publicado com
autorização do titular; health 200/ok às 10:38 BRT; início e login 200. Oito
etapas, última sem ferramentas, envio das mensagens do sistema ou do último
motivo de recusa quando não há texto; motivos de recusa gravados na execução.

## Agente sem resposta no laço de ferramentas — corrigido em 25/09/2026

Reteste de 24/09 às 22:15: a IA repetiu chamadas de ferramenta até o limite de
etapas e a execução terminou em erro, sem resposta ao cliente; o resumo também
saiu só com CEP. Commit `375de0be` publicado com autorização do titular; health
200/ok às 01:38 BRT; início e login 200. Última etapa sem ferramentas (sempre
responde), chamada repetida recusada e endereço completo exigido antes do resumo.

## Primeira compra com ferramentas (fase 4) — publicada em 24/09/2026

Commit `3675d9d9` publicado na master com autorização do titular (sistema ainda
sem clientes em produção, apenas testes internos); health 200/ok às 19:27 BRT;
início e login 200. Ativa nas instâncias com `order_tools` (Gustavo e Luna)
quando não há pedido na conversa: montar_pedido/fechar_pedido com produto e
versão pelo id, montagem de pizza validada, resumo oficial e pedido idempotente.
Reteste real do titular pendente, a partir de lead resetado.

## Entrega local, ajustes do reteste e aumento de carrinho — publicados em 24/09/2026

Commits `530815be`, `6c75e23f` e `191e9f6e` publicados na master com
autorização do titular; health 200/ok com `191e9f6e` às 16:10 BRT; início e
login 200. Loja só com entrega local passa a falar "taxa de entrega"; um botão
de pagamento por resposta; "adicionei" só após ferramenta que executou;
depoimentos inventados proibidos; "Sou Fulano" e nome em qualquer linha
reconhecidos; pedido de endereço já solicita nome/e-mail/CPF faltantes;
complemento de carrinho escolhido pelo sistema (outra categoria, uma vez,
também com planos recorrentes). Reteste real pendente (pizzaria a cadastrar).
Proposta de fluxos por atividade em
[plano-fluxos-por-atividade-2026-09-24.md](plano-fluxos-por-atividade-2026-09-24.md).

## Correções do reteste do Gustavo — publicadas em 24/09/2026

Commits `efc5d3b9`, `2b7ff6c9` e `0080e4b6` publicados na master com
autorização do titular; health 200/ok com `0080e4b6` às 11:21 BRT; início e
login 200. Corrigidos a partir da conversa real de 23–24/09: escolha "cartão"
tratada como retomada de checkout; ferramentas assumindo antes do primeiro
pagamento (pulando a coleta de nome/CPF e a geração do Pix); promessa "estou
preparando o Pix" sem ação; áudio seguido de texto não transcrito; nome
declarado não gravado; forma de pagamento esquecida após 2h (agora 24h até nova
compra); dados de cobrança pedidos um a um; linha de produto repetida. Reteste
real do titular pendente, recomendado a partir de lead resetado.

## Ferramentas de pedido (fase 2) — publicadas e ligadas na BuffaloMass, 23/09/2026

Commit `ecb3b766` publicado na master com autorização do titular; health 200/ok
com a revisão completa às 20:19 BRT; início e login 200. Chave
`metadata.order_tools = true` gravada, com autorização, somente nas instâncias
conectadas Gustavo (`66aa4603`) e Luna (`e1f1be4b`), com escrita condicionada
ao `updated_at` lido e demais chaves preservadas (43→44 e 38→39). Demais
empresas seguem no fluxo antigo. Reverter: remover a chave. Reset de lead
verificado em leitura (11 jobs concluídos, zero resíduos em 8 tabelas); o
titular fará o reset dos leads de teste e o reteste real. Pedido de teste do
Mounjaro com Pix aberto no Asaas não é cancelado pelo reset.

## Correções do atendimento, fase 1 — publicadas em 23/09/2026

Commit `332916dc` publicado na master com autorização do titular; health público
respondeu 200/ok com a revisão completa às 18:59 BRT; início e login 200. A
pausa dos agentes de conteúdo foi confirmada: nenhuma execução nem conteúdo novo
no horário das 18h. Correções globais
no motor compartilhado (valem para todas as empresas e agentes, antigos e
novos): detector de despedida que nunca funcionava em produção (tipo
`Conversation` com maiúscula), CEP enviado antes do endereço, calendário único
usado automaticamente, pendência de alteração que silenciava follow-up, regra de
retomada humana (5 min só após despedida), link cru no follow-up, frase gravada
como nome, nota interna no alerta ao responsável e figurinhas desligadas.
Reconciliação de envio incerto (503) continua pendente. Testes, tipos, lint e
build aprovados; comportamento real no WhatsApp ainda depende do reteste do
titular. Registro documental mantido local para o próximo pacote.
[Plano e status](plano-correcao-atendimento-2026-09-23.md).

## Agentes de conteúdo da plataforma pausados — 23/09/2026

Por decisão do titular, para concentrar o trabalho no atendimento, os oito
agentes de crescimento da própria ConnectyHub (escopo `platform`) passaram de
`needs_review` para `paused` no `agent_registry`: Pesquisador Web, Radar de
Mercado, Notícias, Blog, Inteligência Competitiva, SEO, AEO e GEO/AGO. O
executor (`growth-agent-runner.ts`) pula agente pausado antes de chamar a IA;
os crons do Inngest continuam disparando sem gerar execução nem conteúdo.
Nenhum rascunho, execução ou memória foi apagado (406 itens preservados).
Agentes de atendimento (Gustavo, Luna, Renata) inalterados. Sem deploy.
Reverter: voltar o `status` desses oito registros para `needs_review`.
Pendente: botões Pausar/Retomar na aba Agentes e decisão sobre o blog.
Mapa de workflows e falhas do atendimento em
[auditoria-workflows-agente-2026-09-23.md](auditoria-workflows-agente-2026-09-23.md).

## Reset global dos clones de voz — aplicado em 20/09/2026

Reset solicitado após trocar a conta ElevenLabs: sete registros ativos de clone
de quatro organizações arquivados e um vínculo da API de Voz retirado de uso.
Três configurações de agentes e cinco de instâncias tiveram seleção de clone
limpa e passaram a texto até nova voz ser cadastrada/escolhida. Histórico,
consumo, carteiras e demais configurações preservados. Backup privado, ensaio
com rollback e confirmação transacional de zero clones ativos. Nenhuma exclusão
no fornecedor, geração de áudio ou ajuste financeiro.

A revisão de isolamento identificou exceções para clones sem proprietário e
clone padrão global. Migration 0160 aplicada e registrada, mantendo contrato e
administração existentes. Ensaio real com dois usuários da mesma organização e
clones sintéticos confirmou isolamento de leitura/escrita; rollback integral.
25 testes dirigidos, ESLint e build webpack/TypeScript com 109 páginas passaram.
Reforço da lista publicado pela master no commit `10624793`; health público
respondeu 200/ok com a revisão completa correspondente. Confirmação posterior
mantida local para o próximo pacote, evitando deploy apenas documental.
[Reset, cobertura e limites](reset-isolamento-clones-2026-09-20.md).

## Cofre Supabase alinhado à VPS — 20/09/2026

Por solicitação do titular, os três registros globais de Supabase no cofre foram
alinhados à VPS da ConnectyHub: URL, chave pública e chave de serviço. Antes da
troca, o destino próprio foi conferido, a chave de serviço passou na consulta
administrativa e a pública foi aceita pelo endpoint de configurações do Auth.
Atualização transacional condicionada aos hashes anteriores, com três eventos
administrativos de auditoria sem segredos. Releitura/decriptação confirmou os
três valores e hashes persistidos; IDs e demais metadados foram preservados.

As duas chaves de Inngest do cofre foram comparadas com o container em execução
na VPS e correspondem após normalizar o prefixo de ambiente da assinatura usado
pelo SDK. Permaneceram intactas. Nenhuma variável da aplicação, credencial no
servidor, conexão, usuário ou job foi alterado; nenhum evento foi disparado.
Esta correção é de dados do cofre e não exige deploy. Registro documental local
para o próximo pacote; não disparar publicação apenas por esta anotação.

## Troca de credenciais globais — corrigida em produção, 20/09/2026

Migration 0159 aplicada e registrada na VPS. A regra de contrato de clientes
bloqueava o cofre global porque `organization_id` é nulo; a política agora permite
CRUD global a administradores da plataforma e preserva contratos, associação e
isolamento para credenciais de organizações. Ensaio real com rollback validou
leitura/atualização das 66 globais e inserção/exclusão sintéticas. Aplicação
definitiva preservou os 70 registros completos e suas datas. Pós-aplicação:
administrador enxerga 66 globais; cliente comum, zero. Sem deploy de aplicação.

Catálogo auditado: 97 campos, 16 integrações, nenhuma credencial global cadastrada
fora do catálogo. Gemini/ElevenLabs carregam a chave nova do cofre na leitura
seguinte. Supabase/Inngest dependem do ambiente; Infraestrutura, Push, parte de
Meta e carregadores PagBank/Mercado Pago têm precedência de ambiente em caminhos
descritos no [relatório completo](auditoria-cofre-credenciais-2026-09-20.md).
Salvar no cofre não comprova troca efetiva nesses caminhos. Prioridades existentes
preservadas para não ativar valores antigos inadvertidamente.

53 testes, ESLint dos testes novos e build webpack/TypeScript com 109 páginas
aprovados. Rotas administrativas sem sessão retornaram 401. Novas chaves do
titular ainda não inseridas/testadas nesta tarefa; nenhuma geração paga, cobrança
ou credencial substituída. Reteste autenticado no painel fica com o titular.

## Ajuda para respostas desqualificadoras — 18/09/2026

Editor compartilhado cliente/admin recebeu ícone de ajuda ao lado de cada
opção Desqualifica. O balão explica que a resposta desqualifica independentemente
dos demais pontos e diferencia isso de apenas atribuir menos pontos, com exemplo
de alguém que está pesquisando. Reutiliza o balão de ajuda do painel, acessível
por mouse e foco de teclado, fora do label do checkbox para não mudar a seleção.
Sem alteração das regras de pontuação ou dos dados dos agentes.
ESLint, diff e compilação de produção webpack/TypeScript aprovados. Commit
`419fc8cf` publicado na master e confirmado pelo health público em 18/09/2026
às 21:47 BRT. Balão aberto por teclado e conferido visualmente em produção na
primeira resposta do painel de Renata Macedo, mantendo a opção desmarcada.

## Resumo único e entrada em Prompt — 18/09/2026

Aba Conexão e painel Conexão e identidade removidos do editor compartilhado.
Cliente/admin iniciam em Prompt; referências antigas à aba Conexão também abrem
Prompt. Conectar WhatsApp continua em Criar/Editar agente. O resumo duplicado
dentro do Prompt foi removido.

Barra única contém agente, empresa/setor, WhatsApp, número, conversa, rapport,
plano, produtos, conhecimento, atuação e alterações, ao lado de Salvar tudo.
Cartões menores em uma linha; textos completos disponíveis no título. Desktop
distribui a largura, telas menores permitem rolar os indicadores horizontalmente
com Salvar tudo visível. Estado pendente informa as áreas modificadas.

Prévia local com dados sintéticos: 11 cartões na mesma altura, sem rolagem da
barra na largura de conteúdo desktop de aproximadamente 1.400px; em viewport
390px, sem transbordamento da página. Prompt selecionado inicialmente nas duas
variantes. Modal Editar mantém status, reset e remoção da conexão. Nenhuma
conexão ou configuração real alterada durante esta conferência. ESLint, 73 testes
direcionados e compilação de produção com webpack aprovados.

Publicado na master no commit `23c32d74`. Vercel Production concluída e
`/api/health` retornando `ok` nessa versão em 18/09/2026 às 20:37 BRT. Conferência
visual em produção no painel de Renata Macedo confirmou os 11 indicadores e
Salvar tudo na mesma linha, Prompt inicialmente ativo e ausência da antiga aba
Conexão. Nenhum botão de salvar ou operação de conexão foi acionado.

## Respostas prontas nos agentes existentes — complemento de 18/09/2026

Titular autorizou completar perguntas antigas de todos os painéis com respostas
e notas iniciais, além dos 32 modelos de profissão/empresa já preenchidos.
Inventário no Supabase de produção: 40 registros de agentes; 12 agentes de
atendimento não arquivados em oito organizações, incluindo o interno da plataforma.
Dez receberam 135 alternativas em 45 perguntas às 19h25 BRT; os dois agentes com
rubricas completas foram preservados. Perguntas autorais reconhecidas mantêm
texto, identificadores, obrigatoriedade e limites; roteiros de cinco e oito
perguntas não foram reduzidos. Cadastros sem atividade usam atendimento geral;
não foi inferida profissão a partir do nome da empresa.

Backup privado antes da escrita, atualização condicionada por `updated_at` e
releitura comprovaram todas as dez gravações. Nenhuma mensagem enviada, conexão
alterada ou lead reprocessado. Agentes de tarefas internas sem qualificação,
controladores globais e registros arquivados não foram convertidos em atendimento.

Código complementa perguntas legadas reconhecidas na leitura compartilhada e
preenche o seed do agente comercial interno. Listas existentes (inclusive vazias
por edição explícita) não são substituídas. Cobertura dos 32 perfis verifica também
perguntas extras dos modelos antigos, notas, preservação e idempotência.
Reauditoria após gravação: 12/12 agentes completos, zero perguntas sem opções
nesse conjunto; nova execução não propõe alterações. Passaram 256 testes
direcionados, ESLint e build webpack/TypeScript. A sessão assistida de cliente
recusou corretamente a rota administrativa; a configuração interna foi conferida
por releitura autorizada do banco, sem contornar o controle de acesso.
Commit funcional `f2a66bf5e85d59bcb7596b6ca65cff8379392ccc` confirmado na
master e no health público com status `ok` às 19h28 BRT. Deploy da pipeline:
`7BpNDAqH8vVLzbmD7xyZeA8cfEEK`. Dados e complemento de código publicados.

## Qualificação por respostas — 18/09/2026

Editor compartilhado cliente/admin permite adicionar, editar e excluir perguntas
e respostas com pontos individuais e opção desqualificadora. Identificadores CRM
gerados automaticamente, sem campo técnico editável. Os 32 perfis de atividade
têm quatro perguntas com três respostas cada; padrões antigos reconhecidos são
atualizados na leitura. Configurações autorais e pausas são preservadas.

Runtime usa opções e evidência literal do lead, calcula pontos no servidor e
registra o detalhamento no CRM. Contexto enriquecido não aumenta pontuação.
Máximo convertido para escala 0–100; desqualificação prevalece; obrigatórias
pendentes impedem qualificado/VIP. Histórico só muda na próxima análise.

Navegador local com API simulada validou cliente/admin, desktop/celular,
edição vazia/espaços, adicionar/excluir, pontuação/desqualificação,
salvar/recarregar e estabilidade dos identificadores. Nenhuma conversa real
ou chamada paga foi feita. Build webpack, TypeScript e ESLint aprovados.

Publicação `0de6475864a90826acafdf0380cfbb0e488782ad` confirmada na master e no
health público em 18/09 às 19h10 BRT. Vercel `EjsqsMzsoXtYMqiVMpZt3gnsiyiK`
ficou Ready após 1m04s. Rubrica de oito perguntas aplicada aos dois agentes
explicitamente autorizados, com backup local privado, atualização condicionada
à versão anterior e releitura dos registros: ambos com oito perguntas, 31
alternativas, máximo 110 convertido para 100. Demais metadados preservados.
Painel real conferido após recarga: tabela e pontos persistidos, desqualificador
marcado, sem campo técnico. Acesso administrativo ao painel do cliente não
constitui teste de permissões com sessão própria do cliente.

Detalhes e limites em [qualificação por respostas](qualificacao-respostas-2026-09-18.md).

## Modal publicado após recuperação da Vercel — 18/09/2026

Commit `4f700d20f9532d0063e1c024591aa684b2053e22` confirmado na master remota
e em `https://www.connectyhub.com.br/api/health` às 18h32 BRT, com status `ok`.
Modal real da Luna conferido no domínio de produção: formulário superior em toda
a largura, conexão abaixo em três colunas e diagnóstico recolhido; todos os
controles visíveis sem rolagem no viewport desktop observado. Nenhum dado salvo
ou conexão alterada nessa conferência.

O deploy `EGJXbTRURnuoyVi9kdenuLck5U5n` concluiu o build em 1m56s às 18h27 BRT.
Inicialmente ficou Staged, com atribuição de domínios ignorada. Promoção manual
aceita às 18h28; o domínio levou alguns minutos para passar de `9eef2976` a
`4f700d2`. A tentativa inicial `2gwKaa4orH4vnkfH4RNLGoEDuRGY` ficou cerca de
22 minutos em Initializing antes de ser cancelada. O disparo automático atrasado
`FhAMyEF28WTnJUXeYXkqR1WyjSZT` também foi cancelado. Uma republicação cacheada
`3s9enMe7Kg56GjcRs4mHwKvSqHdj` foi solicitada enquanto a promoção não aparecia
no domínio, e cancelada assim que a versão correta foi confirmada em produção.

Incidente do provedor "Elevated Errors Triggering Deployments", de 17h32 a
18h22 BRT: https://www.vercel-status.com/incidents/bwkmw4hmrgmk. Correção anunciada
às 18h13. A espera ocorreu antes da compilação, sem erro de build do projeto.
Registro local posterior à publicação, sem gerar outro deploy apenas documental.

## Modal de agente em duas faixas — 18/09/2026

Formulário ocupa toda a largura superior; conexão WhatsApp fica abaixo, com
foto/QR, informações e ações em três colunas no desktop. Empresa, nome, setor e
função ficam na mesma linha. Diagnóstico detalhado inicia recolhido; Status,
Reset e Remover compartilham uma linha. Cadastro e edição internos usam a mesma
organização superior/inferior, preservando os handlers e vínculos existentes.

Conferência local no Chrome com respostas sintéticas: editor cliente sem
rolagem em 1366×768 nos modos QR e código, também conferido em 1063×946; em
390×844, campos e ações sem transbordamento horizontal. Editor interno também
conferido. Em telas pequenas ou ao expandir informações/adicionar responsáveis,
a rolagem continua disponível para não cortar conteúdo. ESLint e build webpack
com TypeScript e 108 páginas aprovados. Rota temporária e referências geradas
do ensaio removidas antes do build final. Nenhuma conexão real alterada.

## Modal de agentes, status e upload — complemento de 18/09/2026

Após o pacote `851707e2`, cadastro e edição passaram a abrir um modal no editor
compartilhado do cliente/acesso assistido e dos agentes internos. O cadastro salva
empresa/setor/nome/função antes de liberar a conexão na mesma janela. QR Code,
código por telefone, diagnóstico, status, reset, remoção e migração permanecem
no componente de conexão, agora dentro de Editar. A aba Conexão mostra somente
identidade, número, estado e preferências para leitura.

Qualificação usa quatro sanfonas compactas, empilhadas, com altura/largura iguais
às do Prompt e fechadas ao entrar. Cartões substituem estados internos do cadastro
por Online/Offline/Conectando da instância do próprio agente e organização;
consulta indisponível não é apresentada como Online. A lista consulta o estado
persistido a cada 15 segundos sem substituir rascunhos; a atualização depende
dos registros de conexão/webhooks e não constitui monitoramento externo contínuo.

Arquivos do negócio têm área clicável e de arrastar/soltar, seleção dentro da
área, indicação de envio, validação de formato/tamanho e erros locais. Mantido
o contrato existente: um arquivo por envio, até 12 MB e mesmos formatos aceitos
no servidor. Upload e edição de identidade preservam o rascunho do Prompt.

Evidências: 228 testes direcionados em cinco arquivos e ESLint aprovados.
Playwright com HTTP sintético confirmou cadastro inicial, edição com erro/retry,
ações vinculadas ao agente correto, QR em janela sobreposta, Escape, layout
em 1920/390 px, sanfonas, alteração do status de outro agente, upload por arrastar
e seletor, validação/erro/recuperação e preservação de rascunho. Variantes cliente
e interna sem erros JavaScript. Rotas temporárias de ensaio removidas.
Build `next build --webpack`, TypeScript e geração de 108 páginas aprovados.
Pacote preparado sobre `851707e2` para o envio autorizado à master. Nenhum agente,
conexão, arquivo ou provedor real foi alterado pelos testes; implantação e
pareamento/envio/extração reais ainda não foram conferidos nesta rodada.

## Auditoria dos controles de agentes — pacote para master em 18/09/2026

Auditados os caminhos de Conexão, Prompt, Qualificação e Comportamento no editor
compartilhado de clientes/acesso assistido e agentes internos. Relatório com matriz
de efeito funcional: [auditoria-controles-agente-2026-09-18.md](auditoria-controles-agente-2026-09-18.md).

Corrigidas a remoção de espaços/quebras de linha ao digitar e a restauração de
regras opcionais apagadas; rascunhos numéricos e listas; validação de limites,
perguntas e campos CRM; perda de edições durante salvamento lento; aplicação do
perfil em agentes legados. Sanfonas padronizadas e fechadas ao montar a aba,
inclusive Estilo de conversa, playbook/perguntas CRM, baixa qualificação e próximo
passo. Selecionar voz altera somente a voz, preservando Espelho, rapport e divisão
de mensagens. O runtime respeita a janela da IA mesmo com presença sempre online;
rapport e regras de qualificação receberam instruções explícitas nos prompts.
Figurinhas com URLs externas 404 foram substituídas por cinco arquivos próprios.

Cartões de seleção compactados para 88 px de altura no ensaio local, com Editar,
Testar, Clonar e Excluir na mesma linha. Seleção pelo cartão/Enter/Espaço, sem botão
Abrir. Foto do cadastro com fallback para WhatsApp do mesmo agente/organização,
ou iniciais. Conexão e Prompt mostram o nome cadastrado somente para leitura;
a alteração permanece no formulário Editar e atualiza o contexto após salvar.

Evidências: suíte completa com 3.166 testes em 263 arquivos aprovada antes dos
últimos ajustes de cartões/nome; após esses ajustes, 195 testes direcionados em
três arquivos aprovados, incluindo isolamento das fotos. TypeScript e ESLint sem
erros. Navegador local com HTTP sintético confirmou edição/limpeza, sanfonas,
independência voz/modo/rapport, falha e concorrência de salvamento nos painéis
cliente e interno; cartões e nome também validados em 1440, 390 e 320 px.
Nenhum erro de JavaScript nos ensaios. Build de produção `next build --webpack`
aprovado, com 108 páginas estáticas; o primeiro ensaio apontou apenas referências
geradas em cache às rotas temporárias, removidas antes da execução final aprovada.

Integração sobre a master remota `ac187574`, preservando os 22 commits mais
recentes de cobrança/conta. Os 222 testes direcionados de agentes passaram na
base integrada; build webpack/TypeScript e geração de 108 páginas aprovados. Envio para a master autorizado pelo titular em 18/09/2026. Sem migration ou
alteração direta de agentes reais; implantação em produção ainda não conferida. Os testes
substituem provedores externos e não comprovam envio/recepção, clonagem, extração
de arquivos ou uso pago. Pendente revisar precedência de follow-up quando uma
política de Automações substitui controles do editor interno, além de publicar e
validar as integrações em produção. Não certificar todos os recursos como operacionais.

## Faturamento reutilizável e identificação dos cartões — 18/09/2026

Pacote preparado com sugestões privadas de titular, confirmação explícita de
faturamento, proteção contra edição antiga, atualização imediata de cartões,
bandeira/final/validade e manutenção de cartões de contrato vencido sem reativação.
Betel auditada: dois cartões preservados e faturamento vazio; checkout anterior
contém dados seguros recuperáveis como sugestão, diferentes de uma recuperação
da submissão descartada na última troca. 106 testes e lint passaram; backup e
ensaio da migration 0157 concluídos com registros financeiros inalterados.
Migration 0157 aplicada às 10:32 BRT. Dados do checkout anterior da Betel foram
recuperados como sugestão privada para revisão; endereço não confirmado e hashes
financeiros preservados. Build final passou. Publicado `85efbba8` pela master;
Vercel success e health com SHA exato. Conferência real da Betel mostrou dados
recuperados para revisão e dois cartões, com apenas um padrão. Endereço continua
não confirmado; nenhuma cobrança ou alteração de cartão real foi executada.
[Comportamento, evidências e pendência de Pagar agora](faturamento-cartoes-2026-09-18.md).

## Reverificação da habilitação Pix no Asaas — 18/09/2026, 01:09 BRT

Consultas diretas, somente leitura, mantêm conta PJ e aprovação comercial,
documental e geral. A autorização criada em 17/09 às 21:49 e seu webhook
CREATED comprovam capacidade de criação nessa ocasião; GET atual retorna
CANCELLED pelo cancelamento anterior, sem pagamentos vinculados no provedor.
Não foi obtido um campo explícito de elegibilidade atual e o ciclo financeiro
completo continua não validado. Nenhuma nova autorização/cobrança foi criada.
O menu Pix Automático do painel consultado trata do papel de pagador, sem
comprovar a habilitação de recebedor. [Evidências e limites](plano-vencido-cancelamento-pix-2026-09-17.md).

## Minha Conta para planos vencidos — 18/09/2026

Correção do menu, proxy e bloqueio visual publicada: Minha Conta
e faturas passam a integrar a recuperação; APIs de conta, segurança e faturamento
mantêm autenticação e escopo. Métodos listam contratos `past_due`. Caso Andre
confirmado por leitura: owner não admin, Scale vencido e acesso pago negado.
Nove testes de ativo/vencido, ESLint e build passaram. Publicado `6b02d2e7`,
Vercel success e health com SHA exato, conferidos às 10:20 BRT.
Complemento `a71d5c41` corrige a validação UUID que fazia faturas válidas retornarem
404; quatro testes adicionais, lint e build passaram. Vercel success e health
`ok` com SHA exato. Sessão real do Andre confirmou Minha Conta pelo menu restrito,
redirecionamento de agentes para regularização e abertura da fatura com pagamentos.
Nenhuma cobrança ou liberação de recurso pago foi executada nessa conferência.
[Causa, alcance e evidências](recuperacao-minha-conta-2026-09-18.md).

## Verificação Asaas e simplificação do faturamento — 18/09/2026

Leitura em produção às 00:20 BRT confirmou conta Asaas PJ e aprovação geral,
comercial e documental. A autorização aceita em 17/09 às 21:49, com webhook
CREATED, comprova capacidade real de criação de Pix Automático; GET atual mantém
CANCELLED, conforme cancelamento anterior autorizado, sem pagamentos/créditos.
Não foi criado outro QR. Isso não comprova ativação bancária/recorrência nem
elegibilidade futura. Renovação permanece bloqueada pela regra da ConnectyHub.

Auditoria e recomendação prioritária de encerramento/reativação sem exclusão de
organização, saldo e histórico, com matriz dos bloqueios Pix, no
[plano de cancelamento e Pix](plano-vencido-cancelamento-pix-2026-09-17.md).
Não existe UI/serviço transacional pronto para cancelar plano ativo/vencido.
Nenhuma mudança de status ou cancelamento real foi executado nesta rodada.

Interface: removido “Precisa de mais créditos?” da renovação, preservando os
adicionais reais na contratação inicial. Removido o card redundante de Pix
Automático da página principal de Métodos de pagamento; motivo preservado no
modal de troca. Sem CTA novo de suporte/migração/cancelamento nessa seção,
conforme direção final do titular. Substitui a orientação anterior de recargas
separadas dentro do checkout de renovação.

CEP: sem botão permanente de busca. Consulta automática após oito dígitos,
estados acessíveis junto ao campo e “Tentar novamente” apenas em falha.
Enter/blur antecipam a consulta; guardas evitam duplicação com o debounce.
Campos editados manualmente e respostas de CEP antigo continuam protegidos.
QA local em 1280×900 e 390×844: renovação sem oferta de créditos; contratação
inicial mantém adicionais; métodos sem card Pix redundante; modal de troca com
motivo preservado. CEP automático, Enter/blur sem duplicação, erro/repetição,
não encontrado, preservação de rua editada e salvamento simulado conferidos.
Sem overflow horizontal ou POST financeiro. ESLint e 32 testes existentes
passaram. Build webpack/TypeScript concluído.

**Publicado e confirmado às 00:36 BRT:**
`a9cdb73036b2ab3d8f6130cfdfb7edb45940098b`, master oficial, Vercel success no
projeto existente e health `ok` com o SHA exato. A inspeção visual/de interação
foi local com APIs simuladas; nenhum dado real de faturamento foi submetido.

## Endereço obrigatório aberto, CEP automático e regra de vencimento — 17/09/2026

Ajuste solicitado após o redesign: endereço ainda não confirmado começa aberto,
sem opção de recolher a etapa obrigatória. Endereço válido salvo aparece como
resumo editável. Erro ao carregar permite preenchimento manual, com aviso visível.
Salvar endereço e continuar libera a etapa explícita “Confirme o pagamento”;
não submete pagamento. Essa regra substitui o recolhimento inicial descrito abaixo.

CEP com oito dígitos dispara busca automática após 400 ms. Uma consulta automática
por CEP, botão manual preservado, estados de busca/erro, campos editáveis. CEP
antigo e componente desmontado invalidam resposta; campos alterados manualmente
não são sobrescritos, sem impedir o preenchimento dos demais campos.
Build webpack/TypeScript/108 páginas, ESLint e 12 testes de endereço/rotas aprovados.
QA local desktop/mobile: vazio aberto, salvo compacto, erro aberto, máscara,
busca automática, não encontrado, alternativa manual, preservação da rua digitada,
salvar e mostrar confirmação. Sem overflow e zero POST financeiro na prévia.

Auditoria somente de leitura: contrato recorrente vencido permanece `past_due`,
sem prazo automático de cancelamento. Política real sem carência/suspensão extra;
sweep a cada cinco minutos. Esperar não converte renewal em initial/Pix Automático.
Não há RPC pronta para migração completa de contrato vencido; há peças para
retirar cobranças, mas faltam transação, idempotência e conciliação entre contratos.
[Regra verificada, mensagens e escopo da jornada guiada](plano-vencido-cancelamento-pix-2026-09-17.md).
Nenhum contrato, cobrança, QR, mandato ou política de vencimento foi alterado.

**Publicação confirmada às 23:26 BRT:** `6044c2da41c9187aa13749e944666aa4b29de316`,
Vercel success no projeto oficial e health ok com o SHA exato. Endereço aberto e
CEP automático publicados pela master. QA de interação foi local com dados
simulados; nenhuma informação real de faturamento foi submetida nesta rodada.


## Checkout compacto e motivo da restrição Pix — 17/09/2026, 23:05 BRT

SELECT direcionado confirmou que o checkout mostrado no feedback é **renewal**,
assinatura **past_due**, pagamento **pending**, sem cobrança externa, assinatura
externa ou mandato Pix vinculado. Não está preso ao QR cancelado de outro checkout.
A restrição é financeira existente: API/RPC de Pix Automático aceitam apenas
contratação inicial; aprovação da conta recebedora não torna toda renovação elegível.

Redesign compacto: cards de métodos em uma linha, badges Automático/Manual,
seleção azul, resumo colorido, adicionais verdes antes do endereço. Endereço fica
recolhido até preencher/editar; salvar e continuar não cobra. Detalhes do plano
permanecem recolhidos. API agora retorna motivo específico para renovação, troca,
assinatura existente, contratação encerrada, compra avulsa ou campanha variável,
preservando o predicado de elegibilidade. Nas contratações elegíveis, escolha do
método independe de endereço/consentimento; esses continuam exigidos para pagar.

Catálogo real ativo/selecionado: Resposta Rápida 5.000 cr/R$47, Venda Mais
12.000 cr/R$97, Alta Performance 30.000 cr/R$197, Escala Total 75.000 cr/R$397.
UI usa os produtos carregados do catálogo, sem novos produtos nem preços fixados.
Total/seleção só mudam após confirmação do carrinho; falha preserva seleção anterior,
e cliques concorrentes/pagamento em andamento bloqueiam edição de adicionais.

Renovação mantém valor congelado pela RPC `BILLING_RENEWAL_TERMS_FIXED`; oferece
recargas separadas, com orientação para regularizar primeiro. Pendência explícita:
renovação + créditos avulsos no mesmo pagamento exige regra transacional com itens,
ledger, recibo, idempotência e auditoria separados, preservando preço dos próximos
ciclos. Não há suporte seguro existente liberado por esta alteração.

QA local do componente real com APIs simuladas em 1280×900 e 390×844: seleção
dos três métodos, endereço/CEP/salvar, consentimento Pix, total R$497→R$544 com
pacote R$47 e falha de carrinho preservando total. Renovação mostra motivo correto;
CANCELLED continua sem novo QR. Sem overflow horizontal, zero POST financeiro
na simulação. 61 testes dirigidos e ESLint aprovados. Nenhuma alteração financeira,
migration, endereço real, novo QR, mandato ou cobrança. Build webpack/TypeScript/108 páginas concluído às 23:07 BRT.

**Publicado às 23:09 BRT:** `2e147555ae6f44504e70b3af8d795cd1fe6f8e86`, master
oficial, Vercel success no projeto existente e health ok com o SHA exato. A aba
separada para QA publicada redirecionou ao Admin OS: acesso assistido ao cliente
não estava ativo. Sessão do titular preservada; não alegar inspeção visual real
desse release. QA visual/interação acima foi local, com APIs simuladas.


## Checkout, faturamento e lead comercial — 17/09/2026

Cancelamento explicitamente autorizado pelo titular, concluído às **22:06 BRT**:
a única autorização do QR mostrado foi revalidada CREATED, sem pagamentos nem
instruções futuras. Um DELETE Asaas retornou 200; GET confirmou CANCELLED. RPC
oficial sincronizou CANCELLED e limpou o QR local. Zero pagamentos/instruções
após, assinatura pending, zero créditos e nenhuma ativação. Audit log
`billing.pix_automatic.cancelled_by_explicit_owner_request` persistido. Sem novo
QR, cartão, estorno ou exclusão de histórico. A trava do checkout encerrado foi
preservada; cancelamento não autoriza gerar outra cobrança.

Redesign preparado: pagamento ocupa a coluna ampla e resumo fica compacto à
direita; no celular o resumo precede a escolha. Cards separados para Cartão,
Pix Automático e Pix comum; descrição curta e detalhes recolhíveis. Conteúdo
somente do método selecionado. Endereço completo em etapa própria, com busca
por CEP e preenchimento manual, salvo para Minha Conta > Faturamento. Cadastro
inicial universal continua sem endereço obrigatório. CEP/número usados no
cartão vêm do endereço validado; preços, consentimentos e conciliação mantidos.

O dono do relacionamento define o CRM: contratação da plataforma enriquece o
lead comercial da **ConnectyHub**, usando `platform_customer_journey` e o vínculo
existente por telefone verificado, não `lead_id` de uma organização contratante.
Eventos de endereço/método entram na jornada; pagamentos e assinatura já usam
essa trilha. Arquivo recebe dados selecionados, documento mascarado e histórico;
fatos anteriores não são sobrescritos. Sem vínculo/telefone verificado, mantém
fila e nota operacional. Nenhuma associação por nome ou e-mail aproximado.

Migration 0155 aditiva preparada com tabela privada de faturamento, RLS e acesso
apenas por rotas autenticadas owner/admin; backup privado verificado das funções
afetadas, 1.328 leads, 231 eventos e sete vínculos. Ensaio transacional com rollback
aprovado. Aplicação/publicação ainda devem ser confirmadas abaixo. QA local
1280×900 e 390×844, busca CEP/salvar simulados, estado indisponível e cancelado;
66 testes dirigidos aprovados, incluindo execução da rotina real de arquivamento
em PostgreSQL local, conflitos e isolamento. Não é pagamento real validado.

[Decisões e limites desta rodada](checkout-faturamento-lead-2026-09-17.md).

**Aplicação confirmada às 22:36 BRT:** migration 0155 registrada, RLS e grants
conferidos; 13 assinaturas, 17 pagamentos, 1.328 leads e 231 eventos da jornada
preservados. Build webpack/TypeScript/108 páginas e ESLint aprovados. Nenhum
endereço real foi salvo nem worker de avisos forçado. Publicação via master
autorizada pelo titular; confirmação do deploy fica no registro posterior.

**Publicação confirmada às 22:39 BRT:** `1e06d28652a4567c0349108bae5ba93bdb170eb2`,
Vercel success no projeto oficial, health ok com esse SHA. Checkout real conferido
em aba separada: cards novos, endereço completo vazio, pagamento amplo/resumo
compacto; desktop 1280 e celular 390 sem overflow. Nenhum endereço, método ou
pagamento submetido na inspeção. A elegibilidade específica do checkout aberto
permanece restrita a primeira contratação fixa, sem alterar a conta recebedora.

Complemento 0156 aplicado às 22:41 após backup/ensaio: endereço de faturamento
fica em campo próprio no arquivo comercial, separado de entrega; nenhum fato
existente alterado pela migration. Ficha mostra o endereço completo e documento
mascarado. Testes SQL, lint e novo build aprovados; código segue pela mesma master.

## Pix real pendente e separação de métodos — 17/09/2026

Após o titular mostrar QR gerado no checkout existente, auditoria estritamente
de leitura confirmou **uma autorização real de produção CREATED**, criada às
21:49 BRT: primeiro pagamento R$ 694, recorrência MONTHLY R$ 497 com startDate
17/10/2026, modo SUBSCRIPTION e sem data final. QR com expiração retornada pelo
Asaas `2026-09-17 22:49:06`. Webhook AUTHORIZATION_CREATED recebido e processado
às 21:49:10–11. Às 21:51, assinatura local pending, zero créditos liberados, efeitos
iniciais não concluídos; Asaas sem pagamentos para o cliente e sem assinatura
recorrente externa ainda. Uma autorização viva, sem duplicidade observada.
Nenhum ID, QR ou dado bancário incluído neste registro. A criação ocorreu após a
inspeção sem consentimento anterior; esta auditoria não criou, cancelou ou estornou.
Pagar e autorizar esse QR é operação real, não teste simulado. Estado sujeito a
mudança pelo titular/webhooks; reler antes de decidir encerramento. Não regenerar.

Pix comum preservado: cria cobrança pontual, ativa/renova o período do contrato
interno quando pago, mas não cria autorização Pix Automático nem débito mensal
autorizado. A régua lê current_period_end/next_billing_at, prepara/reutiliza
checkout renewal e solicita pagamento pelo painel. Worker Inngest está conectado
a processPaidBillingLifecycleNotifications a cada cinco minutos; nenhuma execução
foi forçada nesta auditoria. Configuração real lida às 21:52: avisos WhatsApp
ligados, início três dias antes, lembretes diários. Desde 01/09 há 12 registros
paid_plan_renewal_reminder sent com método pix, além de um due_today e três expired.
Status sent no banco não comprova entrega final no WhatsApp. Preferências de
opt-out e desativação global são respeitadas; a UI não promete envio incondicional.

Checkout recorrente Asaas agora separa **Pagamento automático** (Cartão e Pix
Automático) de **Pagamento manual** (Pix comum), com aviso de pagamento somente
deste ciclo e ausência de renovação automática. Não altera POST, valores, estados,
consentimentos, agendamento ou régua. QA local do componente real com APIs
simuladas: desktop 1280×900 e celular 390×844 sem overflow horizontal; opção
manual independente, fallback disponível quando Pix Automático está indisponível,
e ambos Cartão/Pix comum bloqueados quando existe autorização Pix em andamento.
Rota temporária removida antes da publicação pela master/GitHub/Vercel.

## Pix confirmado no checkout e oferta no painel Asaas — 17/09/2026, 21:34 BRT

Nova evidência supera a dúvida do menu Pix do pagador: no formulário Asaas
**Criar cobrança → Assinatura → Boleto Bancário / Pix**, apareceu “Seu cliente
pode autorizar o Pix Automático para os próximos pagamentos.” Conforme critério
informado pelo atendimento ao titular, a conta oferece o recurso. Não é botão
separado, mas descrição da opção Boleto/Pix. Valor/data/cliente em branco;
formulário fechado sem avançar. Criação pela API e pagamento seguem não testados.

Checkout inicial real já existente inspecionado em produção, com acesso
administrativo assistido: Pix Automático habilitado e selecionável, consentimento
desmarcado e Gerar Pix Automático desabilitado. Nenhum QR, mandato ou cobrança
criado. Commit funcional `68a4356f63dad0f53fedeb8b891b0fe7303f6ff8`, Vercel success
e health 200 com esse SHA. Textos distinguem novas contratações da troca ativa;
flag ligada, nove eventos webhook e layout responsivo preservados.

[Roteiro do teste controlado](pix-automatico-teste-controlado-2026-09-17.md):
propõe organização exclusiva do titular e plano Start R$ 97 inicial/mensal, sem
adicionais. Organização não criada e teste financeiro não autorizado/executado.
O checkout de cliente usado para leitura não é alvo de teste financeiro.

Texto do checkout inicial esclarece, antes de gerar e também no estado CREATED,
que QR ou Pix Copia e Cola devem ser usados no app do banco para confirmar o
primeiro pagamento e a autorização recorrente. Não promete abrir/redirecionar ao
app bancário. Próximos ciclos dependem da autorização ativa. A checagem desse
texto não gera QR nem mandato real.

## Pix: painel Asaas e distinção entre contratação/troca — 17/09/2026, 21:22 BRT

Nova leitura API confirmou aprovação PJ geral/comercial/documental, cadastro
válido, `bankAccountInfo=PENDING`, zero autorizações e webhook autenticado com os
nove eventos Pix. Health serve `4888aba97b5a0809ddbb289d102a4add5982128d` nesta
consulta. Flag de produção segue ligada conforme configuração registrada abaixo.

Painel Asaas inspecionado: área Pix Automático oferece autorização de débitos,
pagamentos agendados e histórico do **pagador**, sem status de elegibilidade
recebedora ou etapa de ativação do recebimento. Minha Conta mostra as aprovações;
chave de produção Habilitada (sem revelar segredo); webhook ConnectyHub - Billing
Ativado e zero eventos penalizados. Isso não comprova permissão para criar mandato.

Elegibilidade explícita como recebedor continua pendente. O caminho oficial para
liberação é gerente de contas via WhatsApp **0800 009 0037**, conforme
[canais Asaas](https://docs.asaas.com/docs/entre-em-contato), ou chat da conta para
encaminhamento. Solicitar status ELIGIBLE/INELIGIBLE e motivos, situação/idade do
CNPJ, restrições Pix e efeito de `bankAccountInfo=PENDING` para
`/v3/pix/automatic/authorizations`, Jornada 3, `paymentCreationMode=SUBSCRIPTION`.
Nenhuma mensagem externa ou operação financeira enviada.

Ajuste textual desta rodada distingue novas contratações elegíveis da troca de
plano ativo, cuja jornada sem cobrança segue dependente de confirmação Asaas.
Checkout inicial mantém flag/critérios reais e informa validação pelo provedor
antes do consentimento/criação. Layout desktop sem rolagem interna preservado.
ESLint e seis testes de disponibilidade aprovados. O fluxo deste ajuste textual
é publicação pela master/GitHub/Vercel existente; não exige migration ou mudança
de configuração. O SHA efetivamente servido deve ser conferido no health.

## Modal responsivo e habilitação do checkout Pix — 17/09/2026

Nova verificação Asaas às 20:38 BRT: conta `JURIDICA`/`LIMITED`, situação geral,
comercial e documentação `APPROVED`; cadastro comercial não expirado (03/09/2027).
`bankAccountInfo=PENDING` permanece como pendência observada, sem prova de bloqueio
específico para Pix. GET de autorizações retorna 200 e zero registros. Essas
leituras e a aceitação dos nove eventos no webhook não comprovam a elegibilidade
específica como recebedor. Não foi encontrada consulta pública que a retorne;
a data de abertura do CNPJ tampouco foi retornada. Não declarar pagamento validado.

Após instrução do titular para ativar o checkout inicial e investigar a conta,
`ASAAS_PIX_AUTOMATIC_ENABLED=true` foi salva como Config somente em Production
no projeto Vercel existente. A UI confirmou sucesso; deploy GitHub/master
`16ca0e4b5125608d9dab1cfd14d3c226f56301c5` concluído, status Vercel success e health
200 com o mesmo SHA. Handler real, schema 0153/0154 e nove eventos
Pix já estão publicados/configurados. Criação continua sujeita à validação Asaas
e consentimento do titular; nenhum mandato, cobrança ou tokenização foi executado.
Troca para Pix em assinatura ativa continua indisponível porque a Jornada 3
exige primeiro pagamento, incompatível com a troca sem cobrança solicitada.

Modal de cartão ajustado para duas colunas no desktop e tela cheia no celular,
com ações fixas no rodapé. QA local no componente real: 1366×768 e 1280×720 sem
rolagem interna, inclusive 1280×720 com erros (altura 668 px); 390×844 sem overflow
horizontal, campos/consentimento alcançáveis e rodapé visível. Máscaras e erros
conferidos com dados fictícios e API local simulada. Rota temporária removida;
ESLint, TypeScript e build de produção Next/webpack (108 páginas) aprovados.
Inspeção em produção aprovada: desktop 1280×720 com diálogo 1024×608 sem rolagem
interna; celular 390×844 em tela cheia, sem overflow horizontal e rodapé em 844 px.
Formulário aberto vazio e fechado sem envio em sessão administrativa assistida;
vencimento 14/10 preservado. Conta observada tem plano ativo, portanto não houve
teste de primeira contratação em produção. Disponibilização configurada não
equivale a mandato aceito ou pagamento liquidado pelo Asaas.

## Pagamentos publicados pela master — 17/09/2026, 20:13 BRT

Push na master de `connectyhub02-sys/novaconnectyhub` concluído no commit
`a366a966a727a4a122a9810eaa0d450884d14b78`. Deploy automático GitHub/Vercel
`CbKEQomUL71xMyLUnmQVyGk7DKKu`, no projeto existente Nova Connectyhub /
novaconnectyhub, concluído com sucesso. Health HTTP 200 confirmou o SHA servido.
Nenhum deploy manual, novo projeto ou alteração de DNS.

Migrations 0153/0154 aplicadas após backup e ensaio (evidências abaixo). Webhook
Asaas atualizado às 20:13:45: nove eventos Pix adicionados aos 34 existentes;
todos os anteriores e demais campos preservados/verificados. Minha Conta abriu
o novo diálogo de troca em produção, manteve o cartão/vencimento e o bloqueio
explicado para troca a Pix. Inspeção em sessão administrativa assistida, formulário
vazio e fechado sem envio. Rotas Pix/cartão e Inngest retornaram 401 sem autenticação.

Nenhuma operação financeira real. Listagem Asaas às 20:14:50: HTTP 200, zero
autorizações. **Flag Pix não habilitada**: falta comprovar elegibilidade da conta
Asaas para criação como recebedor; a tela de autorizações do pagador não comprova
isso. Após confirmação, configurar `ASAAS_PIX_AUTOMATIC_ENABLED=true` no projeto
existente e publicar pela pipeline GitHub. Teste real depende de autorização
específica do titular. [Relatório e roteiro](metodos-pagamento-pix-automatico-2026-09-17.md).

## Regra permanente de publicação — confirmada pelo titular em 17/09/2026

Releases da ConnectyHub vão para `connectyhub02-sys/novaconnectyhub`, branch
`master`. O push aciona a Vercel existente conectada a essa branch. Não usar
Pilger Landing Page, não publicar manualmente em outro projeto, não criar projeto
Vercel novo nem alterar DNS. Branch paralela serve para trabalho, não como destino
final de produção. A falta de acesso da CLI à Vercel não impede por si só o caminho
GitHub autorizado; verificar permissão de push e o resultado da pipeline correta.

Integração do pacote realizada sobre `origin/master` em `1ebea38d`. O banco foi
relido às 20:06 BRT pelo Studio HTTPS da ConnectyHub: migrations 0150/0151 de
infraestrutura e 0152 de cartões já aplicadas, um cartão ativo e nenhuma tabela
nova deste pacote. Por isso os SQLs de troca auditada e Pix foram renumerados para
0153/0154, preservando as migrations existentes. O formulário de troca integra o
bloco Métodos de pagamento já publicado e usa o mesmo cofre/seleção de padrão.

Às 20:10 BRT, migrations **0153 e 0154 aplicadas** em transação pelo Studio HTTPS
da ConnectyHub, com histórico, auditoria e recarga do schema PostgREST. Antes,
backup privado dos registros afetados, três funções e histórico (535.081 bytes;
SHA-256 `2ec4e891838c34e7cf7a596e08f29d195e6cc459109547da27a31745818b9ba0`),
verificado por releitura, e ensaio com rollback. Snapshot direcionado, não backup
integral do servidor. Contratos antes/depois mantiveram fingerprint
`a2b020a9d628b75537f6a03440b235a9`; um cartão ativo permaneceu. RLS e restrições
de execução das RPCs conferidas, sem operação financeira real. SQL 0153 SHA-256
`1f19ba425f42bd5aec2f0077d8af97c1a61529b2095218e1115ffdd6f9b2527e`; SQL 0154
`2a32d1beb614d00e98ef13695f4160377f6a1403b3b1067b0d671c67964b5af3`.

Integração validada: 116 testes em dez arquivos mais um cenário novo de
compatibilidade com a seleção de padrão 0152 (117 distintos nesta rodada),
ESLint, TypeScript e build Next/webpack aprovados. Push/deploy e atualização do
webhook conferidos na entrada acima; flag Pix não habilitada. Elegibilidade Asaas para
criação segue sem comprovação, portanto não inferir ativação a partir de GET 200.

## Publicação do pacote de pagamentos — bloqueada em 17/09/2026, 20:00 BRT

Titular autorizou migrations 0150/0151, configuração do webhook e publicação em
lote, com parada expressa se persistisse o acesso Vercel incorreto. Revalidação:
`vercel whoami` retorna `pilgerlandingpage`; a consulta autenticada ao projeto
`prj_SVsJoIWfofx7KRpRL7bDJsL5Q8W3`, equipe `team_F30ubMSe0tNWndpvkO9dSCDA`,
retorna `404 — Project not found`. `vercel teams list` lista somente
`pilger-landing-pages-projects` (Guilherme Pilger AI), sem a equipe esperada.

Interrompido antes das mutações, conforme essa condição: nenhuma migration aplicada
nesta tentativa, nenhum webhook alterado, nenhum deploy e nenhuma flag habilitada.
Nenhuma operação financeira real. O schema e o webhook não foram relidos nesta
rodada; seu último estado observado consta abaixo e no relatório do pacote.

Pacote funcional preservado no commit `93788513`, branch
`codex/metodos-pagamento-pix-automatico`. Retomada: autenticar a CLI com acesso ao
projeto/equipe acima, ou operador já autorizado publicar o mesmo pacote nesse
projeto. Não criar projeto alternativo nem alterar DNS. Após liberar acesso,
conferir histórico remoto/migrations, backup, aplicar 0150/0151, publicar handlers
com criação Pix desabilitada, acrescentar os nove eventos ao webhook existente e
conferir conta antes da flag. Validar health, checkout e Minha Conta; o teste com
mandato/pagamento real permanece sujeito à autorização específica do titular.

## Pacote cartão + Pix Automático — implementação local, 17/09/2026

Após nova instrução do titular para continuar, o checkout inicial recebeu Pix
Automático funcional em código, com consentimento, QR integrado Asaas, mandato
persistido, confirmação remota ACTIVE + pagamento, auditoria, webhook idempotente
e conciliação Inngest. Renovações usam modo SUBSCRIPTION do Asaas, sem duplicar
worker de cartão. Migration 0151 nova, ainda não aplicada. Troca em plano ativo
continua bloqueada com causa documentada (primeiro pagamento obrigatório);
cartão implementado anteriormente permanece no mesmo pacote.

Criação em produção depende de `ASAAS_PIX_AUTOMATIC_ENABLED=true` após conferir
schema/handler/eventos/conta. Webhook local preparado para nove eventos Pix;
configuração real ainda sem esses eventos. Nenhum mandato/cobrança real criado.
Validados 210 cenários distintos, ESLint, TypeScript, build de produção e navegador.
Pacote na branch `codex/metodos-pagamento-pix-automatico`; detalhes e limites no
[relatório do pacote](metodos-pagamento-pix-automatico-2026-09-17.md).

Publicação autorizada, mas **bloqueada em 17/09**: CLI autenticada como
`pilgerlandingpage`, projeto Vercel ConnectyHub na equipe configurada retorna 404.
Sem deploy isolado do cartão, sem migrations aplicadas, sem alteração externa de
webhook. Alternativa segura: operador com acesso à equipe publicar o mesmo pacote
no projeto correto. Não contornar acesso criando outro projeto/DNS.

## Pacote de métodos de pagamento — bloqueio Asaas confirmado, 17/09/2026 19:10 BRT

Registro histórico, superado pela implementação local descrita acima. A ausência
dos eventos Pix no webhook externo permanece pendente; a parada de implementação
descrita nesta seção foi revogada pela instrução posterior do titular.

Titular determinou não publicar cartão isoladamente; autorizou publicação do pacote
completo após implementação/validação, com parada se faltar dependência Asaas.
Consulta autenticada **somente GET** `/v3/webhooks` em produção às 19:10:33 BRT
confirmou um webhook ConnectyHub em `/api/webhooks/asaas/platform-billing`, ativo,
fila não interrompida e `hasAuthToken=true`. Eventos PAYMENT estão cadastrados,
mas a lista contém **zero eventos PIX_AUTOMATIC_***. Nenhum webhook foi alterado.
Isso comprova ausência de cobertura de confirmação/encerramento de autorização;
não é prova de inelegibilidade da conta para criar Pix Automático.

Parada conforme instrução atual. Integração funcional Pix Automático permanece
pendente; não foi criada migration de mandatos, nenhum plano foi migrado e nenhum
deploy realizado. Cartão e bloqueios visuais/API continuam apenas locais, com os
100 testes e build já verificados. Primeira contratação pode usar Jornada 3 e
`paymentCreationMode=SUBSCRIPTION`; precisa de implementação e webhook habilitado.
Troca sem pagamento inicial está bloqueada pelo contrato público documentado do
Asaas (`immediateQrCode` obrigatório). Não gerar cobrança simbólica/antecipada.

Próximo passo: resolver com Asaas uma jornada sem pagamento inicial para troca;
completar armazenamento, conciliação ACTIVE+pagamento, eventos e testes locais;
configurar os eventos no webhook existente quando liberado esse passo; só então
publicar conjuntamente migrations/app e executar teste manual especificamente
autorizado. Acesso Vercel continua um bloqueio histórico de 16/09, não revalidado
nesta rodada. [Evidência, contrato e plano](troca-cartao-assinatura-2026-09-16.md).

## Métodos de pagamento e Pix Automático — auditoria local, 17/09/2026

Troca de cartão recebeu máscaras numéricas, bandeira detectada, bandeiras aceitas,
validação por campo e no servidor (validade, CVV por bandeira, CPF/CNPJ com dígitos
verificadores, telefone e CEP). Teste com migration real em PostgreSQL e worker real
de renovação confirma seleção do novo token ativo na janela futura; provedor
simulado. Plano, ciclo, valor e vencimento preservados; falhas mantêm cartão anterior.
100 testes em oito arquivos, TypeScript, ESLint e navegador desktop/celular passaram.
Build Next/webpack de produção concluído com TypeScript e 108 páginas.

Pix comum está identificado como pagamento manual. Pix Automático aparece
desabilitado com motivo no checkout Asaas de plano e em Minha Conta. API rejeita
essa modalidade sem criar autorização/cobrança ou converter silenciosamente em
Pix comum. **Integração Pix Automático completa não implementada**: persistência
de mandato, confirmação ACTIVE/primeiro pagamento, webhook idempotente e agenda
própria de instruções ainda pendentes. Não ativar assinatura recorrente apenas
por emissão/leitura de QR Code.

Consulta autenticada somente GET em produção, 17/09 às 18:39 BRT, a
`/pix/automatic/authorizations?limit=1`: HTTP 200, zero autorizações. Comprova acesso
à listagem, não elegibilidade de criação. API pública Asaas documenta Jornada 3
com primeiro pagamento obrigatório. Não foi comprovado fluxo de autorização sem
pagamento inicial para troca de método de plano ativo. Não foram criados mandato,
webhook, cobrança ou alteração financeira real.

Nenhuma publicação desta entrega. Última verificação de infraestrutura em 16/09:
migration 0150 ausente e CLI Vercel sem acesso ao projeto/equipe configurados.
O bloqueio não foi revalidado nesta rodada; não afirmar estado atual externo com
base apenas neste registro. [Evidências e pendências](troca-cartao-assinatura-2026-09-16.md).

## Troca global de cartão da assinatura — entrega local, 16/09/2026

Minha conta → Assinaturas recebe Alterar método de pagamento para owner/admin.
O fluxo tokeniza sem cobrar e substitui atomicamente o cartão ativo de renovações
Asaas gerenciadas pela ConnectyHub, preservando contrato/ciclo/valores e referências
das recargas já autorizadas. Registra executor, organização, assinatura, horário e
resultado sem PAN/CVV/token. Bloqueia acesso cruzado, plano inativo, ausência de
renovação automática, integrações legadas e pagamentos em conferência.

84 testes dirigidos (incluindo 20 SQL), TypeScript e ESLint aprovados. Prévia local
desktop/celular conferida com API simulada, incluindo erro, sucesso e limpeza dos
campos. Build Next/webpack com TypeScript e 108 páginas aprovado. Migration nova
`0150_subscription_card_replacement.sql` ainda não aplicada. Sem cobrança real,
tokenização real, push, deploy ou alteração de produção.

Leitura somente às 17:17 BRT: Betel Leiloes tem plano Asaas active/recurring,
sem acordo externo, um cartão ativo e nenhuma tentativa em andamento; período
até 14/10/2026, 10:33 BRT. Credencial Asaas cadastrada no banco. Estado compatível,
mas aceitação do novo cartão e habilitação atual de tokenização não comprovadas.
Pronto para homologação isolada; validação real depende de migration/publicação
e troca manual pelo titular, sem recriar contrato nem cobrar para testar.
[Implementação, limites e roteiro Betel](troca-cartao-assinatura-2026-09-16.md).

Publicação autorizada pelo titular em 16/09, mas interrompida antes de qualquer
mutação por bloqueio de acesso à Vercel. SSH confirmou `vmi3571281`, container
`supabase-db`, diretório `/opt/connectyhub/supabase`: alvo é ConnectyHub, separado
dos containers Betel presentes na mesma VPS. Histórico até 0149; migration 0150,
tabela/RPCs novos e coluna `last_four` ausentes. A CLI Vercel autenticada nesta
sessão só lista outra equipe; consulta do projeto `novaconnectyhub` na equipe
configurada retorna 404. Precisa autenticar a Vercel na equipe ConnectyHub para
retomar. Nenhum backup novo, SQL de alteração, commit, push ou deploy executado
nesta tentativa; ambiente publicado ainda não habilitado para a troca.
## Métodos de pagamento em Minha Conta — 16/09/2026

Implementado bloco visível em /dashboard/minha-conta, logo abaixo dos cards da conta:
cartões cadastrados, Padrão, Adicionar novo, Alterar cartão da próxima renovação e
Tornar padrão. Consentimento explícito e informação de que salvar não cobra agora.
A API aceita apenas titular/admin da organização autenticada, exige origem própria,
limita payload/tentativas e nunca recebe organização autorizadora do navegador.

Asaas: tokenização sem cobrança, reutilizando o customer do cartão ativo. Token AES-GCM
no cofre; PAN/CVV não persistidos, não auditados nem retornados. Bandeira/final/validade
somente para novos cadastros; o cartão legado permanece identificado como cadastrado
quando não possui metadados parciais. Acordos externos/compra avulsa/contrato não vigente
retornam bloqueio específico, sem criar checkout duplicado. Asaas 401/403 informa que
é preciso habilitar tokenização na conta da plataforma e mantém o cartão atual.

Migration 0152 aplicada em transação no banco da ConnectyHub, com histórico e infra_audit.
SHA-256 LF: 2e2621079525a4849f372d18d817daa18032ebc0664f5391678c641c44885df8.
Troca e recibo/auditoria atômicos, locks de organização/assinatura, revisão do cartão
padrão e período, idempotência por requestId. Pagamento em processamento/incerto bloqueia
a troca. Recarga já vinculada ao cartão anterior acompanha o novo padrão, preservando
enabled, consentimento e limites; não ativa recarga nova. Nenhuma fatura/job é criada.

Verificação de produção antes/depois da migration: fingerprint de status/plano/ciclo/
vencimento de todas as assinaturas permaneceu a2b020a9d628b75537f6a03440b235a9;
um cartão continuou ativo; authenticated sem EXECUTE na RPC. Leitura real pelo novo
código: Betel com um cartão padrão, elegibilidade sem bloqueio, vencimento 14/10/2026
preservado e nenhum campo token/customer_id/criptografia retornado. Não houve alteração
no banco Betel, tokenização real, cobrança real ou troca do cartão do titular.

73 testes em nove arquivos passaram; incluem SQL PostgreSQL descartável, rollback de
auditoria, isolamento, consentimento, replay, falha de tokenização e método da recarga.
ESLint, TypeScript e build webpack (108 páginas) passaram. Publicação será confirmada
pelo SHA servido e pela interface; homologação com novo cartão pertence ao titular.

Cockpit: cadastro Supabase/Storage Betel corrigido e auditado a partir dos destinos
verificados. UI separa quatro configurações obrigatórias SQL/jobs de complementos de
observabilidade/inventário (CH: três; Betel: sete). Vínculo organization_id não é erro
operacional enquanto client_access_enabled=false. Leituras CH 6/8 e Betel 5/8 seguem
saudáveis; não significa executor SQL/jobs ativo. Nenhum conector inseguro habilitado.


## Ativação do cofre do cockpit — 16/09/2026, 22h BRT

Cadastradas e verificadas no banco de produção, com criptografia AES-GCM e auditoria,
as configurações de plataforma INFRA_ADMIN_USER_IDS (administrador da plataforma
já existente) e INFRA_HEALTH_PROJECTS_JSON (chave pública própria da Betel).
O cockpit passa a consultar o cofre quando não há variável explícita no ambiente.
Somente registros platform, organization_id nulo, integração infrastructure são
aceitos. Erro de leitura/descriptografia bloqueia a autorização; grants não têm cache.
Configuração editável em Admin OS > Manutenção > Infraestrutura / Admin OS.
Não cadastrar estes campos em escopo de cliente. Variável de ambiente não vazia
prevalece, inclusive um JSON vazio; removê-la se a fonte desejada for o cofre.

Verificação real, somente leitura: código local leu o cofre de produção e confirmou
Auth/REST/Storage/banco HTTP 200 nos dois projetos; histórico CH contém 0151.
Betel usa scraper_targets com select=*&limit=0, sem retornar dados de negócio.
Não foi necessária chave service_role da Betel; a chave pública bastou aos probes.
Os registros do cofre e seus eventos foram relidos após a gravação. Sem SQL,
migration, alteração de cliente, job, cobrança ou emissão de mensagem de teste.

Ainda bloqueados: histórico Betel (schema supabase_migrations não exposto via REST,
HTTP 406; não há RPC de histórico); execução SQL nos dois projetos (DSN/role TLS,
INFRA_MIGRATION_EXECUTION_ENABLED e INFRA_MIGRATION_EXECUTOR); Inngest CH
(autenticação HTTP do proxy); Inngest Betel (origem conhecida somente loopback no
host); ações jobs (adaptador HTTPS por projeto não instalado); endpoints de worker,
publicadores VPS e métricas de armazenamento. DSN Betel de cloud antigo e DSN local
sem TLS foram descartados como alvos. Nenhum bloqueio foi contornado com conexão
insegura. Supabase Storage saudável não comprova R2 nem inventário/bytes de buckets.

65 testes direcionados, TypeScript, ESLint e build webpack (108 páginas) aprovados;
verificação real adicional passou. Publicação confirmada: master 15dd3977de73287604ed6a8e4f0a6c15c5e9b983; /api/health
200 com o mesmo SHA. Às 22:14–22:15 BRT, UI autenticada mostrou Admin infra,
CH com seis leituras saudáveis e Betel com app/Auth/REST/Storage/banco saudáveis.


## Complemento por fases — ConnectyHub e Betel, 16/09/2026

Prioridade mantida em ConnectyHub e Betel no cockpit oficial. Inventário agora
separa saúde e configuração (pronta/incompleta/bloqueada), lista requisitos
por projeto e deixa de chamar leitura sem endpoint de monitoramento ativo.
Betel ganha probe público do login VPS (HTTP 200 observado) e Auth Supabase
(HTTP 403 sem credencial observado), sem herdar chaves da CH. Configuração
JSON inválida e falta de chave/endpoint são diagnosticadas explicitamente.

SQL existente preservado: preparação imutável, confirmação/hash, auditoria,
TLS, transação e histórico. Complemento bloqueia comandos destrutivos por
padrão antes de executar. Cliente HTTPS de jobs implementado com leitura,
capacidades por projeto, confirmação, revisão de estado/alvo, recibo e auditoria;
sem adaptador no host, aponta INFRA_JOB_ADAPTERS_JSON.<projeto>.url/.token.
Timeout não é sucesso e não dispara retry. Credenciais de evento Inngest não
viram acesso administrativo automaticamente.

Não requer migration nova nem mudança de permissões. Camada cliente segue
fechada. Execução SQL real, jobs de produção, métricas R2 e ligação dos
publicadores VPS continuam dependentes da configuração descrita no
[diagnóstico e contrato por fases](cockpit-fases-2026-09-16.md). Nenhuma ação
de banco de cliente, pausa/replay de job, mensagem ou cobrança para validar.

59 testes direcionados em oito arquivos, TypeScript, ESLint e build webpack
com 108 páginas aprovados. Publicação do complemento em andamento. A entrega anterior já estava
publicada em 6a9cb977, Vercel E478TDcbkqNCN6ZAMdq3XfoFp58g Ready/Production,
conferida novamente no navegador às 21:36 BRT.


Publicação confirmada em **16/09/2026 às 21:42:17 BRT**: commit
`8fc412de99fc77ee57e138de135f1eb44d5fe076` na master, Vercel
[6k1Vd7UCEfaUaNJWpXHcqWbytTdt](https://vercel.com/nova-connectyhub-s-projects/novaconnectyhub/6k1Vd7UCEfaUaNJWpXHcqWbytTdt)
**Ready / Latest / Production**, vinculada ao domínio principal. Health público
200 com SHA correto; inventário sem sessão 401; alias legado 307 para a rota oficial.

Navegador autenticado conferido entre 21:42 e 21:44 BRT: quatro projetos,
estado de configuração e requisitos expandíveis; CH com seis serviços HTTP
saudáveis, Inngest 401 com variável exata e worker sem endpoint. Catálogo
filtrado mostrou 0151 aplicada (histórico do banco), auditoria mostrou
schema_install. Betel mostrou app saudável, Auth 403 com supabaseKey indicada,
REST/Storage/banco/jobs com bloqueios específicos e histórico SQL bloqueado
por DSN TLS ausente. Formulário de preparação abriu com botão bloqueado pela
allowlist ausente. Jobs CH/Betel indicaram INFRA_JOB_ADAPTERS_JSON por projeto.
Layout desktop e polling observados. Não foi criada migration, escrita de
cliente, pausa/replay ou alteração de credenciais em produção.

Ativação ainda pendente: admin infra designado; DSNs/roles TLS de migrations
por projeto; chave própria do Supabase Betel no coletor; autenticação do health
Inngest CH; adaptadores jobs no host e suas URLs/tokens; ligação dos publicadores
VPS. Métricas de buckets/bytes/R2 e portal legado permanecem fora da ativação.
Código de comandos e testes não comprovam execução de SQL/jobs de produção.
Evidência pós-publicação mantida local para evitar novo deploy só documental.

## Cockpit operacional — camada real, 16/09/2026

Implementados coleta HTTP por projeto no servidor, diagnóstico de configuração,
preparação imutável de SQL, executor PostgreSQL transacional com confirmação/hash,
auditoria e proteção contra reaplicação. Rota oficial: **Admin OS > Sistema >
Infraestrutura**. Hora Space acrescentada; vínculo de organização preparado e
acesso cliente desligado. Migration 0151 aplicada e verificada no Supabase da CH:
quatro projetos, RPCs restritas ao serviço, nenhum cliente habilitado. Sem SQL
operacional em banco de cliente durante a publicação.

Publicado em `8b0d19434c77b7d4673abb839d0845dbb567fd78`, Vercel
`dpl_3HvEPJMW4w4HKpptUed4qbhaepFL` **Ready / Production** às 21:14:36 BRT.
`/api/health` retornou 200 e o SHA publicado; API administrativa retornou 401 sem
sessão e `/infraestrutura` retornou 307 para a rota oficial. Browser autenticado
conferido: quatro projetos, seis serviços CH saudáveis (app/API/Auth/REST/banco/
Supabase Storage), Inngest 401 com diagnóstico, worker sem endpoint, catálogo
aplicado até 0151 e auditoria `schema_install`. Polling atualizou as observações.
45 testes direcionados, complementos finais, TypeScript, lint e build aprovados.

Bloqueios vistos em produção: usuário da sessão fora de `INFRA_ADMIN_USER_IDS`,
ausência de `INFRA_MIGRATION_EXECUTION_ENABLED=true`, de DSN PostgreSQL TLS em
`INFRA_PROJECT_DATABASE_URLS_JSON.connectyhub` e de `INFRA_MIGRATION_EXECUTOR=vps-sql`.
Inngest exige `INFRA_HEALTH_PROJECTS_JSON.connectyhub.inngestAuthorization`;
workers e projetos externos precisam de endpoints/credenciais próprios. R2,
telemetria de deploy VPS e redirecionamento do portal legado no subdomínio seguem
sem ativação nesta entrega. Execução remota real do cockpit não foi homologada;
validação transacional ficou em PostgreSQL descartável. Nenhuma operação de SQL
em cliente, cobrança, WhatsApp ou alteração de credenciais durante a publicação.
[Implementação, configuração, riscos e evidência](infraestrutura-operacional-2026-09-16.md).

## Histórico: cockpit de infraestrutura — MVP local, 16/09/2026

Implementadas `/admin/infrastructure` e páginas por projeto, com inventário
ConnectyHub/Betel/Vision, snapshots de Supabase/Inngest/app/worker/storage,
catálogo/preview de migrations e auditoria. Deploy VPS integra esta entrega:
histórico persistente, etapas em polling de cinco segundos, imagens, executor,
container, healthcheck, logs estruturados e acompanhamento do rollback em execução.
Betel declara publicação real em VPS/app-production com Vercel como proxy;
push GitHub, deploy Vercel/proxy e deploy VPS são distinguidos.

Migration `0150_infrastructure_cockpit.sql` aplicada no Supabase da ConnectyHub
na VPS em 16/09/2026, com seis tabelas, três projetos iniciais e duas funções
de telemetria/deploy validadas. Leitura requer administrador da plataforma;
preparação de comandos exige também
`INFRA_ADMIN_USER_IDS`, confirmação e auditoria. Execução remota de migrations,
Inngest e rollback permanece bloqueada com motivo, inclusive para admin infra.
Receptor de eventos usa hashes de tokens por projeto/escopo em
`INFRA_INGEST_KEYS_JSON`, sequência/idempotência e registro transacional. Helper
`scripts/infra-report.mjs` preparado para os publicadores; não conectado aos hosts.

Validação local: 30 testes em cinco arquivos passaram, incluindo migration/RLS,
grants, atomicidade e transições no PostgreSQL descartável PGlite, rotas de acesso,
isolamento, confirmações e reenvio do helper para servidor fictício em localhost.
ESLint, compilação e TypeScript aprovados. Navegador com componentes e shell reais,
respostas fictícias: polling, confirmação bloqueada, cinco abas em 390px, desktop,
vazio/telemetria antiga/erro, sem overflow horizontal nem erro JavaScript.
Rota temporária de prévia removida. Build sem configuração parou no sitemap
preexistente do catálogo; build Next/webpack completo depois aprovado com 108 páginas,
usando backend fictício de catálogo vazio em localhost e chaves sintéticas apenas no
processo. A fixture recebeu somente GET/HEAD; nenhum acesso ao banco real. Catálogo
de 150 migrations conferido nos traces do servidor. Esse artefato serve para QA;
uma publicação exige novo build com a configuração real autorizada.

**Ainda pendente de publicação da aplicação e coletores reais conectados.**
Inventário não é prova de saúde; falta publicar a aplicação, configurar admins e
hashes, ligar publicadores/coletores e cadastrar catálogos externos. Houve
alteração de schema no Supabase da ConnectyHub; não houve operação em Inngest,
comando remoto, rollback real ou ação destrutiva.
[Contrato, arquivos, limites e roteiro de integração VPS](infraestrutura-cockpit-2026-09-16.md).

### Desalinhamento do subdomínio — diagnóstico e correção local, 16/09/2026

`infraestrutura.connectyhub.com.br/infraestrutura` continua servindo o portal
independente de homologação em `/opt/connectyhub-managed-portal`, com sessão e
banco próprios. Ele não é a aplicação principal e por isso não recebeu a rota
`/admin/infrastructure`. A correção de roteamento foi preparada nos dois pontos:
o portal legado encaminha `/infraestrutura` e suas subrotas para
`https://www.connectyhub.com.br/admin/infrastructure`, e a aplicação principal
aceita o mesmo caminho legado. O redirecionamento é temporário (307) para evitar
cache permanente enquanto o acesso do VPS não estiver disponível. A conferência
pública ainda retorna o comportamento antigo até a imagem do portal ser
reconstruída e ativada no VPS; nenhum banco, credencial ou operação real foi
alterado nesta correção.

Após autorização do titular, o código do app principal foi enviado à `master` em
`71d73f5098bdd44aeea5f78275377e491066009d`. A produção respondeu `/infraestrutura`
com `307` para `/admin/infrastructure`, `/admin/infrastructure` com `307` para
login e a API oficial com `401` sem sessão; isso confirma a implantação da rota e
do cockpit no domínio principal. O subdomínio continua no portal independente até
o patch `eb635248` ser ativado no serviço do VPS.

## Agente Onipresente Ativo — entrega local, 16/09/2026

O agente web passou a retornar comandos limitados para destacar/abrir produto,
localizar seções e abrir a revisão do carrinho nas páginas próprias. A inclusão de
item exige botão de aceite com produto/quantidade explícitos, validação no servidor
e autorização consumida uma única vez. Observador e superfície de checkout mantêm
o comportamento anterior; Assistente/Vendedor ativo atendem aos pedidos nas
superfícies loja, produto e carrinho. Nenhum pedido, pagamento ou agendamento é
criado automaticamente.

Propostas, aceite/recusa e resultados usam `commerce_agent_actions` e eventos que
o Arquivo do Lead existente lê, com organização, lead, conversa, agente, produto,
quantidade, motivo, superfície e horário. Resultado do navegador é identificado
como tal. Reusa os tipos SQL existentes, sem migration; validade de cinco minutos,
isolamento da sessão/página e proteção contra execução repetida. Falha de registro
antes da execução bloqueia a autorização. Banco e carrinho local não são atômicos;
perda de resposta pode exigir conferência manual, sem repetição automática.

Validação local: 172 testes em 11 arquivos aprovados; após o ajuste dos rótulos do
Arquivo do Lead, os 23 testes de servidor passaram novamente. ESLint aprovado.
Navegador com componentes reais/APIs fictícias confirmou destaque, ausência de
inclusão antes do aceite, recusa e inclusão de duas unidades após confirmação,
sem chamada de criação de checkout. Layout desktop/celular conferido, sem overflow.
Prévia temporária e seu tipo gerado removidos. A primeira tentativa de build parou
no sitemap por ausência de configuração do Supabase nesta worktree. Na finalização
autorizada de 16/09, o build completo passou com 108 páginas usando somente as
variáveis necessárias do checkout principal no ambiente do processo, sem arquivo
de segredo novo ou mudança no sitemap. Compilação, TypeScript, ESLint e diff-check
aprovados. A suíte final tem **181 testes em 12 arquivos**, incluindo PostgreSQL
local/PGlite com o DDL e as políticas versionadas: gravação/aceite/conclusão,
repetição, constraints, RLS e leitura pelo código real do Arquivo do Lead.

Supabase de destino conferido por OpenAPI e SELECT com `limit=0`: as duas tabelas
e todas as colunas usadas existem; service role leu com HTTP 200, sem linhas de
clientes. Isso não equivale a testar escrita/RLS em produção: mutações e testes
de acesso ficaram no PostgreSQL descartável. O CLI Vercel não conseguiu acessar
as configurações do projeto vinculado; nenhuma configuração foi alterada. Embora
`TRACKING_PUBLIC_TOKEN_SECRET` esteja ausente localmente, HTML público retornou
HTTP 200 com token assinado para a organização em 16/09, sem executar JS ou POST
de sessão/tracking. Não foi necessário obter/copiar esse segredo para a entrega.

Revisão final restringiu modos permitidos, acrescentou negações explícitas no
parser e conferência do comando autorizado contra o produto/quantidade exibidos
no aceite. Diff restrito a esta frente, preparado sobre `origin/master` em
`e597e610`. Nenhuma migration SQL, push ou deploy nesta finalização.

**Não publicado.** Busca inicial usa título completo entre até 200 itens ativos;
composição, agendamento e site externo ficam fora da inclusão assistida. Abertura
de checkout neste recorte é revisão manual do carrinho. Falta publicar quando
autorizado e retestar navegação/consentimento/Arquivo do Lead e continuidade
WhatsApp com dados reais. Sem alterações em Voz/LLM, billing, gateways, agenda ou
infraestrutura. [Contrato, auditoria, evidências e limites](agente-onipresente-ativo-2026-09-16.md).

## Betel somente transporte — preparado em 14/09/2026

Novo escopo autorizado mantém URLs e CRM na Betel. O modo nativo da API, selecionado por configuração de organização no servidor, exige track_id, preserva links e mídia e mantém recibos técnicos/uso sem criar leads, conversas ou links CH. A mesma separação alcança os webhooks de instâncias API, para não recriar CRM no retorno do provedor. Replays e dados antigos preservados; sem migration ou alteração de tarifas. Código e testes locais; ativação em produção ainda depende da confirmação do adaptador nativo Betel. [Contrato](betel-transporte-nativo-2026-09-14.md).

## Links WhatsApp no domínio do cliente — 14/09/2026

Resolvedor autenticado `GET/HEAD /api/v1/links/{id}/resolve` implementado para a organização da chave WhatsApp (`instances:read`). Retorna somente o destino armazenado; HEAD e prévias não incrementam cliques. A origem de novos links pode ser selecionada por organização em `WHATSAPP_TRACKING_ORIGINS_JSON`, configuração exclusiva do servidor, sem aceitar Host/destino do pedido. Links antigos e demais organizações preservados. Sem migration ou alteração financeira.

39 testes offline de origem, isolamento, destino, prévia, arquivo e entrega passaram; lint, diff-check e build Next/webpack com TypeScript e 107 páginas aprovados. Publicado em `2e0409c2`; após oito HEADs conjuntos sem cliques, mapa Betel ativado no deploy `dpl_FMNemmo5JCcZtTXouewovymz7MBw`, Ready / Production às 17:07:55 BRT de 14/09. Nenhum WhatsApp, clique real, inferência ou cobrança de teste. O modo nativo posterior é uma etapa distinta, descrita acima. [Contrato e ativação](links-whatsapp-origem-cliente-2026-09-14.md).

## Administração de AI e Voz — separação local, 14/09/2026

Revisão pedida pelo titular com referência à administração da API WhatsApp. A rota `/admin/voz`, o menu e a API protegida já existiam; não foi necessário recriar o backend. A entrada administrativa agora se chama **Estúdio de Voz e Áudio**, agrupada com API WhatsApp e API de AI em **APIs e serviços**. Cliente mantém **Estúdio de Voz e Áudio AI**.

A rota `/admin/api-ia` antes reutilizava o console cliente, incluindo geração e endpoints da organização atual. Agora usa `AdminAiConsole`: operações/pendências reaproveitam `AiOperations`; clientes/projetos/chaves são consultados por novo endpoint exclusivo de administrador, com prefixos e metadados, sem segredo/hash. Configuração comercial aponta para o catálogo financeiro e a manutenção já existentes. O console cliente continua nas próprias rotas, sem alteração de suas ações de geração.

Voz administra agregados reais por cliente, modelo e operação, filtro por projeto e período, até 50 recibos recentes sem conteúdo/mídia/credenciais. Custos estimados permanecem identificados; custo efetivo mostra também quantas operações foram apuradas. Filtros preservam o RPC e suas permissões. Seletor/diretório limitados a 1.000 projetos, com aviso de truncamento; não representam um limite dos agregados de consumo. Diretório de AI é leitura; alterações comerciais e de clientes usam controles existentes, sem novo mecanismo de débito ou rotação de chaves.

Validação: 14 testes em quatro arquivos, lint, TypeScript e build Next/webpack com 107 páginas aprovados; navegação administrativa e diretório de chaves conferidos na prévia com dados fictícios, sem geração. Viewport de 390 pixels sem transbordamento na conferência. Nenhum envio, cobrança, clonagem, alteração de carteira ou migration. **Local, ainda não publicado nem confirmado em sessão administrativa de produção**. A expansão de oito recursos/Gemini e a matriz comercial continuam pendentes e não estão comprovadas por esta entrega administrativa.

## Estúdio de Voz e Áudio AI — estrutura visual local, 14/09/2026

Referência visual encaminhada pelo titular incorporada à expansão: nome do produto atualizado em menu, títulos e documentação; exatamente duas seções no cliente, Estúdio de Voz selecionado por padrão e Projetos e chaves API. Removido o cartão redundante de saldo. Uso real resumido acima das seções, com período; histórico, gráficos e detalhamento continuam acessíveis em área expansível. Visão administrativa preservada. Esta etapa não ativa modalidades, muda tarifas, clona vozes ou altera credenciais.

Lint, TypeScript e diff-check aprovados. Prévia do componente real com dados fictícios e mutações bloqueadas conferida no navegador: abertura no Estúdio, navegação para projetos, expansão do histórico e largura móvel de 390 pixels sem transbordamento horizontal. Ainda local, não publicada; integra o pacote maior de expansão em andamento. Novas modalidades e matriz de custo/acesso continuam pendentes; esta revisão visual não comprova sua implementação.

## API de Voz AI — rótulo de acesso à API, local em 14/09/2026

Pedido pontual do titular: **Projetos e chaves API** substitui **Projetos e chaves** na aba, título da seção e indicação correspondente no guia público de Voz. Alteração somente textual, conferida na prévia local ao abrir a aba, com lint e diff-check aprovados. Não publicada; aguarda autorização desta publicação. Não inclui o plano de expansão do Estúdio nem altera a API de AI, ações, permissões, credenciais ou cobrança.

## Nomes dos produtos API — publicado, 14/09/2026

Refinamento explícito do titular após conferir a publicação visual: os nomes de produto passam a **API de AI** e **API de Voz AI**. Alterados menu do cliente/admin, cabeçalhos, títulos, rótulos de acesso e referências de produto na documentação pública/guia/OpenAPI. As referências genéricas à inteligência artificial não foram traduzidas globalmente. Rotas `api-ia`, `voz`, âncoras, IDs, contratos, credenciais, tarifas e modelos permanecem iguais. Estúdio de Voz mantém o nome da funcionalidade.

Publicado em `d620d5cf14ecd4025f9ac2bd29cc2bd9710abf76`, Vercel `dpl_JADqu45RpqngkC32NztCivjwefEM` Ready / Production, criada em 14/09 às 16:00:28 BRT, ambos os domínios vinculados. Lint e build local completo com TypeScript/107 páginas aprovados. Confirmados nomes no menu, título, cabeçalho e breadcrumb das duas páginas no navegador de produção; OpenAPI público dos dois serviços responde com os novos nomes e as mesmas bases. Nenhum teste pago ou alteração operacional. Nota pós-publicação mantida local até próxima entrega, sem novo deploy apenas documental.

## API de Voz — revisão visual publicada, 14/09/2026

Após confirmação direta do titular nesta tarefa, pacote `17731ed31b326a00dad0cbc1205ccaa9509f0edf` enviado à master, preservando `878eea3`, sem force. Vercel `dpl_729JcggaNELwVjymigtPyS6P2x93` Ready / Production, URL `novaconnectyhub-l49fz1zpn-nova-connectyhub-s-projects.vercel.app`, vinculada aos domínios principal e www. Log remoto confirmou master/17731ed, compilação, TypeScript e 107 páginas; build encerrado às 18:54:14 UTC. As rejeições anteriores foram resolvidas pela autorização direta, sem execução indireta.

Conferência em produção na sessão existente do cliente: API de Voz em título, cabeçalho e menu; painel claro com gráficos/histórico carregados; Estúdio e catálogo com nomes comerciais neutros e Evelyn privada preservada. Desktop e viewport 390x844 inspecionados, com campos/abas legíveis. Guia Markdown e OpenAPI retornaram HTTP 200, sem menções à marca do fornecedor. IDs técnicos permanecem compatíveis. Nenhuma geração, clonagem, alteração de chave, tarifa, carteira ou mensagem de teste nesta publicação. Evidências locais anteriores: nove regressões, lint, tipos e build aprovados. Streaming/timestamps/dicionários não integram este pacote. Este registro posterior permanece local para evitar novo deploy apenas documental.

## API de Voz — revisão visual local, 14/09/2026

Por solicitação do titular, a interface foi alinhada ao painel existente de API de IA: nome API de Voz no menu/metadados/cabeçalho, fundo claro, ações azuis, saldo compartilhado em destaque, abas Painel de uso / Projetos e chaves / Estúdio de Voz. Gráficos de créditos e solicitações usam os agregados reais já existentes, com tabela acessível e fuso UTC explicitado. Histórico em itens expansíveis, estados traduzidos, carregamento e falha sem apresentar saldo/consumo zero fictício; botões e abas ajustados para celular. Operações, endpoints, tarifas, clones e credenciais preservados. Nenhuma migration nesta revisão.

Tipos, lint, build Next/webpack (107 páginas) e nove regressões existentes de contrato/isolamento/ledger passaram. Inspeção visual do componente real em prévia local com dados fictícios e mutações bloqueadas: desktop 1440x900 e celular 390x844, uso, Estúdio, projetos/chaves, vazio e erro. Referência comparada ao código e tela publicada da API de IA. **Correção visual ainda não publicada**; produção permanece no pacote 878eea3 descrito abaixo.

Complemento de apresentação: nomes comerciais neutros no seletor, resumo de consumo e catálogo público, mantendo os IDs técnicos aceitos pelas integrações. Guia/exemplos de Voz não exibem a marca do fornecedor; Evelyn e demais nomes de vozes dos clientes permanecem inalterados. Prévia revalidada com o CSS global real e `data-connecty-mode`, inclusive preferência escura do navegador: o painel preserva seu tema claro, textos e ações legíveis, sem transbordamento horizontal no celular. Nenhuma alteração de tarifa, carteira, chave ou mapeamento de síntese.

Homologação Betel da versão publicada: síntese única de Evelyn concluída em 14/09 às 18:13:35 UTC, geração `4b04635f-1aab-4dbc-b1fb-b1b3a71ae923`, MP3 de 119.162 bytes. A tarefa Betel confirmou recuperação do mesmo áudio e replay da mesma idempotência. Consulta independente no banco ConnectyHub confirmou completed, reserva zero, cinco créditos, exatamente um evento de uso e um débito; nenhuma nova síntese na conciliação. Sem WhatsApp nem nova clonagem. Compartilhamento do resultado financeiro entre tarefas foi bloqueado pela revisão automática por exigir autorização do destinatário/payload; não confundir com falha na geração ou cobrança.

## ConnectyHub Voz — pacote inicial publicado, 14/09/2026

Publicação confirmada após autorização específica do titular: commit `878eea363d570263f4acbb59dc6e14bd9b628058` enviado à master sem force, preservando `312a02d`. Vercel `dpl_Et3twiFZ9eNYqJFbFNPBMtPpJTfZ` Ready/Production, criada às 18:01:24 UTC e vinculada aos domínios principal/www. OpenAPI e guia de Voz retornam HTTP 200; `/api/v1/voice/models` sem chave retorna 401. Com a chave Betel existente, models/voices/generations retornaram 200 com projeto e carteira corretos; Evelyn apareceu exclusivamente como clone privado vinculado. Estúdio, API e Gestão conferidos na sessão real do cliente; painel administrativo e documentação `/docs/api#voz` também abriram. Nenhuma geração realizada nesta conferência.

Projeto Betel Voz, chave exclusiva e vínculo verificado de Evelyn já tinham sido criados com autorização direta anterior, sem recriar a voz ou cobrar vinculação; não eram pré-requisito da publicação. O teste único de síntese (teto 5 créditos), recuperação e replay foi retomado na tarefa Betel após a validação dos endpoints, mas ainda não retornou evidência de áudio ou débito. Não declarar a integração completa antes dessa conciliação. Complementos de streaming/timestamps e dicionários permanecem fora deste pacote. Pequeno texto residual no portal diz “Duas APIs”; cabeçalho/menu já incluem as três, sem impedir o contrato de Voz.

Estúdio do cliente, projetos/chaves dedicadas, clones privados, geração/download/recibos, gestão de consumo e painel administrativo implementados. Cobrança usa a carteira existente e as tarifas efetivas da operação equivalente; taxa zero explicitamente cadastrada de clonagem preservada, sem liberar TTS/LLM sem tarifa. Uma prévia fixa por clone tem custo absorvido e recibo único. Clones e mídia são isolados por organização/projeto, inclusive após rotação de chave; importação administrativa de voz existente exige evidência de consentimento e propriedade. Não houve alteração de tarifas, plano ou recarga.

Migration `0147_connectyhub_voice` aplicada na VPS após ensaio com rollback, MD5 LF `52786b3c82fdea943393d0834be76a1a`. Bucket privado, RLS e RPCs restritas ao serviço conferidos. Ensaio transacional no banco real validou reserva, conclusão repetida com débito único e contabilização de armazenamento; tudo revertido, sem síntese/cobrança persistida. Segurança de reset `0146` / aplicativo `312a02d` incorporada e preservada, assim como seu registro de observação em produção.

**2.787 testes em 221 arquivos**, lint e build/TypeScript (107 páginas) aprovados antes da publicação. Documentação pública integra `/docs/api#voz`, OpenAPI e guia. A publicação foi confirmada acima; teste integrado Betel ainda pendente, pois testes locais não comprovam síntese real. O clone Evelyn existente foi consultado no fornecedor com sucesso, sem recriação. [Cobertura integral do fornecedor, recursos implementados e dependências concretas](matriz-connectyhub-voz-2026-09-14.md). Este pacote não comprova paridade completa com ElevenLabs; streaming/timestamps e demais famílias ainda estão discriminados como não implementados.

## Reset por acesso assistido — publicado em 14/09/2026

Restrição implementada na base publicada `4c84800`: reset exclusivo de administrador da plataforma durante acesso assistido a cliente, vinculado no servidor às duas sessões Auth reais e à organização. Cliente owner/admin/comum e admin sem contexto assistido não recebem acesso. Expiração/encerramento revogam a capacidade. Inclui bloqueio de autopromoção pelo campo `profiles.is_platform_admin`, cuja permissão direta foi confirmada na VPS. Corpo do reset integral preservado.

2.774 testes gerais e três testes adicionais de visibilidade, lint e build/TypeScript aprovados. Migration `0146` aplicada após ensaio com rollback; persistência e permissões conferidas às 16:31:48 UTC. SQL MD5 `d800732b2c41189035dedeb23deda45e`, corpo do reset `c451b2107b57810d176abea29ee8871a` preservado. Publicação do aplicativo em andamento. Nenhum reset real, envio WhatsApp ou chamada faturável. [Implementação, matriz e limites](reset-acesso-assistido-2026-09-14.md).

Concluído: aplicativo `312a02d`, Vercel `dpl_HycZAX7Dyz7fA3MUN1PXdBqpqG3U` Ready/Latest/Production no domínio principal às 16:34:21 UTC. Entrada assistida pelo Admin OS observada; botão e modal apareceram no cliente e o modal foi cancelado. Retorno ao administrador revogou a capacidade no banco e removeu o botão da outra aba. Zero novos resets; último job permaneceu anterior a esta tarefa. RPCs públicas diretas negadas com 401/42501, home/login 200. Matriz adversarial e expiração testadas de forma isolada. Registro pós-publicação mantido local para a próxima entrega documental.

## Precisão de créditos da API — 14/09/2026

Publicado `4c84800`, Vercel `dpl_5tUEuN5Uw7ZD8FqcRGJnoiUkKKr9` Ready/Production e domínio principal confirmados às 11:03 BRT: cálculo decimal elimina o acréscimo espúrio de um milionésimo causado por ponto flutuante, mantendo tarifas, mínimo, pacotes e arredondamento para cima de frações legítimas. 136 testes da API, lint e build com TypeScript passaram; oito verificações públicas passaram e 35 entradas de preços ficaram idênticas. Às 11:13 BRT, leitura independente confirmou uma operação real da tarefa Betel posterior à publicação: STOP, JSON válido, mínimo aplicado, recibo/consumo/único débito coerentes e reservas zeradas. Isso fecha a pendência de observar liquidação pós-publicação; o caso numérico original e os limites de arredondamento foram reproduzidos localmente, não por nova geração real idêntica. Nenhum saldo histórico alterado; diferença histórica de 0,000001 crédito permanece pendente, sem estorno. Nenhuma geração paga duplicada nesta tarefa. [Implementação e limites](correcao-precisao-creditos-2026-09-14.md).

Atualização: 14/09/2026. Este é um ponto de continuidade, não monitoramento em tempo real. Revalidar antes de decisões de produção. A auditoria geral solicitada pelo titular está em andamento e ainda não autoriza declarar todos os recursos prontos para a próxima fase.


## API LLM — infraestrutura de 14/09/2026

Pacote incremental publicado: `68ae22b`, Vercel `dpl_3jxPYR4jvxuVjLcLVuNYLQcsoq2r` Ready/Production e domínio principal conferidos às 05:51 UTC. Relay de arquivos/Live ativo por HTTPS na VPS; upload por ticket e conexão privada com a aplicação verificados sem arquivo real nem inferência paga. Documentação 1.6.0, 15 operações nativas Gemini e preços públicos respondendo. Paridade completa e homologação real de todas as modalidades continuam pendentes.

Complementos de lotes (6 métodos) e File Search (9) publicados com autorização direta em b742e91 e correção 508953c. Vercel dpl_bgU48TSxbC7MFvu45XdHe92h2G5V Ready/Production, domínio principal e commit conferidos em 14/09 às 13:09 UTC. OpenAPI publicado contém 30 operações. O 503 na cópia do Request encapsulado pelo Next.js foi reproduzido e corrigido; 24 testes adicionais, lint e build passaram. Quatorze probes públicos finais passaram, incluindo proteção 401 das novas rotas e rejeição de chave sintética inválida. Antes da correção, o pacote completo passou em 2.735 testes e dez chamadas offline com SDK oficial. Não houve geração paga, indexação real, arquivo pessoal ou mudança financeira de teste. Próximo passo: testes controlados dos fluxos publicados; paridade integral e homologação de todas as modalidades continuam pendentes. O compartilhamento com a tarefa de origem continua aguardando autorização específica. [Matriz e limites](matriz-paridade-gemini-2026-09-14.md).

Proteção financeira 0143 aplicada e conferida. Migrations 0144 (tickets descartáveis de upload) e 0145 (capacidade por carteira/global) publicadas às 05:06 UTC no Supabase da VPS: RPCs novas exclusivas do serviço, RLS ativo, trigger habilitado e proteção financeira preservada. Nenhum saldo/preço/pedido alterado e nenhuma geração ou cobrança real de teste. A implementação LLM permanece em desenvolvimento; esta publicação SQL não comprova paridade integral nem transporte completo em produção. [Evidências, limites e etapa de publicação](implementacao-api-llm-2026-09-14.md).

## Atendimento, links globais e busca — publicado em 13/09/2026

Execução do plano retomada pelo titular, com Gustavo e Renata como prioridades. Migrações `0137`–`0139` aplicadas e verificadas no Supabase da VPS: contexto factual do item na reserva, avisos independentes por audiência, claim/versionamento final, recibos por operação de envio e busca indexada/paginada de catálogo/SKU. Hashes do SQL conferidos com os arquivos locais; permissões de execução restritas ao serviço e RLS ativo. A transação preservou os registros anteriores de reservas, ofertas, avisos e eventos, sem repetir eventos nem criar reservas. A função de reset permaneceu inalterada. Aplicativo publicado na master em `8a4d893` + `c4010b1`; Vercel `dpl_UTuojL48rHZGLvvcHEQsECVpYGgn` Ready / Latest / Production às 21:27:48 BRT, com domínio principal conferido. Home/login HTTP 200, endpoint de checkout inexistente HTTP 404 esperado. Suíte geral 2.581 testes e complementos aprovados, tipos/lint/build aprovados; sem teste real dos agentes. P1.2 e etapas seguintes continuam em desenvolvimento. [Escopo, inventário de emissores, validação e etapas pendentes](execucao-atendimento-32-perfis-2026-09-13.md).

## Entrega regional — publicado em 13/09/2026

P1.2 implementado e validado localmente: critério único de bairro/cidade, CEP, raio/polígono, prioridade de sobreposição, mínimo e isenção do carrinho, ponto vinculado ao destino e descarte ao mudar o endereço. Migration `0140_revision_delivery_snapshot` aplicada com hash do SQL `b5fc785ab7597a585615fdba84abe3da`, preservando as funções de bloqueio/claim e o reset. Sem atualização de registros de clientes pela publicação. Aplicativo publicado em `96bfae2`, Vercel `dpl_9aeetRfhCprBQ4sjSEhG1iHuTVtX` Ready / Latest / Production às 22:05:10 BRT, domínio principal vinculado; suíte geral 2.612 testes, complementos e build aprovados; revisão visual isolada desktop/celular. Horários, alimentação e serviços continuam pendentes.

Conferência posterior à 0140 encontrou `set_checkout_delivery` com execução também por anon/authenticated, apesar do contrato local de serviço. Migration adicional `0141_checkout_delivery_rpc_permissions` restringe o acesso a service_role; único chamador no aplicativo é a rota validada de checkout via serviço. MD5 do SQL normalizado `2bc6c3a2336860a4cdbce0f8506ff894`; 29 testes SQL, incluindo permissões, aprovados. Nenhum corpo financeiro ou registro de cliente foi alterado por essa correção de acesso.

## Horários de operação — publicado em 13/09/2026

P1.3 integrado ao painel, proposta/pedido, revisão, entrega e cobrança: janelas separadas com fuso, intervalos e virada do dia, pausa/datas fechadas e estimativas somente cadastradas. Configuração inicialmente desativada; nenhuma empresa real foi configurada. Consulta de pagamento em andamento e replay concluído preservados fora do horário; bloqueio de nova operação antes de aposentar o pagamento anterior. Não cancela códigos Pix já emitidos nem agenda pedidos futuros. Suíte geral 2.632 testes e complementos aprovados; TypeScript, ESLint e build Next/webpack aprovados. Publicado em `cd9f5b5`, Vercel `dpl_82VyoGrsxaG7pedfsL6WaXPyFPKc` Ready / Latest / Production às 22:32:21 BRT; domínio principal conferido. Sem migration ou transação real de teste. [Cobertura e limites](execucao-atendimento-32-perfis-2026-09-13.md).

## Atendimento, checkout e reset integral — 13/09/2026

Implementação autorizada pelo titular, incluindo envio à master e exclusão integral somente do seu contato de teste e cópias arquivadas na mesma empresa. Preservadas as correções existentes em `44e22ad` para negação financeira, cortesia e continuidade do pedido. Novas correções compartilhadas: captura do nome solicitado pelo próprio checkout, bloqueio de promessa de link sem ação e limite do histórico no inbound atual para evitar a rejeição do Gemini por turno final do modelo.

Migrations `0134_lead_reset` e `0135_lead_reset_legacy_memory` aplicadas e registradas na VPS. Funções locais/remotas conferidas por hash normalizado. Prévia real em 1,7s; exclusão integral simulada em 6,57s com rollback. Marcadores privados por transação evitam re-arquivamento durante reset. A segunda migration inclui memórias antigas com `source_conversation_id` e remove vínculos/metadados do lead em consumo, sem alterar os totais da empresa. A função de baixa de armazenamento da migration antiga `0062` estava ausente na VPS: foi restaurada a partir do código versionado, com execução somente por service_role. O job retomável concluiu as 81 baixas sem duplicar quota.

Aplicação enviada à master em `747e9da`, Vercel `dpl_6i4ghcvHr5HzZjhCX1n7HFURf6LW` Ready/Production no domínio principal às 16:12:27 BRT. Botão/modal conferidos em desktop e celular, com foco inicial em Cancelar, ciclo de Tab e Escape. A sessão atual era da Renata; apenas abrir/cancelar foi testado nessa empresa. Nenhum lead dela foi apagado.

Limpeza autorizada concluída na empresa do Gustavo: oito cópias do contato de teste, nove conversas, pedidos e demais dependências apagados; 81 objetos verificados ausentes no storage. A conferência adicional encontrou e removeu 38 memórias legadas e desassociou 1.302 registros de consumo. Verificação final: zero resíduos em 37 consultas de vínculos nativos/JSON, job concluído e zero arquivos pendentes. Sessão/lead de outra empresa preservados, desassociando apenas seu vínculo legado ao checkout apagado. Mensagem antiga e eco tardio bloqueados; mensagem nova permitida pela proteção de reset.

Passaram 2.529 testes em 191 arquivos, TypeScript e ESLint; depois do complemento SQL, os sete testes de banco passaram novamente. **Limite:** novo atendimento e checkout reais após o reset ainda não foram enviados pelo titular. O reset não cancela nem estorna transações externas. [Auditoria](auditoria-reset-lead-2026-09-13.md) e [plano](plano-correcao-atendimento-checkout-reset-2026-09-13.md).

## Controle explícito de ativação da agenda — 12/09/2026

Refinamento solicitado pelo titular após a publicação conjunta: agenda desativada deve mostrar apenas a tela de ativação e não pode habilitar Agendamento em um produto, expor seleção pública de datas ou permitir promessas/operações de agenda pelo agente. Implementada política compartilhada por empresa no cadastro, importação, loja, página do produto e APIs; configurações existentes e edições não relacionadas são preservadas. Ativação explícita vazia permite configurar os atendimentos depois, sem criar disponibilidade fictícia. A página ativa coloca o calendário em destaque e separa **Criar compromisso** de **Atendimentos e horários**; o fuso permanece manual, com nomes claros e sem alterar valores reais. [Detalhes, cobertura e limites](correcao-ativacao-agenda-2026-09-12.md).

Validação desta etapa: revisão visual local aprovada em desktop e celular com dados fictícios; regressão completa de 1.581 testes em 163 arquivos e rodada adicional de 48 testes em três arquivos após o último teste do assistente web. TypeScript, ESLint sem erros e build de produção com 100 páginas estáticas aprovados. Migration `0131_explicit_agenda_activation` aplicada transacionalmente no PostgreSQL da VPS: dois triggers protegem catálogo/importações, reserva serializada com desativação e três funções anteriores preservadas em cópia privada. Fingerprints das tabelas relevantes confirmaram ausência de alteração de dados de clientes. Assistente web e WhatsApp revalidam a ativação antes da resposta. Publicação da aplicação autorizada, em conclusão. Nenhuma agenda real ativada, configuração de cliente alterada, mensagem, reserva ou cobrança enviada. O registro histórico abaixo descreve a versão anterior e é superado por este refinamento quanto à experiência da agenda desligada.

Complemento de publicação da ativação: commit `6dbfb287cd7026a2a597279de042bac8f545ad38` enviado à master; Vercel `dpl_2J4iAUQyxAAUWo2G3r1gqy9tkCUs` Ready / Production, concluída às 14:25:50 BRT, nos dois domínios. Build remoto confirmou o commit e 100 páginas. Conferência no navegador autenticado atual (BuffaloMass) mostrou somente a tela Ativar agenda, sem calendário. Produto público Ipiranga mostrou indisponibilidade sem calendário ou botão de agendar; assistente ofereceu Tirar dúvidas e WhatsApp, sem sugestão de agendamento. A revisão identificou textos auxiliares antigos na FAQ/benefícios/detalhes, agora condicionados à ativação; complemento de publicação em validação. Não houve ativação ou envio. O aviso de hidratação do cabeçalho foi reproduzido localmente sem componentes da agenda, sem alteração do cabeçalho compartilhado.

A consulta pública de horários do mesmo produto retornou HTTP 409, `enabled: false`, `slots: []` e `Cache-Control: no-store`, com explicação de agenda desativada; foi somente leitura.

## Publicação conjunta da agenda e recuperação de cartão — 12/09/2026

O titular autorizou aguardar a agenda e publicar os dois conjuntos uma única vez. Agenda preservada em `ac655f0`; correção genérica Pix → cartão `9d44414` integrada como `21f6ee2`, sem conflitos de código. As evidências dos dois trabalhos e a nota local de publicação anterior do checkout original foram preservadas. O checkout original não foi alterado.

Validação combinada concluída: **1.568 testes em 162 arquivos**, ESLint sem erros, diff-check e build de produção local aprovados. O build compilou, passou TypeScript e gerou 100 páginas estáticas, incluindo o registro da rota dinâmica `/dashboard/agenda`. Para o sitemap, foram usadas temporariamente apenas as três variáveis Supabase do ambiente local existente, com destino confirmado `supabase.connectyhub.com.br`; o arquivo temporário ignorado foi removido após a validação. A primeira tentativa sem ambiente completou compilação/TypeScript e parou por ausência da configuração do sitemap; isso foi resolvido sem alterar o código. Os testes de reservas, banco, gateway e transporte permanecem sintéticos, sem compra, cobrança, mensagem, reserva ou mudança nas configurações dos clientes.

Publicação conjunta concluída em 12/09/2026: um único push levou a master de `1d33255` a **`1c033e15d831d9e51685a0c9afc227f61ac2cc15`**. A Vercel criou **`dpl_9XmZmN9uhtkXzvzhSEFn8kpmTCM7`**, Ready / Production, URL `novaconnectyhub-vjl06lzzx-nova-connectyhub-s-projects.vercel.app`. O build remoto confirmou o commit, compilação, TypeScript e 100 páginas estáticas. Inspeções separadas de `www.connectyhub.com.br` e `connectyhub.com.br` confirmaram a mesma implantação e ambos os aliases; nenhum deploy manual adicional.

Observação pós-publicação em navegador: a sessão de cliente existente abriu `/dashboard/agenda` com o item Agenda ativo, calendário e consulta de outro mês sem erro. A organização consultada permaneceu desativada, sem serviços e sem compromissos no período, com Nova reserva desabilitada. A central Automações abriu sem o bloco de agenda; o retorno pelo item lateral funcionou. A página pública do item abriu o calendário mensal, permitiu selecionar outro dia e manteve o aviso para combinar atendimento, sem inventar vagas. Não houve ativação, salvamento de configurações, reserva, envio de mensagem ou transação financeira. O teste usa a sessão já disponível no navegador e não é uma auditoria de todos os papéis/empresas. A entrega efetiva do botão Pix/cartão e uma nova reserva continuam para o reteste do titular. Este registro pós-push permanece local nesta cópia para evitar uma segunda implantação apenas documental; o checkout original foi preservado.

## Agenda em calendário — implementação local de 12/09/2026

Por solicitação do titular, **Agenda** passa a ser um item do menu do cliente em `/dashboard/agenda`, com título Agenda inteligente. O bloco completo foi retirado de Automações. A página preserva a seleção inicial/empresas acessíveis e a associação do agente pelo WhatsApp padrão salvo; mantém o controle de sessão/contrato e o escopo de organização já exigido pela API. Trocar a empresa reinicia o componente, sem reaproveitar formulários, horários ou detalhes anteriores. O administrador global não recebeu esse item.

O calendário oferece Hoje, anterior/próximo, mês/semana/dia, filtro por recurso, compromissos com estado e abertura dos detalhes/ações existentes. Configurações, serviços, fuso e ativação ficam recolhidos. A consulta de compromissos aceita períodos de até 45 dias com interseção do intervalo, incluindo histórico; limita a leitura a 1.000 registros e informa quando o período precisa ser reduzido. Sem período, a leitura anterior permanece disponível para os demais consumidores.

No agendamento público do item, o lead escolhe a data em calendário mensal clicável e vê somente os horários disponíveis daquele dia, no fuso da empresa. Datas passadas e além da janela pública ficam desabilitadas; dia sem vagas e agenda indisponível mantêm aviso/contato. A consulta diária usa o mesmo cálculo de disponibilidade, capacidade e bloqueios, com até 100 horários, suficiente para a grade de 15 minutos de um dia; a consulta de sugestões dos demais fluxos mantém 12 opções. A referência visual é Google Agenda, sem sincronização Google, recorrência ou arrastar reservas. Nenhuma agenda ativada, reserva, mensagem ou cobrança real realizada; sem migration.

Validação: 37 testes direcionados em seis arquivos passaram. Na suíte geral, 1.538 testes passaram e dois falharam por comparações sensíveis a CRLF em arquivos fora da alteração (guia da API de IA e fonte do atendimento). Confirmada equivalência após normalizar quebras de linha; normalização apenas local, sem diff desses arquivos, e nova rodada com esses dois arquivos e calendário passou os 19 testes. TypeScript aprovado; ESLint sem erros, com seis avisos preexistentes de parâmetros não usados no teste público de agendamento. Navegador local confirmou o redirecionamento sem sessão para o login da nova rota. Prévia com componentes reais e dados fictícios conferida em 1440 e 390 px: menu ativo desktop/móvel, mudança de período/modo, detalhes, troca de empresa sem vazamento visual, agenda desativada e seletor público sem horários/seleção antigos após trocar o dia. Sobreposição do título com o seletor no celular foi encontrada, corrigida e recapturada.

Estado: preparado em cópia isolada; **sem integração na master, push ou deploy** nesta etapa. A prévia não comprova novas reservas nem acesso de cliente autenticado em produção. Coordenar integração/publicação pela tarefa de origem para preservar a correção de pagamento e notas operacionais do checkout original. Capturas locais de dados fictícios ficam em `tmp/agenda-qa` nesta cópia (não versionadas).

## Verificado ou confirmado

- Aplicação/handlers permanecem na Vercel; Supabase e Inngest de produção foram migrados para VPS Contabo; R2 permanece. [Relatório Supabase](migracao-supabase-vps-2026-09-11.md), [relatório Inngest](migracao-inngest-vps-2026-09-11.md).
- Migração Supabase: snapshot com 181 tabelas, 421.808 registros, 25 usuários e 83 registros de migrations; contagens sem divergência antes de retomar escrita. Arquivos do snapshot conferidos. Esses números não são contagens atuais.
- Titular confirmou login de administrador e de cliente Buffalo Mace, e respostas dos agentes Gustavo e Kalum. Não confirma todos os papéis, agentes ou caminhos de autenticação.
- Acesso do painel Inngest: titular confirmou normal e anônimo após correção de autenticação no proxy. As chamadas de checkpoint foram ajustadas preservando autenticação.
- Auditoria das 43 funções registrada em [auditoria-automacoes-vps-2026-09-11.md](auditoria-automacoes-vps-2026-09-11.md), publicada no commit `0fbc215`. 33 com alguma execução observada e dez sem ocorrência na janela; vários resultados eram fila vazia. 200 testes selecionados passaram nessa auditoria.
- Ensaio de restauração em 11/09: dumps Supabase e Inngest do backup das 16:10 UTC restaurados com saída zero em bancos separados dos de produção; seis arquivos internos passaram em checksum. O ensaio utilizou os clusters existentes, não uma máquina vazia. Detalhes privados em `/opt/connectyhub/closure-audit`.
- Nova conferência: 16 assets da página de login sem URL do Supabase Cloud; consulta anônima não expôs carteiras. Varredura de 29 colunas textuais de URL/endpoint não encontrou origens Cloud antigas; não foi varredura universal de JSON/segredos.
- Inngest Cloud verificado no plano Hobby gratuito; titular decidiu mantê-lo sem uso por enquanto. O histórico antigo não foi importado, e retenção observada do Hobby é de um dia. Supabase Cloud foi preservado somente leitura; cancelamento da assinatura não foi confirmado.

## Pendências concretas

Reteste de 13/09 às 09h55, após checkout de cartão entregue, encontrou cortesia interpretada como confirmação e “nem paguei ainda” como evidência financeira, gerando pausa indevida. Correções locais tratam cortesia sem comando, validade da prévia após entrega, resposta de dúvida pelo pedido salvo e negação/incerteza por trecho. Validação final com **2.512 testes em 188 arquivos** (148 novos), TypeScript, ESLint e revisão independente aprovada. Reparo operacional validado em cinco simulações PGlite. Publicação em andamento; revisão indevida persistida requer reparo operacional estritamente auditado, sem alterar pedidos ou pagamentos e sem aviso automático enganoso. Ainda não liberar reteste. [Causas, escopo e limites](cortesia-negacao-pagamento-2026-09-13.md).

Reteste de 13/09 às 09h17 reprovou a retomada após `17f17c6`: a revisão antiga continuava com produto não identificado, mas follow-up e resumo verbal afirmavam inclusão/total pronto. Correção recupera respostas explícitas já recebidas dentro do escopo e limite de histórico, produz nova prévia e exige outro aceite; bloqueia resumo da IA enquanto há pendência e follow-up de silêncio/recuperação sobre revisão não aplicada. Foram adicionados 68 cenários; rodada dirigida com **112 testes** e suíte completa com **2.364 testes em 183 arquivos** passaram, revisão independente, TypeScript e ESLint aprovados. Sem SQL novo ou alteração manual de dados. **Publicado às 09:36:43 BRT:** master `de5165771f3adef1dd57d6e89787819182a3dd64`, Vercel `dpl_F5YMhvcFCXFkursEr7BxDkx9UoXk` Ready / Latest / Production, domínio principal associado. Inicial/login HTTP 200, Inngest autenticado com 43 funções, checkout inexistente HTTP 404 esperado. Reteste liberado na conversa existente; atendimento real ainda precisa ser observado. Nota pós-publicação mantida local para evitar outro build documental. [Causas, evidência e limites](retomada-revisao-pendente-2026-09-13.md).

Reteste de 13/09 encontrou loop após oferta explícita de adicionar uma unidade: “sim coloca” perdia o contexto, preço copiado virava lista e “unidade de” podia permanecer no nome do produto. Correção liga o aceite à oferta recente, preserva esclarecimentos e calcula a nova prévia antes de outro aceite; impede escolhas por categoria/token isolado e exige versão quando ambígua. **2.296 testes em 180 arquivos**, TypeScript, ESLint, diff-check e revisão independente aprovados. Inclui citações, perguntas posteriores, reenvio e produto removido do catálogo. Não exige SQL novo. **Publicado em 13/09 às 05:41:25 BRT:** master `17f17c61595c9552fc08772a89bfe7078ce7f65b`, Vercel `dpl_7GSA2mFLLBi97CEuqjRHiZCumESz` Ready / Latest / Production, domínio principal associado. Inicial/login HTTP 200, Inngest autenticado com 43 funções, checkout inexistente HTTP 404 esperado. Reteste liberado na mesma conversa; resultado real ainda pendente. Nota pós-publicação mantida local para evitar novo build documental. [Evidência, correções e limites](aceite-oferta-carrinho-2026-09-13.md).

Novo reteste da Luna em 12/09, posterior à recuperação de Pix: corrigidas perda da intenção composta durante esclarecimento, prévia verbal divergente dos itens gravados, escolha de cartão não preservada ao recuperar o carrinho e evento de exclusão capaz de restaurar localmente uma sessão como pendente. **2.225 testes em 178 arquivos**, TypeScript, ESLint e revisão independente aprovados; após ajustes finais de tipagem, 236 testes afetados passaram novamente. Inclui roupas/eletrônicos em sete estados e proteção de consentimento, concorrência e evidência financeira. Não exige SQL novo. **Publicado às 23h12 BRT:** master `ccca7c18160ca26731e665762b702da993a01098`, Vercel `dpl_4CSsGRDpCVSTj6ayeJGWXrbTWh7w` Ready / Latest / Production. Inicial/login HTTP 200; Inngest autenticado com 43 funções; checkout inexistente HTTP 404 esperado. Reteste liberado para Luna/Gustavo nas mesmas conversas; comportamento real ainda depende do reteste. Os fluxos específicos por profissão e o cenário de pizzaria ficam para depois. Nota pós-publicação mantida local para evitar novo build documental. [Escopo, evidência, matriz de validação e limites](continuidade-carrinho-pagamento-2026-09-12.md).

Recuperação cartão → Pix em 12/09: o reteste da Luna encontrou falha cadastral anterior à cobrança, criação indevida de outro pedido e bloqueio de gateway mantido após erro corrigível. Correção compartilhada implementada para continuar no pedido ativo, solicitar apenas o dado rejeitado e preservar proteções contra cobrança incerta/concorrente. **2.101 testes em 175 arquivos**, TypeScript e ESLint aprovados. Migration `0133_sales_catalog_payment_recovery` aplicada transacionalmente no Supabase da VPS, com dados de clientes/pedidos/pagamentos e guardas não relacionados preservados; RPC restrito ao serviço e RLS habilitado nas tabelas temporárias de conferência. **Publicado às 21h18 BRT:** master `f4fcfaaa45d763c697e4d1549157c69ff8ec6da0`, Vercel `dpl_BsSwbNyXF9yuSqdp2YbxQE4Ueca4` Ready / Latest / Production. Inicial e login HTTP 200; Inngest autenticado, 43 funções; checkout inexistente HTTP 404 esperado. Preservados os atendimentos e pedidos reais; validação real no WhatsApp permanece pendente. Nota pós-publicação mantida local para evitar novo build exclusivamente documental. [Evidência e validação da recuperação](recuperacao-cartao-pix-2026-09-12.md).

Complemento do reteste de vendas em 12/09: correções implementadas e aprovadas em **1.942 testes / 171 arquivos**, TypeScript e ESLint. Preservam endereço/itens/opções, isolam contexto por conversa, cotam carrinho completo, reconhecem resumo em prosa e confirmação em mensagens separadas e dão pendência concreta quando o checkout não é executado. Tratamento de resposta incompleta registra motivo de término; sem repetição paga automática. Não exige nova SQL. **Publicado às 19h18 BRT:** commit `43740da` na master; Vercel `dpl_26d275stX3KLQfPhFciFeDp5p4Bj` Ready / Latest / Production no domínio principal. Inicial e login HTTP 200, Inngest autenticado com 43 funções, checkout inexistente HTTP 404 esperado. Nenhum envio WhatsApp ou efeito financeiro real de teste. Reteste do titular liberado na mesma conversa, sem reset; confirmação do atendimento real ainda pendente. Registro posterior mantido local para evitar deploy apenas documental.

Reteste posterior à publicação de 18h04 em 12/09 **reprovou o atendimento real** de Gustavo e Luna. Confirmados falso reconhecimento de alteração, endereço perdido somente na proposta, divergência entre rascunho e pedido original, resumo em prosa não reconhecido na confirmação e resposta reduzida a cumprimento. Duas respostas já estavam incompletas antes do envio; uso praticamente igual ao limite sugere esgotamento do orçamento de geração, sem motivo de término registrado na versão anterior. A regra de frete grátis a partir de R$ 800 estava corretamente salva; caminhos de contexto/cotação ainda usavam item isolado. Esse reteste motivou a segunda correção publicada acima, sem novos envios ou cobranças pela investigação. Não considerar o fluxo resolvido em produção pela publicação anterior. [Evidência, correção e limites do reteste](reteste-retomada-vendas-2026-09-12.md).

Correção local em 12/09 — alterações após checkout: autorizado pelo titular após os prints do reteste, o fluxo compartilhado ganhou revisão explícita de itens/quantidades/entrega, preservação do pedido e aceite vinculado à prévia completa. Nova compra e histórico de pedido pago deixam de alimentar o carrinho anterior. A migration `0132_sales_catalog_order_revisions.sql` implementa aplicação transacional, proteção contra pagamento concorrente e repetição sem nova revisão/cobrança. Integrada à versão atual da agenda; validação final de 1.840 testes em 169 arquivos, com um timeout preexistente aprovado na repetição isolada. TypeScript e ESLint aprovados. Publicação autorizada pelo titular: migration0132 aplicada transacionalmente no Supabase da VPS, registrada uma vez e verificada por hashes, gatilhos, índice e ACL/RLS. Pedidos, itens e pagamentos existentes integralmente preservados, sem execução de revisão ou cobrança. **Publicado em produção:** master b99024c, Vercel dpl_85E11Du5v36SA32C37qUw5hQ1FwJ Ready/Latest/Production às 18h04 BRT. Página inicial e login HTTP200; Inngest autenticado com43 funções; checkout inexistente404 esperado. Nenhum envio WhatsApp real de teste. Reteste do atendimento liberado para o titular; alteração e pagamento reais ainda não foram observados. Registro posterior mantido local para evitar deploy exclusivamente documental. Escopo, evidências e limites em [diagnóstico e correção de alteração do pedido](diagnostico-alteracao-pedido-2026-09-12.md).

Publicação concluída em 11/09 às 20:43 BRT: commit `1267cd4` enviado à master, implantação `dpl_CfFgF8BCsHGryfbsiLnNnKLdbtqh` Ready na Vercel e vinculada aos domínios principal/com www. Build confirmou o mesmo commit. Conferência pública do imóvel Ipiranga: página e consulta de agenda HTTP 200, zero controles de compra, diálogo responsivo em computador/celular e `contactRequired: true`, zero horários. A organização ainda não tem recurso de serviço habilitado/vinculado; o titular informou que configurará pelo painel. A atividade salva do agente/perfil do item foi consultada e está como `advogado`, portanto o botão observado é “Agendar reunião”; a tarefa não alterou essa seleção. Para testar atendimento imobiliário, revisar a atividade e a agenda no painel. Nenhuma reserva, mensagem ou cobrança real disparada. Registro posterior à implantação mantido local para evitar novo deploy exclusivamente documental.

Publicação do plano autorizada pelo titular em 11/09 após a validação final. Migration `0130_catalog_item_appointments` aplicada transacionalmente no PostgreSQL 17.6 da VPS pelo acesso administrativo existente do Supabase; registrada em `supabase_migrations.schema_migrations` e recarga de schema solicitada. Cópia privada dos 82 itens anteriores preservada em `connectyhub_release_backup.catalog_items_before_0130`, sem acesso de anon/authenticated. Resultado: 13 destinos herdados alterados para agendamento, 67 itens de checkout e dois de site externo preservados; nenhuma prévia de importação pendente no instante da atualização. Não houve criação de pedido, pagamento ou reserva. Envio do aplicativo e verificação da Vercel em andamento; o registro local anterior abaixo é histórico.

Atualização local posterior em 11/09 — plano de atendimento por atividade: implementação integrada de perfil profissional/empresa, registros informados, ação por item (venda/agenda/site externo), agenda pública compartilhada com WhatsApp/painel, bloqueios de checkout incompatível, valores por extenso no TTS e retomada do checkout existente com dois botões distintos. A restrição absoluta por atividade descrita no registro histórico abaixo foi refinada para permitir catálogo misto por escolha explícita do item. Validação final: **1.387 testes em 153 arquivos**, TypeScript, ESLint e conferência visual desktop/celular passaram. **Nada deste conjunto foi publicado ou migrado na VPS.** A migration `0130_catalog_item_appointments.sql` é necessária antes do deploy e foi testada apenas localmente. Não enviar mensagens nem criar reservas reais para validar sem escopo de teste acordado. Detalhes, limites e sequência em [plano de atendimento por atividade](plano-atendimento-por-atividade-2026-09-11.md).

Correção local em 11/09 do fechamento por atividade, após o print em que informar orçamento de até um milhão produziu uma prévia de pedido de imóvel: `corretor_imoveis`, `imobiliaria` e `revenda_veiculos` agora usam política consultiva no runtime, inclusive com prompt manual e produtos marcados como checkout. O catálogo deixa de fornecer roteiro de varejo nesses agentes; criação, recuperação e envio de pagamento recebem bloqueios antes dos efeitos externos. Respostas de orçamento deixam de ser intenção de compra também no varejo; texto de fechamento indevido recebe resposta consultiva. Fotos e links de detalhes permanecem disponíveis. A regra não altera a loja pública nem apaga pedidos anteriores; nenhum teste enviou mensagens reais ou gerou cobrança. Sem migration SQL e ainda sem publicação desta etapa. Validação final: 1.334 testes aprovados em 150 arquivos, incluindo 19 casos novos de atividade/orçamento, além de TypeScript, ESLint dos arquivos alterados e `git diff --check`. Esses resultados são locais, com I/O simulado; próximo passo é publicar e validar o atendimento real.

Atualização posterior em 11/09: o titular autorizou publicar o conjunto acumulado de follow-up/encerramento, simplificação dos painéis, qualificação por atividade e leitor do catálogo WhatsApp. As menções abaixo à suspensão registram a etapa anterior; envio e implantação deste conjunto estão em andamento. O lote incorreto do teste da Renata já não aparece no painel: zero sincronizações recentes e nenhum produto publicado. A nova sincronização deve ocorrer após a implantação corrigida.

Validação consolidada antes do envio: 1.293 testes aprovados em 146 arquivos. TypeScript e ESLint dos arquivos alterados passaram nas verificações direcionadas. Nenhuma migration SQL necessária para este conjunto.

Envio confirmado à master em `aece285` (`fix: align agent qualification, follow-ups and WhatsApp catalog imports`), com 18 arquivos do conjunto autorizado. Vercel confirmou Ready no domínio principal em 11/09 às 17:01 de Brasília. Reteste pela loja às 17:02 terminou com 13 imóveis em duas páginas, 13 imagens principais detectadas e preços corrigidos (Ipiranga R$ 850.000,00; Rita Vieira R$ 220.000,00). Os 13 itens permanecem em rascunho para categoria/revisão; imagens detectadas ainda pendentes de ingestão definitiva, nenhum produto publicado. Registro posterior ao push mantido local para não iniciar outro deploy apenas documental.

Correção em 11/09 da personalidade por atividade: o painel e os salvamentos de cliente/admin passaram a aplicar o perfil mesmo com prompt técnico manual. Na abertura de agente legado, campos vazios recebem padrões da atividade no rascunho editável; textos personalizados, perfis importados do histórico e desativações identificáveis são preservados. O preenchimento não escreve no banco até salvar. Passaram 206 testes direcionados, TypeScript e ESLint; não requer migration SQL. Enviada à master em `9506984`; o titular confirmou a implantação. A verificação funcional completa do agente Renata em produção não foi refeita nesta tarefa. A configuração local do Supabase foi conferida e aponta para o domínio próprio da VPS; não houve alteração de destinos ou credenciais.

Correção de follow-up e encerramento em 11/09: validação da resposta final da IA antes do envio, personalidade do agente na retomada e reconhecimento compartilhado de despedidas no atendimento individual WhatsApp e no abandono de conversa. Bloqueia cortesia repetida e agendamentos de abandono após despedida, inclusive do próprio agente; nova necessidade retoma atendimento. Não altera recuperação de pedido nem requer SQL. Passaram 1.245 testes em 145 arquivos, TypeScript e ESLint. Evidência, escopo e limites em [correcao-followup-encerramento-2026-09-11.md](correcao-followup-encerramento-2026-09-11.md). Publicação suspensa por pedido explícito do titular para agrupar mudanças; nenhum reenvio real executado.

Simplificação local do painel em 11/09: a aba Conhecimento foi removida nos agentes cliente/admin, e a lista/anexo de arquivos passou para Prompt → Informações extras do seu negócio, junto do complemento em texto. Permite texto, arquivo ou ambos; mantém endpoints, arquivos existentes e preservação do rascunho ao anexar. O aviso de redirecionamento de follow-up em Comportamento do cliente também foi removido, sem criar outro atalho no lugar. Não requer SQL. Publicação permanece suspensa pelo titular.

Qualificação por atividade em 11/09: ao abrir o agente, perguntas genéricas intactas recebem no rascunho o perfil da profissão/empresa selecionada, mesmo que o padrão genérico já tenha data de salvamento. A mesma regra compartilhada vale na troca de atividade e na aplicação do perfil, inclusive com prompt manual. Perguntas, objetivo, pesos, desativações e demais ajustes que diferem do padrão são preservados. As atividades cadastradas já fornecem perguntas e encaminhamento específicos; foram conferidas as perguntas no texto de atendimento e o vínculo de campos/pesos na análise do CRM. Passaram 130 testes direcionados, TypeScript e ESLint. O rascunho precisa ser salvo para aplicar ao atendimento; nenhuma alteração direta em agentes de produção ou migration. Tudo ainda local por orientação do titular.

| Item | Estado e próximo critério |
|---|---|
| Backup fora da VPS | Arquivo cifrado transferido ao computador do titular; transferência da chave/manifesto não concluída e decifragem local ainda não validada. Não declarar cópia externa recuperável antes dessa verificação. |
| Auto Backup Contabo | Habilitado; painel consultado não tinha cópia disponível, primeira prevista para 12/09 às 02h de Brasília. Confirmar conclusão, não apenas habilitação. |
| Recuperação de senha | Fluxo usado antes da migração é WhatsApp; titular ainda não confirmou teste completo. SMTP Resend autenticou, mas entrega de e-mail não foi testada; e-mail era etapa futura, não funcionalidade anterior comprovada. |
| Histórico de conversa WhatsApp | Caso real rejeitado pelo provedor por terminar em turno do modelo; nenhuma correção de código aplicada até este registro. Inngest marcou Completed porque o handler retornou falha como objeto. |
| Relatório diário administrativo | Função agenda/retorna ready, sem compilar nem entregar relatório de negócio. |
| Novas modalidades IA | Adaptadores, tarifas e documentação foram ampliados, mas nem todas as famílias passaram por geração real com cobrança/recuperação conferidas. |
| Serviço Live/WebSocket | Código existe; publicação e configuração operacional precisam ser conferidas. Não afirmar ativo apenas pelo endpoint/documentação. |
| Agendamentos e webhooks IA | Registrados na VPS; auditoria observou varreduras sem execução de IA/entrega elegível na janela. Falta cenário funcional controlado. |
| Isolamento e acesso | Conferência de produção/anon parcial. Inspeção atual no navegador está em acesso administrativo ao painel de cliente, não substitui teste de usuário comum. |
| Catálogo UAZAPI | Correção publicada em `aece285`: reteste real na loja carregou 13 imóveis em duas páginas, 13 imagens principais detectadas e preços corrigidos. Lote antigo incorreto removido; lote novo permanece para categoria/revisão. Ingestão definitiva de mídia e publicação na loja pública não executadas. [Evidências do reteste](reteste-catalogo-uazapi-2026-09-11.md). |
| Preview e desenvolvimento | Origens Inngest na Vercel foram vistas como Production-only; comportamento fora de produção ainda não foi auditado por completo. |

Print posterior da qualificação confirmou as quatro perguntas genéricas com objeção marcada como obrigatória. A regra local passou a preservar essa opção sem tratá-la como edição do texto inteiro do playbook. Teste reproduz o preenchimento por profissão e nova troca de atividade mantendo a obrigatoriedade; perguntas efetivamente reescritas continuam preservadas. A suíte direcionada passou a 131 testes aprovados.

No Catálogo de Vendas → Configuração, o bloco informativo “Automações do checkout” foi removido por solicitação do titular, incluindo aviso e botão de redirecionamento. Era apenas navegação para Automações; nenhuma configuração ou rotina de envio foi alterada. Checagem ESLint concluída. A mudança segue local, junto das demais alterações ainda não publicadas.

## Galeria do catálogo WhatsApp — ampliação local em 11/09

Após a publicação do leitor corrigido, o titular solicitou aproveitar todas as fotos retornadas pela API, mostrar miniaturas na revisão e permitir escolher a capa. Implementado localmente: a lista segue do provedor ao rascunho e aos metadados existentes, com preservação da ordem/capa ao salvar e publicar; sem migration SQL. A revisão usa prévias das URLs de origem. Na confirmação, cada imagem é copiada para o R2 e vinculada ao produto, com verificação e registro de bytes/arquivo na organização importadora. O produto publicado usa as cópias no R2.

A confirmação pela interface processa produtos com galeria um por requisição, mantendo os totais do lote. URLs repetidas são eliminadas. Falha de imagem mantém as cópias que deram certo e apresenta quantidade/erro no lote; falta de cota interrompe as demais fotos do produto. Não há repetição automática de geração paga nem envio real de mensagens.

Validação: 62 testes do catálogo em nove arquivos, TypeScript e ESLint aprovados; teste visual local em navegador de miniaturas, troca de capa, prévia indisponível e largura de celular. Testes de armazenamento/provedor usam fronteiras simuladas e não comprovam upload real dessa galeria. A versão da galeria ainda não foi enviada/publicada; nenhum produto de cliente foi publicado nesta etapa. Após implantação, refazer a sincronização dos lotes antigos que só guardaram a foto principal e validar a importação final no R2 antes de declarar o percurso observado em produção.

Publicação autorizada e concluída em seguida: commit `bd4da7c` enviado à master; Vercel confirmou Ready no domínio principal em 11/09 às 17:29:56 de Brasília (build 1m12s). Nenhuma migration. A galeria está publicada; a sincronização anterior de 13 imóveis continua sendo evidência da versão anterior, que guardava somente a capa. Nova sincronização e upload definitivo da galeria no R2 ainda precisam ser observados em produção. Este registro posterior ao push permanece local para evitar outra implantação apenas documental.

Ajustes posteriores do acompanhamento da sincronização, ainda locais: botão primário “Revisar produtos” substitui o indicador inerte quando existem itens para revisão; fecha o acompanhamento e direciona/foca o lote na aba Produtos. A lista não usa mais limite interno de 460px; usa a altura do modal com uma rolagem e cabeçalho fixo. O contador dessa janela soma todas as fotos das galerias e cada linha apresenta a capa. TypeScript/ESLint aprovados e conferência em navegador com 13 itens/39 imagens fictícias, ação do botão e tamanhos desktop/celular. Não houve nova publicação nem alteração de produtos de produção nesta etapa.

Campo de URL na revisão, ajuste local posterior solicitado ao encerrar a chamada: agora aparece somente para destino Site externo, com rótulo explícito. Checkout não exige URL; alternar o destino preserva o link recebido/editado. O leitor existente já importa `Url`/`URL`/`url` do produto WhatsApp; novos testes conferiram as variantes e a persistência do link no rascunho, sem trocar automaticamente o destino Checkout. Links só podem ser preenchidos automaticamente quando retornados pelo provedor; não se inventa uma página externa para produtos sem link. 65 testes do catálogo aprovados e teste de interação no navegador confirmou visibilidade e preservação ao alternar. O ajuste permanece local com as correções do modal, sem publicar nem alterar produtos de produção.

Complemento local da importação para Site externo: a escolha do destino não desativa mais as imagens. A confirmação usa o mesmo importador de galeria do checkout, copia cada foto para o R2 e registra bytes/arquivo na organização importadora. A escolha explícita de não trazer imagens é preservada ao alternar os destinos. Produto externo sem fotos mantém apenas seu link, sem buscar/scrapear o site. Testes do percurso provedor → revisão → publicação simulada conferiram galeria, botão externo, vínculo e contabilização por empresa; o atendimento simulado confirmou envio da foto armazenada com link externo e ausência de envio de mídia quando só há link, sem criar checkout interno. As instruções compartilhadas do agente agora explicitam esses dois casos. Teste de interface confirmou o controle de imagens disponível para Site externo e a preservação do opt-out. Sem migration ou novas operações de produção nesta etapa; a cópia definitiva em R2 continua sem observação real deste lote.

Validação consolidada desse complemento local em 11/09: **1.310 testes aprovados em 148 arquivos**, TypeScript sem erros, ESLint dos arquivos alterados aprovado e conferência de interface concluída. O conjunto reúne botão de revisão, aproveitamento do modal/contador de fotos, URL condicional e fotos para produtos externos. Pronto para uma publicação agrupada; ainda não enviado à master nem implantado nesta etapa. As fronteiras de WhatsApp, R2 e banco foram simuladas nos testes, sem mensagens reais ou alteração de produtos do cliente.

Publicação desse complemento autorizada pelo titular em seguida, em 11/09. Preparação de um único commit com os ajustes de revisão, URL e fotos externas e seus testes; envio à master e verificação da implantação em andamento. Nenhuma migration necessária.

Publicação concluída: commit `3c99e40` enviado à master, com os oito arquivos do conjunto. Vercel confirmou **Ready / Latest / Production**, vinculado ao domínio principal, em 11/09 às 18:08 de Brasília (build de 1 minuto). Implantação `6zxqFmK8E8gwrDY1ShrEcNiYpnKY`. Nenhum produto do cliente foi publicado ou mensagem real enviada nessa implantação. O registro posterior ao push fica local para não gerar outro deploy apenas documental.

## Padrão de ativação e pausa do agente — alteração local posterior

Em 11/09, o titular definiu pelos prints um comportamento inicial pronto: presença sempre online, marcar como lido, resposta espelho, rapport suave, citação inteligente, emojis, figurinhas, mídia proativa, conversa leve, aprendizado e avaliação ligados. Temporização inteligente e janela da IA ficam desligadas como nos prints, com tempos/horários editáveis. A personalidade e o conteúdo continuam específicos da atividade; a voz particular do exemplo não é copiada para outros clientes.

Implementado localmente um normalizador de preferências separado do comportamento efetivo em execução. Editor compartilhado, salvamento de cliente/admin, criação/edição/clonagem de agentes e mudanças de capacidades preservam as preferências, a voz e os números de responsáveis ao pausar. O normalizador usado no atendimento/webhook/follow-up continua desabilitando ações quando o agente está pausado. O padrão não habilita grupos ou campanhas. Usuários ativos com opções explicitamente salvas mantêm suas escolhas.

Registros antigos pausados com quatro proteções forçadas zeradas são reconhecidos como o antigo reset. O painel recupera os valores que coincidem com aquele reset, preservando campos marcados como personalizados e a voz. Não é possível reconstruir preferências anteriores que o código antigo já apagou sem deixar proveniência. A versão das preferências impede reaplicar a recuperação; a leitura não escreve no banco até salvar. Sem migration, mudanças ainda não publicadas. Testes direcionados: 142 aprovados. Suíte completa: 1.314 aprovados e um timeout de 5 segundos no teste SQL de opt-out, que passou isoladamente em seguida, sem alteração do teste ou do SQL. TypeScript e ESLint dos arquivos alterados aprovados. Nenhuma configuração do agente Renata foi salva por esta tarefa, nenhum envio ou aprendizado pago foi executado.

Publicação do padrão de ativação autorizada pelo titular em seguida, em 11/09. O conjunto está sendo enviado à master e terá sua implantação verificada na Vercel, sem migration ou alteração direta das preferências dos clientes.

Publicação do padrão de ativação concluída: commit `59a5a0d` enviado à master com onze arquivos. Vercel confirmou Ready / Latest / Production no domínio principal em 11/09 às 18:35:24 de Brasília, build de 58 segundos, implantação `E7aAxpMmJgyKY11MURWKBzE2SPML`. Nenhuma migration ou escrita direta nas preferências de Renata realizada. A preservação e a recuperação permanecem verificadas por testes locais; o ciclo de pausa/salvamento/reativação de um agente real não foi executado nesta publicação. Registro pós-push mantido local para evitar deploy exclusivamente documental.

## Auditoria geral em curso

Solicitada conferência dos painéis dos clientes, agentes, agenda/follow-up, API IA/LLM, cobrança por crédito e dependências Supabase/Inngest. Revisão inicial leu os commits `917410c` e `586ce3c` e confirmou reserva/liquidação no código. Suíte completa executada em 11/09 com `npm test -- --maxWorkers=2`: **1.172 testes aprovados em 143 arquivos**, duração aproximada de 98 segundos. São testes locais, com fronteiras externas simuladas; não comprovam geração paga, todos os fluxos publicados ou entrega externa. Uma revisão não está encerrada pela existência deste arquivo.

Próxima atualização deve separar resultados de código, testes simulados, configuração publicada e operação real por módulo, com falhas acionáveis. Evitar novas cobranças/envios reais sem cenário e destinatário apropriados ao teste.

## Decisões mantidas

Diretriz de orçamento do titular em 11/09: não aumentar custos antes de começar a vender. Manter Observability Plus por enquanto e reduzir frequência de deploys, priorizando validação local e publicação de conjuntos de mudanças necessários. Não contratar serviços nem ativar extras pagos por iniciativa própria. Isso não constitui autorização para pausar atendimento ou desativar serviços existentes. Consumo variável pode continuar crescendo; não prometer teto sem controle configurado e validado.

Referência financeira informada/observada: UAZAPI R$ 138/mês (valor corrigido pelo titular), Contabo US$ 28,70/mês com backup/região e ElevenLabs US$ 22/mês (assinatura; a Vercel sai quando a operação for toda para a VPS, conforme decisão do titular em 28/09/2026). Aproximadamente R$ 400 é estimativa cambial, não custo total garantido: IA, conversão do cartão e assinaturas antigas ainda ativas são adicionais. Na consulta do ciclo Vercel 22/08–22/09, excedente perto de US$ 1,81; alerta de US$ 200 adicionais e pausa automática desativada. Nenhuma configuração de cobrança foi alterada.

Não migrar a hospedagem da Vercel nesta etapa. Não excluir projetos Cloud como consequência implícita da auditoria. Multi-projetos, dashboard operacional central e possível n8n ficam para etapa futura. Nenhuma credencial pertence a este arquivo.

Depois da migração, novas escritas só existem na VPS. Retorno ao Cloud exige reconciliar essas escritas; reverter URLs ou remover modo somente leitura não é um rollback completo.

## Compactação do painel de agentes — 11/09

Por solicitação do titular, a barra de identidade agora reúne agente, empresa, plano, produtos no contexto, conhecimento e atuação. Última edição permanece disponível na dica do plano. O quadro explicativo da atividade foi substituído pelos campos de registro e UF, alinhados com o seletor no computador. A explicação foi movida para a ajuda da atividade. A busca agora abre dentro do seletor, com grupos, filtro sem acentos, escolha por teclado e fechamento por Escape. A disposição se adapta ao celular.

O nome profissional duplicado foi removido do formulário: para atividade profissional, o editor usa o nome do agente na configuração enviada ao salvar e no prompt automático, preservando registro, UF e escolha de exibição pública. O nome de apresentação da empresa permanece independente para atividades empresariais. Não há migration nem escrita direta nos agentes de produção.

Validação local: 147 testes existentes de atividade/atendimento, TypeScript e ESLint aprovados. Conferência em navegador dos componentes reais confirmou alinhamento desktop, ausência de rolagem horizontal no celular, pesquisa sem acentos, escolha por teclado, vazio de busca e Escape com retorno de foco. Publicação autorizada; envio e implantação ainda em andamento.

Compactação publicada em 11/09 às 21:13 BRT: commit `08654f0` enviado à master; Vercel Ready, implantação `dpl_7MZqWjYkgHHVuWH3crpVjXXQPiRQ`, vinculada a www.connectyhub.com.br e connectyhub.com.br. Sem migration ou salvamento de configuração de cliente. O titular fará o teste no painel publicado; as verificações de interface acima foram locais. Registro posterior mantido local para evitar deploy só documental.

## Retorno de galeria para itens agendáveis — correção local em 11/09

Print posterior à publicação mostrou a Renata anunciando página da galeria, enviando apenas capa e deixando a expressão “Importado do WhatsApp” na resposta. Causa confirmada no código: o envio do botão de detalhes aceitava somente destino checkout, excluindo appointment; a limpeza existente tratava tags técnicas, mas não essa expressão em texto comum.

Ajustado localmente: itens ativos de agendamento também geram o botão “Ver detalhes e fotos”, com URL rastreável da página do próprio item; preço não é requisito para apresentar um serviço agendável. Fotos e tags desses itens seguem a mesma elegibilidade de detalhes. A limpeza remove a expressão interna, inclusive entre parênteses, antes da entrega e persistência da resposta. Não foi ampliado o envio para todas as fotos pelo WhatsApp: envia-se a capa e o acesso à página com galeria/agenda, conforme solicitado. Catálogo vazio e rascunho não geram botão nem mídia.

Validação: 50 testes dos fluxos de atividade e catálogo, TypeScript e ESLint aprovados. Regressões executam o envio real do runtime com provedor e banco simulados, cobrindo botão, capa, remoção do texto interno, ausência de pedido, serviço sem preço, catálogo vazio e item rascunho. Sem envio real, sem migration e ainda sem publicação deste complemento.

Complemento da mesma correção local: conversa recente da Renata lida no WhatsApp confirmou a oferta de consultar horários “com o corretor responsável”, apesar da atividade individual. O perfil compartilhado das profissões foi reforçado para atendimento direto, em primeira pessoa nas ações executáveis pelo canal, sem repassar a rotina a um terceiro genérico. A orientação também é aplicada ao final do contexto do runtime, inclusive com prompt manual/histórico antigo; identidade humana, credencial própria e presença física não são atribuídas ao software. Os textos padrão de objetivo, vocabulário e fechamento do corretor foram alinhados. Empresas mantêm sua representação de recepção; intervenção humana real continua explícita. 177 testes direcionados passaram, incluindo armazenamento dos perfis e separação empresa/profissão. O comportamento de uma nova resposta gerada pela IA ainda requer reteste real após publicação. Complemento ainda local.

Publicação deste complemento concluída em 11/09/2026, às 21h27 BRT: commit `8c6df82` enviado à master, implantação Vercel `dpl_3VsEKfNNnHVWejbs94x7HHHFmd9n` em Ready com os aliases `www.connectyhub.com.br` e `connectyhub.com.br`. O log confirmou o mesmo commit e build concluído. Sem migration adicional. Validação pré-publicação: 177 testes, TypeScript e ESLint aprovados. O envio real do botão e a nova resposta do agente após a implantação ainda dependem do reteste do usuário; não foram enviadas mensagens de teste. Registro pós-implantação mantido localmente para o próximo conjunto, sem disparar nova publicação apenas documental.

## Identificação do lead compartilhada — 11/09, posterior à galeria

O titular relatou seu CRM com o nome da agente. Código confirmou duas entradas permissivas: memória podia promover nome inferido de qualquer trecho da conversa e o leitor de resposta estruturada aceitava texto curto sem contexto de identificação. A origem exata do registro de produção não foi auditada nesta etapa.

Correção comum, sem filtro por profissão: apresentação explícita e resposta direta à pergunta de nome são capturadas antes do atendimento, mesmo sem catálogo ou memória habilitada. Memória não promove o nome proposto pela IA sem evidência de fala do lead. Nome legado proveniente da memória sem evidência deixa de ser identidade confirmada; coincidência com o nome do agente sem confirmação recebe marca de reconfirmação. Valores antigos não são apagados em massa e homônimos confirmados são preservados. A resposta válida atualiza nome e evidência no CRM; o fluxo preserva atualizações mais recentes de cobrança.

Pergunta no início sem insistência; em compra/reserva, coleta quando necessária. No encerramento sem conversão, oferece uma última pergunta se o nome continuar desconhecido, respeitando recusa e evitando novo envio em cortesias posteriores. Empresa no nome do WhatsApp continua motivando pergunta sobre a pessoa. Agenda WhatsApp não executa nova reserva sem nome resolvido; conserva a oferta para continuação, sujeita à validade/disponibilidade, sem afirmar reserva antes da gravação.

Validação local: 174 testes distintos dos oito arquivos de identificação, agenda, memória, cobrança, histórico, encerramento e catálogo passaram (172 na rodada conjunta e duas regressões adicionais de coincidência de nomes na rodada final de identificação, com 23 testes). TypeScript e ESLint aprovados; publicação autorizada. Sem migration, sem envio de mensagens ou reservas reais, sem limpeza direta do CRM de produção. Comportamento de nova resposta da IA e correção do nome ao responder ainda dependem de reteste em produção.

Identificação publicada em 11/09/2026, às 21h45 BRT: commit `8e6485d`, Vercel `dpl_8ZmV9WsBnZvDBumCZaPAJhowiLfq` Ready. Inspeção do próprio domínio `www.connectyhub.com.br` confirmou esta implantação e ambos os aliases públicos; log de build confirmou o mesmo commit. Sem migration. O reteste real da conversa e da atualização do nome no CRM continua pendente; não foram enviados testes de WhatsApp. Registro pós-publicação mantido localmente para o próximo conjunto documental.

## Agente da loja vinculado ao comportamento — 11/09/2026

Implementação compartilhada: Comportamento do agente passa a oferecer apenas “Atender na loja e nos produtos” e modo Observador/Assistente/Vendedor ativo. O bloco duplicado com playbook e superfícies foi retirado da configuração do catálogo. A preferência antiga de ativação/modo é apresentada no primeiro acesso e preservada até o usuário salvar a configuração do agente; não há migration. Pausa do agente desliga o atendimento efetivo sem perder as preferências.

O runtime deriva a atividade do agente, preserva profissão versus empresa e usa o vínculo explícito da conversa, depois o agente atribuído ao produto, o padrão da empresa e um atendente elegível. Controladores globais internos e registros arquivados não podem assumir a identidade pública. Preferências explicitamente desabilitadas são respeitadas. Sessões antigas não restauram nome de visitante rejeitado pelo cadastro atual; coincidência com nome do agente exige evidência de apresentação do lead. Mensagens de outro atendente ficam preservadas no banco, mas não são reapresentadas como mensagens do agente atual. Ações rápidas, abertura e resposta de contingência de agendamento deixam de sugerir revisão de pedido; itens de venda continuam podendo usar checkout no mesmo catálogo.

A consulta administrativa de leitura confirmou um controlador interno anterior à Renata com persona Rafael Nunes; o fallback antigo pelo primeiro registro explicava a identidade pública incorreta. No navegador de auditoria, o dock apareceu após carregamento na loja e no imóvel. A ausência no navegador do usuário ainda não teve uma causa específica comprovada; foi adicionada repetição limitada para falhas transitórias de rede/servidor, preservando a opção de privacidade de rastreamento.

Validação pré-envio: 236 testes em oito arquivos, TypeScript e ESLint aprovados. Prévia isolada com o componente real validou layout em 1440 e 390 pixels, alternância da ativação/modo e recuperação do dock após HTTP 503 tanto na loja quanto no produto. Sem mensagens, cobranças ou agendamentos reais. Envio ao GitHub autorizado pelo usuário após os testes; implantação e reteste de identidade pública ainda pendentes neste registro.

Publicação concluída em 11/09 às 22:25 BRT: commit `2abf355`, implantação Vercel `dpl_8wTSfABdQTPbkuQuBnhW1QqT6U37` Ready, vinculada ao domínio principal e ao alias sem www. A loja pública passou a exibir Renata Macedo. Na página do imóvel, a verificação posterior encontrou cancelamentos repetidos da consulta de sessão: o rótulo de rastreamento alternava entre plataforma e organização, sem mudança do agente, lead ou produto. Uma resposta efetivamente concluída trouxe a Renata habilitada, mas as reinicializações impediam a presença estável na página.

Correção complementar local: a assinatura usada pelo dock trata essa variação de rótulo como a mesma sessão quando há organização. Mudanças reais de organização, agente, lead, produto, vínculo ou token continuam provocando nova consulta; o contexto global de rastreamento, a autorização do servidor e a opção de privacidade não são alterados. Trinta alternâncias simuladas de escopo com resposta atrasada mantiveram o botão visível, com uma única consulta em cada superfície (loja e produto). 38 testes direcionados, TypeScript e ESLint aprovados. Publicação e reteste público deste complemento pendentes neste registro.

O titular explicitou o propósito do agente onipresente: continuidade nos dois sentidos entre WhatsApp, loja e produto, com falas no arquivo do mesmo lead e contexto dos itens visitados. Relatou que Gustavo já se comporta assim. A auditoria de código confirmou gravação das falas da loja e leitura pelo CRM/WhatsApp; isso não equivale a um teste real de ida e volta da Renata. A memória estruturada e a associação da identidade estão em conferência; nenhuma mensagem real foi enviada para validar essa continuidade.

Complemento publicado às 22:44 BRT: commit `bfd4274`, implantação `dpl_FkAjWntw85T5BWG2KXWhaPnrA6hR` Ready. Inspeção do domínio principal confirmou a implantação e os dois aliases. Navegador real abriu a página pública do Ipiranga, encontrou o botão “Abrir agente da loja Renata Macedo” e abriu o painel com a mesma identidade, contexto do imóvel e ações de dúvidas/agendamento. Nenhuma mensagem foi enviada; essa verificação confirma carregamento/identidade, não a resposta gerada nem a retomada WhatsApp. Registro pós-publicação mantido localmente para evitar deploy só documental.

Auditoria de continuidade (somente leitura) identificou pendências além do carregamento: as falas da loja persistidas alimentam o arquivo do CRM e o contexto recente do WhatsApp, porém não entram diretamente na extração de `lead_memory` (que usa apenas mensagens WhatsApp). A retomada usa até dez falas da loja abreviadas a 320 caracteres; não é memória integral consolidada. A rota de mensagem tolera falha de persistência e pode retornar resposta sem registro. Visitantes anônimos não têm backfill explícito das falas quando passam a ser identificados; a leitura WhatsApp pela loja exige `conversationId`. O resolvedor de tracking valida lead/conversa dentro da organização, mas ainda precisa exigir que ambos pertençam ao mesmo lead para evitar associação inconsistente; não houve exploração em produção. Para itens de agendamento, abertura e convite usam texto fixo antes da comparação contextual dos itens de venda, embora a geração receba os produtos visitados. Faltam teste integrado de gravação na loja → resposta WhatsApp com os fatos da loja e reteste real da Renata. Essas pendências não foram alteradas pelo complemento de carregamento.

## Continuidade global entre WhatsApp e loja — complemento de 11/09

O titular confirmou o modelo desejado pelo teste da Luna na BuffaloMass: botão de produto recebido no WhatsApp abriu a página com a Luna atendendo. A leitura do navegador conferiu botão, vínculo da URL, identidade e contexto do item; nenhuma mensagem foi enviada pela tarefa. A correção abaixo é compartilhada por todos os agentes e não muda preferências de ativação, modo ou profissão dos clientes.

Implementado localmente: vínculo canônico entre conversa, lead e telefone na organização; seleção do atendente da conversa e recuperação da conversa do agente escolhido quando só há lead identificado. Sessão antiga de outro lead, inclusive a variante sem lead mas ligada a outra conversa, não pode substituir o novo contexto. Atualização condicional da sessão impede sobrescrever mudança concorrente de identidade. Mensagens anônimas sem vínculo são associadas somente ao identificar a mesma sessão; mensagens legadas sem lead da conversa correta continuam recuperáveis, sem aceitar lead divergente. O histórico de outros atendentes permanece armazenado, com distinção de autoria.

A rota pública exige persistência da fala antes de gerar resposta e da resposta antes de devolvê-la como sucesso; falha retorna indisponibilidade, sem identificador fictício. O contexto recente da loja preserva detalhes além dos antigos 320 caracteres (até dez mensagens, 4.000 caracteres por mensagem e 8.000 no conjunto, mantendo o registro completo no banco). A extração de memória existente no WhatsApp inclui essas falas com autor, canal e data e é aguardada após o envio. Usa a mesma operação medida, sem segundo job de IA. A primeira retomada com uma fala WhatsApp e fala persistida do lead na loja já pode consolidar. Nome exige evidência de apresentação/resposta direta; menções do agente não viram identidade. Abertura contextual também compara itens de agendamento e orienta a agenda, preservando os fluxos de venda.

Limites: conversa exclusivamente na loja é registrada no arquivo do lead, mas não dispara extração duradoura independente; a consolidação ocorre na retomada WhatsApp com memória habilitada. Histórico recente é limitado, não transcrição ilimitada. A rota de chat ainda não tem recibo idempotente por mensagem: repetição manual após falha ao salvar a resposta pode gerar nova operação medida, como no fluxo anterior. Não houve migration, reserva, pagamento ou teste de envio real. Verificação integrada usa funções reais de persistência/leitura/extração com banco e provedor simulados; não equivale a comprovar uma nova resposta da IA em todos os clientes. Publicação autorizada; revisão e validação final em andamento.

Validação final: suíte completa com **1.499 testes em 160 arquivos** aprovada; após a última regressão de sessão legada, **49 testes** de vínculo/rastreamento/memória passaram novamente. TypeScript, ESLint dos arquivos alterados e diff-check aprovados. Revisão independente reproduziu e confirmou as correções de identidade com cookies reais do contrato, seleção de agente e histórico legado. Nenhum achado dessa revisão ficou aberto. Envio autorizado à master e implantação em andamento; conferência pública posterior e reteste real do usuário ainda pendentes.

Publicado em 11/09/2026 às 23:07 BRT: commit `10f45a0`, implantação Vercel `dpl_95xvveFf2jwNYDJMCcneLKBt1jcc` Ready. Log de build confirmou o commit, e inspeção do próprio domínio principal confirmou esta implantação e ambos os aliases. Depois da publicação, abas novas no navegador abriram o atendimento Renata Macedo no imóvel Ipiranga com ação de agendamento e Luna no link do produto recebido pelo WhatsApp. Nenhuma fala, compra ou reserva enviada. Isso confirma carregamento e identidade pública; a ida e volta completa com nova fala e consolidação real de memória continua para o teste do titular. Registro posterior ao push mantido localmente para evitar implantação apenas documental.

## Agente ausente no acesso público — 12/09/2026

O titular voltou a relatar ausência do dock na página do Ipiranga. Reproduzido no perfil Chrome usado pelo cliente: POST de sessão do agente retornou HTTP 403, `Contexto da loja nao autorizado.`, com ausência de token assinado na requisição. A conferência de variáveis de Production na Vercel comprovou que `TRACKING_PUBLIC_TOKEN_SECRET` não existia. O código de loja/produto/checkout depende dela para emitir a assinatura de organização; acessos com vínculos/sessões anteriores podiam passar por outras validações, portanto a conferência anterior não cobriu o primeiro acesso sem esse vínculo.

Chave aleatória de 256 bits configurada como variável sensível somente em Production, sem gravar valor no repositório ou em relatório. Nenhum bypass adicionado ao código, configuração da Renata ou opção de privacidade alterada. Reimplantação do mesmo commit `10f45a0` solicitada para carregar a variável; sem migration. Os 23 testes de assinatura, vínculo do agente e estabilidade de contexto passaram. Confirmação da nova implantação, resposta HTTP e presença do dock após recarga ainda em andamento neste registro.

Correção publicada e observada: implantação `dpl_5dWumMiLrPrWrfHSX3cKBmNZWZj7` Ready, aliases principal/com www, mesmo commit. A requisição do navegador passou a incluir assinatura e retornou HTTP 200 com `enabled: true` e agente Renata Macedo; o painel abriu na loja. Em navegador separado, acesso direto ao produto Ipiranga sem parâmetros de lead/conversa também exibiu o botão e abriu o atendimento Renata Macedo, com contexto do imóvel e ações de dúvidas/agendamento. Nenhuma mensagem, pagamento ou reserva enviada. Nenhuma alteração de código necessária; registro operacional permanece local para o próximo conjunto documental. A falha de configuração de produção está corrigida; esta verificação não comprova toda a continuidade de mensagens da conversa.

## Troca de pagamento na mesma conversa — 12/09/2026

O titular apresentou novo print: pedido de cartão recebeu explicação sem botão; pedido posterior de link enviou Pix; correção rejeitando Pix produziu outra promessa sem acesso. Regressão com as frases do print e produto fictício reproduziu dez falhas no runtime anterior. Causas: o filtro genérico de dúvidas interrompia a recuperação ao encontrar “como”, a leitura de método aceitava o Pix negado ao final da frase e a memória desconsiderava a escolha feita em uma pergunta. O guarda de respostas não cobria as duas formas de anúncio sem botão vistas no print.

Correção compartilhada: seleção de método separada do consentimento para criar cobrança; perguntas sobre usar cartão reabrem somente uma sessão existente. Escolha do cliente tem precedência sobre oferta incorreta da IA e persiste por pedido/conversa/organização/instância, inclusive após corte do histórico recente. O botão abre o checkout do mesmo pedido com cartão selecionado; retorno explícito para Pix reutiliza o código válido. Expiração do código Pix permite abrir o checkout de cartão após validação, sem gerar outra cobrança. Estados pagos, incertos, bloqueados, cancelados e métodos indisponíveis continuam protegidos; método indisponível não vira Pix silenciosamente. A sessão consultada também precisa pertencer ao pedido. Promessas sem execução recebem substituição controlada. A retomada automática usa a mesma preferência no botão, sem alterar a cobrança efetiva.

Validação: **1.528 testes em 161 arquivos** aprovados na suíte completa; depois do complemento da retomada, **127 testes em cinco arquivos** passaram. TypeScript e ESLint aprovados. Casos cobrem frases do print, pedido genérico de link, histórico truncado, troca de volta para Pix, dúvida sobre juros, recusa de compra, alteração de endereço, atendimento humano, agendamento, expiração, conferência financeira e isolamento da preferência. Sem migration ou alteração manual em pedidos/configurações. Banco, gateway e envio WhatsApp simulados nas regressões; não houve envio real, cobrança ou cancelamento de Pix. Publicação já autorizada, em preparação; reteste real pelo titular permanece necessário para observar a entrega na conversa.

### Reset autorizado das conversas de teste — 12/09, 14h53 BRT

O titular pediu reinício do próprio número com Gustavo e Luna como primeiro contato. Confirmado que ambos compartilhavam o mesmo lead nesta empresa e que esse lead tinha somente essas duas conversas. Backup privado local fora do Git preservado. Atendimento anterior e lead arquivados, com liberação dos identificadores de contato; criados um lead novo e duas conversas vazias. Os cinco pedidos antigos permaneceram integralmente inalterados e vinculados ao registro arquivado. Sete follow-ups pendentes/falhos desse contato foram encerrados como ignorados, e 29 aprendizados extraídos especificamente dessas duas conversas saíram da seleção ativa de memória, preservados como arquivo.

Verificação por leitura após a operação: lead novo sem metadados anteriores, duas conversas sem mensagens/prévia/data de última mensagem, nenhum pedido, sessão de loja, mensagem web, decisão de oferta ou perfil de automação vinculado ao novo lead. Nenhum aprendizado dessas conversas permanece com a tag ativa. No painel, os atendimentos novos do Gustavo e da Luna apresentaram “Sem mensagens salvas”; os atendimentos antigos continuam visíveis como arquivados na lista Tudo. Operação de dados sem publicação de código, envio WhatsApp, alteração de cobrança ou cancelamento de pagamento. O usuário fará o próximo teste; reset de contexto não comprova correção do incidente de checkout. Para o teste limpo, iniciar pelos chats WhatsApp atuais e pelos links que forem enviados no novo atendimento; páginas de checkout antigas continuam ligadas aos pedidos arquivados.

### Novo incidente e correção isolada — 12/09, após o teste das 12h30

Registro pós-publicação preservado do checkout original: publicado em 12/09 às 00:48 BRT, commit `1d33255` na master, implantação `dpl_BkpfV5GDXozVaV3V2533pu7RDmfn` Ready. Build confirmou o commit e concluiu compilação/TypeScript; consulta do domínio principal confirmou essa implantação e ambos os aliases. Dezesseis testes de retomada passaram novamente após ajuste de lint do teste. Alteração disponível para todos os agentes no runtime compartilhado. Nenhum teste real enviado pelo agente de desenvolvimento; observação da entrega na conversa permanece para o titular. O registro permaneceu local até esta integração para evitar outro deploy apenas documental.

A Vercel foi consultada e confirmou o conjunto anterior `1d33255` em **Ready / Latest / Production**, implantação `dpl_BkpfV5GDXozVaV3V2533pu7RDmfn`, desde 00:48 BRT. Mesmo assim, leituras do banco confirmaram pedido explícito de cartão seguido apenas de áudios/texto, sem botão ou fallback, e sessão ainda Pix pendente. As execuções `completed` representavam respostas da IA, não a recuperação do checkout. Configuração de cartão habilitada; sem tentativa de cartão, revisão pendente ou trava encontrada para o pedido.

Reprodução fictícia identificou bloqueio de “muda pra mim”, seleção vazia ao recuperar o resumo de um pedido já confirmado, “?” e reclamação completa fora do caminho de recuperação, além de alegações sem execução não cobertas. Correção local no runtime compartilhado recupera a mesma sessão com cartão selecionado, preserva itens/quantidades e bloqueia mudanças reais não resolvidas. O transporte também passou a exigir rejeição definitiva antes de repetir o botão em outro formato; 408/5xx registra entrega incerta. **1.562 testes em 161 arquivos**, TypeScript e ESLint aprovados. Nenhum efeito externo de teste, migration ou publicação. Produção ainda na versão anterior; publicação deste novo conjunto e observação da entrega real permanecem pendentes. [Causas, evidências e limites](correcao-troca-pix-cartao-2026-09-12.md).

### Agenda direta — 13/09/2026

Implementação na base publicada `fb29bee`, preservando checkout e reset 0134/0135. O fluxo consulta vagas reais e registra a reserva com aceite atual, sem aprovação do responsável; mantém o horário durante a coleta do nome, confirma a persistência com local e trata alternativas, falhas e encaminhamentos duráveis. O painel preserva múltiplas faixas, permite bloqueios internos e define calendário padrão explícito. Avisos têm estado independente e proteção contra repetição incerta e reset concorrente.

Migration 0136 aplicada na VPS pela sessão administrativa do navegador, autorizada pelo titular. Configurações e contagens existentes preservadas por conferência transacional; zero recursos/reservas antes e depois. Funções, seis FKs dos encaminhamentos, RLS e permissões conferidos. A função de reserva teve a permissão exclusiva do serviço reafirmada diante de divergência encontrada no destino. Sem criação de configuração, visita ou envio real de teste. Suíte completa 2.550 testes/193 arquivos; complemento de 28 testes, ESLint e build de produção com TypeScript aprovados. [Plano, evidências e reteste](plano-agenda-direta-2026-09-13.md). Publicação do aplicativo em andamento; Renata ainda precisa cadastrar horários/local e escolher o vínculo correto do item/calendário.

### Reteste noturno e pacote prioritário — 13/09/2026, conferido às 23:26 BRT

Auditoria no WhatsApp pessoal: Gustavo 48 mensagens e Renata 43, do início acessível às últimas respostas de 22:34/22:29. P0 publicado antes do teste ainda falhava: anexo e botão selecionavam última menção em vez de citação; complemento de data não entrava na agenda; prosa prometia ações sem registro; prévia comercial acrescentava marca não cadastrada e contradizia o frete. A demora de cinco minutos da Renata teve retomada após intervenção humana registrada. Não há evidência de conflito entre navegadores.

Correção publicada na master em `4ecc86709f7fe874723f51993425e97a485434ad`, Vercel `dpl_3EJDTJDrx5PtetoDH222gxr6wCH5`, Ready/Latest/Production e domínio principal conferidos até 14/09 02:26 UTC. Citações são validadas no histórico, fotos antigas contraditórias exigem escolha explícita, agenda preserva o conjunto de mensagens atuais e bloqueia promessas sem ação. Prévias são recalculadas contra catálogo/frete e não confirmam versões inexistentes; indicação/fechamento automático dos anabolizantes identificados é contido. Sem migration nem alteração de configuração real.

Validação: 101 casos direcionados aprovados. Rodada geral final: 2.652 aprovados e uma falha SQL; arquivo reexecutado isoladamente com 10/10 aprovados, sem alteração financeira. Build, TypeScript e lint finais aprovados. HTTP `/` e `/login` 200, checkout fictício inexistente 404. Nenhum teste real de mensagem, pedido, pagamento ou reserva. [Auditoria, causas e limites](auditoria-reteste-gustavo-renata-2026-09-13-noite.md).

Pendências materiais: reteste do titular após publicação; imóveis da Renata sem recurso vinculado e calendário padrão vazio, embora a agenda tenha um recurso habilitado; não se deve inferir configuração nem afirmar reserva operacional. Alimentação e demais extensões continuam preservadas localmente e fora deste pacote prioritário.

## Alimentação retomada — 14/09/2026

Autorização explícita do titular revogou a pausa. Montagem por unidade, preços/limites cadastrados, revisão confirmada, busca completa e validações de entrega/cobrança implementadas e testadas; correções urgentes de 4ecc867 preservadas. Migration 0142 aplicada e verificada, seis novas funções restritas ao serviço, triggers ativos e índice válido. Nenhuma configuração real de montagem ativada. Aplicativo em publicação. [Evidências e limites](alimentacao-montagem-2026-09-14.md). Recursos de serviços/domicílio e retestes reais permanecem pendentes, sem bloquear esta entrega.


## Estúdio e transporte nativo Betel — 14/09/2026

Release `94d34012875830a2ed1130259b21d851ad95794e` publicada em produção: Vercel `dpl_J5eiTWsuSiX7F1jVFGYPJtTRNHV4`, Ready e aliases `connectyhub.com.br`/`www`, build concluído às 17:40 BRT. Inclui layout cliente e separação administrativa API de AI / Estúdio de Voz e Áudio, transporte nativo Betel e quatro adaptadores internos de áudio ainda sem rotas públicas. Isso não conclui a expansão das modalidades nem ativa novas tarifas.

Mapa de origem nativa da Betel confirmado no ambiente de produção e aceito pelo parser real: API transporta os links da Betel e webhook não cria outro CRM para as instâncias API dessa organização. Links legados permanecem. A tarefa proprietária da Betel confirmou oito requisições HEAD de quatro links legados, com destinos corretos e contadores inalterados; nenhum clique/envio real foi gerado. Aplicação/login/documentação retornaram200 e API de voz sem credencial401. Integração consolidada aprovada em40 testes de transporte, webhook nativo e links.

## Atendimento aos responsáveis — 14/09/2026

Correção focada `0a8e2bb` integrada localmente à release atual, build e TypeScript finais aprovados; publicação em andamento. Reconhece variante móvel brasileira com/sem nono dígito, usa responsáveis atuais por agente e revalida antes de IA/voz/envio e follow-up. Preserva histórico técnico e avisos administrativos; nenhuma mudança cadastral ou migration.100 testes focados aprovados na base integrada. [Causa, verificações e limites](correcao-responsaveis-whatsapp-2026-09-14.md). Reteste real após publicação permanece pendente.

Publicação da correção confirmada às 18:00 BRT: `fe81625d`, Vercel `dpl_DFt5MJAooejHXPjnKTMUma8u2yZ5` Ready e aliases principais. Relatório anterior registra as verificações; nenhum teste real foi disparado. Registro pós-publicação mantido para o próximo pacote, evitando deploy apenas documental.

## Assets privados do Estúdio — preparação local em 14/09

Implementados arquivos privados na VPS com ticket de uso único, escopo organização/projeto, revalidação de contrato/chave e reserva/liberação de armazenamento. FFmpeg mede duração por decodificação com limite de30 minutos/20 MB, sem URLs externas, sem usar duração declarada pelo cliente. Upload, download e exclusão exigem autorização; confirmações são recuperadas após reinício. Não há consumo de fornecedor ou débito de IA nesta etapa.

27 testes dirigidos passaram (SQL PostgreSQL local, transporte HTTP local, isolamento, duração sintética e regressões do relay), além de TypeScript/lint. Migration0148, nova imagem com FFmpeg, volume privado incluído no backup e flag `STUDIO_ASSETS_ENABLED` ainda **não publicados/ativados**. Isso não conclui as modalidades do Estúdio; operações, liquidação, ferramentas da interface e ativação comercial continuam em desenvolvimento. Nenhum arquivo pessoal ou geração paga utilizado nos testes.

## Expansão do Estúdio — base aplicada em14/09,20h BRT

Migrations0148/0149 aplicadas transacionalmente após ensaio com rollback no destino.
Quatro tabelas Studio comRLS e acesso de serviço, bucketconnectyhub-studio privado;
12 capacidades inicialmente desabilitadas, sem alteração de tarifas existentes.
Imagem relaystudio-20260914 comFFmpeg construída e validada como usuário node;
publicação da aplicação e troca do processo ainda em andamento.

Backup operacional passou a incluir configuração e volume privado do relay.
Arquivo connectyhub-20260914T224327Z.tar.gz,569.500.068 bytes,
SHA256cf302ce5aef22ad3a146fd86a773a305ba651187d609a849b8374fa25396cf0f;
conteúdo dos arquivos internos conferido. Esta cópia ainda está na VPS.

Testes sintéticos reais de nove modalidades (incluindo salvamento e download de
dublagem) passaram; dicionários recusados por permissão específica da chave.
Total conservadorUS$0,650437 deUS$1 autorizado. Referências e limites em
[plano de custos do Estúdio](plano-custos-estudio-audio-2026-09-14.md).
Transporte real testado não comprova todos os percursos comerciais painel/carteira.

Validação final local: 2.902 testes em 240 arquivos passaram com dois workers,
ESLint e build Next.js/webpack com TypeScript e 108 páginas passaram. A rodada
anterior no paralelismo padrão teve apenas timeouts nos testes PGlite.
Relay atualizado e `/health` confirmou Live, uploads e Studio assets; diretório
privado do Estúdio com modo 0700 e usuário node. Flags da aplicação configuradas
para a próxima publicação; capacidades financeiras continuam fechadas até confirmação.

### Publicação e teste real do Estúdio — 14/09/2026, 20:32 BRT

Publicação integrada `7fd9fe3c` e correção `47c58ab5` concluídas. Último deploy
`dpl_JTpZ5ytexd1WK7ySgka9mY11ZU7D`, Ready, com os dois domínios de produção.
O pacote `17731ed` está incluído por ancestralidade. A correção aceita IDs de modelo
com versão decimal no formulário, mantendo a validação pela lista permitida.

O teste real encontrou as duas funções novas ainda ausentes do registro do Inngest.
PUT `/api/inngest` respondeu 200, `Successfully registered`, `modified: true`;
`connectyhub-connectyhub-studio-operation` e `connectyhub-connectyhub-studio-recovery`
foram verificadas no banco da VPS. O evento foi reenviado com o mesmo recibo,
sem criar outra reserva. Próximas publicações devem conferir esse registro;
não presumir que o polling sozinho já sincronizou funções novas.

Gemini 3.1 TTS habilitado com as tarifas existentes de entrada/saída, sem somar
caracteres. Teste sintético no painel Betel Voz concluiu o recibo
`e33f7b71-1570-4546-a612-da9fb70f31fb`: 16 tokens de entrada, 172 de saída,
8,2944 créditos debitados, reserva final zero (cotação máxima 393,9696).
Repetição pela interface recuperou o mesmo recibo; banco confirmou exatamente
um evento de uso e um débito. WAV de 257.324 bytes/5,36 segundos, SHA-256
`542fdee7a3ef63eeea64f15991f22b7683b8ea25261f90cbbdf20e0821ab8234`, decodificado
sem erro pelo FFmpeg e carregado pelo player do navegador. Resultado de teste
removido de forma idempotente; recibo e débito preservados. Nenhum clone de cliente
ou arquivo pessoal foi usado. Evidências privadas ficam no diretório temporário
`connectyhub-studio-provider-tests`; não versionar chaves ou arquivos de clientes.

Upload/download real de asset privado também passou: 201/200, hash igual,
5,16 segundos aferidos, acesso anônimo 401 e exclusão idempotente.
A cópia do backup `connectyhub-20260914T224327Z.tar.gz` foi concluída fora da VPS,
em `C:/Users/conne/Documents/ConnectyHub-private-backups`, com tamanho e SHA-256
iguais aos acima e ACL restrita. É um snapshot anterior às migrations 0148/0149,
não uma cópia do estado posterior ao teste; não equivale a backup externo automático.

Total conservador dos testes: US$ 0,653893 de US$ 1 autorizado. Referência calculada,
não fatura: custos individuais ausentes continuam contabilizados pelo teto reservado.
Não resta reserva de teste aguardando geração. Novas modalidades ElevenLabs seguem
desabilitadas comercialmente: falta login na conta proprietária da chave para
confirmar tarifas e ajustar apenas `pronunciation_dictionaries_write`. A autorização
do recurso já existe; a pendência é acesso à conta correta. Gemini 2.5 segue
desabilitado por falta de tarifa correspondente. TTS/clonagem já existentes não
tiveram tarifas alteradas. As demais modalidades passaram no transporte sintético,
mas ainda não no percurso comercial completo painel/carteira.

### ElevenLabs e clareza dos créditos — 14/09/2026, 21:32 BRT

Conta proprietária da chave Connectyhub confirmada no painel ElevenLabs (Creator).
A comparação privada da chave foi positiva; somente a permissão de escrita de
Dicionários de Pronúncia foi habilitada. Reteste sintético respondeu200; sem
variação observada de créditos nem cabeçalho individual de custo. Total conservador
US$0,673893 deUS$1: osUS$0,02 adicionais continuam contados pelo teto.
Não registrar a credencial aqui. Dicionário comercial continua fechado até comprovar tarifa.

Tabela ElevenAPI autenticada confirmou ScribeUSD0,22/h, isolamento/trocaUSD0,12/min,
v2/v3USD0,10/1000caracteres e dublagemv1 sem marcaUSD0,50/min. O valorUSD0,33/min
é da opção com marca e não se aplica ao transporte atual. Alinhamento acompanha
STT conforme documentação; desenho cobra os caracteres explícitos uma vez para
três prévias, salvar usa slot sem outra geração. Oito tarifas novas foram preparadas
comUSD×6×4/R$0,01 e mínimo5; modelos permanecem DESABILITADOS nesta conferência.
As linhas financeiras preexistentes foram comparadas e preservadas integralmente.

Relato do titular e print mostraram cotação393.9696 ao lado de saldo48.352.
O valor é o limite de uma operação, não cota do fornecedor. O endpoint usa a
organização/projeto autenticados; detalhes/listagens exigem ambos os vínculos,
e custos administrativos exigem isPlatformAdmin. Não foi encontrado vazamento.
O cálculo Gemini usa entrada conservadora e máximo8192tokens de saída; SQL impede
liquidação acima da reserva. O teste anterior debitou8,2944 e zerou a reserva.

Correção local elimina consulta manual e calcula o custo com debounce600ms.
Descarta respostas antigas, bloqueia geração sem cotação e preserva o teto preciso
no X-Max-Credits. Exibe “Custo máximo deste áudio: até394créditosConnectyHub” para
esse caso, arredondando para cima apenas na tela. A ação vira Gerar áudio e depois
Ver resultado/Acompanhar; recuperar recibo conhecido usaGET. Custo final tem resumo
com duas casas e precisão original nos detalhes. Nenhum saldo/cobrança foi ajustado.
Prévia local desktop/mobile390px sem overflow, cotação sem geração, recuperação
sem segundoPOST e erro de tarifa com geração bloqueada conferidos.35testes dirigidos,
ESLint, TypeScript e build webpack108páginas passaram. Publicação em andamento.

### Estúdio publicado e modalidades ativadas — 14/09/2026, noite

Substitui as pendências de publicação/ativação acima: `2befee97ca81a2d2f8e8d38e716af372fefa3304`,
Vercel `dpl_GyTvdz29hRAD8juJSFoeYtJsN3M8`, Ready/Production e ambos os domínios
confirmados. O pacote17731ed está incluído. No painel real, preencher Gemini passou
a mostrar automaticamente “até394créditosConnectyHub”; transcrição mostrou5créditos,
sem iniciar geração nessas duas verificações. Resultado de limpeza abriu no player
autenticado, readyState4, duração5,154853s e sem erro. Não houve outro deploy.

Oito modalidades ElevenLabs agora habilitadas com a tabela conferida: transcrição,
limpeza, troca de voz, alinhamento/legendas, diálogo, desenho, salvamento de voz
desenhada e dublagemv1 sem marca. Gemini3.1 permanece habilitado. Dicionários e
Gemini2.5 Flash/Pro permanecem fechados por falta de tarifa comprovada.

Cada uma das oito novas modalidades passou em uma operação sintética real com
worker publicado, resultado privado, exatamente1evento de uso/1débito, reserva0,
repetição recuperando o mesmo recibo e acesso de outro projeto recusado. Arquivos
de áudio e as três prévias de desenho passaram em hash/FFmpeg; transcrição e
alinhamento também em SRT/VTT. Voz desenhada salva conferida no fornecedor.
A criação usou helper administrativo chamando voiceAccess e a lógica real, com
evento no Inngest da VPS e execução na Vercel. Não equivale a testar todas as
rotas públicas com chave nem todos os formulários de ponta a ponta. Rotas públicas
e de painel sem autenticação responderam401. Nenhuma voz real de cliente foi usada.

Foram debitados231,48créditosConnectyHub no total desses oito testes, sem ajustes
artificiais de carteira. Resultado e asset sintéticos foram excluídos de forma
idempotente; voz de teste removida do fornecedor e marcada excluída. Recibos
financeiros preservados. Linhas preexistentes de features/modelos/tarifas ElevenLabs
comparadas com o snapshot e integralmente preservadas.

Total conservador de toda a rodada: **US$0,959893 deUS$1**; margemUS$0,040107.
Valores sem cabeçalho individual mantêm o teto contabilizado; não é uma fatura
nem medição do custo médio. Nenhuma nova geração programada. Evidências privadas
em `%TEMP%/connectyhub-studio-provider-tests/commercial-final-audit.json` e relatórios
por modalidade; [tabela e limites](plano-custos-estudio-audio-2026-09-14.md).
Registro pós-publicação mantido para o próximo pacote, evitando build apenas documental.

### Fechamento comercial e descoberta do Estúdio — 14/09/2026, 22:05 BRT

Complemento `d79872ca` publicado pelo deploy `dpl_GKbCh48xckHTKhAJdNwzwKBcigoT`,
Ready/Production, com `www.connectyhub.com.br` e `connectyhub.com.br` conferidos.
Inclui o pacote17731ed por ancestralidade e os registros da ativação anterior.
Corrige o rótulo do download OpenAPI de Voz e completa os dados estruturados
da home/documentação e as descrições em llms.txt/llms-full.txt.

Seis páginas públicas responderam200; HTML da home confirmou seção Estúdio e
aviso de contas gratuitas/teste sem geração ilimitada. JSON-LD publicado parseado
com sucesso: SoftwareApplication inclui Voz e a documentação possui WebAPI de Voz.
OpenAPI1.1.0, guia e descrições de disponibilidade conferidos; bundle da documentação
contém o rótulo corrigido e não contém o anterior. Não é prova de indexação/ranking.
ESLint, sete testes docs/admin e build webpack/TypeScript/108páginas passaram.
Admin foi auditado no código publicado e testes, sem novo login administrativo.

[Quadro completo e limites](auditoria-escopo-estudio-2026-09-14.md). A execução
autorizada para as oito modalidades e apresentação comercial está concluída.
Dicionário e Gemini2.5 continuam fechados por evidência financeira ausente;
os caminhos para obter essa evidência estão no quadro. Nenhuma geração adicional,
contato externo ou alteração de plano. Orçamento conservador mantidoUS$0,959893.
Este registro posterior fica local para o próximo pacote, sem deploy documental.

### Tarifas complementares autorizadas — 14/09/2026, 22:15 BRT

O titular substituiu a exigência de custo exato para os recursos pendentes por
autorização explícita para previsão, implementação e teste. Cadastro isolado
preparado conforme [tabela versionada](studio-tarifas-complementares-2026-09-14.json):
dicionário5créditos por criação/nova versão, custo externo assumido0 e **não
confirmado gratuito**. Consulta/replay/aplicação não recebem taxa adicional;
TTS mantém a cobrança anterior. Metadata financeira e evidência administrativa
identificam a hipótese; painel/guia passam a informar tarifa provisória.

Receita nominalR$0,05/op cobre custo externo atéUS$0,008333 antes de infraestrutura,
impostos e taxas; para preservar4x, custo atéUS$0,002083. Não é margem garantida.
ContaCreator e FAQ da assinatura consultadas: uso deTTS é por caractere, dicionário
não tem linha específica na tabela. HTTP200/delta0 anterior é apenas corroborativo.

Google[preços oficiais](https://ai.google.dev/gemini-api/docs/pricing) confirma
2.5FlashTTSStandardUSD0,50/Mtokens entrada e10/Msaída; ProUSD1/M e20/M.
TarifasCH Flash0,0012/inputtoken+0,024/outputtoken, Pro0,0024+0,048, mínimo5
uma vez por operação, sem alterarGemini3.1. Modelos existentes `external_ai`
preservados: apenas novas tarifas da feature `voice_generation_audio` foram
inseridas. GETmodels autenticado200 para ambas as variantes, comgenerateContent;
não é teste de geração, quota ou qualidade. Nenhum POST ao fornecedor nesta rodada.

28testes dirigidos, ESLint e build webpack/TypeScript108páginas passaram.
Ainda falta confirmar publicação do aviso, ativação e cotação no catálogo real.
O orçamento conservador continuaUS$0,959893 deUS$1; não programar geração adicional.

### Complemento ativado e provisão ajustada — 14/09/2026, 22:20 BRT

`79faf148`, deploy `dpl_7dzkVNWpDkf5WNhGfCQK8uikGFPQ`, Ready/Production,
ambos os domínios conferidos. Dicionário e Gemini2.5Flash/Pro habilitados.
Catálogo real retornaavailable=true nas três variantes. Cotações sem geração:
dicionário5cr; texto sintético “Teste.” GeminiFlash até196,9224 ePro até393,8448cr,
reservas máximas de8192tokens de saída, não custo final nem débito realizado.
Recibo anterior recuperado com a mesma chave sem nova operação. Painel real
exibiu aviso provisório e cotação automática de5cr; botão de criação não clicado.
Guia público200 inclui aviso; capabilities anônimo401. Nenhuma geração adicional.

Refinamento explícito do titular: **provisão de custoR$0,0125/op e venda4x=R$0,05=5cr**.
Substitui a hipótese0 acima. A linha nova de dicionário e o snapshot confirmado
receberam essa provisão; custo efetivo do fornecedor continuaDESCONHECIDO.
Metadata identifica `internal_budget_provision_not_measured`, versão2 da tabela,
e evidência administrativa alerta PROVISORIA. O preço ao cliente não mudou.
Dois testes financeiros foram repetidos e passaram após essa mudança de premissa.
Não é lucro líquido medido. Testes reais de geração2.5 e percurso completo de criação
de dicionário ainda não realizados; transporte de dicionário já havia respondido200.

Comparação agente/Estúdio por leitura ao vivo: Gemini compartilha
`voice_generation_audio` e o mesmo resolvedor. Gemini3.1 mantém0,0024/inputtoken,
0,048/outputtoken e mínimo1. Variantes2.5 não tinham linhas nessa feature antes;
foram adicionadas com mínimo5, sem substituir3.1. AgentesEleven usam
`voice_reply_whatsapp`, API/Estúdio usam `text_to_speech`. Divergência preexistente
multilínguev2: agente0,24cr/caract/min50, API0,008cr/caract/min5; custos cadastrados
R$0,0006 eR$0,00005/caract respectivamente. Flashv2.5 agente0,006cr/caract/min5,
sem tarifaAPI. Uniformizar para a tarifa do agente aumentaria o preçoAPIv2 em30x;
isso foi comunicado à origem para decisão explícita, preservando as linhas antigas.
Não apresentar a divergência como causada pelo complemento ou como margem validada.

### Custo compartilhado e Financeiro por operação — 14/09/2026

O titular autorizou corrigir as duas tarifas antigas usando custo aproximado
e multiplicador 4, preservando operações passadas. Referência Creator consultada:
Multilingual v2 USD 0,10/mil caracteres; Flash USD 0,05/mil, com câmbio interno
R$ 6/USD. API v2 passa de 0,008 para 0,24 cr/caráter (mínimo 5); Flash agente
de 0,006 para 0,12 (mínimo 5). v2 agente permanece 0,24/mínimo 50.

Implementada referência de custo da API v2 à tarifa de agente do mesmo modelo,
sem copiar o mínimo comercial. A edição administrativa preserva a referência e
impede desativar sua base enquanto usada. Duas versões novas foram preparadas
inativas, para ativação após a publicação, mantendo custos/preços antigos intactos.

O Financeiro existente recebeu consulta administrativa por operação, com
custos históricos, ledger de débito/estorno, recibos/reservas, filtros e margem
nominal estimada; limite explícito de 2.000 eventos. A leitura real retornou
237 operações, 228 movimentos vinculados, nenhuma pendência e sem truncamento.
Filtro por modelo e largura de celular conferidos na prévia local; rota temporária
removida antes do build. Os 37 testes direcionados e ESLint passaram.

Detalhamento e limites em [custos de voz/Estúdio](centro-custos-voz-estudio-2026-09-14.md).
Margem de 75% refere-se ao crédito nominal antes das despesas; bônus e pacotes
reduzem o valor efetivo. Não é lucro líquido nem fatura conciliada. Nenhuma
geração paga adicional; permanece US$ 0,959893 do teto US$ 1. Este registro
prepara a publicação; a confirmação do deploy e da ativação é posterior.

### Chat do atendimento espelhando o WhatsApp — 27/09/2026, 23:50 BRT

Commit `8f074567` publicado (health confirma a versão) e migration `0172`
aplicada e registrada (backup em `backup_0172_conversation_messages`, 34 linhas).
A análise automática de foto/vídeo não sobrescreve mais a mensagem do lead:
fica em `payload.media_analysis.text` e o agente a lê como antes. O painel
passa a exibir foto, vídeo, figurinha, documento, contato e localização; reação
aparece sob a mensagem reagida. Fotos de produto, figurinhas e reações enviadas
pelo agente passam a ser gravadas no chat (antes só texto e áudio). Pendente:
conferência visual no painel logado. Observado na auditoria: o arquivo de mídias
dos leads tem 5.759 itens em `retry` (mídias antigas que o provedor não baixa mais).

### Centro de custo auditado — 28/09/2026

Tarifas do Gemini conferidas contra o site oficial (3.6/3.7/3.8 Flash: US$ 0,75 entrada e
US$ 3,75 saída por milhão até 31/12/2026, o dobro a partir de 01/01/2027, já cadastrado com
datas). ElevenLabs cadastrada acima do preço atual (US$ 0,10 contra US$ 0,08 por mil
caracteres). Câmbio de referência R$ 6. Margem mantida em ~4x sobre o custo (~4,4x no câmbio
real), por decisão do titular até a operação estabilizar. Assinatura da ElevenLabs
(US$ 22/mês) entrou como custo fixo no painel de custos. Furos corrigidos: análises de fundo
agora são aguardadas antes de encerrar a execução (antes podiam gravar o uso sem debitar); a
conciliação passou a concluir usos gravados e não debitados; usos sem tarifa aparecem como
aviso no painel de custos. Histórico não recuperado: 245 respostas de 01 a 10/09/2026 sem
tarifa (≈ R$ 18 de custo), por decisão de não repreçar consumo antigo.

### Publicação na VPS — cumprimento das campanhas no horário real — 28/09/2026, 16h59 BRT

Primeira publicação deste chat pelo processo novo da VPS (`deploy/README.md`). Commit
`c5bd05cac38f8b8a44b3a04ea2a077fee01978ec` preparado no slot a (porta 3130); candidato conferido
com health/versão, `/` e `/login` 200, `/dashboard` 307 sem sessão, API protegida 401 e Inngest
exigindo assinatura (mesmo comportamento do slot b, inclusive `/docs` 404 nos dois). Ativado o slot a;
health público confirmou o SHA. Slot b mantido com `25ebc41a` para retorno. Builder parado após o
build. Nenhuma migration e nenhuma função Inngest nova.

Mudança publicada: a geração das campanhas recebe o horário de Brasília de cada post e a regra de
cumprimento; no envio, "bom dia/boa tarde/boa noite" fora do período é trocado pelo cumprimento da
hora real (corrige também posts já programados). Causa: o post das 14h40 do Gustavo saiu com
"boa noite, encerrando o dia", porque a IA só recebia a data inicial em UTC.
Auditoria da migração feita antes da publicação: produção no VPS (Caddy), `25ebc41a` já continha as
correções deste chat de 28/09 (acentuação, cobrança, cardápio, contatos); webhooks, execuções dos
agentes, campanhas e cobrança seguiram normais antes e depois das 14h.

### Votos em enquetes de grupo viram lead e convite no privado — 30/09/2026

Commit `82c7bef3` publicado na VPS (slot b; slot a com `9e969fac` para retorno) e migration `0174`
aplicada e registrada (backup `backup_0174_whatsapp_group_invites`). Voto em enquete postada por
agente da empresa grava pergunta/opção/grupo/agente em `leads.metadata.poll_votes` (último voto vale) e
entra na fila `whatsapp_group_invites` do agente autor; convite 1 h após o último voto, 8h–21h,
uma vez por enquete, sem responsável, números da empresa, quem já conversa no privado, opt-out ou
agente desligado. Enquete da Luna de 30/09 (10h19, Elite CLUB): 24 votos de 7 pessoas processados;
5 convites enviados às 12h20/12h25 (Erick, José Daniel, Márcio, Antônio, Ivan); Eliane pulada por ser
responsável; Magno pulado por já conversar no privado. Pendência menor: nome do perfil em minúsculas
sai como está ("marcio").

### Canais com foto do produto e botão "Ver produto" — 30/09/2026

Commit `06744244` publicado na VPS (slot a; slot b com `82c7bef3` para retorno). Post de produto em
canal agora sai como foto + legenda + link escrito (canais não aceitam botão; antes a foto se perdia e
só ia texto/áudio); transporte não converte link em botão para `@newsletter`. Texto do botão de produto
deixou de vir da IA (a Luna postou carrossel com "Chamar no privado" levando à página do produto): vale o
texto do lojista/cadastro ou "Ver produto", e no envio botão de produto que promete conversa é renomeado.
Enquete em canal continua bloqueada: a documentação da UAZAPI não confirma suporte.

### Cumprimento humano ao "oi" — 30/09/2026

Commit `416b308a` publicado na VPS (slot b; slot a com `06744244` para retorno). O Max respondeu um
"oi" já qualificando ("pizza inteira ou dois sabores?"), copiando o "Exemplo de abordagem" do perfil
da atividade. Agora, mensagem só de cumprimento gera instrução para cumprimentar de volta, se
apresentar e perguntar como pode ajudar, sem qualificar nem ofertar; o exemplo das atividades passou a
ser rotulado como pergunta para depois que o cliente disser o que procura. Vale para agentes com o
exemplo antigo gravado no prompt.

### Atendimento honesto: sem serviço inexistente, sem agenda desativada, sem encaminhamento falso — 30/09/2026

Commit `5b9f4c58` publicado na VPS (slot a; slot b com `416b308a` para retorno). A Luna ofereceu ao lead
José Daniel "avaliação com nosso especialista" (a pergunta de qualificação de orientação profissional virou
oferta), respondeu com o texto de agenda desativada e afirmou ter avisado o responsável sem que houvesse
encaminhamento. Agora: perguntas do playbook nunca viram oferta; empresa sem agenda nunca menciona agenda,
sistema ou desativação ao cliente (também no assistente da loja; a mensagem técnica segue só no painel e nas
APIs); o agente não pode afirmar encaminhamento, e "sim" a uma oferta de encaminhamento feita pelo agente
dispara o handoff real. A pergunta gravada na Luna e no Gustavo foi atualizada (backup em
`public._backup_agent_metadata_20260930`).

### Áudio no modo espelho e pedido de áudio — 30/09/2026

Commit `5d041fed` publicado na VPS (slot b; slot a com `5b9f4c58` para retorno). Nenhum áudio saía desde
25/09. Causa confirmada com as mensagens reais: a detecção de "pedido de texto" era ampla demais ("preciso
pagar, veio essa mensagem" contava como pedido de texto e a Eliane respondeu um áudio em texto); a
resposta do Gustavo ao Magno caiu no sorteio de 30% de texto do espelho, que é intencional. Agora o pedido
de texto só vale quando fala do formato da resposta, e "me manda um áudio / estou no trânsito / não consigo
ler" faz o agente responder em áudio por até 30 minutos, até o lead pedir texto de novo (não vale para
agentes em modo só texto). O áudio espontâneo em resposta a texto depende da opção "áudio espontâneo",
que está desligada em todos os agentes em espelho (Luna, Gustavo, Eliane, Renata, Max).

### Reforma de Redes sociais e Sala de Manutenção (Fases 1–4) — 24/11/2026

Plano e decisões: [plano-reforma-redes-sociais-manutencao-2026-11-24.md](plano-reforma-redes-sociais-manutencao-2026-11-24.md).
Branch `claude/manutencao-20261124`, checkout `ConnectyHub-manutencao`, sobre a linha publicada `b07379f2`
(o `master` local está em 26/10 e não deve ser publicado). Releases pela VPS, cada uma conferida no slot
candidato (health/SHA, home/login, 20 assets, 307 das páginas protegidas, 401 nas APIs e no Inngest sem
assinatura) e ativada com o slot anterior preservado. Sem migration, sem alteração de credenciais.

- Fase 1 `89b059cc` (slot b): Sala de Manutenção mostra origem de cada campo (salva aqui / no servidor /
  faltando), corrige o falso "Ausente", resumo, filtro de pendências, abas por área, linhas recolhidas,
  opcionais em Avançado, Mercado Pago checkout em standby fora das pendências.
- Fase 2 `27321ff5` (slot a): menu com uma entrada Redes sociais; "Conexões" do admin vira aba Contas
  conectadas; cartões compactos com logotipos, 4 por linha no desktop e 2 no celular, ações em Gerenciar.
- Fase 3 `e39cadae` (slot b): uma linha por conteúdo (legenda igual e até 15 minutos entre IG/FB),
  abas Publicado/Agendado/Rascunhos/Com erro, filtros de tipo e período (90 dias), paginação de 25,
  menu de ações e detalhes por rede; Criar publicação com escolha de formato.
- Fase 4 `da20f8ab`: visualizações, alcance e interações por conteúdo, só da página visível, com
  verificação de dono por publicação e seletor de colunas. Métricas que a Meta não informar aparecem
  como "—". Conferido em produção pelo Chrome do titular (somente leitura, tela Permissões e
  manutenção): a conexão da operação própria **não tem** `instagram_manage_insights` nem `read_insights`
  (as outras 20 permissões estão concedidas). Por isso visualizações e alcance vêm vazios; as interações
  do Facebook aparecem por virem das reações. Provável ausência dessas permissões na configuração de
  login do app Meta (`META_LOGIN_CONFIG_ID`); incluir lá, reconectar e, para clientes, aprovar na revisão.
  Ajuste seguinte: total e valor por rede na própria linha e aviso explícito da permissão faltante.

Verificado com prévias de dados fictícios (1440 px e 375 px) e testes focados; suíte completa com 8
falhas pré-existentes idênticas na base publicada. Não verificado: telas autenticadas em produção,
agrupamento e métricas com posts reais, painel de cliente comum. Fase 5 (conferência com cliente,
YouTube da operação própria, TikTok em Sandbox) pendente.

Atualização 24/11, mesma sessão: por pedido do titular, adicionadas ao app Meta (casos de uso, status
"Ready for testing", sem envio à revisão) `instagram_manage_insights`, `instagram_manage_contents`,
`read_insights`; `catalog_management` já existia. Incluídas nas configurações de login "ConnectyHub
Connect" (1530551425223156, clientes) e "ConnectyHub validacao interna" (1581800719812884, usada pela
operação própria via `internal_validation_config_id`), ambas com 21 permissões; WhatsApp segue na
configuração própria. Operação própria reconectada com os mesmos ativos (Página ConnectyHub, Instagram
connectyhub.ai, Connecty - Conta de anúncios). Métricas reais conferidas: visualizações do Instagram e do
Facebook e alcance do Instagram batem com o Meta Business Suite. Alcance de Reels do Facebook via
`post_total_media_view_unique` veio 0 (Meta mostra visualizadores > 0); passa a aparecer como "—" até
identificar a métrica correta. Clientes dependem da revisão Meta dessas permissões (vídeo de uso).


### Google e TikTok — consulta ao vivo, 24/11/2026 (somente leitura)

- Google, projeto `gen-lang-client-0089240657`: marca verificada; acesso a dados **em análise, bloqueado
  por correção pendente**. Página inicial, privacidade, marca e escopos mínimos aprovados (20–22/11).
  **Funcionalidade do app reprovada em 22/11**: o vídeo não mostra o fluxo de consentimento OAuth e não
  demonstra suficientemente a funcionalidade. Corrigir o vídeo e responder ao e-mail da equipe de
  Confiabilidade e Segurança. Basic access da Google Ads API (developer token) ainda não solicitado.
- TikTok, app `7702129647836678196`: Production **In review** desde o reenvio de 16/11 (após rejeição de
  16/11 por URL incompleta no vídeo), sem decisão. Escopos pedidos: `user.info.basic`, `video.publish`,
  `video.upload`. Não inclui `video.list` (listar vídeos e visualizações) nem a API de anúncios do TikTok
  (TikTok for Business / Marketing API), que é um app separado ainda não criado.

### Conexões do cliente — publicação de 24/11/2026, 17h38 BRT

- Release `54575794da606668cac3b327ab8959bc1c4c64bd` ativa no slot A; health público e smoke
  aprovados. Slot B anterior `87eaae164d07aa1006cc8d51a6387b81cce13176` preservado.
- `/dashboard/integracoes` usa os cartões compactos do admin: quatro no desktop e dois no
  celular, ações dentro de Gerenciar; Google Tag dentro de Google. Links antigos preservados.
- Conferido em produção no painel de Buffalo Mass/Luna por acesso assistido: seis cartões,
  abertura/fechamento de todos os Gerenciar, link direto da Meta e viewport móvel de 390 px.
  Nenhuma conexão, publicação, pagamento ou credencial foi alterada na conferência.
- Build, TypeScript, ESLint e 51 testes focados aprovados; Inngest GET assinado autenticado
  com 61 funções. Sessão assistida encerrada e tamanho do navegador restaurado.
- Google desse cliente continua autorizado, sem conta Ads encontrada/selecionada. A mudança
  de interface não resolve aprovações externas nem comprova entrega de anúncios/publicações.
- Detalhes: [conferência das conexões do cliente](conexoes-cliente-2026-11-24.md).



## 2026-12-08 — Manutenção Google corrigida e projeto GBP localizado

Release `5d33f9bb51142449df544fbe975154b8716e462d` publicada no slot a/3130, baseada na produção `e0c9448cd493f173d2a65ec147fa84d085c77489`, preservada em b/3131 para retorno. Worktree isolada, branch `codex/google-maintenance-20261208`; sem migration. A manutenção e o teste reconhecem o par OAuth compartilhado de YouTube e não exigem Developer Token legado. Configuração não equivale a aprovação ou autorização de conta.

24 testes em 6 arquivos, ESLint, build e TypeScript passaram. Smoke candidata/domínio: health/SHA, login, 21 assets, rotas protegidas, 401 sem autenticação no teste Google e Inngest assinado (71 funções). Produção autenticada: Google Pronta 2/2, campos Compartilhada do YouTube e teste concluído Configuração Google pronta para conexão. Central Google às 19:16:02 BRT confirmou leituras Ads, Analytics e Search; Merchant/GTM preservados.

GBP: projeto 87966178425 citado como aprovado no caso Google 5-4392000041883 localizado como Vision Business Group, ID thinking-window-512520-v0. APIs GBP não ativadas, cotas não confirmadas, clientes OAuth existentes pertencem à Vision. Projeto atual da ConnectyHub: gen-lang-client-0089240657/989076448907. Pendente esclarecer associação com Google e preparar conector GBP isolado; não substituir as credenciais atuais nem considerar GBP operacional. Nenhuma configuração Vision ou solicitação externa alterada.

Evidências, limites e minuta não enviada: [relatório da correção e GBP](google-manutencao-correcao-gbp-2026-12-08.md).

### 14/12/2026 — Submenus no lugar das sanfonas, Contas conectadas, Página da loja e Calendário (982325f8, slot b)
- Releases 1f7b6208 (editor de agentes e ficha do lead com submenus), 0971b61b (sanfonas removidas em todas as telas; Automações sem Agenda/Ofertas; "Conexões" vira "Contas conectadas" com ícone de link e sai a aba repetida de Publicações) e 982325f8 (Página da loja usa só a entrega de Catálogo e pedidos › Entrega e frete; Comportamento do agente com submenus em várias linhas e Resumo abaixo; Calendário vira a visão "Lista | Calendário" de Publicações).
- Conferido no ar (painel da Pizzaria via Admin, só leitura): menu lateral com "Contas conectadas" e "Página da loja"; Publicações com Lista | Calendário; Página da loja com link "Ajustar em Entrega e frete"; Comportamento com 8 submenus visíveis em 2 linhas.
- Calendário verificado: publicador roda a cada minuto; 17 publicações de 3 empresas, entregas publicadas e o único post agendado (YouTube) foi entregue.
- Pendente: o título da aba do navegador em /dashboard/loja ainda diz "Loja".

### 16/12/2026 — Documentação da API WhatsApp: POST de detalhes do chat e contatos (ee80e818, slot a)
- Comparação rota a rota entre o código de produção (`29ca32e1`) e a documentação pública: 29 rotas nativas batiam; `POST /chats/details` e `POST /contacts` existiam no código sem documentação. Acrescentados no gerador (`scripts/generate-connectyhub-openapi.mjs`) e regenerados JSON/YAML; só essas duas operações mudaram. Os 155 caminhos `/provider` documentados não caem nos bloqueios do gateway; a API Oficial (`/whatsapp`, 8 operações) bate com o código. `/instances/{id}/meta-coexistence` segue fora da documentação pública (piloto Vision).
- Branch `claude/docs-whatsapp-post-20261216` sobre `dd793800` (`codex/atendimento-unificado-1215`). Candidata validada no slot a (health/SHA, páginas, OpenAPI com os POST, Inngest 401 sem assinatura igual ao slot b) e ativada; `29ca32e1` preservado no slot b para retorno.
- **Atenção:** o commit `ee80e818` não está em `codex/atendimento-unificado-1215`. A próxima publicação a partir daquele branch precisa incorporá-lo, ou a documentação volta ao estado anterior.
- Plano da API e MCP Meta completos registrado em [plano-api-meta-completa-2026-12-16.md](plano-api-meta-completa-2026-12-16.md). Decisão do titular em 16/12: começar pelo que já está aprovado na Meta (fases 0 a 2 e o que mais estiver liberado); métricas orgânicas, catálogo e eventos de conversão do WhatsApp entram quando a Meta liberar.

## Perfis públicos da ConnectyHub: 27/12/2026

LinkedIn (Página connectyhub), YouTube (@connectyhub01), Facebook (id 61557770011165), Instagram e Threads (connectyhub.ai), TikTok (connectyhub.ia) e X (ConnectyHub) revisados com o posicionamento do clone digital integrado, a mesma foto do casal e capas da marca no LinkedIn, Facebook e X. Nenhum post publicado por esse trabalho além do aviso automático de foto do Facebook. Endereços divergentes entre Facebook e X aguardam o Magno.

### Site e Perfil da Empresa no Google: 27/12/2026

Produção em `f424d346e5ece537be3646c04b782cfc5b76d57e`, slot b; retorno em `843f0c30` no slot a. Sem migração. Rodapé e dados estruturados (`sameAs`) apontam para as sete redes. Saúde ok, Inngest registrado, contagens iguais antes e depois.

Perfil "connectyhub" no Google (somente ele; os outros três perfis da conta não foram tocados): descrição do clone, categoria adicional Empresa de Software, abertura 2022, LinkedIn, Facebook e X aprovados pelo Google. Serviços, foto do casal e capa nova enviados, em análise. Sem avaliações. Categoria principal e grafia do nome mantidas para não arriscar nova verificação.

### Lista de espera da agenda: 30/12/2026

Produção em `906e4650e7e2d1276f882c5a931addd8ea59c7b7`, slot a; retorno em `006b4783` no slot b (compatível com o banco novo). Migração `0383_agenda_waitlist` aplicada; configurações, atendimentos, reservas, bloqueios e eventos com as mesmas contagens antes e depois.

- O agente oferece a lista quando não há vaga (`entrar_lista_espera`, `responder_lista_espera`). Quando um horário abre (cancelamento, remarcação, bloqueio removido ou mudança de expediente), o primeiro da fila que serve recebe a pergunta no WhatsApp, das 8h às 20h, e a vaga fica reservada para ele no banco. Recusa ou silêncio passa ao próximo; três silêncios encerram a espera.
- Padrão de 1 hora para responder, ligado para todas as agendas; cada empresa escolhe 30 min, 1 h, 2 h ou desligar em Atendimentos e horários › Avisos. Aba "Lista de espera" na agenda.
- Conferido no ar: saúde, páginas, rotina de 2 minutos executando a fila sem erros e aba no painel da matriz. Mensagem de exemplo aprovada pelo titular no WhatsApp real.
- Pendente: caminho completo com cliente real (entrar na fila, alguém cancelar, aceitar pelo botão); painel visto em sessão de cliente. Não incluídos: lista na página pública da loja e nas ligações. Horário fixo recorrente e sinal não iniciados.
- Observado fora do escopo: em simulação, o Gemini devolveu uma vez o próprio raciocínio como texto comum; nenhuma ocorrência encontrada por busca de frases em 16.636 mensagens enviadas em 90 dias. O atendimento só descarta o que o provedor marca como raciocínio.

## Automações em grupos, canais e Status dentro do Atendimento — publicado em 01/01/2027, teste real pendente

- **Atendimento › Grupos, canais e Status** (cliente `/dashboard/atendimento/grupos`, administrador `/admin/whatsapp/atendimento/grupos`): conversa ao vivo, automações do grupo, envio manual, Assumir, Ficha e a mesma Sacola do lead. Nada do Atendimento existente foi removido.
- **Atendimento › Desempenho**: leads captados, atendidos pela IA e pela equipe, mensagens e resultado só das rotinas. Depende da migração `0390_attendance_performance.sql` (**aplicada** em 01/01/2027).
- **Redes sociais**: saiu só a aba de automação (o endereço antigo leva ao novo). Desempenho › "Publicações em grupos, canais e Status" mostra só publicações.
- **Regras:** agente desligado continua postando e abrindo a sala; responder, comentar e chamar no privado param. "Chamar no privado" ganhou chave por grupo.
- **Correções juntas:** webhook passa a pedir `status_posts`; o filtro de dados de cartão não apaga mais identificadores de grupos do WhatsApp; a sede usa os Produtos ConnectyHub nas rotinas.
- **No ar:** `523bd182` no slot b; volta rápida no slot a (`d6e18910`). Inclui Next 16.5.3 e sharp 0.35.6. Conferido logado no administrador: grupos, canais, Status, Atendimento e os dois Desempenhos com dados reais.
- **Webhooks:** os seis números conectados já têm `status_posts` (consulta ao provedor em 01/01/2027, 16h).
- **Status dos leads (ver, reagir, responder):** desligado para Eliane e Carlos com o ok do responsável, até o teste. Antes estavam os três ligados nos dois.
- **Ajustes prontos, ainda não publicados:** "Outros" somado numa linha, filtros sem corte, foto com altura fixa (a conversa não sai do fim) e aba Google Contatos também nas telas novas.
- **Pendências:** teste real num grupo (postagem, sala, resposta da IA, convite no privado, enquete, canal e Status); painel de cliente não aberto logado. O WhatsApp não informa quem viu o Status próprio.
