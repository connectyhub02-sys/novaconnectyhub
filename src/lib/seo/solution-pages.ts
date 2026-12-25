export type SolutionFaq = {
  question: string;
  answer: string;
};

export type SolutionPage = {
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  eyebrow: string;
  heroTitle: string;
  heroLead: string;
  intentAnswer: string;
  proofPoints: string[];
  sections: Array<{
    title: string;
    body: string;
  }>;
  faqs: SolutionFaq[];
  keywords: string[];
};

export const solutionPages: SolutionPage[] = [
  {
    slug: "agente-ia-whatsapp",
    title: "Agente de IA para WhatsApp",
    seoTitle: "Agente de IA para WhatsApp | ConnectyHub",
    description:
      "Crie um agente de IA para WhatsApp capaz de atender, qualificar, responder em áudio, vender, agendar e acompanhar conversas em tempo real.",
    eyebrow: "Atendimento com IA",
    heroTitle: "Agente de IA para WhatsApp que conversa como parte da sua equipe",
    heroLead:
      "A ConnectyHub conecta WhatsApp, CRM, catálogo, automações e IA para transformar conversas em vendas, agendamentos e relacionamento contínuo.",
    intentAnswer:
      "Um agente de IA para WhatsApp responde clientes automaticamente, entende contexto, qualifica leads e conduz o atendimento até o próximo passo comercial sem prender o usuário em menus rígidos.",
    proofPoints: [
      "Atendimento 24h com texto, áudio, imagem e histórico de conversa.",
      "Transferência para humano quando o caso pede cuidado.",
      "Catálogo, CRM e automações conectados ao mesmo fluxo.",
    ],
    sections: [
      {
        title: "Para quem serve",
        body: "Serve para empresas que recebem leads pelo WhatsApp e precisam responder rápido sem perder contexto. O agente pode apoiar vendas, suporte, pós-venda, agendamento e recuperação de oportunidades.",
      },
      {
        title: "Como funciona",
        body: "A empresa conecta o número, configura o comportamento do agente, cadastra conhecimento, produtos e regras de atendimento. Depois acompanha tudo no painel e pode assumir qualquer conversa.",
      },
      {
        title: "Como acompanhar o atendimento",
        body: "Consulte as conversas no painel, revise as respostas e assuma o atendimento quando necessário. Mantenha o conhecimento e as regras do agente atualizados para orientar clientes sobre seus produtos, serviços e próximos passos.",
      },
    ],
    faqs: [
      {
        question: "O que é um agente de IA para WhatsApp?",
        answer:
          "É uma automação inteligente que conversa com clientes pelo WhatsApp, interpreta mensagens, usa conhecimento da empresa e conduz o atendimento conforme regras definidas.",
      },
      {
        question: "A IA substitui o atendimento humano?",
        answer:
          "Ela reduz mensagens repetitivas e acelera o primeiro atendimento, mas a empresa pode assumir conversas importantes sempre que quiser.",
      },
      {
        question: "Consigo usar com catálogo e pagamento?",
        answer:
          "Sim. A ConnectyHub conecta catálogo de vendas, checkout, pedidos e automações para transformar conversa em pedido acompanhado.",
      },
    ],
    keywords: ["agente de IA para WhatsApp", "IA WhatsApp", "atendimento automático WhatsApp"],
  },
  {
    slug: "automacao-whatsapp",
    title: "Automação WhatsApp",
    seoTitle: "Automação WhatsApp para vendas e atendimento | ConnectyHub",
    description:
      "Automatize atendimento, follow-up, qualificação, recuperação de carrinho e mensagens comerciais pelo WhatsApp com IA e contexto.",
    eyebrow: "Automação comercial",
    heroTitle: "Automação de WhatsApp para vender, atender e recuperar oportunidades",
    heroLead:
      "A ConnectyHub organiza conversas, automações e agentes de IA para que cada lead receba resposta rápida, relevante e acompanhada.",
    intentAnswer:
      "Automação WhatsApp é o uso de fluxos, gatilhos e IA para responder clientes, enviar follow-ups, recuperar carrinhos, confirmar pedidos e acionar humanos quando necessário.",
    proofPoints: [
      "Fluxos por evento, lead, conversa, pedido e status.",
      "Cada automação tem começo, prazo e objetivo próprios.",
      "Histórico centralizado para medir resultado e corrigir gargalos.",
    ],
    sections: [
      {
        title: "Fluxos por etapa",
        body: "A automação pode agir no primeiro contato, qualificação, proposta, pagamento, abandono, pós-venda e reativação. Cada etapa pode ter tom, prazo e objetivo próprio.",
      },
      {
        title: "IA com controle",
        body: "A IA responde com contexto e a empresa define limites, regras, fontes de conhecimento e momentos em que o atendimento humano deve entrar.",
      },
      {
        title: "O que acompanhar",
        body: "Acompanhe quantas conversas foram respondidas, quais viraram pedido ou horário marcado e onde o cliente parou. Assim fica claro qual etapa precisa de ajuste.",
      },
    ],
    faqs: [
      {
        question: "Automação WhatsApp é diferente de chatbot?",
        answer:
          "Sim. Chatbots costumam seguir menus fixos. Uma automação com IA usa contexto, eventos e regras para responder de forma mais natural.",
      },
      {
        question: "Posso automatizar follow-up?",
        answer:
          "Sim. É possível criar rotinas para lembrar leads, acompanhar propostas, recuperar carrinhos e manter o relacionamento ativo.",
      },
      {
        question: "Preciso deixar campanhas dentro do agente?",
        answer:
          "Não. Na ConnectyHub as campanhas e fluxos comerciais devem ficar na área de automações, deixando o agente focado no atendimento.",
      },
    ],
    keywords: ["automação WhatsApp", "fluxo WhatsApp", "follow up WhatsApp", "recuperação de carrinho WhatsApp"],
  },
  {
    slug: "catalogo-whatsapp",
    title: "Catálogo WhatsApp",
    seoTitle: "Catálogo WhatsApp com IA, loja pública e checkout | ConnectyHub",
    description:
      "Use catálogo WhatsApp com loja pública, produtos, categorias, imagens, checkout, pedidos e atendimento conectado ao agente de IA.",
    eyebrow: "Catálogo e vendas",
    heroTitle: "Catálogo WhatsApp conectado a loja, pedido e atendimento",
    heroLead:
      "A ConnectyHub ajuda empresas a apresentar produtos no WhatsApp, organizar categorias, exibir vitrines públicas e acompanhar pedidos.",
    intentAnswer:
      "Um catálogo WhatsApp bem estruturado permite que a empresa apresente produtos e serviços no atendimento, envie links, receba pedidos e mantenha o vendedor ou agente de IA com contexto comercial.",
    proofPoints: [
      "Produtos com categoria, preço, mídias, estoque e destino de venda.",
      "Loja pública indexável para buscadores quando o produto está ativo.",
      "Checkout seguro e continuidade pelo WhatsApp.",
    ],
    sections: [
      {
        title: "Produtos e categorias",
        body: "Cada produto precisa de nome, descrição, categoria e imagens quando houver. Categorias claras ajudam o cliente, o agente e também os buscadores.",
      },
      {
        title: "Sincronização e revisão",
        body: "Quando um catálogo externo é importado, o ideal é revisar os itens antes de publicar. Assim o usuário define categoria, ajusta texto e evita produto incompleto na loja.",
      },
      {
        title: "Vitrine indexável",
        body: "Produtos ativos podem virar páginas públicas com Schema Product, imagem, disponibilidade e preço, o que ajuda Google, Pinterest e IAs a entenderem a oferta.",
      },
    ],
    faqs: [
      {
        question: "A ConnectyHub importa produtos do catálogo do WhatsApp?",
        answer:
          "A plataforma possui fluxo de sincronização e revisão. O funcionamento final depende também da resposta do provedor WhatsApp conectado.",
      },
      {
        question: "As imagens dos produtos entram no catálogo?",
        answer:
          "Quando o provedor retorna as mídias e elas estão acessíveis, as imagens podem ser usadas para compor a prévia, a vitrine e o produto.",
      },
      {
        question: "Produto sem categoria deve ser publicado?",
        answer:
          "O ideal é exigir categoria antes da publicação, para melhorar organização interna, atendimento por IA e leitura pelos buscadores.",
      },
    ],
    keywords: ["catálogo WhatsApp", "produtos WhatsApp", "loja WhatsApp", "checkout WhatsApp"],
  },
  {
    slug: "api-whatsapp",
    title: "Integrações WhatsApp",
    seoTitle: "Integrações WhatsApp sob medida | ConnectyHub",
    description: "Conecte o WhatsApp ao sistema da sua empresa em um projeto desenvolvido pela ConnectyHub.",
    eyebrow: "Desenvolvimento sob medida",
    heroTitle: "Seu sistema conectado ao atendimento",
    heroLead: "Nossa equipe desenvolve e acompanha a integração do WhatsApp com seus processos de vendas e suporte.",
    intentAnswer: "A ConnectyHub avalia os canais e dados necessários, define o escopo com sua empresa e implementa a integração.",
    proofPoints: ["Escopo definido por projeto.", "Homologação antes da entrada em operação.", "Gestão técnica pela ConnectyHub."],
    sections: [
      {title:"Diagnóstico",body:"Mapeamos o fluxo de atendimento, os sistemas existentes e os resultados esperados."},
      {title:"Desenvolvimento",body:"Conectamos os canais e validamos os cenários de uso com sua equipe."},
      {title:"Operação",body:"Acompanhamos o funcionamento e os limites acordados no projeto."},
    ],
    faqs: [
      {question:"Como contratar uma integração?",answer:"Fale com a equipe de desenvolvimento para avaliar o seu projeto."},
      {question:"Preciso configurar chaves?",answer:"A ConnectyHub gerencia as credenciais e os acessos técnicos do projeto."},
    ],
    keywords: ["integração WhatsApp", "sistemas empresariais", "desenvolvimento sob medida"],
  },
  {
    slug: "ia-para-imobiliarias",
    title: "IA para imobiliárias",
    seoTitle: "Atendimento no WhatsApp para imobiliárias com IA | ConnectyHub",
    description: "Atenda interessados em imóveis no WhatsApp com IA: apresente imóveis do catálogo, entenda o perfil, agende visitas e entregue o contato pronto ao corretor.",
    eyebrow: "Imobiliárias",
    heroTitle: "Atendimento no WhatsApp para imobiliárias, do primeiro oi à visita marcada",
    heroLead: "A ConnectyHub responde quem chega pelo anúncio ou pelo site, apresenta os imóveis cadastrados e passa ao corretor uma conversa já entendida.",
    intentAnswer: "Um bom atendimento de WhatsApp para imobiliárias responde na hora, pergunta bairro, valor e finalidade, mostra imóveis que combinam, marca a visita e avisa o corretor. A ConnectyHub faz isso com um agente de IA ligado ao catálogo, à agenda e ao CRM.",
    proofPoints: [
      "Imóveis com fotos, descrição, valor e categoria no catálogo.",
      "Perguntas sobre bairro, faixa de valor, compra ou locação e urgência.",
      "Visita na agenda e conversa entregue ao corretor com histórico."
    ],
    sections: [
      {
        title: "Como fica o atendimento",
        body: "O interessado chega e pergunta por um imóvel. O agente responde com o que está cadastrado, sugere opções parecidas, tira dúvidas e oferece horários de visita. O corretor pode assumir a conversa quando quiser."
      },
      {
        title: "ConnectyHub ou sistema imobiliário?",
        body: "São coisas diferentes. Sistemas próprios do setor cuidam de contratos, carteira de imóveis e envio de anúncios aos portais. A ConnectyHub cuida da conversa e da venda no WhatsApp. Se a sua necessidade principal é administrar aluguéis ou publicar em portais, você precisa de um sistema imobiliário; a ConnectyHub pode ficar ao lado dele."
      },
      {
        title: "O que preparar antes de começar",
        body: "Separe os imóveis ativos com fotos e valores, as regiões atendidas, os horários de visita, quem recebe cada tipo de contato e o que o agente não deve responder, como avaliação de crédito ou desconto sem autorização."
      }
    ],
    faqs: [
      {
        question: "A IA consegue apresentar imóveis?",
        answer: "Sim. Com os imóveis no catálogo, o agente sugere opções, envia fotos e links e responde sobre o que está cadastrado."
      },
      {
        question: "O corretor consegue assumir a conversa?",
        answer: "Sim. O corretor assume a qualquer momento e encontra o histórico da conversa."
      },
      {
        question: "Funciona para locação e venda?",
        answer: "Sim. As perguntas e as mensagens podem ser diferentes para venda, locação, lançamentos e captação."
      },
      {
        question: "A ConnectyHub publica imóveis nos portais?",
        answer: "Não. A publicação em portais imobiliários continua no sistema que a imobiliária já usa."
      }
    ],
    keywords: [
      "atendimento WhatsApp para imobiliárias",
      "IA para imobiliárias",
      "agente de IA para corretor",
      "CRM imobiliário WhatsApp"
    ]
  },
  {
    slug: "ia-para-ecommerce",
    title: "IA para e-commerce",
    seoTitle: "IA para e-commerce no WhatsApp | ConnectyHub",
    description:
      "Use IA no WhatsApp para vender produtos, recuperar carrinhos, responder dúvidas, enviar links de pagamento e acompanhar pedidos.",
    eyebrow: "E-commerce",
    heroTitle: "IA para e-commerce que vende e recupera carrinhos pelo WhatsApp",
    heroLead:
      "A ConnectyHub combina atendimento, catálogo, checkout e automações para lojas que querem transformar conversas em pedidos acompanhados.",
    intentAnswer:
      "IA para e-commerce no WhatsApp responde dúvidas de produto, recomenda itens, recupera carrinhos, envia links de pagamento e acompanha pedidos em conversas naturais.",
    proofPoints: [
      "Vitrine pública com produtos ativos e Schema Product.",
      "Carrinho, checkout e atendimento no mesmo fluxo.",
      "Follow-up para abandono e recompra.",
    ],
    sections: [
      {
        title: "Venda conversacional",
        body: "O cliente pode pedir recomendação, perguntar preço, disponibilidade ou entrega. A IA responde com base nos produtos cadastrados e orienta a próxima ação.",
      },
      {
        title: "Recuperação de carrinho",
        body: "Quando o cliente abandona uma compra, automações podem retomar o contato no momento certo com contexto do produto e do pedido.",
      },
      {
        title: "Produtos encontráveis",
        body: "Páginas de produto com imagem, preço, disponibilidade e descrição ajudam buscadores, Pinterest e sistemas de IA a entenderem o catálogo.",
      },
    ],
    faqs: [
      {
        question: "A ConnectyHub cria loja pública?",
        answer:
          "Sim. O catálogo pode gerar uma vitrine pública para produtos ativos, com compra segura e atendimento pelo WhatsApp.",
      },
      {
        question: "Dá para vender sem preço fixo?",
        answer:
          "Sim. Produtos podem ficar sob consulta quando a venda exige atendimento, orçamento ou confirmação manual.",
      },
      {
        question: "A IA acompanha pedidos?",
        answer:
          "A plataforma pode usar eventos de pedido, pagamento e atendimento para manter o cliente informado dentro do fluxo configurado.",
      },
    ],
    keywords: ["IA para e-commerce", "WhatsApp e-commerce", "recuperar carrinho WhatsApp", "vendas pelo WhatsApp"],
  },
  {
    slug: "whatsapp-crm-loja-virtual",
    title: "WhatsApp, CRM e loja no mesmo lugar",
    seoTitle: "Sistema com WhatsApp, CRM e loja virtual juntos | ConnectyHub",
    description: "Junte WhatsApp, CRM, loja virtual, agenda e pagamento em um só painel, com um agente de IA que conhece os produtos e o cliente.",
    eyebrow: "Tudo em um painel",
    heroTitle: "WhatsApp, CRM e loja virtual no mesmo lugar",
    heroLead: "Quando cada parte da venda fica em um sistema, a informação se perde no caminho. Na ConnectyHub a conversa, o cliente, o produto e o pedido ficam juntos.",
    intentAnswer: "Sim, existe. A ConnectyHub reúne atendimento no WhatsApp com IA, CRM, loja virtual com checkout, agenda e anúncios em um painel. O cliente pergunta no WhatsApp, recebe o produto da loja, paga e o pedido aparece ligado ao mesmo contato.",
    proofPoints: [
      "A conversa, o contato e o pedido ficam no mesmo cadastro.",
      "Loja com página própria, carrinho, Pix e cartão.",
      "O agente de IA responde com os produtos e preços da loja."
    ],
    sections: [
      {
        title: "Um exemplo do começo ao fim",
        body: "Uma pessoa vê um anúncio e chama no WhatsApp. O agente responde, mostra o produto, calcula a entrega quando configurada e envia o link de pagamento. O contato entra no CRM com a origem e a equipe acompanha o pedido."
      },
      {
        title: "Quando vale juntar tudo",
        body: "Vale para quem vende conversando: lojas, delivery, clínicas, prestadores de serviço, imobiliárias e revendas. Também ajuda quem hoje copia dados do WhatsApp para uma planilha."
      },
      {
        title: "Quando não é o ideal",
        body: "Se você precisa de emissão fiscal completa, estoque de várias filiais ou uma loja muito personalizada, mantenha o sistema que já faz isso e use a ConnectyHub no atendimento, com uma integração sob medida."
      }
    ],
    faqs: [
      {
        question: "Preciso usar todas as partes?",
        answer: "Não. Dá para começar só com o WhatsApp e ligar loja, agenda e anúncios depois."
      },
      {
        question: "A loja aceita Pix e cartão?",
        answer: "Sim, pela conta de pagamento que a empresa conectar. As taxas do meio de pagamento são cobradas por ele."
      },
      {
        question: "Uma pessoa da equipe pode atender junto com a IA?",
        answer: "Sim. A equipe vê as conversas e assume quando quiser."
      }
    ],
    keywords: [
      "sistema WhatsApp CRM loja virtual",
      "CRM com WhatsApp e loja",
      "plataforma de vendas WhatsApp"
    ]
  },
  {
    slug: "whatsapp-para-pequenas-empresas",
    title: "WhatsApp para pequenas empresas",
    seoTitle: "Como automatizar o WhatsApp de uma pequena empresa | ConnectyHub",
    description: "Passo a passo para automatizar o WhatsApp de uma pequena empresa: o que automatizar primeiro, o que deixar com pessoas e como começar com teste de 7 dias.",
    eyebrow: "Pequenas empresas",
    heroTitle: "Como automatizar o WhatsApp de uma pequena empresa",
    heroLead: "Você não precisa de equipe técnica. Comece pelas perguntas que se repetem todo dia e aumente aos poucos.",
    intentAnswer: "Comece com três coisas: respostas às perguntas repetidas, horários ou pedidos registrados sem digitação e um aviso quando o cliente precisa de uma pessoa. O WhatsApp Business gratuito resolve mensagens de saudação e ausência. Quando for preciso conversar, vender e agendar sozinho, use um agente de IA como o da ConnectyHub.",
    proofPoints: [
      "Teste de 7 dias, sem cartão.",
      "Configuração sem programar.",
      "O agente começa desligado: você revisa antes de ativar."
    ],
    sections: [
      {
        title: "O que automatizar primeiro",
        body: "Preço, endereço, horário, formas de pagamento, prazo de entrega e disponibilidade. São perguntas com resposta certa e ocupam boa parte do dia."
      },
      {
        title: "O que deixar com você",
        body: "Reclamações, negociações fora do padrão, casos de saúde e qualquer decisão que dependa de confiança. Ensine o agente a chamar uma pessoa nesses momentos."
      },
      {
        title: "Como começar em três passos",
        body: "Conecte o número, escreva como sua empresa atende com seus produtos e regras, e faça perguntas de teste como se fosse um cliente. Só então ative. Leia as conversas da primeira semana e corrija o que ficou ruim."
      }
    ],
    faqs: [
      {
        question: "O WhatsApp Business gratuito basta?",
        answer: "Basta para saudação, ausência, etiquetas e respostas rápidas digitadas por você. Ele não substitui um agente que entende a conversa, consulta a agenda e registra o pedido."
      },
      {
        question: "Quanto custa?",
        answer: "Os planos atuais aparecem nesta página. As conversas com IA usam os créditos do plano, e o consumo fica visível no painel."
      },
      {
        question: "Perco o meu número?",
        answer: "Não. Você conecta o número da empresa e continua podendo responder por ele."
      }
    ],
    keywords: [
      "automatizar WhatsApp pequena empresa",
      "WhatsApp para pequenas empresas",
      "atendimento automático pequeno negócio"
    ]
  },
  {
    slug: "anuncios-meta-google-whatsapp",
    title: "Anúncios que chegam no WhatsApp",
    seoTitle: "Anúncios no Meta e no Google com atendimento no WhatsApp | ConnectyHub",
    description: "Crie campanhas no Meta Ads e no Google Ads e atenda os contatos no WhatsApp com IA, sabendo de qual anúncio cada cliente veio.",
    eyebrow: "Anúncios e atendimento",
    heroTitle: "Anuncie no Meta e no Google e atenda no WhatsApp",
    heroLead: "O anúncio só funciona se alguém responder. A ConnectyHub liga a campanha ao atendimento e mostra o que virou venda.",
    intentAnswer: "A ConnectyHub permite criar e acompanhar campanhas do Meta Ads e do Google Ads no painel e atender os interessados no WhatsApp com um agente de IA. Cada contato guarda a campanha de origem, então a empresa compara o gasto com conversas, pedidos e vendas.",
    proofPoints: [
      "Campanhas do Facebook, Instagram e Google no mesmo painel.",
      "Contato no CRM com o anúncio de origem.",
      "Resposta imediata, inclusive fora do horário."
    ],
    sections: [
      {
        title: "Do anúncio à venda",
        body: "A pessoa clica no anúncio, chega na loja ou no WhatsApp e é atendida na hora. O agente entende o interesse, apresenta a oferta e leva ao pagamento ou ao horário marcado."
      },
      {
        title: "Quem controla a verba",
        body: "Você. As contas de anúncio são da sua empresa, e o valor dos anúncios é pago diretamente à Meta e ao Google. Antes de publicar, você confere orçamento, público e destino."
      },
      {
        title: "O que nenhum sistema garante",
        body: "Nenhuma plataforma pode prometer quantidade de vendas. O resultado depende de oferta, público, preço e atendimento. O que dá para fazer é responder rápido, medir a origem e parar o que não funciona."
      }
    ],
    faqs: [
      {
        question: "Preciso ter conta no Meta Ads e no Google Ads?",
        answer: "Sim. Você conecta as contas da empresa com autorização oficial de cada plataforma."
      },
      {
        question: "O valor do anúncio está no plano?",
        answer: "Não. A verba é paga por você à Meta ou ao Google."
      },
      {
        question: "Dá para saber qual anúncio gerou a venda?",
        answer: "Sim, quando a pessoa chega por um link ou anúncio com a origem identificada. A origem fica no contato."
      }
    ],
    keywords: [
      "anúncios para WhatsApp",
      "Meta Ads WhatsApp",
      "Google Ads WhatsApp",
      "gestão de anúncios com atendimento"
    ]
  },
  {
    slug: "ia-de-voz-whatsapp",
    title: "IA de voz no WhatsApp",
    seoTitle: "IA de voz no WhatsApp para empresas | ConnectyHub",
    description: "Agente de IA que entende áudios e responde com voz no WhatsApp, com voz própria autorizada e atendimento por texto no mesmo histórico.",
    eyebrow: "Voz e WhatsApp",
    heroTitle: "Uma IA que ouve e responde por voz no WhatsApp",
    heroLead: "Muita gente prefere mandar áudio. O agente da ConnectyHub entende, responde em texto ou em voz e guarda tudo na mesma conversa.",
    intentAnswer: "Para atender por voz no WhatsApp, a IA precisa entender áudios em português, responder com voz natural e manter o mesmo contexto do texto. A ConnectyHub faz as três coisas e permite usar a voz da própria empresa, com autorização de quem gravou.",
    proofPoints: [
      "Entende o áudio do cliente e responde em voz ou texto.",
      "Voz própria, só com consentimento da pessoa.",
      "Texto e áudio no mesmo histórico."
    ],
    sections: [
      {
        title: "Áudio e ligação são coisas diferentes",
        body: "Mensagem de áudio é gravada e respondida dentro da conversa. Ligação é ao vivo. O atendimento por áudio faz parte do agente; as ligações de WhatsApp têm regras e liberação próprias, por isso confirme a disponibilidade para o seu número."
      },
      {
        title: "Cuidado com ligações",
        body: "O agente não sai ligando para as pessoas. Antes de uma ligação de saída, o cliente recebe uma mensagem e precisa confirmar que quer falar naquele momento."
      },
      {
        title: "Onde a voz ajuda mais",
        body: "Clínicas, serviços e vendas consultivas, em que o cliente explica melhor falando do que digitando."
      }
    ],
    faqs: [
      {
        question: "Posso usar a minha própria voz?",
        answer: "Sim, com uma gravação sua e a sua autorização. Não é permitido usar a voz de outra pessoa sem consentimento."
      },
      {
        question: "A voz é cobrada?",
        answer: "Ela usa créditos da conta. O consumo aparece no painel."
      },
      {
        question: "O agente entende áudios longos?",
        answer: "Sim. Ele transforma o áudio em texto e responde ao que foi pedido."
      }
    ],
    keywords: [
      "IA de voz WhatsApp",
      "atendimento por voz IA",
      "agente de voz para empresas"
    ]
  },
  {
    slug: "comparativo-plataformas-whatsapp",
    title: "Comparativo de plataformas de WhatsApp",
    seoTitle: "Alternativas a SleekFlow, Digisac, JivoChat, Blip e Kommo | ConnectyHub",
    description: "Como escolher uma plataforma de atendimento no WhatsApp no Brasil: o que comparar entre ConnectyHub, Blip, Zenvia, Octadesk, Kommo, Huggy, SleekFlow, Digisac e JivoChat.",
    eyebrow: "Comparativo",
    heroTitle: "Como escolher uma plataforma de atendimento no WhatsApp",
    heroLead: "Este comparativo é escrito pela ConnectyHub, que é uma das opções. Por isso, dizemos também quando outra escolha faz mais sentido.",
    intentAnswer: "As opções mais conhecidas no Brasil incluem Blip, Zenvia, Octadesk, Kommo, Huggy, SleekFlow, Digisac e JivoChat. A ConnectyHub é uma alternativa para empresas que querem agente de IA, CRM, loja com pagamento, agenda e anúncios no mesmo painel. Para grandes centrais de atendimento ou chat apenas no site, compare primeiro as plataformas dedicadas a isso.",
    proofPoints: [
      "Peça um teste com perguntas reais dos seus clientes.",
      "Some mensalidade, IA, mensagens oficiais e usuários.",
      "Confira se dá para levar seus contatos ao sair."
    ],
    sections: [
      {
        title: "Como cada uma se apresenta",
        body: "Segundo os próprios sites, consultados em dezembro de 2026: Zenvia fala em experiência do cliente e automação com IA; Octadesk, em atendimento e vendas com IA; Huggy, em atendimento digital por vários canais; Digisac, em atendimento multicanal; JivoChat, em chat para sites com WhatsApp e telefonia; SleekFlow, em caixa de entrada de vários canais, automação e catálogo no chat. Kommo é conhecida como CRM de vendas por mensagens e Blip, como plataforma de conversas para empresas. Os recursos mudam: confirme no site de cada uma."
      },
      {
        title: "Quando escolher a ConnectyHub",
        body: "Quando a venda acontece na conversa e você quer que o agente conheça os produtos, marque horário, receba o pagamento e mostre de qual anúncio o cliente veio, sem montar cinco sistemas."
      },
      {
        title: "Quando escolher outra",
        body: "Se você tem uma central com centenas de atendentes, precisa só de chat no site, ou já usa um CRM do qual não quer sair, uma plataforma especializada pode servir melhor."
      },
      {
        title: "Perguntas para fazer a qualquer fornecedor",
        body: "A IA responde com os meus dados ou com texto genérico? Como uma pessoa assume a conversa? O que é cobrado além da mensalidade? Usa a API oficial do WhatsApp? O que acontece com os meus dados se eu cancelar?"
      }
    ],
    faqs: [
      {
        question: "Qual é a melhor plataforma?",
        answer: "Depende do uso. Faça o mesmo teste, com as mesmas dez perguntas de clientes, em duas ou três opções e compare as respostas e o custo total."
      },
      {
        question: "A ConnectyHub usa a API oficial do WhatsApp?",
        answer: "Sim, há conexão com o canal oficial. As mensagens tarifadas pela Meta são cobradas à parte."
      },
      {
        question: "Dá para testar a ConnectyHub antes de pagar?",
        answer: "Sim. O teste dura 7 dias e não pede cartão."
      }
    ],
    keywords: [
      "alternativa a SleekFlow",
      "alternativa ao Digisac",
      "alternativa ao JivoChat",
      "comparativo plataformas WhatsApp",
      "alternativa ao Blip"
    ]
  },
];

export function getSolutionPage(slug: string) {
  return solutionPages.find((page) => page.slug === slug) ?? null;
}
