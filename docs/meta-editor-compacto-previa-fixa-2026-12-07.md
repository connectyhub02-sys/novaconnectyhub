# Editor compacto e prévia durante a rolagem — 07/12/2026

## Alteração

Texto, Imagem, Carrossel e Pesquisa ficam em uma única linha de botões. Ícones SVG azul, verde, roxo e âmbar ajudam a distinguir as opções; seleção continua azul. Descrições ficam no tooltip e no nome acessível, sem ocupar altura. No computador os botões medem 44 px; em contêineres estreitos, aproximadamente 50 px, com ícone acima do nome.

A prévia lateral fica sticky a 72 px do topo, abaixo do cabeçalho de 56 px, limitada ao editor. O interior do telefone se ajusta à altura da janela; em alturas extremas o painel permite rolagem interna. A rolagem do formulário continua independente da tela interna da mensagem. O console usa overflow-clip e o shell usa overflow-visible somente nas áreas WhatsApp oficial/admin Meta: os antigos ancestrais com overflow hidden/auto impediam sticky de acompanhar a rolagem do documento.

Em telas de até 800 px, a prévia permanece no fluxo e uma barra compacta sticky abaixo do cabeçalho oferece **Ver mensagem**. O botão abre o diálogo existente com os valores atuais; fechar retorna ao editor sem perder o conteúdo. Não se fixa um telefone inteiro sobre os campos. Outras áreas do shell mantêm a rolagem anterior.

## Verificação

- Quatro opções na mesma linha, sem conteúdo cortado, nas larguras 1440, 1024, 390 e 320 px.
- Console real com HTTP simulado, envolvido pela estrutura de cabeçalho/main do shell: em alturas 900, 768 e 600 px, a prévia permanece em y=72 durante dois deslocamentos e cabe na janela.
- Em 390/320 px, barra fixa com botão de 44 px, prévia exibindo o texto atual e fechamento funcional; sem transbordamento horizontal.
- Sete cenários existentes de pesquisa, ações, lista e CSV passaram após a alteração. TypeScript, ESLint e diff-check passaram. Capturas locais revisadas.

## Publicação

Release **`b7799a29cbb8527526d97d7fdbd42816ce3741f7`** ativa em **a/3130**, confirmada pelo health público HTTPS. Fallback **`df4d09852aaa31108ce80800758b3859d1ab64cb`** saudável em **b/3131**. Descende do ajuste compacto `89c221b1`, cujo build foi interrompido antes da ativação para incluir a prévia na mesma publicação. Build Docker e TypeScript passaram, com 145 páginas; candidata e público passaram pelos smokes de páginas, 20 assets, APIs protegidas e respostas, link inválido e Inngest assinado (67 funções). Caddy validado e IndexNow aceito.

CUA autenticado na conta do Ivan/final 4838 confirmou quatro botões em uma linha de 44 px e prévia em y=72, permanecendo nessa posição após nova rolagem. A prévia coube na janela de 720 px (borda inferior em 696,5 px). Em viewport móvel de 390 px, os quatro botões ficaram na mesma linha com 49,5 px, sem conteúdo cortado; Ver mensagem ficou em y=61 com alvo de 44 px e abriu/fechou o diálogo. Conferência feita em aba separada e descartada, preservando o rascunho da aba anterior; viewport restaurado. Sem migrations, mensagens, campanhas ou submissões à Meta nesta alteração.
