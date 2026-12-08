import { expect, it } from "vitest";
import { accountNoticeMetadata } from "../src/lib/billing/account-notice-copy";
import { buildConsultationCreditNotice } from "../src/lib/billing/consultation-notice-copy";
const metadata = { consultation_credit_amount: 1000, consultation_balance_after: 1200, consultation_dashboard_url: "https://fixture.invalid/dashboard/consultas" };
it("describes a manual grant without claiming payment or changing the AI balance", () => {
  const text = buildConsultationCreditNotice({ eventType: "consultation_credits_granted", amountBrl: 0, metadata }, "Cliente");
  expect(text).toContain("equipe ConnectyHub adicionou 1.000 Créditos de Consulta");
  expect(text).toContain("1.200 créditos"); expect(text).toContain("separados dos créditos de IA"); expect(text).not.toContain("pagamento");
});
it.each(["one_time", "recurring"])("classifies consultation purchases independently of AI credits: %s", billing_cycle => {
  const m = accountNoticeMetadata({ purchase_kind: "product", commercial_terms: { intelligence_service: true, intelligence_credits: 2900, included_credits: 0, billing_cycle }, checkout_url: "/checkout/example" }, {}, "https://fixture.invalid");
  expect(m).toMatchObject({ consultation_credits: true, consultation_credit_amount: 2900, consultation_dashboard_url: "https://fixture.invalid/dashboard/consultas", checkout_public_url: "https://fixture.invalid/checkout/example" });
  expect(m.credit_topup).toBeUndefined();
});
it.each(["payment_pending", "payment_rejected", "payment_refunded", "payment_canceled"])("does not announce a credit release for %s", eventType => {
  const text = buildConsultationCreditNotice({ eventType, amountBrl: 29, metadata }, "Cliente");
  expect(text).not.toContain("foram adicionados"); expect(text).not.toContain("1.200");
});
