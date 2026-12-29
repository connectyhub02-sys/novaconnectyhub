# Triagem de entrada e orientação guiada — planejamento (29/12/2026)

Situação: etapas 1 a 6 construídas em 29/12/2026, sem publicar. Falta a aprovação do titular. Pedido do titular em 29/12/2026.

## Objetivo

O cliente responde perguntas curtas ao entrar. As respostas configuram o painel, formam o prompt do agente e mostram ao administrativo quem são os clientes. No fim, uma orientação guiada apresenta o painel.

## Regras

1. Cada resposta é um dado da empresa, não um texto colado no prompt. O prompt é montado na hora da conversa a partir dos dados atuais.
2. Não existe um prompt pronto por combinação. Cada resposta liga um bloco curto; as combinações se formam sozinhas.
3. A configuração real vale mais que a resposta. Se a agenda for desligada depois, o agente deixa de oferecer reserva.
4. Sem resposta, o agente não afirma nada sobre o assunto e chama o responsável quando for preciso.
5. A resposta que pede um recurso já liga o recurso. Sem o dado mínimo (por exemplo, horário), ele fica pendente e o agente não o oferece.
6. O texto escrito pelo cliente no prompt nunca é apagado. Se contradisser uma resposta, o painel mostra a diferença e ele escolhe.
7. Uma pergunta por tela, com botões. Só aparece a pergunta que faz sentido depois da anterior.

## Passo a passo

| Passo | Conteúdo | Pode pular |
|---|---|---|
| 1. Cadastro | Nome, telefone verificado, e-mail, documento. Entrada pelo Google completa o que faltar | Não |
| 2. Empresa | Ramo, empresa ou profissional liberal, tamanho da equipe, endereço, horários | Sim |
| 3. Como atende | Perguntas do ramo (abaixo) | Sim |
| 4. Entrega | Região, raio, taxa, retirada; só para quem entrega | Sim |
| 5. Agente | Nome, jeito de falar, assuntos que vão para uma pessoa, prévia da conversa | Sim |
| 6. Canais | WhatsApp por QR Code, Instagram, Messenger; Google só quando usa vídeo | Sim |
| 7. Final | Confetes, resumo, pendências e escolha de ligar o agente agora | — |

"Configurar depois" em cada passo. O progresso fica salvo por empresa e continua em outro aparelho.

## Perguntas comuns

- C1. É empresa ou profissional liberal?
- C2. Quantas pessoas atendem?
- C3. Atende presencialmente? No seu endereço, no do cliente ou nos dois?
- C4. Precisa marcar horário? Só com hora marcada, por ordem de chegada ou os dois.
- C5. Atende online? Vídeo, ligação pelo WhatsApp ou só mensagem.
- C6. Aceita ligações pelo WhatsApp? Avisar que a voz do agente consome créditos.
- C7. Aceita que marquem uma ligação?
- C8. Dias e horários.
- C9. Quanto dura cada atendimento? Precisa de intervalo?
- C10. Quem recebe o aviso quando o cliente pede uma pessoa?
- C11. Como recebe: Pix, cartão, na entrega?
- C12. Como conheceu a ConnectyHub e o que mais quer resolver? (só para o administrativo)

## Perguntas por família

### Comida — `pizzaria_delivery`, `restaurante_lanchonete`
- Atende no local? → Reserva mesa? → Quantas mesas e lugares? Pode juntar? Tempo de cada reserva?
- Não reserva: é só chegar? Há fila ou limite de grupo?
- Entrega? Raio, taxa e pedido mínimo. Retirada?
- Horário da cozinha é diferente do salão? Aceita encomenda para outro dia?

### Advocacia e contabilidade — `advogado`, `escritorio_advocacia`, `contador`, `escritorio_contabilidade`
- Áreas em que atua. Número do registro, se quiser mostrar.
- Consulta presencial, por vídeo, por ligação ou mais de uma?
- Só com hora marcada? A primeira conversa é cobrada?
- Escritório: o cliente escolhe o profissional ou vai para quem estiver livre?
- Recebe documentos pelo WhatsApp?

