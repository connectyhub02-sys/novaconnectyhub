# Loja "Vitrine Pro" — análise da loja modelo e plano (10/12/2026)

Pedido do titular: entregar aos clientes uma loja no nível visual da loja modelo
em WordPress (bemaventureiros.com.br, "Buffalo Mass"), com cabeçalho, menu e
submenu, banners, carrosséis, colunas laterais e cores configuráveis no painel.
Os produtos da loja modelo não interessam: só a estrutura, o comportamento e
as configurações.

**Estado: análise e planejamento. Nada foi implementado.**

## Como a loja modelo funciona (lido em 10/12 no wp-admin e na loja)

Base: WordPress 7.2, WooCommerce 11.3, tema **Diza** (Thembay, skin "Medicina")
com tema filho, Elementor/Elementor Pro, Slider Revolution 6.7 e CartFlows. As
opções do tema ficam no Redux ("Opções Diza"). Usamos o código do tema só como
referência: a licença dele cobre um único site, então não copiamos o código.

### Estrutura e estilo
- Layout em caixa: largura máxima de 1320 px, margem de 50 px, sombra na caixa e
  imagem de fundo fixa atrás. Cor principal `#ff0000`. Botão "Comprar agora" `#00c8ff`.
- Faixa do topo vermelha com uma frase.
- Cabeçalho, rodapé e mega menu são criados em construtores do tema (tipos de
  post `tbay_header`, `tbay_footer` e `tbay_megamenu`) e montados com Elementor.
- Cabeçalho: busca com sugestões (busca no título, a partir de 2 letras, até 5
  resultados com imagem, preço e SKU), logo central, conta, favoritos com
  contador e carrinho com contador e total.
- Menu com submenus em dropdown (mega menu carregado por Ajax) e "Vistos
  recentemente" à direita.
- Celular: cabeçalho próprio com logo de 83 px, menu lateral, barra inferior
  (Loja, Favoritos, Recentes, Conta), 2 produtos por linha, adicionar ao carrinho
  em popup e botão "voltar ao topo".

### Página inicial (widgets do Elementor)
| Bloco | Como funciona |
|---|---|
| Carrossel principal | Slider Revolution "slider-medicine": 5 slides, **9 s por slide**, pontos de navegação, altura de 570 px no computador e 550 px no celular, título, subtítulo e botão "Ver Loja" por slide |
| Faixa de avisos | HTML próprio (`bm-ticker`): frases com ícone e separador "•", o JS duplica os itens para o loop, **45 s por volta** (`--speed`), pausa ao passar o mouse e para se o usuário pedir menos movimento |
| Banners de categoria | 2 imagens com link (Orais / Injetáveis) |
| Produtos em destaque com abas | `tbay-product-categories-tabs`: carrossel de 3 itens (2 no celular), setas, pontos, loop, **3 s** |
| Oferta do dia | `tbay-product-count-down`: carrossel de 1 item com contagem regressiva, **3 s** |
| Classificação máxima | Lista lateral de produtos |
| Banner vertical e banner largo | Imagens com texto e link |
| Grade "Última chance" | `tbay-products` em grade |
| Ícones de vantagens | `tbay-features` (envio, devolução, rastreio, descrição) |
| Mais vendidos | Carrossel de 4 itens (3 no computador menor, 2 no celular), setas, **3 s** |
| Depoimentos | Carrossel de 1 item, **2 s** |
| Rodapé | Colunas de links, logo e bandeiras de pagamento |

### Códigos próprios do titular
- Faixa de avisos `bm-ticker` (acima).
- Botão flutuante de WhatsApp: GIF de moto que entra da esquerda (0,8 s + 2 s,
  depois de 2 s), balão "Precisa de ajuda?" com bolhas que aparecem a cada 14 s,
  botão "Falar com a Luna".
- Botão "Instale nosso App" (PWA, plugin Super Progressive Web Apps) e
  notificações push.

### Loja, produto, carrinho e checkout
- Página da loja: barra lateral à esquerda com filtro de preço por faixa, "Em
  estoque" e categorias; grade de 4 colunas ou lista; 12 produtos por página;
  paginação numérica; topo com imagem de fundo e trilha de navegação.
- Produto: galeria vertical com zoom, vídeo, total de vendas, "Comprar agora",
  guia de tamanhos, abas (descrição e avaliações), barra fixa, compartilhamento,
  contagem regressiva, 8 relacionados em 5 colunas, upsells, visualização
  rápida, favoritos e etiqueta de desconto "-{percent}%" ou "Destaque". Alguns
  produtos têm uma página de vendas própria feita no Elementor.
- Ao adicionar: aviso flutuante com "Ver carrinho" e "Checkout".
- Mini carrinho (aberto pelo ícone): itens com +/−, remover, subtotal, "Ver
  Carrinho" e "Checkout"; carrinho vazio mostra "Continue comprando".
- Checkout: CartFlows numa página só, campos brasileiros (nome completo, tipo de
  pessoa, CPF/CNPJ, WhatsApp, e-mail, CEP, número, bairro, complemento),
  cupom, **oferta extra no checkout** (order bump) e Mercado Pago (cartão com
  parcelas, Pix, boleto/lotérica, Mercado Parcelado), além do aceite dos termos.
- Demais recursos: wishlist YITH, simulador de frete, assinaturas e associações,
  afiliados, FluentCRM e formulários.

## O que a ConnectyHub já tem e o que falta

