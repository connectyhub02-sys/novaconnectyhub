# Listas reutilizáveis de contatos — 09/12/2026

## Produto

Área **WhatsApp oficial → Listas de contatos**, com nome, quantidade, data, busca, consulta/edição, download CSV, pendências da última importação, últimas 20 campanhas vinculadas e arquivamento. Compartilhada pelos painéis de cliente e administrativo, usando o escopo de conta já autorizado. Na campanha, **Usar uma lista** ou **Digitar contatos**; importar dentro da campanha abre o mesmo editor. Nenhuma importação inicia campanha nem atendimento.

Editor em duas etapas: nome/arquivo ou edição dos contatos; conferência antes de salvar. Excel XLSX (uma aba), CSV UTF-8 e TXT com telefones, até 5 MB e 10.000 linhas. Nomes opcionais; DDI/DDD explícitos, sem inferência de país. Modal mostra válidos, repetidos e erros, com nome/telefone, linha e motivo. Exclui repetidos e todos os registros de um telefone com nomes conflitantes. Só salva válidos após confirmação. Arquivo estruturalmente inválido ou sem nenhum contato aproveitável não cria lista. Relatório completo pode ser baixado; erros/repetidos da importação salva permanecem vinculados à lista para consulta e download. Formato válido não comprova existência de WhatsApp.

## Persistência e segurança

Migration 0268 cria listas JSONB com RLS e acesso exclusivo via service_role, escopo de organização resolvido por `officialAccess`, bloqueio de origem externa nas mutações e validação repetida no servidor. Não aceita organização enviada pelo navegador. RPC valida formato, unicidade e versão; edição concorrente não sobrescreve uma revisão mais recente. Criação repete a mesma chave sem duplicar a lista.

Campanha guarda id/nome/versão da lista e copia seus contatos atomicamente pela RPC. A lista é travada e sua versão conferida no momento da cópia; nenhuma edição posterior muda o público preparado/agendado. Listas arquivadas não podem gerar novas campanhas, preservando o histórico. Opt-out permanece no transporte existente e não é apagado por importações. Personalização por nome da mesma linha continua funcionando.

Não modifica campanhas anteriores nem cria automaticamente listas a partir de campanhas antigas. Edição de contatos/nome realiza nova conferência e mantém somente as pendências da conferência mais recente. Arquivamento preserva os dados para histórico, sem exclusão permanente.

## Validação

Testes de parser/arquivo (incluindo XLSX real), banco PostgreSQL em PGlite, rotas autorizadas, isolamento, preparação por id/versão e regressões de personalização/agendamento/fila. Interface real com persistência fictícia local: importar parcialmente, conferir, salvar, recarregar, reutilizar na campanha, editar, baixar, bloquear inválidos e arquivar. Capturas desktop e 320/390 px revisadas, sem transbordamento.

Publicada em a/3130, release **`d326f5c4a247996947eae28bd7cdc74a65d4c573`**, com fallback **`d9268bf3df3ae948c945f03b6f9a6828cae095f8`** em b/3131. Migration 0268 ensaiada com rollback e aplicada/registrada em transação, com backup privado `/opt/connectyhub/app/backups/meta-contact-lists-20261209T200747Z/before.dump`. RLS/privilégios e funções conferidos no banco da VPS; schema PostgREST recarregado. Rollback da aplicação deve manter a migration e os dados de listas.

54 testes em 11 suítes, ESLint, TypeScript e build de produção/162 páginas passaram. Cinquenta verificações de UI isolada: 22 listas, 11 personalização e 17 agendamento. Inclui bloqueio de edição durante conferência/salvamento e seletor de público em 320/390 px. Smokes candidata/público passaram: páginas e APIs protegidas, 20 assets, Inngest assinado/71 funções e nove verificações do endpoint de listas sem sessão. Bundle público `58126-b2d94a827885518f.js` respondeu 200 com a nova biblioteca; health confirmou a release. Caddy validado e IndexNow aceito.

Não houve envio de mensagens nem criação/ativação de campanhas reais durante a implementação. Testes de fluxo usaram dados fictícios e banco isolado; homologação com importação real pelo titular permanece como próximo passo.
