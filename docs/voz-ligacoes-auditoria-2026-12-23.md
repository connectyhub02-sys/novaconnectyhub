# Ligações por voz: auditoria e correção (23/12/2026)

Branch `claude/voz-ligacoes-2312`, a partir de `3a91f6de` (a produção passou de `d09842c0` para `d9a0ac76` durante o trabalho: juntar antes de publicar). **Publicado em 23/12** (aplicação 01c9b449, receptor 89d1afae, migração 0345). Nenhuma ligação real foi atendida pelo motor até esta data.

## Causas encontradas
| Sintoma | Causa | Evidência |
| --- | --- | --- |
| Chaves sumidas na tela | `[data-connecty-mode] input { background-color }` em `globals.css` fica fora das camadas do Tailwind e vence `bg-slate-300`/`bg-blue-600` | CSS; o teste antigo não usava o tema do painel |
| Eliane não atendeu às 12:21 | `receive` estava desligado desde 12:18:37 | `voice_line_controls`, `whatsapp_webhook_events` |
| Nem mensagem ela mandou | Regra de uma resposta por ligação perdida a cada 6 horas (houve outra às 09:42) | `handleIncomingCall` |
| Motor cai ao mexer no painel | O motor parava quando `changed_at` mudava | registros do receptor, 12:16 a 12:24 |
| Tempos configurados sem efeito | Banco limitava a 120 s e o piloto usa 90 s | migrações 0343/0344 |
| "Me liga" não funcionava | Só existia ligação por reserva na Agenda | `scripts/voice-pilot/sdr.ts` |
| Teste vencido não voltava | O processo saía com código 0 e o contêiner não reiniciava | `receiver.ts` |

## O que mudou
- Tela refeita com os componentes do editor (`behavior-controls.tsx`), situação no topo e o que falta corrigir (`health.ts`).
- Opções do painel valem sem derrubar o motor. Ele só para ao desligar, pausar, esgotar ou vencer, e volta sozinho.
- O webhook só entrega a ligação à voz com motor vivo e livre. Caso contrário responde uma mensagem curta: ocupado, vídeo ou indisponível. Nova resposta após 10 minutos nas linhas com voz.
- Pedido para agora ("me liga" ou qualquer frase equivalente, também em áudio): a IA usa a ferramenta `ligar_agora`, avisa "Um momento, já estou te ligando" e o motor faz uma tentativa em até 60 s. Decisão do titular em 23/12: esse pedido já é a autorização. Pedido com dia e hora: Agenda, com a pergunta "Posso te ligar agora?" no horário.
- Ligação recebida usa as orientações do agente, o nome e as últimas mensagens do contato.
- Até 10 minutos por ligação, limitado pelos minutos do dia. Botão "Renovar teste": 10 ligações, 72 horas.
- Duração no histórico preenchida pelo motor quando a operadora não informa.
- Registro do motivo de cada parada do motor.

## Ordem de publicação
1. Confirmar que a produção é ancestral desta branch e que não há outra publicação em andamento.
2. Migração `0345_voice_requests.sql`.
3. Aplicação.
4. Receptor (`node scripts/voice-pilot/receiver-build.mjs`), sem sessão ativa e nunca dois ao mesmo tempo. Usar reinício `unless-stopped`.

## Roteiro da primeira prova real
1. Tela em "Pronto para atender". Ligar do contato autorizado e conversar por um minuto, interrompendo a fala dela.
2. Desligar e ligar uma opção com o motor conectado: não pode aparecer nova conexão no registro.
3. Escrever "me liga", receber o aviso e atender.
4. Ligar por vídeo: deve chegar a mensagem oferecendo voz.
5. Conferir duração e resultado no histórico.

## Pendente para os clientes
- O receptor atende uma linha e um contato autorizado. Falta um motor por linha, com liberação por empresa.
- Falta reservar e cobrar créditos nas ligações (`src/lib/voice-agents/service.ts` já tem a tarifa e a reserva).
- Durante a ligação ainda não há consulta de agenda, reserva nem envio de Meet.
- Vídeo: o SDK avisa que a imagem pode se perder quando a voz vem de outra fonte, que é o caso da IA. Precisa de prova real isolada.
- Servidor com carga acima de 30 em 8 núcleos durante a auditoria (bancos do Vision e build). Áudio em tempo real precisa de folga ou de máquina própria.
