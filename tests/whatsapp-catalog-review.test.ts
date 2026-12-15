import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { readWhatsappCatalogReview } from "@/lib/sales-catalog/whatsapp-sync";

describe("revisão do catálogo no WhatsApp", () => {
  it("lê o status e trata produto sancionado como recusado", () => {
    expect(readWhatsappCatalogReview({ status_info: { status: "approved", can_appeal: false } })).toEqual({ status: "APPROVED", canAppeal: false });
    expect(readWhatsappCatalogReview({ is_sanctioned: true, status_info: { status: "APPROVED" } })?.status).toBe("REJECTED");
    expect(readWhatsappCatalogReview({ StatusInfo: { Status: "REJECTED", CanAppeal: true } })).toEqual({ status: "REJECTED", canAppeal: true });
    expect(readWhatsappCatalogReview({ name: "x" })).toBeNull();
  });
});
