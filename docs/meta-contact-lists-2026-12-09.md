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

Publicação/migração na VPS e resultados finais serão registrados após verificação. Não houve envio de mensagens nem criação/ativação de campanhas reais durante a implementação.
