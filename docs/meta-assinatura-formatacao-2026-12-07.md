# Assinatura e formatação dos modelos — 07/12/2026

## Escopo

O titular pediu mais opções de texto e esclareceu que a assinatura deve aparecer na mensagem, sem ser aplicada às imagens. O editor compartilhado cliente/admin ganha um campo opcional **Assinatura / rodapé**, até 60 caracteres, sem variáveis, formatação ou quebras de linha. Nenhum nome ou registro profissional é preenchido automaticamente.

Em Texto e Imagem, o servidor cria um componente `FOOTER` após `BODY` e antes dos botões. Na prévia ele aparece discreto, em 11 px e cinza. Para Carrossel, a assinatura é acrescentada uma única vez ao final do `BODY`, com linha em branco e itálico, antes dos cartões; a interface explica que ela integra o limite de 1.024 caracteres. O contrato documentado de carrossel usa BODY + CAROUSEL; não é acrescentado um FOOTER não documentado a esse formato. A prévia segue exatamente essa diferença.

A barra passa a oferecer negrito, itálico, tachado, monoespaçado, lista com marcadores, lista numerada e citação. Ações de linha operam na seleção ou na linha do cursor; reaplicar o mesmo formato remove seus marcadores. Variáveis permanecem no cursor. O renderer usa elementos React e texto escapado, incluindo código literal; não injeta HTML do modelo. Modelos sem assinatura mantêm o contrato anterior.

## Caminho de criação e campanha

`TemplateEditor` envia o campo `signature` separado do texto. `templateInput` valida e compõe o payload final; `parseMediaTemplate` reutiliza a mesma política para modelos com mídia. A assinatura faz parte da definição aprovada e do hash de criação. As rotinas existentes de snapshot e texto visível preservam o rodapé ou a assinatura incorporada ao corpo, sem novos parâmetros de envio. Não há nova tabela, migration, configuração ou alteração em campanhas existentes.

## Verificação local

48 testes em oito arquivos, incluindo oito novos casos de assinatura/formatação: footer em Texto/Imagem, assinatura de Carrossel no BODY sem FOOTER, exemplos/variáveis, texto visível da campanha, definição aprovada, limites combinados, assinatura inválida, alternância de formatação e fronteiras de seleção de linhas. ESLint e TypeScript aprovados.

Navegador local: seis cenários novos e 14 regressões anteriores aprovados, sem chamadas externas. Inclui seleção de linhas, listas/citação/monoespaçado refletidos no telefone, marcadores incompletos, HTML tratado como texto, rodapé de 11 px, toolbar em 390 px sem overflow, campo enviado no mock, assinatura de carrossel em itálico, validação e upload múltiplo preservado. Capturas em desktop e celular inspecionadas.

Publicação e conferência autenticada desta evolução ainda pendentes. Não foi submetido modelo à Meta nem enviada mensagem/campanha. A renderização final e aprovação continuam dependentes da homologação real pelo titular.

## Referências consultadas

- [Meta: componentes de modelos e rodapé](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components/#footer).
- [Meta: carrossel de mídia](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/marketing-templates/media-card-carousel-templates).
- [WhatsApp: formatação de mensagens](https://faq.whatsapp.com/539178204879377).

