import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  normalizeLeadQualificationAnalysis,
  normalizeLeadQualificationConfig,
  qualificationOptions,
  type LeadQualificationConfig,
} from "../src/lib/leads/qualification";
import { runtimeHarness } from "./helpers/whatsapp-runtime-harness";
import { serverModuleHarness } from "./helpers/server-module-harness";

const runtime = runtimeHarness();

describe("Onda 4 — Direct/Messenger Parity, Qualificação, Arquivo do Lead e Eliane", () => {
  describe("4.1 Instagram Direct & Facebook Messenger (R-34)", () => {
    it("injects profession profile, aiDisclosureMode, knowledge, catalog, media hints, bubbles and handoff detection", () => {
      const socialGenSource = readFileSync("src/lib/meta/social-agent-generation.ts", "utf8");
      const inboxReplySource = readFileSync("src/lib/meta/inbox-reply.ts", "utf8");

      expect(socialGenSource).toContain("buildActivityProfileInstruction");
      expect(socialGenSource).toContain("aiDisclosureMode");
      expect(socialGenSource).toContain("social_pending");
      expect(socialGenSource).not.toContain("isHumanHandoffRequest");
      expect(socialGenSource).toContain("BASE DE CONHECIMENTO DA EMPRESA");
      expect(socialGenSource).toContain("CATÁLOGO ATIVO DA EMPRESA");
      expect(socialGenSource).toContain("social_reply_bubbles");
      expect(socialGenSource).toContain("mídia recebida:");
      expect(socialGenSource).not.toContain("whatsapp_opt_out === true");
      expect(inboxReplySource).not.toContain("whatsapp_opt_out === true");
      expect(inboxReplySource).toContain("social_opt_out === true");
    });
  });

  describe("4.2 Qualificação & Arquivo do Lead (R-46)", () => {
    it("matches evidence regardless of accents and punctuation", () => {
      const config: LeadQualificationConfig = normalizeLeadQualificationConfig({
        enabled: true,
        configuredAt: "2026-12-06T00:00:00Z",
        questions: [
          {
            id: "city",
            label: "Cidade",
            question: "Qual sua cidade?",
            crmField: "city",
            weight: 50,
            required: true,
            options: qualificationOptions([["São Paulo", 50], ["Outra", 10]]),
          },
        ],
      });
      const analysis = normalizeLeadQualificationAnalysis(
        { answers: [{ questionId: "city", optionId: "option_1", answer: "São Paulo" }] },
        config,
        ["moro em sao paulo!"],
      );
      expect(analysis.answers).toHaveLength(1);
      expect(analysis.score).toBe(100);
    });

    it("preserves legacy custom questions saved without configuredAt", () => {
      const legacyCustom = {
        enabled: true,
        productName: "",
        commercialObjective: "Entender a dor do lead, qualificar potencial de compra e conduzir para o proximo passo comercial.",
        questions: [
          {
            id: "custom_case_type",
            label: "Tipo de processo",
            question: "Qual área jurídica você precisa?",
            crmField: "case_type",
            weight: 30,
            required: true,
          },
        ],
      };
      const normalized = normalizeLeadQualificationConfig(legacyCustom, { persisted: true });
      expect(normalized.questions.map((q) => q.id)).toEqual(["custom_case_type"]);
    });

    it("includes storefront journey in lead-journey route and removes hardcoded fitness regex in agent-runtime", () => {
      const journeyRouteSource = readFileSync("src/app/api/dashboard/lead-journey/route.ts", "utf8");
      const runtimeSource = readFileSync("src/lib/whatsapp/agent-runtime.ts", "utf8");

      expect(journeyRouteSource).toContain("storefrontJourney");
      expect(journeyRouteSource).toContain("commerce_sessions");
      expect(journeyRouteSource).toContain("commerce_agent_messages");
      expect(runtimeSource).toContain("MENSAGENS DO LEAD NA LOJA:");
      expect(runtimeSource).not.toContain("emagrecer|definir|definida|massa|competicao");
    });
  });

  describe("4.3 Eliane & Agentes Administrativos (R-47)", () => {
    it("updates Eliane manuals and ecosystem sync to reflect active modules and sync all Eliane instances", () => {
      const elianeSource = readFileSync("src/lib/whatsapp/eliane-agent.ts", "utf8");
      const syncSource = readFileSync("src/lib/whatsapp/eliane-ecosystem-sync.ts", "utf8");
      const runtimeSource = readFileSync("src/lib/whatsapp/agent-runtime.ts", "utf8");

      expect(elianeSource).not.toContain("Meta Ads, Google Ads e Organico nao aparecem mais");
      expect(elianeSource).toContain("Redes Sociais / Publicacoes");
      expect(elianeSource).toContain("Producao de Videos");
      expect(elianeSource).toContain("Modo Coexistente");
      expect(elianeSource).toContain("Asaas");
      expect(syncSource).toContain("async function findElianeAgents");
      expect(syncSource).toContain("syncedAgentIds");
      expect(runtimeSource).toContain("platform-link-clicks-live");
    });

    it("allows natural Eliane clone proof disclosure without triggering identity guard wipe", () => {
      const extras = serverModuleHarness<{ hasAllowedElianeCloneDisclosure: (text: string) => boolean }>(
        "src/lib/whatsapp/agent-runtime.ts",
        { "node:async_hooks": { AsyncLocalStorage } },
        ["hasAllowedElianeCloneDisclosure"],
      );
      expect(extras.hasAllowedElianeCloneDisclosure("Sim! Eu sou um clone digital criado na plataforma para te atender 24h.")).toBe(true);
      expect(extras.hasAllowedElianeCloneDisclosure("Sou o clone da Eliane na ConnectyHub.")).toBe(true);
      expect(extras.hasAllowedElianeCloneDisclosure("Sou um chatbot automático.")).toBe(false);
      // Verify identity guard still works cleanly
      expect(runtime("identityNote", "Tudo certo!", { aiDisclosureMode: "clone_persona", identityGuard: true })).toBeNull();
    });
  });
});
