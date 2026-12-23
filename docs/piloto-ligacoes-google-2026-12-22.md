# Ligações e Google • piloto da ConnectyHub

## O que já foi demonstrado

Em 22/12/2026, uma chamada de voz de saída da linha interna, com a voz autorizada da Eliane, foi atendida pelo titular do teste. A Orkesio registrou atendimento. O titular descreveu a conversa como natural, sem atraso perceptível. O agente temporário se apresentou como assistente de IA e foi removido ao concluir.

A primeira tentativa, com nono dígito, falhou antes de tocar. As duas grafias se referiam a identificadores diferentes no provedor. A confirmação do titular e a ficha de CRM permitiram testar o segundo cadastro. Para outros contatos, conferir o identificador do WhatsApp antes de escolher. Nunca alternar destinos após silêncio, queda ou resultado incerto.

O primeiro áudio chegou 794 ms após o início da sessão de voz. O teste teve nove turnos de entrada reconhecidos e cinco interrupções registradas. A sessão foi encerrada pelo limite de dois minutos. Essa medição não representa a latência de todas as respostas. A gravação foi desativada nas configurações do provedor. Nenhuma reserva ou cobrança de cliente foi feita no ensaio.

## Alcance da implementação

| Parte | Funcionamento | Próxima prova |
| --- | --- | --- |
| Voz de saída | Operador inicia uma sessão única com Orkesio, navegador isolado e ElevenLabs. Microfone local desligado. | Repetir somente com nova autorização e custo conciliado. A trava diária é local ao executor. |
| Chamadas recebidas | O executor aceita somente o destino, a modalidade e a linha de teste definidos. | Usar linha exclusiva. Conferir conflito com recusa automática e atendimento por outro aparelho antes de qualquer implantação. |
| Fila | Simulação com uma sessão por linha, retorno antes de suporte, demonstração e SDR. O segundo contato autorizado recebe prioridade quando a primeira conversa termina. Pausa, recusa, duplicidade e queda têm tratamento próprio. | Ligar o fluxo a eventos autenticados, persistir consentimento e verificar autorização, horários, saldo e intervenção humana em cada envio. Não há disparo ou discagem pela tela. |
| Agenda por voz | Consulta opcional. Escrita depende de ferramenta habilitada, vaga oferecida e confirmação informada pelo modelo. Reutiliza a agenda, a fila de avisos e a geração de Meet existentes. | Validar com reserva fictícia, concorrência, confirmação verbal, recibo do convite, link, cancelamento e lembrete das duas partes. O modelo pode interpretar mal um sim. A escrita continua desligada por padrão. |
| Vídeo | Recepção experimental sem câmera local e sem avatar. No máximo seis quadros de uma tela sintética, após estabilização. Descarta resposta de cena anterior. | Falta teste de chamada e medição visual com consentimento. A limitação a conteúdo sintético depende da preparação do operador. Não usar tela real de cliente. |
| Google Contatos | Seleção em páginas de 30, revisão de ambiguidades e importação para o CRM da empresa. Reimportar atualiza o vínculo e preserva os campos da ficha. | Validar People API com conta de teste. Sem sincronização periódica e sem autorização de marketing implícita. |
| Drive | Seletor de arquivos e vínculo por referência com o lead. Reabrir os últimos 20 vínculos. | Validar Picker, conta, chave restrita e acesso a documento revogado. Não copia arquivos nem altera compartilhamento. |
| Pós-reunião | Até 20 reuniões passadas. Consulta participantes, sessões e links disponíveis de gravação e transcrição. Exibe até 20 participantes por encontro. Salva a revisão manual no vínculo do piloto. | Validar com reunião de teste encerrada. Presença e ausência exigem revisão humana. Não há gravação automática. |

## Como validar sem contato externo

Na raiz da versão do piloto, com as dependências instaladas e o Chromium do Playwright disponível, executar os comandos abaixo. O primeiro testa uma volta de áudio local e informa a capacidade de vídeo do navegador. O segundo testa as telas com respostas simuladas.

```powershell
node scripts/voice-pilot/run.mjs
node scripts/voice-pilot/panel-check.mjs
node_modules/.bin/vitest.cmd run --exclude ".next/**" tests/voice-pilot tests/agenda tests/voice-agents tests/whatsapp-incoming tests/orkesio tests/pizza tests/studio-assets-relay --maxWorkers=3
```

A migração 0342 foi ensaiada com PGlite. A opção CONNECTY_VOICE_PILOT=all habilita Atendimento → Ligações em /dashboard/ligacoes e /admin/whatsapp/ligacoes. O modo internal restringe a sede. Desativar a opção bloqueia o serviço e as páginas. A fila é uma simulação isolada por usuário e empresa. A linha do histórico é validada pelo servidor. O executor de voz fica separado da aplicação web. O monitor consulta até 30 registros a cada 15 segundos enquanto visível.

Cada conexão Google utiliza um estado de uso único e um escopo por produto. O seletor requer GOOGLE_PICKER_API_KEY com restrições de origem e API, e GOOGLE_PICKER_PROJECT_NUMBER. Desconectar remove apenas a credencial local do produto. Não revogar a concessão global compartilhada sem avaliar a Agenda e as outras integrações. Nenhuma nova permissão foi submetida ao Google nesta etapa.

## Evidências locais

O recorte acima passou em 136 testes de 27 arquivos. O painel foi ensaiado em 390 e 1366 pixels com dados simulados. O build gerou 175 páginas com um serviço de leitura local que simulava catálogo vazio, após a tentativa sem credenciais falhar no sitemap. Foram registrados seis avisos de rastreamento de arquivos. Esse build de teste não deve ser promovido.

A execução completa intermediária passou em 6.715 testes, pulou 91 e apresentou 20 falhas. Ao repetir os 12 arquivos afetados em uma cópia limpa do código inicial d428795c, 19 falhas também ocorreram. A outra falha, no teste de reinício do relay de ativos, ocorreu quando um UUID continha a sequência procurada pela asserção. Passou na repetição. A suíte completa segue com pendências.

## Controles de operação

- O comando local sem parâmetros não disca. As modalidades externas dependem de segredos fora do Git, linha e voz autorizadas, número confirmado, modo e duração. Recepção exige linha isolada. Escrita na agenda e análise visual são escolhas separadas.
- O teto autorizado é de R$ 50 no piloto. O custo final ainda depende do extrato dos provedores. Não iniciar novo consumo até conciliar o gasto. A simulação usa 5.000 créditos fictícios, 96 por minuto e mínimo de 5 em atendimentos com duração positiva. Esses valores não constituem tarifa comercial. O limite por duração não garante sozinho o teto em reais.
- Antes de ligar o modo automático, exigir reserva de orçamento em reais, controle distribuído por linha, consentimento auditável, recusa imediata, conciliação de recibos e teste de concorrência com o atendimento de texto. Não há permissão para campanhas.
- Para interromper o piloto, encerrar o executor isolado e conferir a remoção do agente temporário. Desligar CONNECTY_VOICE_PILOT e reiniciar a aplicação. Preservar os registros e os vínculos. Nenhum webhook de cliente precisa ser trocado.

Referências de implementação disponíveis na [Orkesio](https://orkesio.com/docs/guias/ligacoes/) e na [ElevenLabs](https://elevenlabs.io/docs/eleven-agents/libraries/web-sockets).
