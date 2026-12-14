# Plano de melhorias do editor do agente (Prompt, Qualificação, Comportamento)

Data: 14/12/2026. Arquivo principal: `src/components/connectyhub-os/whatsapp-console.tsx`.

Princípio: o cliente escolhe a atividade e o agente já sai pronto. A complexidade fica no código. Na tela fica só o que a pessoa realmente decide.

## O que o código mostrou (duplicidades reais)

Os textos que o agente usa vêm de três lugares que repetem conteúdo:

| Campo na tela | Origem padrão | Repete |
|---|---|---|
| Regras › Tom de voz | `preset.tone` | Personalidade › Tom e energia (mesmo `preset.tone`) |
| Regras › Regras de venda | `preset.playbook` | Personalidade › Estilo de venda (mesmo `preset.playbook`) |
| Regras › O que nunca fazer | `preset.care` | Personalidade › Não fazer (mesmo `preset.care`) |
| Regras › Quando chamar humano | `preset.handoff` | Qualificação › Regras de próximo passo (mesmo `preset.handoff`) |
| Regras › Público e qualificação | `preset.audience` | Qualificação › Objetivo comercial e Perguntas do CRM |
| Comportamento › Identidade se perguntarem se é IA | escolha do cliente | Regras/Personalidade › Não fazer (texto livre) |

Além disso, as Regras só viram texto quando a pessoa clica em "Aplicar perfil da atividade". Esse texto é justamente o que aparece em Instruções avançadas. Ou seja, Regras é um formulário que gera o prompt, e a pessoa vê o mesmo conteúdo duas vezes.

## 1. Topo da página

- **Passos (Seu negócio / Sua atividade / Conectar WhatsApp):** sai o card grande. Vira uma faixa fina na mesma linha do título "Agentes", à direita, no lugar marcado no print. Formato: `① Negócio ✓ · ② Atividade ✓ · ③ WhatsApp`, com cada passo clicável. Some quando os três estiverem concluídos, como hoje.
- **Ligar/desligar o agente:** sai de Comportamento › Base. Vai para o cartão do agente (onde estão Editar, Testar, Clonar e Excluir) e também para o modal do agente, junto do QR Code. O botão é redondo, estilo botão de ligar. Verde e "Ligado" quando ativo; vermelho e "Desligado" quando pausado. Salva na hora, com confirmação apenas ao desligar. O selo "Offline" continua mostrando a conexão do WhatsApp, que é outra coisa.

## 2. Prompt

Submenus atuais: Atividade, Informações extras, Regras, Instruções avançadas, Personalidade, Evolução. Ficam **três**:

1. **Atividade.** Fica como está: profissão, nome e registro. Ao escolher a atividade, o sistema aplica tudo (prompt, personalidade, perguntas) sem precisar de outro clique. O botão "Aplicar perfil" vira apenas "Restaurar padrão da atividade", em formato de link discreto.
2. **Informações extras.** Fica como está: texto e arquivos. "Melhorar com IA" passa para dentro deste submenu, que é onde está o texto que ele melhora (hoje ele aparece na Atividade).
3. **Prompt do agente** (antes "Instruções avançadas"). É o texto final, já preenchido pela atividade, com uma faixa no alto: "Gerado pela atividade X. Edite só se quiser mudar algo." Se a pessoa editou, aparece "Personalizado · Voltar ao padrão".

Saem da tela:

- **Regras:** os 7 campos continuam existindo no código como uma "skill" da atividade, usada para montar o prompt, mas não aparecem mais como formulário. Quem quiser mudar uma regra muda direto no Prompt do agente. O campo "O que nunca fazer" é o único que vale manter visível, como uma caixa curta abaixo do prompt, porque é o pedido mais comum de quem configura.
- **Personalidade:** fica só no código, preenchida pela atividade. Hoje ela repete Tom, Venda e Não fazer. Da tela sobram duas coisas, que vão para Comportamento › Estilo:
  - o nome de assinatura;
  - o botão "Gerar pelo histórico do WhatsApp", que é o único recurso exclusivo dela.
- **Evolução:** sai do Prompt. Separando por quem ganha com cada recurso:
  - **"Aprender com as conversas"** serve ao cliente, porque o agente melhora com o tempo, mas consome créditos. Vira um interruptor compacto em Comportamento › Base, com uma linha mostrando o custo.
  - **"Avaliar qualidade"** e o painel de testes servem a nós. Ficam ligados por padrão e saem do painel do cliente, aparecendo só no Admin.

## 3. Qualificação