### Saúde — `dentista`, `clinica_odontologica`, `psicologo`, `clinica_psicologia`, `nutricionista`
- Presencial, online ou ambos? Particular, convênio ou ambos? Quais?
- Número do registro. Primeira consulta diferente do retorno? Prazo do retorno?
- Clínica: escolhe o profissional? Quantas salas?
- Atende urgência? Para onde o agente encaminha?

### Beleza — `barbearia_salao`, `barbeiro`, `estetica_clinica`, `esteticista`
- Hora marcada, ordem de chegada ou ambos? Atende em domicílio?
- Escolhe o profissional? Serviços, duração e preço.
- Precisa de avaliação antes? Cobra sinal?

### Treino e ensino — `academia_suplementos`, `personal_trainer`, `educacao_cursos`, `professor_particular`
- Presencial, online ou ambos? Individual ou turma? Vagas por turma?
- Tem aula experimental? Com ou sem agendamento?
- Mensalidade, pacote ou avulso? Matrícula pelo WhatsApp?

### Imóveis e veículos — `imobiliaria`, `corretor_imoveis`, `revenda_veiculos`
- Venda, aluguel ou ambos? Cidades ou bairros. (veículos: novos, usados, aceita troca?)
- Visita só com agendamento? Tem local aberto para quem chegar? Faz visita por vídeo?
- Test-drive? Precisa de habilitação enviada antes?
- Equipe: o cliente vai para qual corretor ou vendedor?

### Serviço técnico — `servicos_locais`, `eletricista`, `encanador`, `tecnico_ar_condicionado`, `empresa_eletrica`, `empresa_hidraulica`, `empresa_climatizacao`
- Cidades ou raio atendido. Visita com hora marcada ou por período (manhã, tarde)?
- Cobra visita? Abate no serviço? Faz orçamento por foto?
- Atende emergência? Em qual horário? Quantas equipes ao mesmo tempo?

### Oficina — `oficina_mecanica`, `mecanico`
- Recebe o carro com hora marcada, por chegada ou ambos? Quantos por dia?
- Vai até o cliente? Tem guincho? Cobra diagnóstico?

### Loja — `ecommerce`, `moda_varejo`, `loja_suplementos`, `autopecas`, `farmacia`
- Vende para todo o Brasil, só na região ou ambos? Tem loja física aberta ao público?
- Correios ou transportadora, entrega própria, retirada? Raio e taxa.
- Troca e devolução: prazo. Vende no atacado?
- Autopeças: confirma pelo modelo, ano ou placa? Farmácia: entrega e como trata receita?

### Projetos e agências — `arquiteto`, `escritorio_arquitetura`, `fotografo`, `agencia_marketing`, `empresa_software`
- Reunião presencial, por vídeo ou ligação? Só com hora marcada?
- Atende todo o Brasil? Faz visita ao local? É cobrada?
- Orçamento na hora ou depois da reunião? Fotógrafo: reserva a data com sinal?
- Software: vendas, suporte ou ambos? Tem demonstração ou teste?

### Seguros — `corretor_seguros`, `corretora_seguros`
- Quais seguros? Atende todo o Brasil? Cotação por mensagem, ligação ou reunião?
- Em caso de sinistro, quem recebe?

### Outro — `generic_sales`
- Vende produto, presta serviço ou ambos? A resposta leva às perguntas de Loja, de Serviço ou às duas.

Primeiros ramos a acrescentar depois: médico e clínica médica, veterinário e pet shop, hotel e pousada, eventos e buffet.

## Resposta, configuração e fala do agente

