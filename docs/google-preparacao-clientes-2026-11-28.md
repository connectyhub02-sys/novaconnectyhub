# Preparação das integrações Google para clientes — 28/11/2026

Pedido: concluir a preparação possível enquanto Merchant e Tag Manager aguardam revisão, preservando escolha individual de serviços, publicação, instalação e automação. Esta rodada não amplia escopos nem altera o pedido OAuth em análise.

## Ajustes desta rodada

- Analytics e Search Console podem ser salvos separadamente. A atualização valida os ativos acessíveis à conexão da organização, preserva os demais serviços e impede sobrescrever uma conexão modificada concorrentemente.
- Os cartões opcionais continuam visíveis sem a conexão Google principal. O estado de revisão é retornado antes de tentar renovar um token, sem apresentar falta de aprovação como erro de conexão.
- Desativação e reabertura da configuração local não dependem da autorização Google. Em revogação ou indisponibilidade externa, a configuração local e o comando de desligamento continuam disponíveis ao gestor autorizado.
- Tag Manager permite desligar a medição da loja sem apagar versões no Google. Trocar conta ou preparar tags diferentes exige desligar a instalação anterior; uma nova instalação requer escolha explícita. O formulário da tag é atualizado após essas ações, e a troca de organização reinicia o estado da Central.
- Merchant verifica conta, site reivindicado e fonte da organização antes de aceitar ativação da sincronização automática. A mesma verificação continua em cada execução. Frete ausente (404) aparece como configuração pendente; 403 continua sendo falha de acesso.
- Explicação dos serviços e dos limites do domínio compartilhado aparece nos painéis administrativo e cliente. Nenhum serviço passa a instalar anúncios, publicar produtos ou gerar gastos ao conectar.

## Situação e pendências reais

| Serviço | Preparação disponível | O que ainda falta para uma operação completa |
|---|---|---|
| Analytics | Descoberta de propriedades/fluxos, importação do G-, relatórios e instalação opcional na loja após consentimento | Cliente precisa de propriedade/fluxo próprios acessíveis. Criação automática não está implementada; grant de leitura não autoriza provisionamento. Validar coleta real com uma operação cliente consentida. |
| Search Console | Seleção independente de propriedade verificada, relatórios, sitemaps e inspeção | Verificação/provisionamento da propriedade de cada loja não é automático. Indexação e posição são decisões do Google. |
| Google Ads | Descoberta e escolha de anunciante, relatórios, diagnóstico de conta e tag opcional | Criar/configurar ações e rótulos de conversão aplicáveis e validar atribuição real. Conta própria 2011480762 preservada. Campanhas, orçamento e cobrança continuam separados. |
| PageSpeed | Consulta da página derivada da organização com chave da plataforma restrita à API | Disponibilidade/quota externa e dados de experiência real suficientes; não há promessa de nota ou de tráfego. |
| Merchant | Consentimento individual, conta, diagnóstico, fonte dedicada, pré-verificação, lotes e automação opt-in com recibos isolados | Revisão OAuth; estrutura de contas Merchant para o domínio compartilhado; catálogo físico elegível real, frete e devoluções; homologação de envio/atualização/remoção. Produtos com variações ou fora do suporte atual ficam pendentes. |
| Tag Manager | Consentimento individual, conta, contêiner dedicado, preparo, revisão e publicação; instalação opcional dos IDs permitidos | Revisão OAuth e piloto cliente real de instalação, consentimento, desligamento e coleta. No domínio compartilhado não há execução de JavaScript arbitrário do contêiner. |
| AdSense | Consentimento de leitura opcional, contas/sites, relatórios por domínio e código oficial como texto | Conta/site aprovado do cliente para relatórios; arquitetura e habilitação AdSense for Platforms para monetização das páginas no domínio compartilhado. A conta própria continua desconectada e sem anúncios. |

### Domínio compartilhado: bloqueio diferente da revisão OAuth

As páginas hoje usam `www.connectyhub.com.br/loja/<empresa>`. A conta Merchant própria reivindica a raiz. Uma conta independente de cliente não pode reivindicar um endereço abaixo de outra reivindicação. O caminho de plataforma precisa ser preparado como estrutura avançada/multicliente, com vínculo da conta, direito herdado e isolamento por vendedor; não tomar a reivindicação da raiz nem aceitar URL de outra empresa para contornar o bloqueio.

Fontes oficiais consultadas em 28/11/2026: [verificação e reivindicação Merchant](https://support.google.com/merchants/answer/11586344?hl=en), [conflito com domínio superior](https://support.google.com/merchants/answer/12159158?hl=en-EN), [estrutura AdSense for Platforms](https://developers.google.com/adsense/platforms/direct/account-structure). Aprovar OAuth não fornece essas estruturas nem aprova produtos/sites.

## Ordem para liberar

1. Confirmar a decisão do Google sobre cada um dos cinco escopos enviados. Manter `GOOGLE_MERCHANT_OAUTH_VERIFIED` e `GOOGLE_TAGMANAGER_OAUTH_VERIFIED` desligadas até essa evidência. Não reapresentar a revisão apenas por alteração interna de interface.
2. Preparar a estrutura Merchant de plataforma para lojas no domínio compartilhado antes de anunciar sincronização pronta para todos. Manter o diagnóstico explícito até validação do vínculo e da reivindicação correta; um cliente não deve reivindicar a raiz.
3. Homologar uma operação cliente autorizada: login e grant da própria empresa, seleção de ativos, isolamento, acesso de gestor/membro, consentimento do visitante, revogação e desligamento. Testes simulados e acesso assistido de admin não substituem essa evidência.
4. Merchant: usar produtos reais elegíveis, preços/estoque reais e condições de entrega/devolução; confirmar recibos e resultado no Google. Não usar os planos mensais SaaS próprios como catálogo de teste fictício.
5. GTM: revisar a versão, publicar e somente então permitir instalação explicitamente escolhida. Confirmar coleta sem duplicidade e desligamento. Nada deve ativar anúncios ou verba.
6. AdSense: manter leitura separada de veiculação. Só oferecer veiculação nas páginas compartilhadas após arquitetura, habilitação e piloto próprios; cada cliente opta por ativá-la. Nenhum anúncio no site da ConnectyHub nesta preparação.

## Evidência nesta rodada

Consulta real da operação própria confirmou Merchant 5919581629, fonte 10801003754, site raiz reivindicado, sem produtos e automático desligado; Tag Manager 6408796632, versão 2 do GTM-KJ8L8RM2 publicada, sem instalação e automático desligado; AdSense sem autorização/conta. Nenhum dado de outra empresa foi reutilizado.

Estado de publicação e resultados finais de validação constam em [estado-operacional.md](estado-operacional.md). Não houve novo aceite de termos, criação de campanha, produto fictício, ativação de anúncio, pagamento ou ampliação de permissões nesta rodada.
