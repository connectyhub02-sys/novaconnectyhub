# Plano de redesenho do painel do cliente — 11/12/2026

Auditoria feita tela por tela em produção, no painel da Pizzaria Macedo&Dias (acesso pelo Admin), só olhando, sem salvar nada.
Objetivo: um painel com cara de SaaS de inteligência artificial, que se pareça com a ConnectyHub, fácil de usar e sem texto que não ajuda.

---

## 1. O que está errado hoje (padrões que se repetem)

| Problema | Onde aparece | Efeito para o usuário |
|---|---|---|
| **Degradês coloridos** em cartões e números (verde-água, amarelo, lilás, rosa) | Catálogo (9 quadros de números), sanfonas antigas, alguns painéis do Google | Parece improvisado, não tem cara de marca |
| **Excesso de texto explicativo** | Google Ads (~690 palavras), Central Google (~500), Automações › Follow-up, Saldo e créditos, API oficial | O usuário não lê e não acha o botão que importa |
| **Muitos números zerados** | API WhatsApp (12 quadros), API de IA, Produtos para revender | Tela parece vazia e quebrada para quem está começando |
| **Etiquetas demais** | Lista de produtos do Catálogo (5 selos por item) | Polui; o que importa (foto, preço, disponível) se perde |
| **Avisos repetidos de "não conectado"** | Google Ads, Busca orgânica, Meta Ads | Três avisos dizendo a mesma coisa |
| **Termos técnicos para o cliente comum** | Meta Ads ("API MCP e formulários Lead Ads"), Google Ads (IDs AW-/G-) | Assusta quem não é técnico |
| **Formulários "crus"** | Horário de funcionamento (selos verdes "Aberto" + caixinhas 24h), Regras do pedido | Difícil de entender e de mexer |
| **Itens de menu repetidos ou no lugar errado** | Ver seção 3 | Usuário se perde |

---

## 2. Padrão visual da ConnectyHub (vale para todas as telas)

**Cores**
- Azul da marca para ação e seleção: botões principais, aba ativa, links (`#1D4ED8` / `#2563EB`).
- Fundo cinza-claro, cartões brancos com borda fina cinza e sombra leve. **Sem degradês.**
- Cor de cada grupo do menu (a mesma dos ícones da lateral) só no **quadradinho do ícone** dos cartões — dá identidade sem poluir.
- Verde, amarelo e vermelho **só** para situação: Ativo/Conectado, Pendente, Erro.

**Texto**
- Cada tela: título + **uma frase** do que ela faz.
- Explicações longas viram o ícone **"?"** (já existe) ou um link "Como funciona".
- Nada de termo técnico fora de "Para desenvolvedores".

**Componentes únicos (feitos uma vez, usados em todas as telas)**
1. **Menu e submenu** — já pronto (abas sublinhadas + pílulas).
2. **Cartão de número** — número grande, rótulo curto, ícone na cor do grupo, variação opcional (↑ 12%). Sem degradê.
3. **Estado vazio** — ícone grande, uma frase, **um** botão ("Conectar Google", "Criar primeira chave"). Substitui os avisos repetidos.
4. **Cartão de configuração com chave liga/desliga** — título, uma linha de descrição, chave à direita; ao ligar, abre os campos logo abaixo.
5. **Primeiros passos** — 3 passos numerados com ✓, para telas que hoje mostram dezenas de zeros.
6. **Selo de situação** — um só por item (Ativo · Pendente · Erro · Em breve).

---

## 3. Menu lateral: o que muda

| Hoje | Proposta | Motivo |
|---|---|---|
| "Grupos, canais e status" em **Para desenvolvedores** | **Sair do menu lateral.** Fica só como aba dentro de **Publicações** | Já existe dentro de Publicações e não é coisa de desenvolvedor |
| Abas de Publicações só com texto | Abas com **ícones**: Publicações · Grupos, canais e status · Calendário · Biblioteca · Contas conectadas | Reconhecimento mais rápido |
| "Meus projetos" para todos | **Só aparece para quem tem projeto/contrato com a ConnectyHub** (ex.: Vision) | Para os demais é uma tela vazia |
| "Central Google" como item separado | Vira a página do **Google dentro de Conexões** | É tela de conectar serviços, igual às outras conexões |
| "Google Analytics" e "Busca orgânica" separados | Um item **"Site e buscas"** com abas Visitas (Analytics) · Google (Search Console) · Bing | Mesmo assunto; menos itens no menu |
| "Voz e áudio" e "Consultas e pesquisa" em Para desenvolvedores | Novo grupo **"Ferramentas de IA"** | São ferramentas para o cliente usar direto, não só APIs |
| "Para desenvolvedores" | Fica só com API WhatsApp · API oficial Meta · API de IA | Grupo coerente |

Resultado: o menu cai de 27 para cerca de 22 itens, sem perder nenhuma função.

---

## 4. Tela por tela

Prioridade: **Alta** = redesenho completo · **Média** = reorganizar e limpar · **Baixa** = ajustes finos.

