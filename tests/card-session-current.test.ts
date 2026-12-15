import { describe, expect, it } from "vitest";
import { cardSessionReplacedByPix } from "@/lib/sales-catalog/card-session-current";

const clientWith = (latest: unknown) => {
  const q: Record<string, unknown> = {};
  for (const m of ["from", "select", "eq"]) q[m] = () => q;
  q.maybeSingle = async () => ({ data: latest, error: null });
  return q as never;
};
const session = { id: "card", organization_id: "org", order_id: "order" };

describe("link do cartão depois da troca para Pix", () => {
  it("bloqueia o cartão quando há Pix aberto para o mesmo pedido", async () => {
    expect(await cardSessionReplacedByPix(clientWith({ method: "pix", status: "pending" }), session, { latest_payment_session_id: "pix" })).toMatch(/Pix/);
  });
  it("libera o cartão quando ele é a cobrança atual, quando a última é outro cartão ou quando o Pix expirou", async () => {
    expect(await cardSessionReplacedByPix(clientWith(null), session, { latest_payment_session_id: "card" })).toBeNull();
    expect(await cardSessionReplacedByPix(clientWith({ method: "card", status: "created" }), session, { latest_payment_session_id: "card2" })).toBeNull();
    expect(await cardSessionReplacedByPix(clientWith({ method: "pix", status: "expired" }), session, { latest_payment_session_id: "pix" })).toBeNull();
    expect(await cardSessionReplacedByPix(clientWith(null), session, {})).toBeNull();
  });
});
