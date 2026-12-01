# Recursos aprovados em todos os painéis — 30/11/2026

## Escopo corrigido pelo titular

Magno esclareceu que a liberação não se limita ao Google Ads: recursos já aprovados pelos provedores devem estar disponíveis em todos os painéis conforme os planos. André deve ter o plano personalizado completo, sem exclusões de ferramentas por contratar principalmente APIs. Isso substitui a interpretação anterior de preservar bloqueios Meta nos contratos.

## Implementação

A política central agora considera os recursos incluídos no plano como o acesso mínimo. Uma exclusão histórica do contrato não retira esse acesso; uma concessão explícita pode acrescentar recursos. Planos, papéis, acesso válido à conta, limites, créditos e autorização da conexão de cada empresa continuam exigidos. A matriz comercial atual inclui todos os recursos nos planos Start/Pro/Scale e teste válido. Os valores, franquias e termos aceitos foram preservados.

O editor de contratos permite herdar o plano ou acrescentar um recurso, sem oferecer um bloqueio que contrariaria essa regra. O histórico distingue exclusões antigas da disponibilidade atual. Conferência de André: base Scale, limite personalizado de oito conexões WhatsApp, sem outros limites zero.

Google: `GOOGLE_MERCHANT_OAUTH_VERIFIED`, `GOOGLE_TAGMANAGER_OAUTH_VERIFIED` e `GOOGLE_MERCHANT_STORES_ENABLED` habilitados após a aprovação dos escopos e confirmação do domínio reivindicado na MCA 5919658312. Há backup privado da configuração anterior. A preparação de subconta exige consentimento do próprio cliente; não cria lojas, convites, campanhas, tags ou anúncios automaticamente. O modo global de envio Meta já era `live`; autorizações e ativações por conexão continuam necessárias. Não foram concedidos escopos em nome de usuários.

## Validação e publicação

80 testes em oito arquivos aprovados: matriz de recursos, conta bloqueada, IA sem saldo, isolamento entre plataformas, OAuth Google, serviços, contratos e subcontas Merchant. Lint, tipos e build de 141 páginas aprovados.

**Produção f6b45a2a76f084342c0bacfc8061d1db3213774c**, slot b/3131, ativada às **21h11 BRT**. Fallback c51b6e5e no slot a. Smoke candidata/público: 30 rotas, 25 assets e Inngest autenticado/66 funções; três flags Google conferidas como true no processo da candidata. [Candidata](evidencias/recursos-aprovados-2026-11-30/candidate.json), [público](evidencias/recursos-aprovados-2026-11-30/production.json).

Interface autenticada do André, em acesso assistido: Meta Ads abre e pede conexão própria; Publicações apresenta Criar publicação; WhatsApp apresenta Novo agente; Central Google apresenta Autorizar Merchant Center/Tag Manager e consentimento de criação de subconta, sem o bloqueio de revisão anterior. Nenhuma autorização, subconta, agente, postagem, campanha ou cobrança foi criada nesses testes. Sessão assistida encerrada. Admin confirmou domínio na MCA e ausência do aviso anterior de cadastro aguardando revisão. Acesso assistido e testes não equivalem a homologação de envio/publicação em todas as contas.

## TikTok: impedimento da demonstração solicitada

Recusa relida diretamente no Developer Portal em 30/11: exige a interface e URL completas e proíbe gravações feitas por agentes de IA, ferramentas automatizadas ou simulação. Exige navegação manual com todos os cliques, interações e transições. A exigência é do revisor do aplicativo, não uma permissão adicional inventada pelo assistente. Não foi produzido nem enviado um novo vídeo automatizado como se fosse manual. O roteiro existente não equivale à entrega do vídeo solicitado.

Fonte: https://developers.tiktok.com/app/7702129647836678196/pending (See why). Nenhum Return to Draft ou reenvio executado nesta etapa. Métricas Meta novas, revisão TikTok e habilitação AdSense for Platforms continuam separadas da disponibilidade dos módulos no plano.
