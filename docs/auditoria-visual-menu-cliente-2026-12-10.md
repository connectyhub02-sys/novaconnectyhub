# Auditoria visual e de menu do painel do cliente — 10/12/2026

Base: menu real da conta Pizzaria Macedo&Dias em produção, capturas enviadas pelo usuário (Catálogo → Entrega e Frete, Automações, Grupos/canais/status, API WhatsApp) e leitura do código das telas. Mantém as regras da [auditoria de navegação de 07/11](auditoria-arquitetura-navegacao-2026-11-07.md): um destino por tarefa, nomes curtos, nenhuma rota removida, busca com nomes antigos.

## Menu atual (cliente)

Início · **Conta**: Empresa, Conexões, Minhas compras · **Atendimento**: Agentes, Atendimento, Agenda · **Redes sociais**: Meus vídeos, Publicações · **Vendas**: Catálogo e pedidos, Loja, Ofertas e benefícios, Produtos para revender · **Divulgação**: Meta Ads, Análise orgânica, Google Ads, Central Google, Google Analytics, Busca orgânica · **Automações**: Automações · **Ferramentas**: Grupos, canais e status, Meus projetos, API WhatsApp, API oficial Meta, API de AI, Voz e áudio, Consultas e Pesquisa.

## Visita tela a tela (prints em produção, conta Pizzaria, 1280×800 e celular)

| Tela | O que está errado |
|---|---|
| Menu (todas) | Enquanto a página carrega, o menu mostra outra lista (Saldo e créditos, Planos, Dados e cobrança, WhatsApp oficial, Direct e Messenger) e o seletor de empresa some; depois troca. No celular a barra diz "Conversas" e o menu diz "Atendimento". |
| Início | Bom. "Agentes ativos 0 de 1 · 1 precisa de atenção" com o agente online (status needs_review não explicado). |
| Empresa | Fala de "setores" (conceito antigo); mostra código cru "needs_review"; 5 botões coloridos na mesma linha; "operacao" sem acento; carrega devagar. |
| Conexões | Bonita. TikTok, Threads e LinkedIn "Em breve" com botão "Gerenciar" ativo. |
| Saldo e créditos | "Saldo WhatsApp oficial" aparece duas vezes; valores ficam em "…" por vários segundos. |
| Planos | Faixa "Regularize seu plano · Pagar fatura" enquanto Dados e cobrança diz plano **Ativo** (contradição); "Billing / planos" em inglês; "Plano atual: scale" minúsculo; textos sem acento; etiquetas mono. |
| Dados e cobrança | Três colunas apertadas: e-mail e telefone quebram no meio; "Saldo restante sobre a referência 169.390,34…" confuso; 98% de uma franquia de 25.000 com saldo de 166.728. |
| Minhas compras | Simples e correta; nome do menu ("Minhas compras") ≠ título ("Meus produtos"). |
| Agentes | Título "Prompt, qualificação e comportamento" ≠ menu; "1 agentes"; "CRM e score", "Modos e timers"; botão "Salvar tudo" lilás claro com pouco contraste; degradês roxo/verde fora do padrão; aviso flutuante "Ativar alertas" cobre o conteúdo em todas as telas. |
| Atendimento | Janela "Notificações bloqueadas" cobre a conversa e impede ler sem liberar notificação; nome repetido com o grupo. |
| Agenda | Boa. Título "Agenda inteligente" ≠ menu; botão com nome da empresa sem função. |
| Meus vídeos | Título da aba do navegador errado ("Clone-se no WhatsApp…"); caixa dentro de caixa; botão "Atualizar" solto. |
| Publicações | Abas repetem itens do menu (Grupos, Contas conectadas) e botão "Contas conectadas" aparece duas vezes; tabela corta colunas (rolagem lateral). |
| Catálogo | 9 contadores em duas linhas (Revenda CH, Direta CH, Comissão = jargão); 6 abas; produtos escondidos em sanfonas fechadas; nome da empresa repetido em cada bloco. |
| Ofertas e benefícios | Menu diz "Ofertas", tela diz "Campanhas"; coluna esquerda vazia com texto minúsculo; formulário aberto por padrão. |
| Produtos para revender | Título "Produtos" ≠ menu; 4 contadores zerados; seletor de empresa repetido; caixas vazias dentro de caixas; textos sem acento. |
| Meta Ads | Manda conectar "em Integrações" (o menu chama Conexões); "Ads MCP e formulários Lead Ads" (jargão); "1. Criativo · 2. Análise · 3. Destino" sem explicação. |
| Análise orgânica | Cartão diz "Instagram conectado" e o texto pede para conectar (contradição); link "← Central Meta" para página fora do menu. |
| Google Ads | Título espremido numa coluna (uma palavra por linha) ao lado de 6 botões que nem funcionam sem conectar; formulário de IDs técnicos (G-, AW-). |
| Central Google | "Conecte o Google desta empresa" repetido duas vezes; parede de texto sobre Merchant/AdSense. |
| Google Analytics | "As propriedades abaixo pertencem…" sem nenhuma propriedade; aviso de conectar repetido. |
| Busca orgânica | Aceitável; mesmo aviso de conectar repetido. |
| Automações | Cartão grande só com "Remetente e conexão"; mistura de blocos e sanfonas. |
| Grupos, canais e status | A tela inteira fica escondida numa sanfona fechada com "pendente" (corrigido o "pendente"); caixas dentro de caixas. |
| Meus projetos | Menu "Meus projetos", tela "Minha infraestrutura"; vazia para quase todos os clientes. |
| API WhatsApp | Termos em inglês (corrigido); barras de rolagem laterais; seis contadores. |
| API oficial Meta | Aceitável; título da aba "API oficial WhatsApp" ≠ menu. |
| API de AI | "AI" em vez de IA; saldo com 5 casas decimais (166.728,25374) diferente do topo. |
| Voz e áudio | Tela chama "Texto para fala"; aba "Estúdio de Voz e Áudio AI"; segundo menu lateral dentro da tela, muito denso. |
| Consultas e pesquisa | Bem feita; serve de referência junto com a Loja. |
| Loja | Referência do padrão novo. |

