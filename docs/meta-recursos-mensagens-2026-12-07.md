# Recursos de mensagens Meta — levantamento de 07/12/2026

## Objetivo e regra de produto

Disponibilizar no painel compartilhado cliente/admin os recursos realmente suportados pela API oficial e pela conta conectada. Não confundir o aplicativo WhatsApp Business, o canal por QR, Messenger/Instagram e a Cloud API. Não declarar uma funcionalidade operacional apenas pela presença de uma opção no editor.

O compositor deve mostrar o contexto: **Campanha/modelo aprovado** ou **Conversa em atendimento**. Para cada opção: prévia, requisitos, validação no servidor, persistência, envio, recebimento da resposta e relatório. Recursos condicionais precisam informar o requisito concreto (catálogo, Flow publicado, permissão, elegibilidade ou janela), sem permitir enviar um payload inválido.

## Inventário comparado com o código atual

| Recurso oficial | Onde se aplica | Situação no ConnectyHub / trabalho necessário |
| --- | --- | --- |
| Corpo, variáveis e exemplos, rodapé | Modelos | Implementados; rodapé do carrossel é assinatura incorporada ao corpo. Variáveis nomeadas e cabeçalho de texto precisam de integração adicional. |
| Cabeçalho de imagem | Modelos | Implementado, com original privado e reutilização nas campanhas. |
| Vídeo e documento/PDF | Modelos | Faltam upload persistente, amostra para aprovação, prévia e parâmetros de envio. Anexos de conversa já existem, mas não substituem estes cabeçalhos. |
| GIF | Marketing Messages API | Condicional à API específica; não tratar como imagem estática nem habilitar pela simples presença no enum Graph. |
| Carrossel de mídia | Modelos de Marketing | Imagens implementadas, 2–10 cartões. Duas ações por cartão: resposta, URL ou telefone. Vídeo permanece pendente. |
| Respostas rápidas | Modelos / conversa | Editor de texto/imagem oferece 3; carrossel oferece 2 por cartão. Há contratos de template com até 10 botões, respeitando combinações; três não é limite universal da Meta. |
| Botão URL e telefone | Modelos / conversa conforme o tipo | Implementados no editor de modelos e no envio de campanhas, com destinos persistidos e links rastreáveis. Telefone convencional; CTA URL avulso no atendimento permanece pendente. |
| Copiar cupom e oferta com prazo | Modelos de Marketing especializados | Faltam componentes, exemplos, parâmetros de envio, validade, prévia e relatório. Verificar combinações permitidas e API/versão. |
| Localização | Modelo Marketing/Utilidade e conversa | Faltam campos e envio; localização de modelo é definida no envio. Não é rastreamento em tempo real. |
| Lista interativa | Conversa com janela aberta | Compositor de até 10 opções, payload, recebimento vinculado ao envio, arquivo no CRM e exportação implementados. Não substitui template para campanha fora da janela. |
| Pesquisa / formulário (WhatsApp Flows) | Conversa ou template com botão FLOW | Pesquisa simples implementada: gera flow_json na criação do template, prévia de formulário, envio com flow_token, recebimento nfm_reply vinculado ao contato e exportação. Importação e editor genérico de Flows permanecem pendentes. Exige elegibilidade/aprovação Meta; não é enquete nativa. |
| Produtos, catálogo, vários produtos e carrossel de produtos | Modelos e/ou conversa, conforme o tipo | Exigem catálogo Meta vinculado e produtos elegíveis. Faltam seleção por conta, payloads, prévia, tratamento de respostas/pedidos e relatórios. |
| Áudio, imagem, vídeo, documento | Conversa com janela aberta | Upload e envio existentes. Áudio não tem legenda. Validar limites e tipos por modalidade. |
| Contato/vCard, reação, figurinha | Conversa | Não expostos pelo compositor/transporte atual. |
| Solicitar localização / endereço | Conversa | Não implementados; requisitos de país/conta precisam ser validados, sobretudo pedido de endereço. |
| Autenticação/OTP | Modelos especializados | Editor atual só Marketing/Utilidade; não habilitar como campanha genérica. Integração requer geração/validação/expiração do código, não apenas um botão. |
| Solicitação de permissão de chamada / chamar | Tipos próprios e contas elegíveis | Necessita integração de Calling/permissões, fora do disparo básico. Não confundir telefone convencional com chamada WhatsApp. |

## Pesquisa solicitada pelo titular

A opção de produto deve se chamar **Pesquisa / formulário** e explicar que abre dentro do WhatsApp. Uma pesquisa de satisfação simples pode oferecer uma pergunta de escolha e um comentário opcional. Deve persistir o resultado por organização, contato, modelo/campanha e identificador de envio, com exportação CSV. Retentativas de webhook não podem duplicar respostas. O botão de descadastro continua separado e efetivo.

Para iniciar contato com pesquisa fora da janela, usar template aprovado com FLOW. Dentro da janela pode haver envio interativo. Catálogo/Flow existentes na conta devem ser selecionados da API; não exigir que o cliente conheça IDs técnicos. Formulários com troca dinâmica de dados exigem endpoint e segurança próprios; um formulário estático não comprova essa integração.

## Ordem técnica para ampliar sem quebrar campanhas existentes

1. Botões em todos os formatos atuais e descadastro persistente (implementação desta entrega).
2. Vídeo/PDF, cabeçalho de texto, ações URL/telefone e parâmetros de campanha, preservando vínculos de mídia e links rastreáveis.
3. Lista interativa no atendimento e Pesquisa/Flows do editor à exportação das respostas.
4. Catálogo/produtos, cupons/prazos e localização.
5. Recursos especializados elegíveis (OTP, Calling, endereço e recursos exclusivos de Marketing Messages API).

Esta ordem não representa conclusão das etapas 2–5. O levantamento não garante elegibilidade da conta do Ivan nem homologação externa. O código usa configuração de versão Graph; não atualizar a versão global para v27 apenas porque exemplos atuais a utilizam. Cada integração deverá validar compatibilidade com a versão e as permissões realmente configuradas.

## Fontes oficiais consultadas

- [Visão geral e índice de recursos](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview)
- [Modelos personalizados: componentes e botões](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/custom-marketing-templates/)
- [Componentes de templates](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components)
- [Carrossel: mídia, quantidade e botões](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/media-card-carousel-templates)
- [Mensagens de atendimento e janela de 24 horas](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages/)
- [Listas interativas](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-list-messages/)
- [WhatsApp Flows](https://developers.facebook.com/documentation/business-messaging/whatsapp/flows)
- [Flows em templates e conversas](https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/sendingaflow)

As páginas diretas de cupom/oferta retornaram erro nesta consulta; sua presença consta no índice oficial. Não inferir contratos completos desses dois recursos sem ler a referência específica na implementação. O índice não lista uma enquete nativa como tipo de mensagem de atendimento: pesquisa via Flows é o caminho documentado confirmado.
