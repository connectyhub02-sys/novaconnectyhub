import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { activityPresets, type AgentActivityId } from "../src/lib/whatsapp/activity-presets";
import { activityDefaultDestination, activityDeliveryProfile } from "../src/lib/whatsapp/activity-profile";
import { isHumanHandoffRequest } from "../src/lib/whatsapp/human-handoff";
import { isSocialOptOut } from "../src/lib/meta/comment-automations";
import { isCommerceBudgetStatement, hasCheckoutActionClaim } from "../src/lib/whatsapp/commerce-conversation";
import { normalizeOutboundLanguageText } from "../src/lib/whatsapp/outbound-language";
import { correctFreeShippingClaim } from "../src/lib/whatsapp/shipping-claims";
import { runtimeHarness } from "./helpers/whatsapp-runtime-harness";

const runtime = runtimeHarness();
const allPresets = Object.entries(activityPresets) as Array<[AgentActivityId, (typeof activityPresets)[AgentActivityId]]>;

const domainNaturalPhrases: Record<string, string> = {
  pizzaria_delivery: "quero 1 pizza grande calabresa e pode remover a cebola por favor",
  restaurante_lanchonete: "pode tirar o picles e remover a cebola do combo?",
  farmacia: "esse remedio ajuda a dor parar mais rapido? aceitam pix?",
  ecommerce: "vcs tem a jaqueta tamanho U? parcela em ate 6 vezes no cartao?",
  moda_varejo: "quero uma meia esportiva e sair do basico no look",
  autopecas: "o freio do carro comecou a parar de responder bem, vcs tem pastilha?",
  loja_suplementos: "quero whey e creatina, chega ate 19:30?",
  academia_suplementos: "quero agendar uma aula experimental e saber se aceita pix",
  barbearia_salao: "consigo passar depois que sair do trabalho quinta as 18h?",
  dentista: "estou com dor forte, preciso remover o siso, vc faz?",
  clinica_odontologica: "nao posso atender ligacao agora, so whatsapp. quero marcar avaliacao",
  esteticista: "vcs fazem procedimento pra remover manchas no rosto?",
  estetica_clinica: "quero agendar limpeza de pele e saber se aceita pix",
  personal_trainer: "quero sair do sedentarismo e comecar a treinar semana que vem",
  professor_particular: "meu filho precisa sair da recuperacao em matematica",
  oficina_mecanica: "meu carro comecou a parar na subida, tem horario pra revisao?",
  servicos_locais: "preciso de um orcamento pra instalar prateleiras, aceita pix?",
  eletricista: "preciso fazer uma ligacao eletrica trifasica e instalar DPS no quadro",
  encanador: "o vazamento da pia nao quer parar, consegue vir hoje?",
  tecnico_ar_condicionado: "o ar condicionado comecou a parar de gelar, tem horario?",
  corretor_imoveis: "quero sair do aluguel e comprar um ape de 3 dormitorios na Quadra Q",
  imobiliaria: "vou falar com o pessoal aqui de casa sobre o imovel e te retorno",
  revenda_veiculos: "quero sair do meu carro antigo e pegar um SUV ate 120 mil",
  advogado: "preciso de orientacao pra sair de uma sociedade empresarial",
  escritorio_advocacia: "quero marcar uma consulta trabalhista e saber se aceita pix",
  contador: "quero sair do MEI e abrir uma ME, quanto custa a assessoria?",
  escritorio_contabilidade: "preciso remover um socio do contrato social, vcs fazem?",
  arquiteto: "quero remover uma parede da sala na reforma do apartamento",
  escritorio_arquitetura: "qual o horario de funcionamento do escritorio pra marcar reuniao?",
  corretor_seguros: "quero cotar seguro auto, vou falar com minha esposa antes",
  corretora_seguros: "se meu carro parar na estrada o guincho atende 24h?",
  educacao_cursos: "o curso tem certificado e parcela em ate 6 vezes no cartao?",
  generic_sales: "qual o horario de funcionamento e vcs aceitam pix?",
  empresa_eletrica: "preciso trocar o quadro de luz do condominio, fazem orcamento?",
  empresa_hidraulica: "a pia da cozinha entupiu, vcs atendem hoje?",
  empresa_climatizacao: "quero instalar dois splits no escritorio",
  barbeiro: "tem horario pra corte e barba amanha a tarde?",
  mecanico: "meu carro ta fazendo barulho no freio, quando posso levar?",
  psicologo: "gostaria de iniciar terapia online, como funciona?",
  clinica_psicologia: "vcs atendem adolescente? queria marcar pro meu filho",
  nutricionista: "quero fazer reeducacao alimentar, como e a consulta?",
  fotografo: "quanto custa um ensaio de gestante?",
  agencia_marketing: "quero anunciar no instagram, vcs fazem gestao de trafego?",
  empresa_software: "o sistema tem teste gratis? quero automatizar o whatsapp",
};

