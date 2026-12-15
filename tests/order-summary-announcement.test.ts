import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { isOnlySummaryAnnouncement } from "@/lib/whatsapp/agent-runtime";

describe("anúncio do resumo", () => {
  it("descarta só a linha que anuncia o resumo oficial", () => {
    expect(isOnlySummaryAnnouncement("Confira o resumo do seu pedido abaixo:")).toBe(true);
    expect(isOnlySummaryAnnouncement("Segue o resumo do pedido:")).toBe(true);
    expect(isOnlySummaryAnnouncement("Aqui está o resumo do seu pedido 👇")).toBe(true);
    expect(isOnlySummaryAnnouncement("Perfeito, Magno! Seu pedido foi fechado com sucesso. O link seguro para pagamento no cartão de crédito está chegando logo abaixo.")).toBe(false);
    expect(isOnlySummaryAnnouncement("Quer adicionar um refrigerante ao pedido?")).toBe(false);
    expect(isOnlySummaryAnnouncement("Anotei a Coca 2L.\nConfira o resumo abaixo:")).toBe(false);
  });
});
