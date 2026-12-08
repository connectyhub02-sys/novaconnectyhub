# Consultas e Pesquisa — lançamento comercial, 08/12/2026

## Escopo autorizado

O titular pediu concluir e liberar o produto no site, nos painéis e nos agentes, com compra de créditos. Essa decisão substitui a pausa comercial anterior. BigDataCorp fica fora da oferta. SerpApi usa somente a franquia gratuita existente; não foi adquirido plano, cadastrado cartão nem autorizada reposição automática.

## Implementação desta entrega

- Página comercial redesenhada, planos e preços, condições do serviço, cadastro independente e contratação existente preservados.
- Documentação pública dedicada em `/docs/api/consultas`, com destaque em `/docs/api`, OpenAPI e mesma referência no painel.
- Catálogo reflete habilitação e credenciais, sem vender datasets BigDataCorp não disponíveis. Painel e agentes só oferecem execução dos serviços disponíveis.
- Créditos separados de IA/voz, pacote avulso R$29/2.900 créditos e planos mensais R$99/9.900, R$299/29.900, R$999/99.900; descontos elegíveis de 5% e 10% nos dois últimos. Uma unidade equivale a R$0,01. Sem cobrança por assentos.
- Agentes mantêm adesão opcional, limites por lead/dia e consulta com saldo; a compra pode começar na configuração do agente e retorna à mesma tela. Não ativa agentes nem consulta contatos antigos.
- CNPJ e CEP podem reutilizar resposta criptografada por organização por até 24h, com data da fonte e tarifa explícitas. Validações de CPF/CNPJ/telefone/e-mail/CEP são verificações de formato, sem prova de titularidade ou renda.
- Listas continuam restritas às validações locais. Fontes públicas e busca web não são executadas em lote.
- Migration 0260 prepara cache privado e limites horários/mensais do fornecedor. Não ativa vendas por si só.
- SerpApi: chave extraída do navegador com autorização e salva criptografada no cofre em produção. Plano observado Free Plan (250 buscas/mês). Consulta real do adaptador em 08/12 às 17:40:43 UTC retornou um resultado e uma chamada. Limites de lançamento previstos: 40/hora e 240/mês, além da conferência da franquia real antes de cada busca. Sem recarga automática.

## Evidências e limites antes do deploy

49 testes em 8 arquivos passaram: SQL real em PGlite, pagamento idempotente, carteira isolada, API autenticada, consulta/replay/cache, falha sem cobrança, isolamento entre organizações, agente e lote. TypeScript sem erros. UI real conferida localmente em desktop e celular, com fixtures somente para dados/checkout; pacote selecionado preservado no cadastro. A rota temporária de conferência foi removida.

Esses testes não constituem uma cobrança real no Asaas nem homologação de conversa real com lead. Nenhuma mensagem a cliente ou pagamento foi executado para testar. O acesso administrativo de produção não foi simulado usando permissões do cliente. Publicação, migration e flags devem ser registradas abaixo após verificação.
