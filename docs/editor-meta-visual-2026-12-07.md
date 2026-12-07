# Editor visual de modelos Meta — 07/12/2026

## Correção de escopo

O titular informou que a prévia de celular do localhost não apareceu em produção. Confirmado com login no painel administrativo: a release da biblioteca oficial (e1034ed3, depois incorporada em 19370008) ainda abria o formulário antigo. A publicação anterior não incluiu o editor visual do protótipo.

Esta correção partiu de 1937000809b3135f320e7b2b773a0fbe2b89c0e0 e incorporou 0829628446457238863b0a3df4e4cd687b07f19f antes do deploy, preservando a nova atualização do atendimento v2 e a biblioteca Meta. A primeira preparação foi recusada pelo lock da outra publicação; aguardamos sua ativação antes de preparar nossa release. Componente compartilhado de cliente/admin; azul ConnectyHub mantido.

## Implementado

- Estúdio de modelos com identificação, mensagem, exemplos e respostas rápidas; conta de destino explícita.
- Celular de 360 px, prévia enquanto digita, ampliação com diálogo nativo, disposição vertical em telas estreitas.
- Nome da conta selecionada, formatação WhatsApp, variáveis clicáveis na posição do cursor e exemplos refletidos na prévia.
- Mesma visualização na configuração de Prontos da Meta e nos detalhes de Meus modelos; download JSON preservado.
- Troca de número reinicia o editor para não levar rascunho de uma conta para outra. Falha de criação preserva rascunho; sucesso leva a Meus modelos.
- Endpoints, autorizações, escopo por organização e contrato de criação preservados. Sem migration, sem dados demonstrativos de campanhas/conversas/relatórios publicados.

## Verificação local

TypeScript e ESLint sem erros/avisos; 20 testes existentes da biblioteca/provedor/política de campanhas aprovados. Sete cenários Playwright com o componente real: variáveis no cursor, exemplos, negrito/botões na prévia; ampliar/Escape; 390 px sem overflow horizontal; payload de criação e retorno à biblioteca; prévia de modelo existente/download; telefone na biblioteca oficial; falha preservando rascunho. Nenhum erro de página. Escritas no provedor: zero. Capturas desktop/mobile e harness em ../preview do checkout meta-visual-editor-20261207 (não publicados).

## Limites e publicação

O editor livre continua criando modelos de texto com até três respostas rápidas, conforme backend e envio de campanhas existentes. Upload de mídia/carrossel do protótipo ainda precisa de integração real; não foram apresentados como operações prontas. Prévia visual não comprova aprovação, envio nem renderização idêntica em todos os aparelhos.

## Publicação verificada

Release **917ab9cda31113d9e29fa23f93c0f51001599b26** ativa em **b/3131**. Fallback **0829628446457238863b0a3df4e4cd687b07f19f** saudável em **a/3130**. Branch `codex/meta-visual-editor-20261207`; checkout `C:/Users/conne/.codex/worktrees/meta-visual-editor-20261207/ConnectyHub`. Código do editor em d4ced57e; merge com a outra atualização em 917ab9cd. Publicação autorizada pelo titular; sem migration ou alteração de credenciais.

- Build Docker/Next concluído; 145 páginas. TypeScript também aprovado após o merge. Mais 17 testes de order-tools-v2 aprovados.
- Candidato e HTTPS público: health/version 200, home/login 200, páginas privadas 307, APIs da biblioteca cliente/admin e API principal 401 sem sessão, 20 assets 200, Inngest GET assinado 200/67 funções. IndexNow aceito. Health público também conferido de fora da VPS.
- **Verificação autenticada em produção:** acesso administrativo assistido à conta do Ivan, final 4838, na rota `/dashboard/chat-meta?tab=models`. Abrir Criar meu modelo exibiu o estúdio e celular. Texto de teste, negrito, variável clicável, exemplo e botão apareceram na prévia; ampliação conferida por captura de tela. Rascunho de teste descartado sem envio. Editor reaberto vazio para revisão do titular.
- **Biblioteca real:** Prontos da Meta carregou os textos oficiais; Ver e configurar de `account_creation_confirmation_3` mostrou o telefone com cabeçalho, corpo, variáveis e botão, destino correto e criação desabilitada até preencher/revisar. Nenhuma criação executada.
- Teste autenticado feito com acesso assistido, não com credencial própria do cliente. Editor é o mesmo componente compartilhado dos painéis; não há flag específica de usuário. Aprovação real e disparo continuam pendentes de teste pelo titular.

Não houve criação real de modelo nem envio de mensagem/campanha durante as verificações. Imagens/carrosséis continuam pendentes da integração de criação e envio reais; esta release corrige o editor de texto e respostas rápidas.
