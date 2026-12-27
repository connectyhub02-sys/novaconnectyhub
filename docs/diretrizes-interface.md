# Diretrizes de interface do painel

Decisão do titular em 26/12/2026: "Temos que diminuir, compactar tudo. Tudo tem que ser fácil de se clicar, de se ver." Vale para admin, cliente e aplicativo.

## Medidas

| Elemento | Computador | Celular |
|---|---|---|
| Botão (`ch-mini`) | 32 px, texto 13 px | 32 px à vista, área de toque de 44 px |
| Botão só com ícone (`ch-mini ch-mini-icon`) | 32 × 32 px | igual |
| Campo e seletor (`ch-field`) | 34 px | 38 px, texto 16 px para o iPhone não ampliar a tela |
| Subabas (`PanelTabs variant="sub"`) | 32 px | igual |
| Ícone dentro de botão | 14 a 15 px | igual |

## Regras

1. Botão novo usa `ch-mini`. Ação principal: `ch-mini-primary` (azul). Ação de atualizar ou confirmar: `ch-mini-success` (verde). Texto sempre branco nos coloridos. Não crie tamanho próprio com `min-h-10` ou maior.
2. Uma ação principal por área. O conteúdo começa no alto: título, explicação e botões não passam de duas linhas no computador.
3. Rótulo curto, no máximo quatro ou cinco palavras. A explicação vai na dica (`title`), não em parágrafo fixo.
4. Não repita atalho que já existe no menu lateral.
5. Nada corta nem cria rolagem lateral na página. Em 360 px de largura, os botões cabem lado a lado ou quebram de linha inteiros.
6. Toda tela alterada é conferida em 360, 390 e 1300 px antes de ser mostrada.

`tests/ui-compact.test.ts` impede que a quantidade de botões altos aumente. Ao compactar uma tela, reduza o limite do teste.
