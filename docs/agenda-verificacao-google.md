# Google Agenda e Meet na ConnectyHub

## Situação em 22/12/2026

No projeto Connectyhub, a Google Calendar API foi ativada. A tela de acesso a dados ainda não listava `calendar.events.owned` entre os escopos verificados. A ativação da API e a verificação do consentimento são etapas separadas. A conta Google é conectada pelo titular ou administrador da empresa em cada atendimento individual.

- [API no console](https://console.cloud.google.com/apis/api/calendar-json.googleapis.com/metrics?project=gen-lang-client-0089240657)
- [Acesso a dados](https://console.cloud.google.com/auth/scopes?project=gen-lang-client-0089240657)
- [Central de verificação](https://console.cloud.google.com/auth/verification?project=gen-lang-client-0089240657)
- [Orientações de verificação do Google](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification)

## Justificativa sugerida para revisão pelo titular

> ConnectyHub lets a business owner or administrator link an individual appointment service to the primary calendar of the Google account they select. The calendar.events.owned scope lets us read event times, status and transparency to exclude busy slots, create a private event for each new booking, update that same event when rescheduled and delete it when cancelled. With the optional Google Meet setting, we request a new conference for each booking. Its join URL is shared with the customer and the business's designated contacts via WhatsApp when notifications are enabled. Email invitations are optional. Read-only or free/busy access alone cannot create, reschedule or cancel events or request Meet conferences. We do not need access to calendars shared with the account. The user can disconnect the calendar from the scheduling settings.

## Roteiro para o vídeo de demonstração

1. Usar dados fictícios, conta dedicada e contatos de teste autorizados. Mostrar o domínio do app, acesso ao painel, abertura da Agenda e criação de atendimento com uma vaga.
2. Mostrar o fluxo de conexão do Google, a conta de demonstração e as permissões solicitadas. Não expor senhas, tokens, dados de clientes ou segredos. Se houver tela de app não verificado, seguir as orientações do Google para o vídeo em ambiente de teste.
3. Mostrar o calendário conectado. Ativar o Meet e salvar as preferências. Exibir um período ocupado no calendário e sua indisponibilidade na ConnectyHub.
4. Criar uma reserva pelo sistema. Mostrar o evento privado no calendário e o link coincidente nos dois avisos de teste. Fazer outra reserva e verificar que a sala é diferente.
5. Remarcar a primeira reserva e mostrar a atualização do mesmo evento. Cancelar a segunda e conferir a remoção. Demonstrar como desconectar e explicar que a desconexão preserva os eventos já criados.
6. Revisar a política de privacidade, a finalidade declarada e as permissões existentes. Adicionar apenas o escopo de eventos necessário, anexar a demonstração conforme o console e submeter com autorização do titular. Conferir o resultado específico do escopo antes de anunciar a verificação.

Este roteiro é de preparação. Nenhuma solicitação de análise ou gravação foi enviada durante a alteração da agenda.
