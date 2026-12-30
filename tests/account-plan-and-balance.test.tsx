import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {}, push() {} }) }));
import { bytes, payableIds, paymentStatus } from "@/components/connectyhub-os/plan-billing-console";
import { PlanComparison } from "@/components/connectyhub-os/plan-comparison";
import { summarizeUsage } from "@/lib/billing/usage-overview";

describe("Plano e faturas", () => {
  it("oferece o pagamento uma vez por assinatura", () => {
    const row = (id: string, subscriptionId: string, checkoutHref: string | null) => ({ id, subscriptionId, checkoutHref }) as never;
    expect([...payableIds([row("pago", "s", null), row("novo", "s", "/x"), row("antigo", "s", "/x"), row("outro", "t", "/y")])]).toEqual(["novo", "outro"]);
  });
  it("traduz a situação de cada fatura", () => {
    expect(paymentStatus("approved").label).toBe("Pago");
    expect(paymentStatus("pending").label).toBe("Em aberto");
    expect(paymentStatus("algo_novo").label).toBe("Em análise");
  });
  it("não pede pagamento de quem está em dia e marca o plano atual", () => {
    const plan = { code: "scale", name: "Scale", price: "R$ 497", priceValue: 497, period: "/mês", description: "", tagline: "", storage: null, included: ["Item"], locked: [], cta: "" } as never;
    const html = renderToStaticMarkup(<PlanComparison plans={[plan]} currentPlanCode="scale" bill={{ subscriptionId: "s", planCode: "scale", planName: "Scale", amountBrl: 497, renewal: true, inGoodStanding: true, checkoutUrl: "/x" }} />);
    expect(html).toContain("Seu plano atual");
    expect(html).not.toContain("Finalizar pagamento");
  });
  it("mostra o tamanho dos arquivos", () => { expect(bytes(20 * 1024 ** 3)).toBe("20 GB"); expect(bytes(0)).toBe("0 B"); });
});

describe("consumo por dia", () => {
  it("preenche os dias sem uso e agrupa por tipo, no horário de Brasília", () => {
    const usage = summarizeUsage([
      { day: "2026-12-28", featureCode: "chat_completion", credits: "10.5", events: 2 },
      { day: "2026-12-28", featureCode: "voice_reply_whatsapp", credits: 4, events: 1 },
      { day: "2026-12-26", featureCode: "chat_completion", credits: 1, events: 1 },
    ], 3, new Date("2026-12-29T01:00:00Z"));
    expect(usage.days).toEqual([{ day: "2026-12-26", credits: 1 }, { day: "2026-12-27", credits: 0 }, { day: "2026-12-28", credits: 14.5 }]);
    expect(usage.today).toBe(14.5);
    expect(usage.categories.map((item) => item.category)).toEqual(["Atendimento com IA", "Áudio"]);
  });
});
