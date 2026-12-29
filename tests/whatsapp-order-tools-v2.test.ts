import { describe, expect, it } from "vitest";
import { scenario, type Outbound, type Row } from "./helpers/order-revision-scenario";

type ToolResult = Row & { ok: boolean; motivo?: string; codigo_proposta?: string; resumo?: string; total?: string };
type Deferred = () => Promise<Outbound>;

const calabresa = { sizeId: "grande", flavors: [{ flavorId: "calabresa", portions: 8 }], options: [], note: "" };
const pizzaPolicy = { enabled: true, pricing: "highest", localOnly: false,
  sizes: [{ id: "grande", name: "Grande", active: true, price: "", maxFlavors: 2, portions: 8 }],
  flavors: [{ id: "calabresa", name: "Calabresa", active: true, prices: { grande: "60,00" }, incompatibleWith: [] },
    { id: "atum", name: "Atum", active: true, prices: { grande: "65,00" }, incompatibleWith: [] }], groups: [] };

/** An open pizza order (payment already sent) on an instance with order_tools_v2. */
function pizzaOrder(v2 = true) {
  const s = scenario();
  s.ctx.instance.metadata = v2 ? { order_tools_v2: true } : { order_tools_v2: false };
  (s.ctx.salesCatalog[0] as Row).foodComposition = pizzaPolicy;
  const line = s.ctx.salesCatalogOrders[0].items[0] as Row;
  Object.assign(line, { foodSummary: "Pizza Grande · Calabresa", foodSelection: structuredClone(calabresa) });
  s.metadata({ checkout_runtime_state: { conversation_id: "conversation", instance_id: "instance", order_id: "order", stage: "payment_sent" } });
  const deferred: Deferred[] = [];
  let latest = s.message("inbound", "oi");
  const say = (text: string) => {
    latest = s.message("inbound", text);
    s.ctx.messages.push(latest);
    s.db.tables.conversation_messages = [...s.ctx.messages];
    s.ctx.run.id = `run-${latest.id}`;
    deferred.length = 0;
    (deferred as Deferred[] & { paymentQueued?: boolean }).paymentQueued = false;
  };
  const scope = () => s.call<{ kind: string; order?: { id: string } } | null>("resolveOrderToolScope", s.ctx);
  const tool = (name: string, args: Row = {}) => s.call<Promise<ToolResult>>("executeOrderTool", {
    client: s.db.client, context: s.ctx, scope: scope(), latestInbound: latest, token: "fake", phone: "5500000000000", deferred, name, args });
  const flush = async () => { const sent: Outbound[] = []; for (const action of deferred.splice(0)) sent.push(await action()); return sent; };
  return { ...s, say, scope, tool, flush, deferred };
}

const payment = (method: "pix" | "card" | "boleto", extra: Row = {}) => ({ orderId: "order", amount: "80,00", provider: "asaas", providerLabel: "Asaas",
  checkoutUrl: method === "boleto" ? "https://bank.example/boleto/123" : "https://loja.example/checkout/s1", trackingUrl: null,
  pixQrCode: method === "pix" ? "TEST-PIX-NOT-PAYABLE" : null, pixTicketUrl: null, preferredMethod: method, ...extra });

describe("order_tools_v2 scope", () => {
  it("keeps pizza orders off the tools without the flag and opens them with it", () => {
    expect(pizzaOrder(false).scope()).toBeNull();
    expect(pizzaOrder(true).scope()?.order?.id).toBe("order");
  });

  it("keeps attending when a pizza line has no stored composition, but refuses to rebuild that order", async () => {
    const t = pizzaOrder();
    (t.ctx.salesCatalogOrders[0].items[0] as Row).foodSelection = null;
    expect(t.scope()).toMatchObject({ kind: "order" });
    expect(await t.tool("propor_alteracao", { itens: [] })).toMatchObject({ ok: false, motivo: expect.stringContaining("itens personalizados") });
  });
});

