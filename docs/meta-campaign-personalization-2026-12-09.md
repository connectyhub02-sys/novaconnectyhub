# Nomes por destinatário nas campanhas oficiais — 09/12/2026

## Correção

A importação já persistia nome e telefone juntos, mas o envio aplicava o mesmo texto de variável para todos os contatos. A campanha agora armazena uma escolha explícita por variável: texto fixo ou `{source:"recipient_name",fallback:""}`. O processamento resolve essa escolha com `recipient_name` da própria linha enviada, imediatamente antes de chamar o transporte oficial.

O painel apresenta **Personalizar a mensagem → Nome de cada contato da lista**. Saudações reconhecíveis, como `Olá, {{1}}!`, selecionam esse modo inicialmente. Outros campos continuam exigindo escolha explícita. O nome completo é preservado como importado; a prévia permite percorrer os contatos e conferir nome/telefone. Um texto alternativo para contatos sem nome é opcional e precisa ser informado pelo usuário. Sem nome nem alternativa, a preparação é bloqueada no cliente e no servidor.

Parâmetros antigos em texto continuam iguais. Campanhas já preparadas não são convertidas silenciosamente. Para usar a correção em uma campanha antiga ainda não disparada, preparar uma nova campanha e conferir a personalização. O modelo aprovado não precisa ser reenviado à Meta.

## Persistência e proteções

Sem migration: `parameters` já é JSONB; `recipient_name` existe desde 0255; a reserva da fila retorna a linha completa do destinatário. A criação atômica mantém organização, vínculo nome/telefone, fingerprint, chave idempotente e agendamento. O servidor valida cada combinação antes de persistir. Opt-out, revisão de custos e autorização de início permanecem no fluxo existente. Se um nome inválido escapar da preparação, o worker não chama o transporte e pausa a campanha pela proteção existente.

## Verificação

- 40 testes em sete suítes: associação nome/telefone na chamada ao transporte, alternativa explícita, bloqueio sem nome, parâmetros legados, CSV, duplicatas, agendamento, autorização SQL, idempotência e regressões da fila.
- Onze verificações Playwright sobre componentes reais em ambiente isolado: importação CSV, nome automático na saudação, prévia por pessoa, texto fixo, bloqueio e alternativa, payload persistido, revisão sem início e larguras 390/320 px. Nenhum erro de JavaScript; screenshots desktop/móvel revisadas.
- Dezessete verificações adicionais da interface de agendamento passaram, preservando confirmação explícita, datas futuras e revisão.
- ESLint e TypeScript sem erros; build de produção compilou e gerou 160 páginas.
- Publicada em a/3130, release `c4b16c89745e70fc681567c408782dae33ee5803`, base/fallback `36c3bac465da9864b10fbfc7e595dd8c64a93016` preservada em b/3131. Health HTTPS confirmou a release, e o bundle público `9541-7849e10a54e3de7d.js` respondeu 200 contendo a nova opção. Smokes candidata/público: páginas, 20 assets, APIs privadas protegidas, relatório/interações, link inválido 404 e Inngest assinado com 71 funções. Caddy validado e IndexNow aceito. Tipos e funções existentes conferidos em consulta somente leitura ao banco da VPS.

Nenhuma campanha real criada, ativada ou mensagem enviada nos testes. Aceitação/entrega pela Meta do disparo real continua a ser conferida após a confirmação do titular.
