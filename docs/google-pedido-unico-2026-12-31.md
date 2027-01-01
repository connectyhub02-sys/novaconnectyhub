# Google: pedido único de permissões — preparado em 31/12/2026, nada enviado

> **31/12, 18h40.** As duas permissões foram testadas na tela, mas **não salvas**: o Google avisa que salvar já atualiza o pedido em análise, e o link do vídeo ainda é o recusado (`youtu.be/GJtS2QEZfrg`). Salvar permissões, justificativa e vídeo novo de uma vez. `yt-analytics.readonly` aparece como não confidencial; só `youtube.force-ssl` entra na análise. Única pendência no progresso da verificação: vídeo sem o fluxo de consentimento. O YouTube foi reconectado e a leitura de comentários reais funcionou em produção (13 a responder); responder ainda não foi testado.

Projeto `gen-lang-client-0089240657`, um só cliente OAuth ("ConnectyHub YouTube"). Marca verificada; acesso a dados "em análise", parado desde 27/12 porque o vídeo não mostrava o consentimento.

## O que entra

| Permissão | Função pronta no sistema | Situação no Google |
| --- | --- | --- |
| `calendar.events.owned` | Agenda com horários ocupados, eventos e Meet | Declarada, falta aprovar |
| `datamanager` | Lista de clientes e vendas confirmadas para o Google Ads | Declarada, falta aprovar |
| `youtube.force-ssl` | Ler e responder comentários | **A incluir** |
| `yt-analytics.readonly` | Estatísticas do canal | **A incluir** |

YouTube Data API e YouTube Analytics API já estão ativadas. As demais permissões da tela já têm função no sistema.

## O que fica fora

O Google recusa pedido baseado em função futura. Por isso não entram Gmail, Drive amplo, Contatos nem dados de receita do YouTube.

## Regras do vídeo

- Mostrar o consentimento em inglês, o nome do app, a barra de endereço com o client ID e exatamente as permissões pedidas.
- Mostrar cada permissão em uso no próprio app. Tela de app não verificado deve aparecer; é esperada.
- YouTube, não listado. Legenda ajuda. As três páginas de regras lidas em 31/12 não falam sobre gravação assistida, a favor nem contra.
- Permissão sem aprovação só para a ConnectyHub, nunca para clientes.

## Roteiro (cerca de 4 minutos, legendas em inglês)

1. Endereço connectyhub.com.br, painel e Contas conectadas.
2. YouTube: Reconectar, conta, aviso de app não verificado, consentimento com client ID e permissões, retorno.
3. Comentários: ler um comentário real, pedir sugestão, editar, aprovar e mostrar a resposta no YouTube.
4. Desempenho: estatísticas do canal.
5. Agenda: consentimento, horário ocupado, reserva de teste, evento criado, remarcado e cancelado no Google Agenda.
6. Google Ads: consentimento, lista fictícia de contatos embaralhada antes do envio e tela de vendas. Sem campanha e sem gasto.
7. Desconectar pelo painel.

## Justificativa (limite de 1.000 caracteres)

> ConnectyHub is a business dashboard. Each business connects its own Google account. calendar.events.owned: reads busy times and creates, updates and deletes events for bookings; read-only access cannot do this. datamanager: sends hashed customer lists and confirmed sales to the business's own Google Ads account, after it confirms it may use them; Google requires this scope for those uploads. youtube.force-ssl: lists comments on the business's own videos and posts its replies; youtube.readonly cannot reply. Replies need human approval unless the owner turns on automatic mode. yt-analytics.readonly: shows views, watch time and audience of the business's own channel; not available with youtube.readonly. Users can disconnect at any time.

## Resposta ao e-mail de 27/12 (enviar só com o vídeo pronto)

> Hello, thank you for the review. We recorded a new video showing the full OAuth consent flow in English, with the client ID visible in the address bar, and each requested scope in use: [link]. The scopes match our Cloud Console configuration. We also added youtube.force-ssl and yt-analytics.readonly, which are shown in the same video. Test access and step-by-step instructions: [access details].

## Pendente do titular

1. Texto da privacidade **aprovado em 31/12**; falta publicar. A página anterior não dizia que lemos comentários e estatísticas do YouTube, nem que a IA usa o comentário para sugerir a resposta. Proposta:
   > Se você ativar os comentários, acessamos os comentários públicos dos seus vídeos no YouTube, com o nome público de quem comentou, para mostrar no painel e publicar as suas respostas. O texto do comentário pode ser enviado ao provedor de IA para sugerir a resposta. Por padrão, você aprova cada resposta; o modo automático só funciona se você o ativar. Também lemos as estatísticas do seu canal para mostrar o seu desempenho.
2. Fazer login no Google e clicar em Permitir durante a gravação.
3. Deixar um comentário de outra conta em um vídeo da ConnectyHub; a resposta ficará pública.

## Gravação de 31/12, 18h42 às 18h57 (nada enviado ao Google)

Bruto local em `output/google-video/raw1.mkv` (fora do Git), com ok do titular para gravar e autorizar em seu nome.

- **YouTube:** consentimento em inglês com as quatro permissões; resposta pública ao comentário de teste publicada pelo painel e conferida no YouTube; estatísticas e retenção.
- **Agenda:** consentimento em inglês; compromisso de teste criado, remarcado e cancelado no painel, com as três mudanças conferidas no Google Agenda. A sincronização leva até 2 minutos.
- **Google Ads:** lista fictícia de 6 contatos enviada para "Demo customers (test data)". Falta gravar o consentimento.
- **Impedimento:** o consentimento do Google Ads usa `include_granted_scopes=true` e reúne tudo que a conta já concedeu, inclusive `drive.file` e `meetings.space.readonly`, que não estão no cadastro do Google. O vídeo precisa mostrar exatamente as permissões pedidas. Decidir: declarar as duas ou separar o consentimento.
- **Não usar "Desconectar" do YouTube no vídeo:** o painel revoga o token no Google e isso pode derrubar também Agenda e Google Ads da mesma conta. Risco lido no código, ainda não testado; vale para clientes.

## Vídeo montado em 31/12 (nada enviado ao Google)

- `output/google-video/connectyhub-google-demo.mp4`, 6 min 56 s, legendas em inglês; telefone, e-mail pessoal e outras contas cobertos. Aguarda aprovação do titular.
- Consentimento do Google Ads gravado em inglês com as 20 permissões. O titular autorizou incluir `drive.file` e `meetings.space.readonly` no pedido.
- **`drive.file`:** não sensível segundo a documentação do Google. "Escolher no Drive" **não funciona em produção**: faltam `GOOGLE_PICKER_API_KEY` e `GOOGLE_PICKER_PROJECT_NUMBER`.
- **`meetings.space.readonly`:** sensível, precisa aparecer em uso. Falta gravar: não existe reunião encerrada com Meet no painel. "Reunião desenvolvimento" atende de segunda a sexta, 9h às 18h, 60 min, já com Meet ativo. Só depois do horário final a presença pode ser consultada em Pós-reunião.

## Atualização de 31/12, noite

Vídeo final pronto com a presença do Meet em uso (Google Meet API ativada no projeto). Falta o ok do titular para: publicar o texto de privacidade sobre Meet e Drive, subir o vídeo como não listado, salvar as quatro permissões com justificativa e link, e responder ao e-mail. A seleção de arquivos do Drive segue indisponível e não aparece em uso.