- **Playbook comercial:**
  - "Qualificação ativa" e "Uma pergunta por vez" passam a ser dois interruptores compactos lado a lado, em uma linha só.
  - Produto/oferta e os limites (Qualificado 70, VIP 85, Perguntas) ficam em uma segunda linha.
  - Objetivo comercial fica embaixo.
- **Perguntas do CRM:** mantidas, porque já vêm prontas e mostram ao cliente o que o agente pergunta. Novidade no botão "Nova pergunta": escolher entre **Pergunta normal** e **Pergunta com verificação**. Exemplo: "Me informa seu CPF para completar o cadastro?", ligada a uma consulta de CPF, CNPJ ou CEP. A verificação usa Créditos de Consulta, mostra o custo e fica bloqueada sem saldo, com o link para comprar.
- **Verificações automáticas:** o bloco separado deixa de existir. As consultas ficam dentro da pergunta que coleta o dado; os limites por lead e por dia vão para um "Ajustes de consulta" pequeno no fim da lista. É preciso migrar as regras já salvas em cada agente, associando cada uma à pergunta que coleta o campo, ou criando a pergunta se ela não existir.
- **Sinais de baixa qualificação:** sai. Cada resposta das Perguntas do CRM já tem a marca "Desqualifica" e a pontuação, que cobrem a mesma necessidade com mais controle. Exemplo: a resposta "Cliquei sem querer" com Desqualifica marcado zera o lead. A lista já salva continua sendo lida pelo código.
- **Regras de próximo passo:** sai. Ela repete "Quando chamar humano", que já está no prompt. O valor salvo entra automaticamente no prompt.

## 4. Comportamento

Submenus atuais: Base, Atendimento na loja, Voz, Conversa e rapport, Estilo, Citações, Áudio e mídia, Janela da IA. Ficam **cinco**:

1. **Atendimento:**
   - Presença no WhatsApp (Só atendimento / Natural / Sempre online).
   - Marcar como lido.
   - Atender na loja e nos produtos, mais o modo da loja.
   - Janela da IA, com horário de início, fim e fuso em uma linha.
   - Aprender com as conversas.
2. **Voz:** continua separada. Os cartões "Baixo custo" e "Áudio premium" ganham cara de botão: borda, estado selecionado em azul e marca de seleção.
3. **Conversa:**
   - Responder em: Texto / Áudio / Espelho.
   - Adaptar ao jeito do lead: Não / Pouco / Muito (antes "Rapport adaptativo").
   - Estilo: Discreto / Equilibrado / Descontraído.
   - Citar mensagens: Não / Inteligente / Sempre.
4. **Detalhes:** Reagir com emoji, Emojis no texto, Figurinhas, Mídia proativa e Conversa leve viram chips compactos em uma ou duas linhas, cada um com dica no ícone ⓘ em vez de parágrafo.
5. **Mídias:** Analisar mídias e os limites de Imagens, Vídeos e Documentos em uma linha.

Mudanças que valem para todos os submenus:

- **Novo componente de escolha:** todo seletor (ModeSelector) vira um controle segmentado com título em negrito à esquerda e as opções como botões em uma linha. A opção selecionada fica em azul preenchido; as demais em branco com borda. A explicação vai para a dica ⓘ. Isso resolve o "não parece título" e o "não parece botão".
- **Identidade quando perguntarem se é IA:** sai da tela. Passa a ser definida pela atividade:
  - profissões reguladas (saúde, direito etc.) usam "informa que é IA";
  - as demais usam "atende como clone".

  Fica uma linha discreta em Conversa: "Se perguntarem, o agente diz que é assistente virtual" e um link "mudar".
- **Resumo** (Agente ativo, simulação humana, citação e os blocos): sai da aba Comportamento. Uma versão de uma linha vai para o modal Editar agente, em texto pequeno.

## Revisão visual (14/12, painel da Pizzaria, só leitura, 1440×900)

Confirmado na tela:
- Personalidade › "Tom e energia", "Estilo de venda" e "Não fazer" têm o **mesmo texto, palavra por palavra**, que Regras › "Tom de voz", "Regras de venda" e "O que nunca fazer".
- Qualificação › "Regras de próximo passo" tem exatamente o mesmo texto de Regras › "Quando chamar humano".
- "Sinais de baixa qualificação" está vazio.