| Tela | Prioridade | O que vi | O que fazer |
|---|---|---|---|
| **Catálogo e pedidos** | Alta | 9 quadros com degradê; horário com selos verdes e caixinhas; produtos com 5 selos; letras pequenas | 4 números limpos (Produtos ativos · Pedidos · Faturamento · Conversão); números de revenda só para quem revende. Horário: grade da semana com chave por dia, faixas de horário e "Copiar para todos". Produtos: grade de cartões com foto, nome, preço e um selo. Regras do pedido em cartões com chave |
| **Automações** | Alta | Follow-up com 3 parágrafos; opções opcionais em blocos de texto; modelos de mensagem em caixas de texto soltas | Cada automação vira um cartão com chave (Follow-up, Retornos programados, Desconto na última tentativa, Presente de aniversário). Mensagens de pedidos: lista à esquerda + prévia em formato de conversa de WhatsApp à direita. Textos longos → "?" |
| **Central Google** | Alta | ~500 palavras; serviços explicados em parágrafo | Grade de serviços (Analytics, Search Console, Ads, Merchant, Tag Manager, AdSense) com logo, situação e um botão cada. Passa para dentro de Conexões |
| **Google Ads** | Alta | ~690 palavras; vários avisos de "não conectado"; campos técnicos (AW-, G-) na frente | Sem conexão: um estado vazio. Conectado: números (cliques, custo, conversões) + campanhas. Tag do site vai para uma aba "Rastreamento" |
| **Meta Ads** | Alta | Sanfonas técnicas ("API MCP e formulários Lead Ads") | Estado vazio único; conectado: números + campanhas + "Criar com IA". Parte técnica vai para Para desenvolvedores |
| **Publicações** (e Grupos, canais e status) | Alta | Grupos com muito texto e cartões soltos | Abas com ícones; Grupos em cartões "Status · Grupos · Canais" com situação e botão "Criar rotina" |
| **API WhatsApp** | Média | 12 quadros zerados | Sem uso: "Primeiros passos" (criar chave → configurar webhook → primeiro envio). Com uso: 4 números + gráfico |
| **API de IA** | Média | Zeros e gráficos vazios | Mesmo modelo de primeiros passos; saldo em destaque |
| **API oficial Meta** | Média | Parágrafo longo antes dos passos | Uma frase + passos 1-2-3 já existentes, com ✓ |
| **Saldo e créditos** | Média | Parágrafos explicativos; tabela longa de preços | Dois cartões de saldo (IA e WhatsApp oficial) com botão "Adicionar"; tabela de preços em aba "Preços" |
| **Análise orgânica, Google Analytics, Busca orgânica** | Média | Telas quase vazias quando não conectadas | Estado vazio com prévia do que a pessoa vai ver (gráfico ilustrativo) e um botão. Analytics + Busca orgânica viram "Site e buscas" |
| **Produtos para revender** | Média | Quadros zerados e texto explicativo | Vitrine de produtos com foto e comissão em destaque; números só quando houver venda |
| **Ofertas e benefícios** | Média | Formulário longo de uma vez | Lista de ofertas + criação em passos (o quê → para quem → prazo) |
| **Meus vídeos** | Média | Três blocos de texto, ações espalhadas | Um botão principal "Contratar vídeos" + lista de pedidos com situação |
| **Voz e áudio** | Baixa | Estúdio denso, mas funciona como ferramenta | Reduzir texto do painel lateral e padronizar cores |
| **Consultas e pesquisa** | Baixa | Denso, muitas abas | Padronizar cartões e selos |
| **Agentes** | Baixa | Já redesenhado | "Diagnóstico da conexão" vira aba |
| **Conexões** | Baixa | Bom | Cartões "Em breve" sem botão "Gerenciar"; recebe o Google |
| **Início, Empresa, Loja, Agenda, Minhas compras** | Baixa | Bons (Loja é a referência) | Ajustes finos de cor |
| **Meus projetos** | — | Tela vazia para quem não tem contrato | Esconder do menu (seção 3) |

---

## 5. Ordem de execução (cada lote publicado e conferido antes do próximo)

1. **Fundação + menu**: componentes únicos (cartão de número, estado vazio, cartão com chave, primeiros passos, selo) e as mudanças do menu lateral (seção 3).
2. **Catálogo e pedidos** completo.
3. **Automações** completa.
4. **Google e Meta**: Central Google → Conexões, Google Ads, Meta Ads, Análise orgânica, Site e buscas.
5. **Publicações** (com Grupos, canais e status) e **Meus vídeos**.
6. **Para desenvolvedores e Ferramentas de IA**: APIs, Voz e áudio, Consultas.
7. **Conta e Vendas**: Saldo e créditos, Produtos para revender, Ofertas e benefícios, ajustes finos.

Nas telas de prioridade Alta, antes de publicar, mostro a tela nova pronta para aprovação.

## 6. O que não muda
- Nenhuma função é removida; só reorganizada.
- Os botões de salvar continuam salvando o mesmo.
- Links antigos continuam funcionando (redirecionam para o lugar novo).
