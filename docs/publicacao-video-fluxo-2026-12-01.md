# Publicação de vídeo — 01/12/2026

## Evidência do problema

Gravação manual fornecida pelo titular: `Gravação de Tela 2026-12-01 115701.mp4`, duração 340,6 segundos. Após autorizar a Veste Brasil no painel Buffalo Mass, o editor pediu nova seleção de conta. Depois de selecionar a conta, o usuário alternou entre upload, biblioteca e personalizações por rede; o botão Revisar e aprovar continuou desativado por depender de um salvamento separado. A privacidade permaneceu em Escolha a privacidade. O título também foi trocado pelo nome do arquivo quando o upload concluiu.

Consulta somente leitura no banco após a gravação: Buffalo Mass com TikTok conectado e conta selecionada; zero posts e zero entregas criados em 01/12. A tentativa parou antes de uma solicitação de publicação ao fornecedor.

## Correção

- Continuar para revisão valida as pendências, salva o rascunho e consulta os destinos numa única ação. A confirmação final de publicação continua separada.
- Lista de pendências junto da ação, com atalhos para focar cada campo, incluindo vídeo, título, rede, privacidade e autorização.
- A revisão é invalidada se o conteúdo mudar durante o salvamento ou consulta; clique concorrente no avanço é bloqueado.
- Finalização do upload preserva título e legenda já escritos. Trocar conteúdo continua exigindo novo consentimento.
- Contas autorizadas sem seleção aparecem como Selecione uma conta. No editor, recuperação da seleção abre Contas conectadas em outra aba, preservando o formulário.
- Personalizações de arquivo/legenda por rede são identificadas como opcionais.
- Sem seleção automática de privacidade, consentimento ou publicação. Não altera cobranças, permissões ou limites das redes.

## Verificação

43 testes em sete arquivos aprovados: preparo do editor, políticas, persistência de publicação, publicadores, upload e conexões. Lint dos arquivos alterados e diff check aprovados.

Prévia local do componente real, com APIs simuladas e envio externo desativado: avançar sem campos exibiu pendências; completar vídeo, título, TikTok, privacidade e consentimento abriu a revisão com exatamente um salvamento; editar a legenda invalidou a revisão e exigiu consentimento novamente. Layout a 390 px sem transbordamento horizontal. Essa prévia verifica a interface, não uma publicação externa. Arquivo temporário da prévia removido da árvore do app antes do archive e não incluído no Git.

Código: `9c69985e2d6477d7a34ce8288abed93356d034d8`, sobre `ac668a53`, branch `codex/video-publishing-flow-20261201`, checkout isolado `ConnectyHub-video-flow`. Publicado em 01/12 às 12h18 BRT, slot b/3131; fallback ac668a53 no slot a/3130. Build e tipos aprovados (141 páginas). Smoke candidata e público: 30 rotas, 26 assets e 66 funções Inngest autenticadas.

Referência: [regras de compartilhamento TikTok](https://developers.tiktok.com/docs/en/content-sharing-guidelines), consultadas em 01/12: privacidade escolhida explicitamente pelo usuário, sem valor predefinido, e consentimento antes do envio.

## Conferência após publicação

Na sessão autenticada Buffalo Mass, o formulário publicado exibiu Continuar para revisão e Salvar para depois. Avançar vazio mostrou vídeo, título e redes pendentes. O vídeo já carregado GV8y0iey3mQjy8RItARvnA.mp4 permaneceu na biblioteca, validado como vertical 1080 × 1920, 100 segundos, H264/AAC. Selecionar TikTok consultou o fornecedor e exibiu vestebrasilshop.com.br, limite 3600 segundos e opções Seguidores, Amigos e Somente eu. Com vídeo e título preenchidos, o avanço apontou especificamente privacidade e autorização pendentes. Sem preencher consentimento, salvar rascunho ou enviar publicação no teste real. Aba temporária encerrada; aba original do usuário preservada.

O caminho completo até revisão foi validado com APIs simuladas; a publicação efetiva no TikTok continua pendente de reteste autorizado pelo titular. Nenhuma das gravações foi enviada para revisão do aplicativo nesta tarefa: ambas não demonstram o fluxo completo de publicação.