describe("editing a pizza order with order_tools_v2", () => {
  it("shows the composition and creation time in ver_pedido", async () => {
    const t = pizzaOrder();
    const result = await t.tool("ver_pedido") as unknown as Row & { pedido: Row & { itens: Row[] } };
    expect(result.pedido.itens[0]).toMatchObject({ montagem_atual: "Pizza Grande · Calabresa", montagem: { tamanho_id: "grande", sabores: [{ sabor_id: "calabresa", fracoes: 8 }] } });
    expect(result.pedido).toHaveProperty("criado_em");
  });

  it("adds a drink and keeps the pizza composition", async () => {
    const t = pizzaOrder();
    t.say("coloca uma limonada");
    const proposal = await t.tool("propor_alteracao", { itens: [{ produto_id: "pizza", quantidade: 1 }, { produto_id: "lemonade", quantidade: 1 }] });
    expect(proposal).toMatchObject({ ok: true, total: "80,00" });
    expect(proposal.resumo).toContain("Calabresa");
    expect(proposal.resumo).toContain("Limonada");
    expect(t.draft()?.items[0]).toMatchObject({ id: "pizza", quantity: 1, food_units: [calabresa] });
  });

  it("changes the flavor with a new composition and reprices", async () => {
    const t = pizzaOrder();
    t.say("troca pra atum");
    const proposal = await t.tool("propor_alteracao", { itens: [{ produto_id: "pizza", quantidade: 1,
      montagem: [{ tamanho_id: "grande", sabores: [{ sabor_id: "atum", fracoes: 8 }] }] }] });
    expect(proposal).toMatchObject({ ok: true, total: "75,00" });
    expect(proposal.resumo).toContain("Atum");
  });

  it("refuses the same composition as unchanged and an invalid one with the reason", async () => {
    const t = pizzaOrder();
    t.say("deixa assim");
    expect(await t.tool("propor_alteracao", { itens: [{ produto_id: "pizza", quantidade: 1 }] })).toMatchObject({ ok: false });
    const invalid = await t.tool("propor_alteracao", { itens: [{ produto_id: "pizza", quantidade: 1,
      montagem: [{ tamanho_id: "gigante", sabores: [{ sabor_id: "atum", fracoes: 8 }] }] }] });
    expect(invalid.ok).toBe(false);
    expect(invalid.motivo).toContain("Pizza de queijo");
  });

  it("asks for every unit's composition when the pizza quantity changes", async () => {
    const t = pizzaOrder();
    t.say("quero duas");
    const result = await t.tool("propor_alteracao", { itens: [{ produto_id: "pizza", quantidade: 2 }] });
    expect(result).toMatchObject({ ok: false });
    expect(result.motivo).toContain("montagem de cada unidade");
  });

  it("builds a new order next to the open one with the cart tools", async () => {
    const t = pizzaOrder();
    t.say("quero pedir uma limonada separada");
    const result = await t.tool("montar_pedido", { itens: [{ produto_id: "lemonade", quantidade: 1 }], forma_pagamento: "pix" });
    expect(result).toMatchObject({ ok: true, forma_pagamento: "pix" });
    expect(result.resumo).toContain("Limonada");
    expect(result.resumo).not.toContain("Calabresa");
  });

  it("never charges the old order while a new order summary awaits the customer", async () => {
    const t = pizzaOrder();
    t.metadata({ checkout_tool_cart: { organization_id: "store", conversation_id: "conversation", instance_id: "instance",
      items: [{ id: "lemonade", quantity: 1, mention_text: "Limonada" }], preferred_method: "pix", fingerprint: "abcdef0123456789",
      preview_text: "Antes de fechar...", total: "20,00", source_message_id: "older", ready: true } });
    t.say("manda o pix");
    const result = await t.tool("enviar_pagamento");
    expect(result).toMatchObject({ ok: false });
    expect(result.motivo).toContain("pedido NOVO");
    expect(t.createPayment).not.toHaveBeenCalled();
  });

  it("declares montagem and the cart tools to the model only with the flag", async () => {
    for (const v2 of [true, false]) {
      const t = pizzaOrder(v2);
      if (!v2) t.ctx.salesCatalogOrders[0].items[0] = { ...t.ctx.salesCatalogOrders[0].items[0], foodSummary: undefined, foodSelection: undefined } as never;
      t.say("oi");
      t.modelReplies.push({ candidates: [{ finishReason: "STOP", content: { role: "model", parts: [{ text: "Oi! Seu pedido está guardado." }] } }] });
      await t.call("runOrderToolTurn", {
        systemInstruction: "Você é o agente de teste.", credentials: { apiKey: "not-real", model: "gemini-test" }, agent: { id: "agent", name: "Agente", model_id: "gemini-test" },
        behavior: { proactiveFollowUp: false }, messages: t.ctx.messages, userText: "oi",
        client: t.db.client, context: t.ctx, scope: t.scope(), token: "fake", phone: "5500000000000", latestInbound: t.ctx.messages.at(-1) });
      const request = t.modelRequests[0];
      const tools = (request.tools as Array<{ functionDeclarations: Array<{ name: string; parameters: { properties: Row } }> }>)[0].functionDeclarations;
      const names = tools.map(tool => tool.name);
      const propose = tools.find(tool => tool.name === "propor_alteracao")!;
      const lineProps = (propose.parameters.properties.itens as { items: { properties: Row } }).items.properties;
      const system = JSON.stringify(request.systemInstruction);
      if (v2) {
        expect(names).toEqual(expect.arrayContaining(["montar_pedido", "fechar_pedido", "ver_carrinho"]));
        expect(lineProps).toHaveProperty("montagem");
        expect(system).toContain("PEDIDO EM ABERTO E PEDIDO NOVO");
      } else {
        expect(names).not.toContain("montar_pedido");
        expect(lineProps).not.toHaveProperty("montagem");
        expect(system).not.toContain("PEDIDO EM ABERTO E PEDIDO NOVO");
      }
    }
  });
});