Achados que só apareceram olhando a tela:
1. **Três botões de salvar.** No alto há "Salvar tudo"; no pé, "Salvar alterações" ou "Salvar qualificação"; e nas Verificações existe ainda "Salvar verificações". **Correção:** fica só "Salvar tudo", fixo, com o aviso de pendências. As Verificações entram no mesmo salvamento.
2. **Resumo em toda parte.** A Qualificação também tem um Resumo, que aparece em todos os submenus, até acima das Verificações. A Personalidade tem outro. **Correção:** sai tudo, como no Comportamento.
3. **Aviso flutuante "Ativar alertas de leads e região?"** Fica sobre o botão de salvar em todas as telas, e o botão "Ativar" é verde. **Correção:** o aviso não deve cobrir a barra de ações (passar para o canto, ou aparecer uma vez só) e o botão deve ser azul.
4. **Cores misturadas nos interruptores.**
   - "Agente ativo" e "Atender na loja" são laranja; "Marcar como lido" é azul.
   - Os toggles da Qualificação e o "Obrigatória" são verdes.
   - Os chips de Estilo usam lilás, azul e ciano.

   **Correção:** um padrão só, azul quando ligado e cinza quando desligado. O verde fica só no status Online e no "salvo".
5. **"Obrigatória" cortado como "Obri…"** em cada pergunta do CRM.
6. **Perguntas do CRM muito altas.**
   - Cada resposta é uma caixa com borda, e a frase "Respostas possíveis e pontuação…" se repete em cada pergunta.
   - **Correção:** cada resposta vira uma linha simples (texto · pontos · Desqualifica · ×), e a frase aparece uma vez no topo.
7. **Seletor de estilo sem título.** "Discreto / Equilibrado / Descontraído" aparece sem rótulo nenhum.
8. **Voz do agente.**
   - Cada voz repete "Baixo custo –" no nome e de novo no selo "baixo custo".
   - Aparece a mensagem técnica "Mostrando uma seleção inicial de vozes…".
   - Há um player vazio "0:00 / 0:00".
   - Os cartões "Áudio baixo custo / premium" mostram só um texto pequeno ("ativo" / "selecionar").
   - **Correção:** tirar o prefixo repetido e a mensagem técnica, mostrar o player só ao ouvir uma voz, e transformar os dois cartões em botões de escolha de verdade.
9. **Janela da IA.**
   - Início e fim são campos de texto livre ("18:00").
   - O fuso aparece como "America/Sao_Paulo".
   - **Correção:** usar campos de horário e uma lista de fusos com nomes em português ("Brasília").
10. **Citações.** O título "Citar mensagens" e a mesma frase de descrição aparecem duas vezes.
11. **Textos que sobraram das sanfonas.** "Ao abrir, os dois controles aparecem juntos" e "abra apenas se precisar ajustar" ainda aparecem. **Correção:** remover.
12. **Erros de português visíveis:**
    - **Concordância:** "deste empresa" e "para o empresa selecionado".
    - **Palavras sem acento:**
      - "Qualificacao", "Presenca", "Citacoes"
      - "Vocabulario", "Objecoes", "Audio", "Correcoes"
      - "Rotulo", "pos-venda", "Reacoes", "Alteracoes"
      - "simulacao", "Metrica de humanizacao", "Variacao"
13. **Evolução, na prática.**
    - "Aprendizados" mostra 23 itens em etiquetas (estilo, frases, venda, correções, evitar). É útil ao cliente, mas hoje só pode ser lido. **Proposta:** permitir apagar um aprendizado errado.
    - "Qualidade" é uma lista longa de métricas técnicas por mensagem (Completude, Handoff humano…). **Proposta:** confirma que deve ir para o Admin.
14. **"Melhorar complemento IA" aparece desativado na Atividade.** Ele depende do texto que fica em "Informações extras". Isso confirma que o botão deve mudar para lá.

## 5. Ordem de execução sugerida

1. **Só visual, sem mudar dados** (1 publicação):
   - faixa de passos no título;
   - controle segmentado e chips compactos;
   - Playbook compacto;
   - Resumo sai do Comportamento;
   - Comportamento reagrupado em 5;
   - achados da revisão visual: 1 a 12 e 14.
2. **Ligar/desligar no cartão do agente**, com botão redondo verde/vermelho (salva direto).
3. **Prompt em 3 submenus:**
   - Regras e Personalidade escondidas, com o código ainda lendo e gravando os mesmos campos;
   - Evolução dividida;
   - "Não fazer" abaixo do prompt.
4. **Qualificação:**
   - Sinais e Próximo passo saem da tela, e os valores salvos são preservados;
   - identidade IA pela atividade.
5. **Pergunta com verificação** (substitui Verificações automáticas). Precisa de migração das regras existentes, testes de cobrança de Créditos de Consulta e ensaio antes de publicar.

As etapas 1 a 4 não mudam o que o agente responde, porque os campos continuam salvos e lidos do mesmo jeito. A etapa 5 mexe em cobrança e precisa de cuidado extra.