Telas que servem de referência visual: **Loja, Consultas, Conexões, Início**.

## Problemas de menu

| # | Problema | Efeito |
|---|---|---|
| M1 | Grupo "Atendimento" tem um item "Atendimento" | Não se sabe o que abre |
| M2 | Grupo "Automações" com um único item "Automações" | Cabeçalho sem função |
| M3 | "Grupos, canais e status" está em Ferramentas e também como aba de Publicações | Dois lugares para a mesma coisa |
| M4 | Publicações em "Redes sociais", mas Análise orgânica e Meta Ads em "Divulgação" | Redes sociais partidas em dois grupos |
| M5 | Quatro entradas Google (Central Google, Google Ads, Google Analytics, Busca orgânica) | Central Google repete as outras |
| M6 | "Análise orgânica" (Meta) e "Busca orgânica" (Google) | Nomes quase iguais para coisas diferentes |
| M7 | Ferramentas mistura APIs de desenvolvedor, Voz, Consultas e "Meus projetos" | Cliente comum não sabe o que é |
| M8 | "API de AI" | Mistura de idiomas (IA) |
| M9 | Conexões no menu e "Contas conectadas" como aba de Publicações | Dois lugares para conectar contas |
| M10 | Pedidos ficam escondidos em uma aba do Catálogo ("Pedidos WhatsApp") | Pedido é tarefa diária e não aparece no menu |

## Problemas visuais recorrentes

- Restos do tema escuro: rótulos em letra mono, maiúscula e espaçada (`font-mono uppercase tracking-widest`), cores `text-slate-200`/`cyan-200` sobre fundo claro, contraste baixo.
- Caixa dentro de caixa dentro de caixa (Grupos, Catálogo), muitas bordas e pouca hierarquia.
- Texto de 11–12 px em informação importante; alvos de toque pequenos.
- Termos técnicos e em inglês (provider, check, requests, active, api_starter, inngest) e palavras sem acento.
- Barras de rolagem horizontais em tabelas e blocos de código no desktop (API WhatsApp).
- Seletores de empresa repetidos dentro das telas, apesar do seletor único no menu.
- Faixa de acesso administrativo muito alta.

Volume de estilo antigo por tela (ocorrências): Catálogo 614 · Agentes 333 · Conexões 224 · Atendimento 145 · API WhatsApp 69 · Empresa 51 · Produtos para revender 45 · Google Ads 41 · Google 15 · Automações 11 · Planos 11. Já no padrão novo: Loja, Agenda, Meta Ads, Analytics, Busca orgânica, Voz, API de IA, Créditos.

## Proposta de menu

Conta continua logo abaixo de Início (decisão do usuário).

- **Início**
- **Conta**: Empresa · Conexões · Plano e créditos · Minhas compras
- **Atendimento**: Conversas (antigo "Atendimento") · Agentes · Agenda
- **Vendas**: Pedidos (atalho para a aba de pedidos) · Catálogo · Loja · Ofertas e benefícios · Produtos para revender
- **Redes sociais e anúncios**: Publicações (com calendário, biblioteca e grupos/canais/status como abas) · Meus vídeos · Anúncios (Meta Ads e Google Ads) · Resultados (Análise das redes, Google Analytics, Busca no Google)
- **Automações** (item direto, sem cabeçalho de grupo)
- **Para desenvolvedores**: API WhatsApp · API oficial Meta · API de IA · Voz e áudio · Consultas e pesquisa · Meus projetos

Rotas antigas continuam funcionando; a busca aceita os nomes antigos.

## Padrão visual (o da página Loja)

Cartões brancos com cantos de 16 px, título em frase normal (não maiúsculas), texto de 14–15 px em `slate-600/900`, um cabeçalho de página (`PageHeader`), uma cor de ação por tela, ícone em quadrado suave, largura responsiva por container (`@container`), sem rótulos mono, sem caixa dentro de caixa, mensagens e números em português simples.

## Ordem de execução proposta

1. Menu reorganizado (sem remover rotas) + faixa administrativa compacta.
2. Telas menores e muito vistas: Automações, Grupos/canais/status, API WhatsApp, Empresa, Produtos para revender, Planos.
3. Conexões e Catálogo (por abas, começando por Entrega e Frete e Produtos).
4. Agentes e Atendimento (as maiores; por partes).
5. Google/Meta (unificar Central Google e Resultados).

Cada etapa é testada e publicada antes da próxima, para não conflitar com sessões paralelas.
