# Edição de campanhas e relógio — 11/12/2026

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

Pendente neste registro inicial. Migration 0283 adiciona funções; não altera campanhas existentes. Não usar a campanha real do cliente como teste de edição/envio. Publicação e verificações finais serão registradas após a ativação.
