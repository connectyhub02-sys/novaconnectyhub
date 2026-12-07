# Editor visual de modelos Meta — 07/12/2026

## Correção de escopo

O titular informou que a prévia de celular do localhost não apareceu em produção. Confirmado com login no painel administrativo: a release da biblioteca oficial (e1034ed3, depois incorporada em 19370008) ainda abria o formulário antigo. A publicação anterior não incluiu o editor visual do protótipo.

Esta correção parte de 1937000809b3135f320e7b2b773a0fbe2b89c0e0, preservando o atendimento v2 da Macedo e a biblioteca Meta. Componente compartilhado de cliente/admin; azul ConnectyHub mantido.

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

Publicação e verificação autenticada em produção: pendentes nesta revisão do documento. Não houve criação real de modelo nem envio de mensagem/campanha durante as verificações.
