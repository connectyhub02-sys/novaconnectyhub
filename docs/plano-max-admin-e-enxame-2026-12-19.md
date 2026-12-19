# Max com acesso total ao admin e enxame de autopropagação

Data: 19/12/2026. Situação levantada no código, no banco e no Max local.

## Objetivo

Antes de existir um Max para os clientes, o Max da ConnectyHub precisa operar o painel administrativo inteiro, cuidar da Escola de Agentes e acompanhar os agentes que trabalham para os clientes. O primeiro negócio a ser operado pelo enxame de agentes é a própria ConnectyHub. O que funcionar aqui vira produto depois.

## O que o Max faz hoje

- Ler: clientes, carteiras, financeiro, indicadores, capacidade da VPS, planos, tarifas, falhas, agentes, prompts, compliance, Analytics, busca orgânica e cerca de 50 recursos (leads, pedidos, tráfego, Google, contratos e outros).
- Agir: preparar tarefas da sede, criar e enviar rascunhos das redes da ConnectyHub, adicionar créditos, ligar e desligar atendimento, suspender e reativar acesso, ajustar tarifa, editar compliance, editar prompt e contratar agente em Nosso escritório.
- No Meta Ads, só consulta "o que falta para anunciar".
- Não acessa: a Escola de Agentes, a memória dos agentes dos clientes, a criação de campanhas (Meta e Google), o estúdio de criativos e as páginas do site (SEO).

## Mapa das seções do admin

| Seção | Para que serve | Agente responsável | Acesso do Max hoje | O que falta |
|---|---|---|---|---|
| Início | Indicadores, pendências e clientes | Max (coordenação) | Lê | Nada urgente |
| Nosso escritório | Equipe da sede e contratação | Max | Contrata | Contratar só agentes formados na Escola e reiniciar a equipe |
| Escola de Agentes | Formações por função e ramo | Max (diretor da Escola) | Nenhum | Max ler, propor e publicar formações; acompanhar a qualidade |
| Central de skills | Pausar ou retomar cada função da equipe | Max | Nenhum | Juntar com a Escola, como aba |
| Estúdio de criativos e Criativos IA | Peças e análise de criativos | Especialista em criativos | Nenhum | Duas telas com funções parecidas; unificar. Max pedir criativos |
| Conexões | Contas e integrações da sede | Max | Lê | — |
| Agentes WhatsApp, WhatsApp Interno, Business e Clientes | Atendimento da sede e dos clientes | Atendente, SDR | Lê, edita prompt, liga e desliga | Max auditar conversas com nota de qualidade |
| Instagram e Facebook e Publicações | Agenda e publicação nas redes | Social Media | Rascunho e envio | Publicação automática dentro de limites aprovados |
| Análise orgânica | Perfil, seguidores, alcance dos últimos 28 dias e posts recentes, só de Instagram e Facebook | Analista de resultados | Parcial | Repete o que Publicações já mostra para todas as redes. Proposta: virar a aba "Desempenho" em Publicações e sair do menu |
| Meta e WhatsApp oficial e Meta Ads | Contas de anúncio, pixel, campanhas | Gestor de Meta Ads | Só a prontidão | Listar contas e campanhas, criar campanha pausada para aprovação, relatórios |
| Central Google e Google Ads | Contas e campanhas Google | Gestor de Google Ads | Lê | Relatórios e criação de campanha pausada |
| Analytics do site | Visitas, origem e conversões do site | Analista de resultados | Lê | — |
| Busca orgânica | Search Console: termos, páginas, posições | Especialista em SEO | Lê | Editar títulos, descrições e dados estruturados das páginas; AEO e GEO |
| Tráfego · Visão geral | Pago somado ao orgânico | Analista de resultados | Lê | — |
| Contratos, Reuniões, Campanhas comerciais | Vendas personalizadas | Gestor comercial | Lê | Max preparar propostas |
| Compliance de produtos | Regras do que pode ser vendido ou anunciado | Max | Edita | — |
| Max interno, Projetos e chaves, Documentação, APIs | Desenvolvimento e plataforma | Max (CTO) | Lê o código local | — |
| Infraestrutura e Configurações | VPS e ajustes | Max (CTO) | Lê a capacidade | — |

## Escola e escritório

1. A Escola passa a ter, por função, um nível (júnior, pleno, sênior). Pacotes juntam várias formações.
2. Ampliar ramos separando o profissional da empresa: eletricista e empresa de instalações elétricas, corretor e imobiliária, contador e escritório de contabilidade. Novos ramos e funções aparecem sozinhos na Escola.
3. Nosso escritório passa a mostrar só agentes com formação publicada. A equipe atual vira formação e a contratação sai da Escola.
4. No painel do cliente, "Contratar agente" oferece formações fora do plano, cobradas à parte.

## Agência de agentes (decisão do Magno, 19/12/2026)

A ConnectyHub também é uma agência de funcionários digitais. O plano traz uma equipe básica, cujo tamanho depende do plano. Acima disso, o cliente contrata agentes avulsos ou pacotes por mês, formados para o ramo dele. Essa é uma fonte de receita além do plano, inclusive para quem já está no plano mais alto.

