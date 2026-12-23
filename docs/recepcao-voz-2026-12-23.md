# Recepção de voz da Eliane

## Como testar

No painel administrativo, abra **Atendimento → Ligações → Atividade** e escolha a linha da Eliane. Confira se a seção Atendimento por voz informa “Aguardando ligação”, se há saldo de testes e se Receber chamadas está marcado. Use o WhatsApp autorizado para fazer uma ligação de áudio. A voz se apresenta como assistente de IA e pergunta como pode ajudar. O teste não autoriza gravações, uso de câmera, agendamentos por voz, avisos automáticos nem repasse de custo ao cliente.

O botão Silenciar voz interrompe a fala e preserva a escuta da chamada em curso. Retomar voz libera a fala. Encerrar chamada encerra apenas a sessão exibida. Desligar atendimento interrompe a chamada e desativa a recepção automática do piloto. Com o piloto desativado, volta a regra anterior de atendimento por mensagem. A interface de Retornos e SDR continua sendo um simulador separado.

### Chamar ou retornar

A chave Realizar chamadas é uma permissão. A de retorno também depende dela. Ativar as opções não agenda nem executa uma ligação. O executor de saída atual continua supervisionado e requer uma reserva válida. Ele não ocupa uma linha com outro motor conectado. Antes de usar esse executor, aguarde o fim das chamadas e pause a recepção na linha.

Mesmo que já tenha havido uma ligação perdida, uma reserva ou um pedido de contato, o agente precisa perguntar pelo WhatsApp se pode ligar naquele momento. A resposta deve ser afirmativa, posterior à pergunta, da mesma pessoa, conversa, empresa e linha. Uma autorização vale uma única vez, por até cinco minutos ou até o fim da reserva. Recusa, silêncio, resposta ambígua, revogação, alteração de horário e opt-out impedem discagem. Veja [confirmação de saída](ligacao-comercial-2026-12-23.md).

## Operação interna

A migração 0343 cria uma tabela sem acesso a clientes via PostgREST. Apenas a operação interna provisionada tem uma linha de teste. O painel administrativo altera preferências da empresa da sessão. Não pode trocar o número autorizado, a voz, o limite ou a validade. A recepção não usa o computador ou o microfone do operador.

- O webhook preserva a oferta de chamada no histórico. Para o telefone exato do piloto habilitado, evita rejeição e resposta comercial por texto. A reserva da rota vale enquanto a opção estiver ligada e dentro da validade, inclusive durante reconexões. O telefone continua podendo tocar nos outros aparelhos. Com o serviço desligado, as regras anteriores voltam a valer.
- O serviço dedicado usa o SDK de chamadas em Chromium. O aceite depende do identificador da chamada de entrada no webhook da linha, contato autorizado, voz com consentimento, configuração de IA ativa, ausência de pausa humana, orçamento de tentativas e sessão livre. Uma atualização condicional reserva a tentativa antes de atender. Uma falha após a reserva pode consumir a tentativa. Não há rediscagem.
- Cada chamada de teste tem duração máxima individual. O limite inicial é de duas tentativas de até 90 segundos em uma janela de 24 horas. O limite não renova automaticamente. As autorizações de saída permanecem desligadas na implantação. O consumo do provedor é independente da carteira de clientes. O valor em reais requer conciliação com o fornecedor.
- O status da linha é atualizado a cada poucos segundos e fica indisponível quando o serviço deixa de confirmar a conexão. A configuração de privacidade do agente de teste desativa gravação e solicita remoção de áudio e transcrição. Não persistir mídia, credenciais ou transcrições nos logs. Ao encerrar a janela ou esgotar as tentativas, o processo remove seu agente dedicado.
- Em caso de falha, consulte o estado da linha, o horário do último sinal, a duração e os contadores de áudio do contêiner connectyhub-voice-receiver. Confira a ligação no histórico da Orkesio. O estado de espera só comprova a conexão ao motor, não o atendimento telefônico real.

## Verificações locais

- `node scripts/voice-pilot/receiver-test.mjs` exercita a ponte de áudio em navegador com chamada e provedor simulados, bloqueio de outros números e vídeo, silêncio, retomada e encerramento.
- `node scripts/voice-pilot/panel-check.mjs` testa as seções do painel em 390 e 1366 px com respostas locais.
- `node scripts/voice-pilot/receiver-build.mjs` gera os artefatos de implantação em tmp/voice-pilot/receiver. O modo inspect gera somente o diagnóstico. Não usar o diagnóstico como serviço.
- O contêiner do serviço usa o arquivo receiver.Dockerfile, diretório privado de estado em /state, sistema de arquivos somente leitura e /tmp volátil. As variáveis de acesso ficam apenas no servidor. Não executar dois receptores para a mesma linha. Para reversão, desligar a recepção, confirmar a ausência de sessão e então interromper o contêiner antes de voltar à versão anterior da aplicação.
