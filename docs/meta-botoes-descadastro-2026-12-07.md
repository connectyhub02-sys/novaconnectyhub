# Botões e descadastro oficial — 07/12/2026

## Implementação

Editor compartilhado cliente/admin: seção de botões visível em Texto, Imagem e Carrossel. Texto/imagem mantêm até três respostas rápidas; carrossel até duas por cartão, com Quero conhecer e Sair da lista inicialmente preenchidos. Adicionar botão permanece visível quando o limite é atingido. Editar/remover e atalho de descadastro; indicação explícita do efeito. Prévia e aprovação usam os dois botões; envio preserva índices e payload por cartão. O servidor rejeita excesso, duplicatas e variáveis nos botões de carrossel. Pedidos legados com cardButton mantêm a forma/hash para retentativas seguras.

Sair da lista passa a ser reconhecido como pedido explícito, tanto na resposta de template quanto em botão interativo/texto. Mensagens como Não quero sair da lista continuam sem descadastro. Reutiliza opted_out e a decisão persistente no CRM, isolados por empresa, com aliases confirmados do destinatário. O worker já pula contatos bloqueados sem parar o restante da campanha; agora o transporte também reconfere as preferências após preparar template/mídia e antes de reservar cobrança/enviar.

A leitura da função em produção encontrou INVALID_SOURCE para meta_whatsapp. Migration 0252 acrescenta essa origem à função compartilhada, mantendo escopo por organização, data/origem da primeira decisão, privilégios service_role e triggers existentes. O webhook exige retorno true do RPC; falha não é registrada como sucesso. Não reativa opt-in por reimportação/novo consentimento genérico.

## Verificação e limites

Testes de política, contrato de dois botões na criação/envio, webhook/repetição/escopo, banco SQL, alias, bloqueio durante preparação e worker. Navegador local: 25 cenários (20 regressões e cinco novos), incluindo desktop/390px e envio simulado. TypeScript/ESLint aprovados. Detalhes finais de publicação são registrados no estado operacional após a ativação.

Não há envio automático de confirmação de descadastro nesta entrega. Mensagem já entregue/aceita pela Meta não pode ser cancelada; a reconferência reduz a janela de concorrência, mas não torna banco e chamada HTTP uma única transação. Nenhuma campanha real, modelo para aprovação ou WhatsApp de teste é enviado por esta verificação. Homologação de clique/entrega real será do titular.

[Inventário dos demais recursos e pendências](meta-recursos-mensagens-2026-12-07.md). Esta entrega não libera automaticamente todos os recursos listados.