- Catálogo: função × ramo × nível. Exemplos: "Redator de blog · Imobiliária · Pleno" e "SDR · Contabilidade · Sênior". Cada formação publicada na Escola pode ficar à venda.
- Avulso: um agente por mensalidade, por exemplo SEO, AEO e GEO por R$ 25/mês (valor ilustrativo).
- Pacotes:
  - Editorial: pesquisa, blog e notícias.
  - Busca: SEO, AEO e GEO.
  - Captação orgânica: caçador de oportunidades, pesquisador de leads e comunidade.
  - Vendas: SDRs, com ligações em etapa posterior.
- Custo de IA: o agente avulso escreve, pesquisa e publica todos os dias. O preço precisa cobrir esse consumo. Pode incluir uma cota mensal ou debitar da carteira de créditos, deixando isso claro na contratação.
- Contratação no painel: "Contratar agente" mostra as formações do ramo da empresa que estão fora do plano, com preço, o que o agente faz e o selo da Escola. O agente entra na equipe, no escritório 3D e na Central de inteligência.
- Os agentes que validarmos na própria ConnectyHub são os primeiros a entrar no catálogo.
- Proteção do cliente (decisão do Magno): o cliente não contrata tudo de uma vez.
  - Cada agente e cada pacote tem um plano mínimo. No plano de entrada, o cliente fica com poucos agentes e pacotes leves. Os pacotes intermediário e avançado só ficam disponíveis nos planos mais altos.
  - Na contratação, o painel mostra que o agente consome os créditos de IA da conta e quanto deve consumir por mês.
  - Cada agente contratado tem um teto de consumo mensal. Ao chegar perto do teto, o agente pausa e avisa, em vez de esgotar a carteira.
  - O objetivo é que o cliente não queime o próprio dinheiro nem a imagem da ConnectyHub.

## Enxame de autopropagação da ConnectyHub

O objetivo é vender mais com pouco tráfego pago. Cada agente registra na memória compartilhada da sede, e o Max coordena.

| Agente | O que faz | Alimenta |
|---|---|---|
| Pesquisador de tendências | Google Trends, buscas em alta, perguntas frequentes sobre atendimento e automação | Pauta de todos |
| Redator de blog | Artigos longos para as dúvidas reais encontradas | SEO, redes, newsletter |
| Agente de notícias | Notícias do setor (IA, WhatsApp, varejo) com fonte citada e comentário da ConnectyHub | Blog, redes |
| Social Media | Carrossel, post e story a partir de cada artigo | Redes |
| Editor de vídeo | Reels e Shorts curtos a partir do artigo ou de casos | Redes, YouTube |
| SEO, AEO e GEO | Páginas, títulos, perguntas e respostas e dados estruturados para Google e para respostas de IA | Site |
| Caçador de oportunidades | Encontra empresas com dor de atendimento (avaliações públicas, perguntas sem resposta) por ramo e cidade | Pesquisador de leads |
| Pesquisador de leads | Monta o perfil da empresa: site, redes, contato comercial público | SDR |
| SDR | Primeiro contato pelo canal permitido, qualificação e agendamento | Comercial |
| Verificador de cadastro | Confere CNPJ e dados de quem se cadastra | Comercial, financeiro |
| Customer Success | Acompanha clientes novos, uso do painel e risco de cancelamento | Retenção |
| Indicações e parcerias | Programa de indicação e afiliados; contadores e agências como canais | Vendas |
| Provas sociais | Coleta resultados e depoimentos autorizados e escreve casos | Site, redes, SDR |
| Comunidade | Responde perguntas em grupos e fóruns onde é permitido, sem spam | Marca |
| Analista de resultados | Mede o que gerou lead e venda e realimenta a pauta | Max |

### Limites que precisam valer desde o início

- WhatsApp: a Meta não permite mensagem para quem não pediu contato, e o número pode ser banido. O primeiro contato frio deve ser por e-mail comercial ou pelo canal público da empresa. O WhatsApp entra só depois de resposta ou com consentimento.
- E-mail: só para endereço comercial público, com identificação e opção clara de sair da lista. A LGPD admite interesse legítimo em contato B2B, desde que haja registro e respeito à oposição.
- Avaliações do Google: ler pelo Places API dentro dos termos. Não copiar o texto das avaliações para a abordagem: citar o padrão, não a pessoa.
- Ligações: robô que liga para oferecer exige o prefixo 0303 da Anatel e respeito à lista de não perturbe. Por isso as ligações ficam para uma etapa posterior.
- Volume: limites diários por canal e aprovação humana dos primeiros lotes até medir a taxa de resposta e de reclamação.

## Ordem proposta

1. Max com acesso de leitura e escrita à Escola e à memória dos agentes dos clientes, com relatório diário de qualidade.
2. Meta Ads e Google Ads pelo Max: listar contas, campanhas e resultados; criar campanha pausada que o Magno aprova.
3. Arrumar o menu: Análise orgânica vira aba de Publicações, Central de skills vira aba da Escola, unificar os dois estúdios de criativos.
4. Escola como catálogo: funções novas (blog, notícias, SEO/AEO/GEO, SDR, caçador de oportunidades, pesquisador de leads, Customer Success e outras), nível, preço, "à venda" e pacotes. O escritório da sede é reiniciado com formações publicadas e contrata pela Escola.
4b. "Contratar agente" no painel do cliente, com cobrança mensal do agente avulso ou do pacote.
5. Enxame de conteúdo: tendências, blog, notícias e Social Media com publicação diária aprovada.
6. SEO, AEO e GEO nas páginas do site.
7. Captação: caçador de oportunidades, pesquisador de leads e SDR por e-mail, com os limites acima.
8. Depois: vídeo, ligações e o Max dos clientes.
