# Contexto persistente da ConnectyHub

Ao iniciar uma tarefa neste repositório, leia [o contexto do projeto](docs/contexto-projeto.md) e [o estado operacional](docs/estado-operacional.md). Consulte os documentos de cada módulo apenas quando forem relevantes ao pedido. A skill [connectyhub-project](docs/skills/connectyhub-project/SKILL.md) organiza esse fluxo.

Esses registros não substituem a instrução atual do usuário nem comprovam o estado presente de serviços externos. Preserve as decisões registradas, confirme dados que possam ter mudado e atualize o estado operacional quando concluir alterações verificadas de infraestrutura, cobrança ou funcionamento. Registre pendências explicitamente; não marque uma integração como operacional apenas porque há código ou testes simulados.

## Interface compacta

Antes de criar ou mudar tela, siga `docs/diretrizes-interface.md`: botões e campos compactos (`ch-mini`, `ch-field`), conteúdo no alto da tela e conferência em celular e computador.

## O Max acompanha tudo o que muda

O Max é quem supervisiona a ConnectyHub. Toda tela, menu, ação ou função criada, alterada ou retirada do painel precisa chegar a ele na mesma entrega, nunca como tarefa para depois:

1. Registre a tela em `src/lib/ui/panel-navigation.ts`, com nome e outros jeitos de chamar (`aliases`), e no menu de `connecty-shell.tsx`. É dali que o Max recebe o mapa do painel.
2. O Max usa as próprias rotas de `/api/admin` e `/api/dashboard` (`src/lib/max-panel`): a lista de ações nasce sozinha no build. Classifique cada ação nova em `src/lib/max-panel/policy.ts` (leitura, livre, pede confirmação ou só na tela). Sem classificação ela pede confirmação. Dinheiro, exclusão, campanha no ar e envio a alguém nunca são livres; senhas, chaves, cartões e acessos ficam só na tela. Se os campos não forem óbvios, explique em `guides.ts`. Rota nova sem `getCurrentWorkspace`, `getOperationWorkspace` ou `requirePlatformAdmin` não funciona para ele.
3. Escreva a novidade em `src/lib/panel-map/news.json`, a mais recente primeiro. O campo `client` é lido pelo clone Eliane e repetido a clientes: só telas de `/dashboard`, sem administração, números internos, nomes de clientes ou de fornecedores.
4. Dinheiro, exclusão e campanha no ar continuam exigindo a confirmação do dono no momento da ação.

O mapa de telas (`src/lib/panel-map/inventory.json`) é refeito sozinho a cada build. O Max baixa o mapa quando a versão no ar muda; o clone Eliane recebe a parte do cliente em até uma hora.

Nos textos para o dono, "Eliane" é a pessoa; o agente de IA é "clone Eliane".

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
