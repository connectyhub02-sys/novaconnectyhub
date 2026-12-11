# Edição de campanhas e relógio — 11/12/2026

## Clareza da espera automática — complemento

Correção da regra de espera: remover o teto de uma hora quando existe `nextObservedReleaseAt` válido no futuro. A verificação passa a aguardar a previsão completa, com piso de cinco minutos; capacidade continua sendo conferida antes de reservar/enviar qualquer destinatário. Sem previsão ou com previsão já vencida, mantém a espera mínima existente. Restrições manuais, erros de consulta e proteções contra repetição permanecem. 28 testes de capacidade, retomada, recuperação e worker, TypeScript e ESLint passaram. Publicação desta regra pendente nesta revisão.

Em 11/12 às 12:30 (Brasília), a pausa automática já existente da Lista 03 foi alinhada, em transação com bloqueio e validação de estado/capacidade, para **20:01:20**, conforme a previsão recalculada. Auditoria `meta.campaign.capacity_forecast_aligned` preserva o horário anterior. Status continua pausado/automático; 191 pendentes e 59 processados preservados, sem alteração de destinatários ou disparo manual.

Cartão e acompanhamento separam **Próxima verificação** (relógio local até `retry_after`, com unidades h/min/s e data em Brasília) de **Liberação estimada de capacidade** (data de `nextObservedReleaseAt` da conta do remetente). A contagem zerada nunca confirma envio. A previsão informa liberação parcial, sem renovação total do limite nem garantia Meta. Após o horário estimado, aguarda dados atualizados; erro, conta não identificada ou previsão inválida mostram indisponibilidade. Capacidade estimada já disponível e restrições diferentes de limite têm textos próprios.

Reutiliza o diagnóstico já recebido no feed de campanhas, sem nova consulta, migration, mudança do worker ou de regras de retomada. 11 testes de edição/relógio/previsão, TypeScript e ESLint aprovados. Prévia com componentes reais e dados fictícios: cartão/modal em 1440/390/320, contagem local sem requisições extras, prazo vencido e diagnóstico indisponível, sem acionamento de envio. Complemento publicado às 11:44 (Brasília), release `9e25284932011c3c765d4ad5c8eec824821345fa`, slot a/3130; fallback b/3131 conserva `1109c07d`. Build completo aprovado; health da candidata e domínio com SHA correto, 20 assets HTTP 200, painel HTTP 307, APIs cliente/admin sem sessão HTTP 401, Inngest autenticado HTTP 200/71 funções. Chunk de produção contém a interface nova. Verificação visual realizada com dados fictícios; não houve gravação nem disparo em conta real.

## Comportamento

- Editar campanha no cartão e na revisão: reabre nome, remetente, modelo, variáveis, origem da autorização, público e horário. Salva o mesmo ID e abre uma nova revisão sem autorização marcada. Não cria outro disparo.
- Elegíveis: rascunho sem confirmação ou campanha confirmada com horário futuro, sem início/atividade de envio. Recuperações e campanhas iniciadas ficam protegidas.
- Abrir edição não suspende a programação. O aviso explica que ela continua até salvar; salvar uma programação futura a devolve a rascunho e libera sua posição na fila. Se o envio começar ou o horário passar durante a edição, o servidor rejeita a alteração.
- Público original é preservado por padrão, inclusive nomes, versão da lista e chaves por contato; mudanças posteriores na lista não alteram o snapshot. Trocar por outra lista exige a versão atual e cópia atômica. Importar nomes não retira opt-out.
- Leitura/edição limitadas à organização autorizada. Banco serializa edição e confirmação com o lock da fila, verifica versão e impede alterações em registros processados ou com mensagem reservada. Confirmação verifica a versão revisada e a versão validada pelo serviço.
- Relógio no cartão e modal: horário programado em HH:MM:SS; depois do horário, aguarda fila/capacidade. Pausa automática mostra próxima tentativa, nunca promessa de liberação Meta. Atualiza usando o relógio local existente, sem novas consultas.
- Azul mantido; formulário limitado à largura móvel e carrossel com rolagem interna.

## Verificação local

Testes PostgreSQL/PGlite de mesmo ID, idempotência, preservação de chaves, público congelado, versão de lista, agendamento devolvido a rascunho, bloqueio após processamento, isolamento, confirmação desatualizada, mais de mil contatos e privilégios. Serviço valida nomes antes de persistir. Teste de interface com dados sintéticos: editar pelo cartão/revisão, salvar sem enviar, descartar, relógio atualizando e larguras 1440/390/320.

## Publicação

Migration 0283 aplicada em 11/12 após backup privado de schema e ensaio com rollback. Privilégios verificados: somente service_role executa as três funções novas; anon/authenticated sem acesso direto. Consulta da função de edição na Lista 03 confirmou 250 contatos e horário 11:00 sem alteração, em transação revertida.

47 testes direcionados passaram, além de TypeScript, ESLint e interface sintética em 1440/390/320. Conta real não usada para editar ou enviar. A sessão do navegador estava no Admin OS e redirecionou o dashboard, então a aparência foi conferida com os componentes reais na prévia local.

Release `1109c07db9f3520792e1d9804352f9f8cd834280` ativada em **b/3131**, em 11/12/2026 às 11:04 (Brasília). **a/3130** conserva `9a7d05d7a6827c12ad8ba550913830ce12beb0f4` para reversão. Fonte baseada na versão ativa, preservando os redesenhos anteriores.

Build completo aprovado. Candidata e domínio canônico conferidos: health com SHA correto, páginas públicas 200, painéis protegidos 307, APIs não autenticadas 401, 20 arquivos estáticos 200, Inngest autenticado com 71 funções. GET de edição (cliente/admin) e POST de atualização bloqueados sem sessão; relatórios protegidos e link de rastreamento inválido 404. Nenhuma campanha foi editada, confirmada, reiniciada ou enviada por esta validação. O agendamento real continua sujeito à fila e à Meta; não foi usado como prova de retomada.

Limite de verificação: edição visual exercitada com componentes reais e dados fictícios localmente; não houve gravação de uma edição na conta real do cliente. O schema novo é aditivo e pode permanecer em caso de reversão da aplicação.