describe("payment message after the agent's reply", () => {
  const deliver = (t: ReturnType<typeof pizzaOrder>, data: Row) => t.call<Promise<Outbound>>("sendSalesCatalogPaymentLink", {
    client: t.db.client, context: t.ctx, token: "fake", phone: "5500000000000", payment: data });

  it("opens the boleto itself instead of routing it as a missing Pix", async () => {
    const t = pizzaOrder();
    const sent = await deliver(t, payment("boleto"));
    const menu = t.requests.find(request => request.url.endsWith("/send/menu"));
    expect(JSON.stringify(menu?.body)).toContain("Abrir boleto|https://bank.example/boleto/123");
    expect(sent.text).toContain("boleto");
  });

  it("states only method and amount for card and Pix when the agent already replied", async () => {
    const t = pizzaOrder();
    expect((await deliver(t, payment("card", { afterAgentReply: true }))).text.replace(/\s/g, " ")).toBe("Cartão de crédito · R$ 80,00");
    const pix = await deliver(t, payment("pix", { afterAgentReply: true }));
    expect(pix.text.replace(/\s/g, " ")).toContain("Pix · R$ 80,00");
    expect(pix.text).not.toContain("Pedido fechado");
  });

  it("keeps the legacy card text without the flag", async () => {
    const t = pizzaOrder(false);
    expect((await deliver(t, payment("card"))).text).toBe("Perfeito, deixei um checkout seguro separado para concluir seu pedido.");
  });
});

describe("Macedo live test fixes (06/12 23:04)", () => {
  it("reads the CPF sent on the line after the CEP", () => {
    const t = pizzaOrder();
    const text = "Rua, 1131, 61\nCep 88330786\n97114650191\nMacedoh4ck3r@gmail.com\nPagamento em pix";
    expect(t.call("extractRuntimeCustomerDocument", text)).toBe("97114650191");
    expect(t.call("extractRuntimeCustomerDocument", "cep 88330786 97114650191")).toBe("97114650191");
    expect(t.call("extractRuntimeCustomerDocument", "cpf 529.982.247-25")).toBe("52998224725");
    expect(t.call("extractRuntimeCustomerDocument", "Rua 1131, 61\nCep 88330786")).toBeNull();
  });

  it("does not repeat 'Pedido fechado' in the first Pix on v2", async () => {
    const t = pizzaOrder();
    const sent = await t.call<Promise<Outbound>>("sendSalesCatalogPaymentLink", { client: t.db.client, context: t.ctx, token: "fake", phone: "5500000000000", payment: payment("pix") });
    expect(sent.text).toContain("Gerei o Pix");
    expect(sent.text).not.toContain("Pedido fechado");
    const legacy = pizzaOrder(false);
    const old = await legacy.call<Promise<Outbound>>("sendSalesCatalogPaymentLink", { client: legacy.db.client, context: legacy.ctx, token: "fake", phone: "5500000000000", payment: payment("pix") });
    expect(old.text).toContain("Pedido fechado");
  });

  it("lets a late run give way to the newer message's own run", async () => {
    const t = pizzaOrder();
    const older = t.message("inbound", "Coloca borda com cheddar");
    const newer = t.message("inbound", "Sim pode fechar por favor");
    t.ctx.messages.push(older, newer);
    Object.assign(t.ctx, { conversationId: "conversation", run: { id: "run-old", metadata: { providerMessageId: older.provider_message_id } } });
    t.db.tables.agent_runs = [{ id: "run-new", organization_id: "store", run_status: "queued", metadata: { conversationId: "conversation", providerMessageId: newer.provider_message_id } }];
    expect(await t.call("findNewerInboundOwnRun", t.db.client, t.ctx)).toBe(newer.provider_message_id);
    // A merged burst (the run already points at the newest message) or a failed newer run keeps this one.
    t.db.tables.agent_runs[0].run_status = "failed";
    expect(await t.call("findNewerInboundOwnRun", t.db.client, t.ctx)).toBeNull();
    (t.ctx.run as { id: string; metadata?: Record<string, unknown> }).metadata = { providerMessageId: newer.provider_message_id };
    expect(await t.call("findNewerInboundOwnRun", t.db.client, t.ctx)).toBeNull();
  });
});

describe("free delivery in the official summary", () => {
  it("reads 'grátis' instead of R$ 0,00 once the order reaches the free-shipping threshold", async () => {
    const t = pizzaOrder();
    t.say("coloca 5 limonadas");
    const proposal = await t.tool("propor_alteracao", { itens: [{ produto_id: "pizza", quantidade: 1 }, { produto_id: "lemonade", quantidade: 5 }] });
    expect(proposal).toMatchObject({ ok: true, total: "110,00" });
    expect(proposal.resumo).toMatch(/Frete: grátis/);
    expect(proposal.resumo).not.toContain("R$ 0,00");
  });
});
