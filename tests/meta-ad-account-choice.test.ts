import { describe, expect, it } from "vitest";
import { adAccountProblem, chooseAdAccount } from "@/lib/meta/ad-account-choice";

const usd = { id: "act_447", status: 1, currency: "USD" };
const brl = { id: "act_174", status: 1, currency: "BRL" };
const client = { id: "act_133", status: 1, currency: "BRL" };
const blocked = { id: "act_9", status: 2, currency: "BRL" };

describe("conta que cria campanhas na reconexão", () => {
  it("mantém a conta escolhida enquanto ela funciona", () => {
    expect(chooseAdAccount([brl, client], "act_174", ["act_174", "act_133"])).toMatchObject({ id: "act_174", switched: false });
  });
  it("troca a conta em dólar pela única conta nova em reais que a pessoa marcou", () => {
    const choice = chooseAdAccount([usd, client, brl], "act_447", ["act_447", "act_133"]);
    expect(choice).toMatchObject({ id: "act_174", switched: true, reason: "new_authorized" });
    expect(choice.problem).toContain("USD");
  });
  it("nunca troca para conta de cliente que já estava autorizada", () => {
    expect(chooseAdAccount([usd, client], "act_447", ["act_447", "act_133"])).toMatchObject({ id: "act_447", switched: false, problem: expect.stringContaining("USD") });
  });
  it("com duas contas novas em reais, não escolhe sozinho", () => {
    expect(chooseAdAccount([usd, client, brl], "act_447", ["act_447"]).switched).toBe(false);
  });
  it("sem autorização anterior conhecida, não troca", () => {
    expect(chooseAdAccount([usd, brl], "act_447").switched).toBe(false);
  });
  it("seleção revogada nunca vira outra conta", () => {
    expect(chooseAdAccount([brl], "act_447", ["act_447"])).toMatchObject({ id: "", switched: false, reason: "revoked" });
  });
  it("primeira conexão usa a primeira conta ativa; aceita ids sem act_", () => {
    expect(chooseAdAccount([blocked, { id: "174", status: "1", currency: "BRL" }]).id).toBe("act_174");
    expect(adAccountProblem(blocked)).toContain("bloqueada");
  });
});