describe("Suíte Permanente de Regressão — Todas as 33 Profissões ConnectyHub", () => {
  it("covers all 33 registered activity presets", () => {
    expect(allPresets).toHaveLength(44);
    for (const [id] of allPresets) {
      expect(domainNaturalPhrases[id], `Missing domain test phrase for ${id}`).toBeTruthy();
    }
  });

  it("produces 0/33 false opt-outs, 0/33 false Meta opt-outs, and 0/33 false human handoffs across all 33 professions", () => {
    for (const [id] of allPresets) {
      const phrase = domainNaturalPhrases[id];
      expect([id, runtime<boolean>("isOptOutRequest", phrase)]).toEqual([id, false]);
      expect([id, isSocialOptOut(phrase)]).toEqual([id, false]);
      expect([id, isHumanHandoffRequest(phrase)]).toEqual([id, false]);
    }
  });

  it("never wipes valid operating-hours or informative Pix answers across all 33 professions", () => {
    const hoursReply = "Nosso horário de funcionamento é das 09:00 às 18:00 e aceitamos Pix e cartão.";
    for (const [id] of allPresets) {
      const afterAgenda = runtime<string>("enforceAgendaResponse", hoursReply, "qual o horário de funcionamento e aceitam pix?", {
        disabled: true,
        booked: false,
        fallback: "Agenda desativada.",
      });
      expect([id, afterAgenda]).toEqual([id, hoursReply]);
    }
    expect(hasCheckoutActionClaim("Sim, aceitamos Pix e cartão de crédito!")).toBe(false);
    expect(isCommerceBudgetStatement("chega ate 21:00? parcela em ate 6 vezes?")).toBe(false);
  });

  it("keeps all 12 individual professional presets strictly in 1st person and academia_suplementos off national shipping", () => {
    const individualPresets = allPresets.filter(([, preset]) => preset.kind === "professional");
    expect(individualPresets).toHaveLength(17);
    for (const [id, preset] of individualPresets) {
      const combined = [preset.identity, preset.tone, preset.objective, ...preset.playbook].join("\n");
      expect([id, /\b(?:corretor|advogado|dentista|médico|eletricista|profissional)\s+respons[áa]vel\b/i.test(combined)]).toEqual([id, false]);
    }
    expect(activityDefaultDestination("academia_suplementos")).toBe("appointment");
    expect(activityDeliveryProfile("academia_suplementos")).toBe("nenhum");
  });

  it("preserves emails, acronyms (U, Q, DPS, TB), S/N, Pix payloads and conditional free-shipping upsells", () => {
    expect(normalizeOutboundLanguageText("Temos no tamanho U, Quadra Q, instalar DPS, SSD de 1 TB, contato financeiro@solucao.com.br")).toBe(
      "Temos no tamanho U, Quadra Q, instalar DPS, SSD de 1 TB, contato financeiro@solucao.com.br",
    );
    expect(runtime<string>("normalizeAssistantText", "Rua das Flores, S/N — sim/não — 00020126360014BR.GOV.BCB.PIX0114")).toContain("S/N");
    expect(runtime<string>("normalizeAssistantText", "00020126360014BR.GOV.BCB.PIX0114")).toContain("BR.GOV.BCB.PIX");
    const upsell = "Dá para adicionar algo no pedido para fechar os R$ 250,00 e levar o frete por nossa conta!";
    expect(correctFreeShippingClaim(upsell, [250])).toBe(upsell);
  });
});
