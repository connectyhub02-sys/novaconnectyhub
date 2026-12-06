import { describe, expect, it } from "vitest";
import { runtimeHarness } from "./helpers/whatsapp-runtime-harness";
import { isExplicitLeadOptOut } from "../src/lib/automations/lead-contact-message";
import { isSocialOptOut } from "../src/lib/meta/comment-automations";
import { conversationEndingAction } from "../src/lib/whatsapp/conversation-ending";
import { isHumanHandoffRequest } from "../src/lib/whatsapp/human-handoff";
import { hasCheckoutActionClaim, isCommerceBudgetStatement } from "../src/lib/whatsapp/commerce-conversation";
import { correctFreeShippingClaim } from "../src/lib/whatsapp/shipping-claims";
import { isMenuRequest } from "../src/lib/sales-catalog/menu-text";
import { normalizeWhatsappBehaviorConfig, normalizeWhatsappBehaviorSettings } from "../src/lib/whatsapp/agent-behavior";
import { normalizeOutboundLanguageText, normalizeOutboundSpeechText } from "../src/lib/whatsapp/outbound-language";
import { selectConversationReaction } from "../src/lib/whatsapp/conversation-style";

describe("Onda 1 — Agent stabilization & non-regression guardrails", () => {
  const runtime = runtimeHarness();

  describe("1.1 Opt-out, conversation ending, human handoff, bot-loop & burst safety", () => {
    it("does not trigger false opt-out on normal customer messages across professions", () => {
      const safeMessages = [
        "Pode remover a cebola da pizza?",
        "Quero tirar o tomate do hambúrguer",
        "Quero sair do aluguel e comprar um apartamento",
        "Vou sair de casa às 19h para ir cortar o cabelo",
        "Meu carro parou de pegar na rua",
        "Não precisa mandar guardanapo nem sachê",
        "Por favor não enviar com coentro",
        "Não mande áudio agora, estou em reunião",
        "A dor no dente não para de incomodar",
        "Quero sair do sedentarismo e começar a treinar",
        '[Respondendo a mensagem: "Se quiser parar de receber novidades, clique em Sair da lista"]\nQuero uma pizza grande de calabresa',
      ];

      for (const text of safeMessages) {
        expect([text, runtime<boolean>("isOptOutRequest", text)]).toEqual([text, false]);
        expect([text, isExplicitLeadOptOut(text)]).toEqual([text, false]);
        expect([text, isSocialOptOut(text)]).toEqual([text, false]);
      }
    });

    it("still honors explicit opt-out commands and the Sair da lista button", () => {
      for (const text of ["Sair da lista", "sair_da_lista", "STOP", "unsubscribe", "Descadastrar"]) {
        expect([text, isExplicitLeadOptOut(text)]).toEqual([text, true]);
      }

      for (const text of ["Sair da lista", "sair_da_lista", "Pare de me mandar mensagem", "Não quero receber mais mensagens", "Me descadastra por favor", "STOP"]) {
        expect([text, runtime<boolean>("isOptOutRequest", text)]).toEqual([text, true]);
      }

      for (const text of ["sair da lista", "descadastrar", "stop", "unsubscribe", "pare de mandar mensagem"]) {
        expect([text, isSocialOptOut(text)]).toEqual([text, true]);
      }
    });

    it("does not silence conversations after opening greetings, media bursts or agent questions", () => {
      const greetingMessages = [
        { id: "m1", direction: "outbound" as const, text_content: "Olá! Ótima semana! Como posso te ajudar hoje?" },
        { id: "m2", direction: "inbound" as const, text_content: "👍" },
      ];
      expect(conversationEndingAction(greetingMessages, "m2", "👍")).toBe("continue");

      const pixReceiptBurst = [
        { id: "m1", direction: "outbound" as const, text_content: "Fico no aguardo do comprovante do Pix para liberar seu pedido!" },
        { id: "m2", direction: "inbound" as const, message_type: "image", text_content: "ok" },
        { id: "m3", direction: "inbound" as const, message_type: "text", text_content: "👍" },
      ];
      expect(conversationEndingAction(pixReceiptBurst, "m3", "👍")).toBe("continue");

      const agentAskedQuestionAfterFarewell = [
        { id: "m1", direction: "outbound" as const, text_content: "Tudo certo! Qualquer coisa é só chamar." },
        { id: "m2", direction: "outbound" as const, text_content: "Aliás, quer que eu já deixe separado o refrigerante 2L também?" },
        { id: "m3", direction: "inbound" as const, text_content: "sim" },
      ];
      expect(conversationEndingAction(agentAskedQuestionAfterFarewell, "m3", "sim")).toBe("continue");

      const genuineFarewell = [
        { id: "m1", direction: "outbound" as const, text_content: "Pedido confirmado! Bom descanso e qualquer coisa é só chamar." },
        { id: "m2", direction: "inbound" as const, text_content: "👍" },
      ];
      expect(conversationEndingAction(genuineFarewell, "m2", "👍")).toBe("silence");
    });

    it("does not trigger false human handoff on non-handoff mentions of ligação or equipe", () => {
      for (const text of [
        "Não posso atender ligação agora, pode mandar por aqui?",
        "Preciso fazer uma ligação elétrica trifásica no galpão",
        "Vou falar com o pessoal aqui de casa antes de fechar",
        "Quero automatizar o trabalho de um vendedor na minha empresa",
        "Minha equipe comercial tem 5 pessoas",
      ]) {
        expect([text, isHumanHandoffRequest(text)]).toEqual([text, false]);
      }

      for (const text of [
        "Quero falar com um atendente humano",
        "Pode me passar pro gerente?",
        "Quero falar com uma pessoa de verdade",
        "Pode me ligar por favor?",
      ]) {
        expect([text, isHumanHandoffRequest(text)]).toEqual([text, true]);
      }
    });

    it("does not falsely classify normal lead messages mentioning bot or não entendi as a bot loop", () => {
      const normalMessages = [
        { direction: "outbound", text_content: "Oi! Tudo bem? Como posso te ajudar?" },
        { direction: "inbound", text_content: "Vocês vendem bot de atendimento para WhatsApp?" },
        { direction: "outbound", text_content: "Sim, temos solução completa!" },
        { direction: "inbound", text_content: "Não entendi o valor do frete, pode repetir?" },
      ];
      expect(runtime<boolean>("isBotLoopRisk", normalMessages)).toBe(false);

      const botLoopMessages = [
        { direction: "outbound", text_content: "Oi!" },
        { direction: "inbound", text_content: "Digite 1 para vendas ou 2 para suporte. Menu principal: atendimento automático" },
        { direction: "outbound", text_content: "Como posso ajudar?" },
        { direction: "inbound", text_content: "Digite 1 para vendas ou 2 para suporte. Menu principal: atendimento automático" },
        { direction: "outbound", text_content: "Pode me dizer o que precisa?" },
        { direction: "inbound", text_content: "Digite 1 para vendas ou 2 para suporte. Menu principal: atendimento automático" },
      ];
      expect(runtime<boolean>("isBotLoopRisk", botLoopMessages)).toBe(true);
    });
  });

  describe("1.2 Post-AI guards & configurable AI disclosure", () => {
    it("respects configurable aiDisclosureMode without forcing identityGuard to true", () => {
      const cloneDefault = normalizeWhatsappBehaviorConfig({ agentEnabled: true });
      expect(cloneDefault.aiDisclosureMode).toBe("clone_persona");
      expect(cloneDefault.identityGuard).toBe(true);

      const disclose = normalizeWhatsappBehaviorConfig({ agentEnabled: true, aiDisclosureMode: "disclose_when_asked" });
      expect(disclose.aiDisclosureMode).toBe("disclose_when_asked");
      expect(disclose.identityGuard).toBe(false);

      const legacyFalse = normalizeWhatsappBehaviorSettings({ agentEnabled: true, identityGuard: false });
      expect(legacyFalse.aiDisclosureMode).toBe("disclose_when_asked");
      expect(legacyFalse.identityGuard).toBe(false);

      const reply = "Sou o assistente de IA da Clínica Sorriso, pode mandar sua dúvida que eu te ajudo!";
      expect(runtime<string>("enforceIdentityGuard", reply, disclose)).toBe(reply);
      expect(runtime<string>("enforceIdentityGuard", reply, cloneDefault)).not.toBe(reply);
    });

    it("preserves budget recognition while rejecting times, installments and payment-on-delivery", () => {
      expect(isCommerceBudgetStatement("Até 850000")).toBe(true);
      expect(isCommerceBudgetStatement("Orçamento até R$ 3.500")).toBe(true);
      expect(isCommerceBudgetStatement("Pode entregar até 21:00?")).toBe(false);
      expect(isCommerceBudgetStatement("Parcela em até 6 vezes?")).toBe(false);
      expect(isCommerceBudgetStatement("Posso pagar na entrega?")).toBe(false);
    });

    it("does not treat informational payment acceptance or negated free shipping as false claims", () => {
      expect(hasCheckoutActionClaim("Aceitamos Pix, cartão de crédito e débito na entrega.")).toBe(false);
      expect(hasCheckoutActionClaim("Não aceitamos boleto nem cheque, mas aceitamos Pix.")).toBe(false);
      expect(hasCheckoutActionClaim("Enviei o link de pagamento no botão abaixo.")).toBe(true);

      const negatedShipping = "Infelizmente não temos frete grátis para esse CEP, a taxa fica R$ 12,00.";
      expect(correctFreeShippingClaim(negatedShipping, [])).toBe(negatedShipping);

      const conditionalUpsell = "Sobre o frete, o frete grátis via PAC entra em compras acima de R$ 250,00. Quer dar uma olhada em mais alguma peça para atingir o valor do frete grátis?";
      expect(correctFreeShippingClaim(conditionalUpsell, [250])).toBe(conditionalUpsell);
    });

    it("does not hijack orders, payment questions or allergen questions with menu or location shortcuts", () => {
      expect(isMenuRequest("Quero 1 pizza calabresa grande e 1 coca 2L")).toBe(false);
      expect(isMenuRequest("O cardápio de vocês aceita Pix ou vale-refeição?")).toBe(false);
      expect(isMenuRequest("No cardápio tem alguma opção sem glúten ou alergia a lactose?")).toBe(false);
      expect(isMenuRequest("Me manda o cardápio completo")).toBe(true);

      expect(runtime<boolean>("isBusinessLocationRequest", "Quero 1 pizza calabresa grande para retirar na loja")).toBe(false);
      expect(runtime<boolean>("isBusinessLocationRequest", "Qual o endereço da loja de vocês?")).toBe(true);
    });

    it("does not wipe operating hours or car spare-key mentions in agenda guard", () => {
      const hoursReply = "Nosso horário é das 18:00 às 23:00, então chega bem antes das 21:00 sim!";
      expect(
        runtime<string>("enforceAgendaResponse", hoursReply, "Qual o horário de funcionamento?", {
          disabled: true,
          booked: false,
          fallback: "Agenda indisponível.",
        }),
      ).toBe(hoursReply);

      const spareKeyReply = "O veículo acompanha manual e chave reserva original.";
      expect(
        runtime<string>("enforceAgendaResponse", spareKeyReply, "O carro tem chave reserva?", {
          disabled: true,
          booked: false,
          fallback: "Agenda indisponível.",
        }),
      ).toBe(spareKeyReply);
    });
  });

  describe("1.3 Text/email/Pix integrity, bubbles, reactions, stickers and cohesive audio", () => {
    it("protects emails, Pix EMV, URLs, acronyms (AI, DPS, TB, U, Q) and slash words while expanding real slang", () => {
      const normalized = runtime<string>(
        "normalizeAssistantText",
        "Você escolheu sim/não para o modelo S/N? Nosso SSD 2 TB com proteção DPS e recurso AI está em tamanho U no Bloco Q. Contato: suporte@ai-tech.com.br e link https://loja.com/novidades",
      );
      expect(normalized).toContain("sim/não");
      expect(normalized).toContain("S/N");
      expect(normalized).toContain("2 TB");
      expect(normalized).toContain("DPS");
      expect(normalized).toContain("AI");
      expect(normalized).toContain("tamanho U");
      expect(normalized).toContain("Bloco Q");
      expect(normalized).toContain("suporte@ai-tech.com.br");
      expect(normalized).toContain("https://loja.com/novidades");

      const pixPayload = "00020126580014BR.GOV.BCB.PIX0136123e4567-e89b-12d3-a456-4266141740005204000053039865802BR5913LOJA TESTE6009SAO PAULO62070503***6304ABCD";
      const pixReply = runtime<string>("normalizeAssistantText", `Segue seu Pix:\n${pixPayload}`);
      expect(pixReply).toContain(pixPayload);

      // Existing Portuguese slang expansion still works
      expect(normalizeOutboundLanguageText("VC quer q eu mande pra vc dps?")).toBe("você quer que eu mande para você depois?");
    });

    it("does not delete valid whole-real prices or option letters in repairIncompleteAssistantEnding", () => {
      const priceText = "Resumo do pedido:\n1x Pizza Calabresa Grande - R$ 58\nTotal: R$ 58";
      expect(runtime<string>("repairIncompleteAssistantEnding", priceText)).toBe(priceText);

      const danglingPrice = "Resumo do pedido:\n1x Pizza Calabresa Grande - R$";
      expect(runtime<string>("repairIncompleteAssistantEnding", danglingPrice)).toBe("Resumo do pedido:.");

      expect(runtime<string>("repairIncompleteAssistantEnding", "Você prefere a opção A")).toBe("Você prefere a opção A");
      expect(runtime<string>("repairIncompleteAssistantEnding", "Entrega no Bloco A")).toBe("Entrega no Bloco A");
      expect(runtime<string>("repairIncompleteAssistantEnding", "Rico em Vitamina E")).toBe("Rico em Vitamina E");
      expect(runtime<string>("repairIncompleteAssistantEnding", "Tipo sanguíneo O")).toBe("Tipo sanguíneo O");
    });

    it("does not split abbreviations like Dr. or slice long URLs/Pix tokens in splitMessage", () => {
      const longParagraph = `O atendimento com o Dr. Carlos na Av. Paulista acontece em etapas claras. ${"Explicamos cada detalhe com calma para você ter segurança total na decisão. ".repeat(6)}`;
      const chunks = runtime<string[]>("splitMessage", longParagraph);
      expect(chunks.some((c) => c.trim() === "Dr." || c.trim().endsWith("Dr."))).toBe(false);
      expect(chunks.some((c) => c.trim() === "Av." || c.trim().endsWith("Av."))).toBe(false);

      const longUrl = `https://www.connectyhub.com.br/checkout/${"a".repeat(450)}`;
      const urlChunks = runtime<string[]>("splitMessage", `Segue o link:\n${longUrl}`);
      expect(urlChunks.some((c) => c.includes(longUrl))).toBe(true);
    });

    it("consolidates short paragraphs into a single cohesive voice note and keeps RS state code in TTS", () => {
      const behavior = normalizeWhatsappBehaviorConfig({ agentEnabled: true, responseMode: "mirror", audioVoiceId: "gemini:kore" });
      const multiParagraph = "Opa, tudo certo?\n\nA pizza calabresa grande sai R$ 58,00.\n\nQuer que eu já coloque no pedido pra você?";
      const audioChunks = runtime<string[]>("resolveAudioOutboundChunks", multiParagraph, behavior);
      expect(audioChunks).toHaveLength(1);
      expect(audioChunks[0]).toContain("Opa, tudo certo?");
      expect(audioChunks[0]).toContain("R$ 58,00");

      expect(runtime<boolean>("hasConfiguredAudioVoice", normalizeWhatsappBehaviorConfig({ agentEnabled: true, responseMode: "mirror" }))).toBe(false);
      expect(runtime<boolean>("hasConfiguredAudioVoice", behavior)).toBe(true);

      const ttsText = runtime<string>("sanitizeTextForTts", "**Entrega confirmada** para Porto Alegre, RS! 😊 kkkk rs");
      expect(ttsText).toContain("Porto Alegre, RS!");
      expect(ttsText).not.toContain("**");
      expect(ttsText).not.toContain("😊");
      expect(ttsText).not.toContain("kkkk");
      expect(normalizeOutboundSpeechText("Entrega em Porto Alegre, RS por R$ 45,00")).toContain("RS");
    });

    it("blocks celebratory reactions and stickers on complaints, cancellations or refunds, without false-blocking dormitórios", () => {
      expect(selectConversationReaction("Péssimo atendimento, quero cancelar e pedir reembolso, combinado?", "warm")).toBeNull();
      expect(selectConversationReaction("Obrigado por nada, vou pedir estorno pelo atraso", "balanced")).toBeNull();
      expect(selectConversationReaction("Perfeito! Apartamento de 3 dormitórios, combinado!", "balanced")).toBe("👍");

      expect(runtime<string | null>("pickContextualStickerUrl", "Pronto, fiz o cancelamento e o estorno do seu pedido.")).toBeNull();
      expect(runtime<string | null>("pickContextualStickerUrl", "Sinto muito pelo transtorno, vou verificar agora.")).toBeNull();
      expect(runtime<string | null>("pickContextualStickerUrl", "Combinado! Já deixei separado pra você.")).not.toBeNull();
    });
  });
});