Já existe: catálogo, carrinho, checkout transparente (Asaas, PagBank, Mercado
Pago), order bump e upsell, frete e entrega local, agente na loja, agenda e SEO.
A loja pública (`src/components/checkout/public-storefront.tsx`) tem layout fixo,
e as opções (`SalesCatalogStorefrontSettings`) se resumem a textos de destaque,
cabeçalho e rodapé, cerca de 10 cores, 2 fontes e categorias com ícones.

Falta: seções configuráveis e reordenáveis, menu e submenu, carrosséis de
banners e de produtos (com velocidade, quantidade por tela, setas e pontos),
faixa de avisos, coluna lateral, oferta do dia com contagem, favoritos,
vistos recentemente, mini carrinho lateral, busca com sugestões, barra inferior
no celular, botão flutuante de WhatsApp animado e página da loja com filtros.

## Plano proposto
1. **Estrutura:** `storefront.layout` com versão, lista de seções (tipo,
   ligada/desligada, ordem e opções de cada uma), menus e tema visual. Lojas
   atuais continuam no layout de hoje até o cliente escolher o novo.
2. **Componentes da loja:** carrossel principal, faixa de avisos, banners,
   carrosséis e grades de produtos, coluna lateral, vantagens, depoimentos,
   rodapé, mini carrinho, busca, favoritos e vistos recentemente, barra no
   celular e WhatsApp flutuante. Sem bibliotecas de slider pagas.
3. **Editor no painel:** seções com ordem e liga/desliga, montador de menu,
   envio de banners (computador e celular), cores, fontes e velocidades, e
   prévia ao vivo.
4. **Modelo pronto** com essa disposição e produtos de demonstração, e depois
   página da loja com filtros e página de produto enriquecida.

## Andamento em 10/12/2026 (não publicado)

Prontos no código, sem commit e sem deploy:

- **Telas da demonstração** (`/demo/loja-pro`, só em desenvolvimento):
  - página inicial, loja com filtros, página de produto, carrinho lateral e checkout;
  - páginas extras de texto (`/pagina/<slug>`).
- **Editor da loja no painel** (`/dashboard/loja-editor`, menu Crescimento → Editor da loja):
  - painéis de identidade/cores, cabeçalho, menu com submenus, blocos da página inicial (mostrar/ocultar, ordenar, duplicar, adicionar, excluir), página da loja, página de produto, carrinho/checkout, páginas extras, rodapé (contatos, redes, colunas, textos legais, selos) e botões flutuantes;
  - prévia ao vivo em iframe (`/editor-loja/preview`) nos modos computador, tablet e celular, com botão "Editar" sobre cada parte;
  - desfazer e refazer.
- **Gravação:**
  - em `intelligence_memory` com `memory_type = storefront_pro_settings`, uma linha por empresa;
  - usa controle de revisão para não sobrescrever edição feita em outra aba;
  - a API (`/api/dashboard/storefront-pro`) normaliza tudo e descarta links `javascript:`, cores e imagens inválidas.
- **Demonstração local do editor** (`/demo/loja-pro/editor`): grava só no localStorage do navegador.

Pendências:

- A loja pública `/loja/<slug>` **ainda não usa** este modelo. A configuração salva no painel fica guardada, mas não muda o site até a etapa de ligação aos produtos reais e ao checkout existente.
- A prévia do editor usa os produtos fictícios da demonstração.
- Imagens entram por endereço https; envio de arquivo pelo editor ainda não existe.
- O salvamento pelo painel não foi testado com uma conta de cliente logada (o administrador é redirecionado para `/admin`). Foram testados: o editor completo em modo demonstração, as respostas 401 e 307 sem sessão, e a normalização em `tests/storefront-pro-normalize.test.ts`.

## Ligação com as lojas reais (10/12/2026, não publicado)

- A loja pública `/loja/<slug>` (e `/produtos`, `/carrinho`) passa a usar a Vitrine Pro **somente** quando a empresa clica em "Salvar e ativar na loja" no editor (`metadata.published` em `intelligence_memory`, `memory_type = storefront_pro_settings`). Sem ativação, ou se a leitura falhar, continua a loja atual. "Voltar ao visual anterior" desliga.
- Produtos vêm do catálogo real (`loadPublicStorefrontPageData`), convertidos em `src/lib/storefront-pro/live.ts`: fotos reais, preço "de/por", "Sob consulta", estoque e tipo de entrega. Sem avaliações, vendidos, sabores, tabela nutricional ou frete simulado.
- Produtos com montagem (food composition), agenda ou sem checkout abrem a página completa existente (`/loja/<slug>/produto/<id>`) em vez de entrar no carrinho.
- Carrinho usa a mesma chave `connecty-store-cart:<organizationId>` da loja atual e o adaptador do agente de vendas (`useCommerceAgentCart`).
- Checkout: confirma itens e nome/WhatsApp/e-mail e chama `POST /api/public/sales-catalog/stores/<slug>/checkout`; entrega e pagamento continuam no checkout seguro existente.
- Editor do painel usa os produtos reais na prévia (`/editor-loja/preview?fonte=empresa`); na prévia o pedido não é enviado. Quem ainda não salvou começa com um modelo montado a partir das categorias e produtos da loja, sem depoimentos, políticas ou contatos inventados.
- Rota só local para conferir com dados reais sem ativar nada: `/demo/loja-pro/real/<slug>`.
- Verificado localmente com a loja Buffalo Mass (65 produtos): vitrine, carrinho persistente, checkout (validação), página de produto, celular. Não foi enviado pedido real. Não foi testado com login de cliente nem ativado em nenhuma loja.
- Ainda não reflete na Vitrine Pro: barra de frete grátis, desconto Pix e "compre junto" do editor (o checkout real não aplica esses valores, então ficam ocultos na loja real).
