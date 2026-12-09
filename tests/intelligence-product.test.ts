import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  validateCep,
  validateCnpj,
  validateCpf,
  validateEmail,
  validatePhone,
} from "@/lib/intelligence/validators";
import {
  calculateIntelligenceQuote,
  getIntelligenceService,
  getHistoricalIntelligenceService,
} from "@/lib/intelligence/catalog";
import { executeIntelligenceQuery } from "@/lib/intelligence/gateway";
import { parseCsvPreview, sanitizeCsvCell } from "@/lib/intelligence/batches";
import { isIntelligenceServicePath } from "@/lib/billing/intelligence-service-paths";
import { runAgentVerificationOnce } from "@/lib/intelligence/agent-verifications";

describe("ConnectyHub Intelligence", () => {
  it("validates CPF, numeric/alphanumeric CNPJ, email, CEP and phone locally", () => {
    expect(validateCpf("52998224725").valid).toBe(true);
    expect(validateCpf("11111111111").valid).toBe(false);

    expect(validateCnpj("11222333000181").valid).toBe(true);
    expect(validateCnpj("11222333000182").valid).toBe(false);

    expect(validateEmail("Teste@ConnectyHub.com.br").normalized).toBe("teste@connectyhub.com.br");
    expect(validateCep("01310-100").normalized).toBe("01310100");
    expect(validatePhone("(11) 99999-8888").normalized).toBe("+5511999998888");
    expect(validatePhone("(55) 99999-8888").normalized).toBe("+5555999998888");
  });

  it("calculates quotes with decimal precision and discounts", () => {
    const person = getHistoricalIntelligenceService("br.person.lookup")!;
    const q5 = calculateIntelligenceQuote(person, 1, 5);
    expect(q5.unitCredits).toBe(27.55);
    expect(q5.totalBrl).toBe(0.2755);

    const local = getIntelligenceService("local.cpf.validate")!;
    const qLocal = calculateIntelligenceQuote(local, 10, 10);
    expect(qLocal.discountPercentApplied).toBe(0);
    expect(qLocal.totalCredits).toBe(20);
  });

  it("executes sandbox queries without charging credits", async () => {
    const res = await executeIntelligenceQuery(
      {
        walletOrganizationId: "org-1",
        executorOrganizationId: "org-1",
        serviceCode: "br.company.lookup",
        channel: "panel",
        input: { cnpj: "11222333000181" },
        sandbox: true,
      },
      {} as never,
    );
    expect(res.sandbox).toBe(true);
    expect(res.creditsCharged).toBe(0);
    expect(res.status).toBe("completed");
  });

  it("protects CSV cells against formula injection", () => {
    expect(sanitizeCsvCell("=CMD('calc')")).toBe("'=CMD('calc')");
    const preview = parseCsvPreview("nome,cpf\nAna,52998224725");
    expect(preview.totalRows).toBe(1);
    expect(preview.rows[0].nome).toBe("Ana");
  });

  it("matches intelligence service paths for isolated product access", () => {
    expect(isIntelligenceServicePath("/dashboard/consultas")).toBe(true);
    expect(isIntelligenceServicePath("/api/dashboard/intelligence")).toBe(true);
    expect(isIntelligenceServicePath("/dashboard/agentes")).toBe(false);
  });

  it("skips agent verification when disabled", async () => {
    const out = await runAgentVerificationOnce(
      {
        walletOrganizationId: "org-1",
        executorOrganizationId: "org-1",
        agentId: "agent-1",
        leadId: "lead-1",
        rule: {
          serviceCode: "local.cpf.validate",
          enabled: false,
          requiredFields: ["cpf"],
          triggerMoment: "on_collect",
          purpose: "qualificacao",
          requireAuthorization: false,
          maxCreditsPerLead: 10,
          maxCreditsPerDay: 100,
          validityHours: 24,
        },
        input: { cpf: "52998224725" },
      },
      {} as never,
    );
    expect(out.executed).toBe(false);
    expect(out.pausedReason).toBe("disabled");
  });
});