| Resposta | O sistema faz | O agente entende |
|---|---|---|
| Reserva mesa: 30 mesas | Cria as mesas, liga a agenda | Consulta e reserva |
| Atende no local, sem reserva | Agenda desligada | Não precisa reservar, é só chegar |
| Só entrega | Agenda desligada, região criada | Não há atendimento no local |
| Só com hora marcada | Cria o serviço, liga a agenda | Não mandar ir sem marcar |
| Marcada e por chegada | Liga a agenda | Pode marcar ou vir; marcado tem horário garantido |
| Reunião por vídeo | Serviço online; pede para conectar o Google | Marca e envia o link do Meet |
| Vídeo sem Google conectado | Fica pendente | Marca o horário; a equipe envia o link |
| Só presencial | Serviço com endereço | Não oferece vídeo |
| Aceita ligação | Liga o atendimento de voz se o número tiver suporte e crédito | Pode atender por voz |
| Não aceita ligação | Voz desligada | Continua por mensagem |
| Aceita marcar ligação | Cria o serviço de ligação | Oferece horário para ligar |
| Vende para todo o Brasil | Frete por CEP | Calcula antes do total |
| Só na região | Raio e taxa | Confere o endereço; fora do raio, não promete |

## Google

- O link do Meet é criado dentro de um evento do Google Agenda (`agenda-google-api.ts`). Tirar o Google Agenda acabaria com o link automático do Meet.
- O escopo pedido é o restrito aos eventos criados na agenda própria (`calendar.events.owned`). A revisão pelo Google segue pendente no último registro.
- No painel, sai o cartão separado "Google Agenda". Fica um só, "Reuniões por vídeo (Google Meet)", dentro da Agenda, visível para quem atende por vídeo. Contatos continua.
- Antes de renomear, conferir o que foi mostrado no vídeo e nos textos enviados ao Google, para a tela continuar igual ao que está em análise.

## Administrativo

- Ficha do cliente: respostas, data, em que passo parou, canais ligados.
- Visão geral: clientes por ramo, cidade, tamanho, presencial/online, entrega, reserva, origem.
- Funil: quantos chegam a cada passo, onde param, quantos ligam o agente.
- Filtro para contato: por exemplo, "parou no QR Code". Nenhum envio automático nesta etapa.
- Só administradores veem. Avisar no passo 2 para que as respostas servem e conferir a página de privacidade.
- Hoje 581 empresas estão sem ramo informado e 5 têm. Parte pode ser cadastro abandonado; conferir antes de usar o número.

## Orientação guiada

- Opcional. Botões Anterior, Próximo e Pular. Pode ser refeita pela Ajuda.
- Abre as páginas reais e aponta o lugar: Empresa, Contas, Agente, Agenda, Produtos, Conversas, Créditos.
- Mostra só o que serve às respostas. Quem não usa agenda não passa por ela.
- Aproveita `guided-help.tsx`, hoje sem uso. No celular, o balão fica embaixo da tela.

## Dados

- Tabela de respostas por empresa: pergunta, valor, versão da pergunta, quem respondeu, quando. Histórico das mudanças.
- Tabela de progresso: passo, situação, último acesso.
- Perguntas em um único arquivo por família, com condição, configuração que aciona e bloco de fala. Tela, prompt, administrativo, API e Max leem o mesmo arquivo.
- Aplicar de novo não duplica mesas, serviços nem agente.

## Etapas

1. Perguntas, dados e blocos do prompt.
2. Configuração automática: agenda, mesas, entrega, voz, agente.
3. Tela do passo a passo e canais.
4. Administrativo.
5. Orientação guiada e ajuste do cartão do Google.
6. Clientes atuais: "Revisar como atendo", com as respostas que já dá para deduzir preenchidas.
7. Aprovação das telas e textos pelo titular; publicação única.

## Conferência

- Todos os ramos têm família, e toda resposta tem efeito definido.
- Testar todas as combinações das perguntas que mudam a fala e recusar blocos que se contradigam.
- Percursos completos: pizzaria com e sem reserva, só entrega, advogado por vídeo e só presencial, corretor só com agendamento, barbearia por chegada, loja nacional, loja local.
- Conversas com a LLM real nos mesmos percursos antes de publicar.
- Pular tudo, voltar, fechar no meio, trocar de aparelho, aplicar duas vezes.
