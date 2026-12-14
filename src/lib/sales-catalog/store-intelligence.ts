import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * What a store's own customers actually buy, look at and combine: the agent's memory of the market
 * of THIS store only. Built from the store's paid orders and visits; never mixes two companies.
 */
export type StoreInsights = {
  version: 1;
  windowDays: number;
  computedAt: string;
  paidOrders: number;
  startedOrders: number;
  /** "ok" when there are enough paid orders to call something "the most ordered". */
  confidence: "ok" | "low";
  topProducts: Array<{ title: string; quantity: number; orders: number }>;
  topFlavors: Array<{ name: string; units: number }>;
  topOptions: Array<{ group: string; name: string; count: number }>;
  topSizes: Array<{ name: string; count: number }>;
  pairings: Array<{ product: string; companion: string; orders: number }>;
  peak: { weekday: string | null; hours: string | null };
  mostViewed: Array<{ title: string; visits: number }>;
  /** Products customers looked at much more than they bought: worth a nudge or a promotion. */
  viewedNotBought: string[];
};

export const storeInsightsMinPaidOrders = 5;
export const storeInsightsWindowDays = 90;
const paidStatuses = ["paid", "in_preparation", "shipped", "delivered"];
const weekdays = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

type OrderRow = { id: string; status: string | null; created_at: string };
type ItemRow = { order_id: string; title: string | null; quantity: number | null; catalog_item_id: string | null; metadata: Record<string, unknown> | null };
type ViewRow = { productId: string | null; title: string | null };

const record = (value: unknown) => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null);
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
const bump = (map: Map<string, number>, key: string | null, by = 1) => { if (key) map.set(key, (map.get(key) ?? 0) + by); };
const top = (map: Map<string, number>, limit: number) => [...map.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit);

/** Pure aggregation, so the rules can be tested without a database. */
export function aggregateStoreInsights(input: {
  orders: OrderRow[];
  items: ItemRow[];
  views: ViewRow[];
  now?: Date;
  timeZone?: string;
}): StoreInsights {
  const now = input.now ?? new Date();
  const timeZone = input.timeZone ?? "America/Sao_Paulo";
  const paidIds = new Set(input.orders.filter(order => paidStatuses.includes(order.status ?? "")).map(order => order.id));
  const startedIds = new Set(input.orders.filter(order => order.status !== "cancelled").map(order => order.id));
  const paidItems = input.items.filter(item => paidIds.has(item.order_id));

  const productQuantity = new Map<string, number>();
  const productOrders = new Map<string, Set<string>>();
  const flavors = new Map<string, number>();
  const options = new Map<string, number>();
  const sizes = new Map<string, number>();
  const titlesByOrder = new Map<string, Set<string>>();
  for (const item of paidItems) {
    const title = text(item.title);
    if (!title) continue;
    bump(productQuantity, title, Math.max(1, item.quantity ?? 1));
    productOrders.set(title, (productOrders.get(title) ?? new Set()).add(item.order_id));
    titlesByOrder.set(item.order_id, (titlesByOrder.get(item.order_id) ?? new Set()).add(title));
    const food = record(record(item.metadata)?.food_composition);
    const units = Array.isArray(food?.units) ? food.units : [];
    for (const rawUnit of units) {
      const unit = record(rawUnit);
      if (!unit) continue;
      bump(sizes, text(unit.size));
      const unitFlavors = (Array.isArray(unit.flavors) ? unit.flavors : []).map(record).filter(Boolean) as Record<string, unknown>[];
      const total = unitFlavors.reduce((sum, flavor) => sum + (Number(flavor.portions) || 1), 0) || 1;
      // A half-and-half pizza counts half a unit for each flavor.
      for (const flavor of unitFlavors) bump(flavors, text(flavor.name), (Number(flavor.portions) || 1) / total);
      for (const rawOption of Array.isArray(unit.options) ? unit.options : []) {
        const option = record(rawOption);
        const group = text(option?.groupId);
        const name = text(option?.name);
        if (group && name) bump(options, `${group}\u0000${name}`, Math.max(1, Number(option?.quantity) || 1));
      }
    }
  }

  const pairs = new Map<string, number>();
  for (const titles of titlesByOrder.values()) {
    const list = [...titles];
    for (const product of list) for (const companion of list) if (product !== companion) bump(pairs, `${product}\u0000${companion}`);
  }
  const seenPair = new Set<string>();
  const pairings: StoreInsights["pairings"] = [];
  for (const [key, count] of top(pairs, 40)) {
    if (count < 2) break;
    const [product, companion] = key.split("\u0000");
    const reverse = `${companion}\u0000${product}`;
    if (seenPair.has(reverse)) continue;
    seenPair.add(key);
    pairings.push({ product, companion, orders: count });
    if (pairings.length >= 5) break;
  }

  const weekdayCount = new Map<string, number>();
  const hourCount = new Map<number, number>();
  for (const order of input.orders) {
    if (!paidIds.has(order.id)) continue;
    const date = new Date(order.created_at);
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short", hour: "numeric", hourCycle: "h23" }).formatToParts(date);
    const day = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.find(part => part.type === "weekday")?.value ?? "");
    const hour = Number(parts.find(part => part.type === "hour")?.value);
    if (day >= 0) bump(weekdayCount, weekdays[day]);
    if (Number.isFinite(hour)) hourCount.set(hour, (hourCount.get(hour) ?? 0) + 1);
  }
  let peakHours: string | null = null;
  if (hourCount.size) {
    // The busiest two-hour window.
    let best = -1, bestStart = 0;
    for (let start = 0; start < 24; start += 1) {
      const total = (hourCount.get(start) ?? 0) + (hourCount.get((start + 1) % 24) ?? 0);
      // On a tie, the window that starts at a busy hour (not the empty hour before it).
      if (total > best || (total === best && (hourCount.get(start) ?? 0) > (hourCount.get(bestStart) ?? 0))) { best = total; bestStart = start; }
    }
    peakHours = `${bestStart}h às ${(bestStart + 2) % 24}h`;
  }

  const views = new Map<string, number>();
  for (const view of input.views) bump(views, text(view.title));
  const mostViewed = top(views, 5).map(([title, visits]) => ({ title, visits }));
  const viewedNotBought = mostViewed
    .filter(view => view.visits >= 5 && (productOrders.get(view.title)?.size ?? 0) * 4 < view.visits)
    .map(view => view.title).slice(0, 3);

  return {
    version: 1,
    windowDays: storeInsightsWindowDays,
    computedAt: now.toISOString(),
    paidOrders: paidIds.size,
    startedOrders: startedIds.size,
    confidence: paidIds.size >= storeInsightsMinPaidOrders ? "ok" : "low",
    topProducts: top(productQuantity, 5).map(([title, quantity]) => ({ title, quantity, orders: productOrders.get(title)?.size ?? 0 })),
    topFlavors: top(flavors, 5).map(([name, units]) => ({ name, units: Math.round(units * 10) / 10 })),
    topOptions: groupTopOptions(options),
    topSizes: top(sizes, 3).map(([name, count]) => ({ name, count })),
    pairings,
    peak: { weekday: top(weekdayCount, 1)[0]?.[0] ?? null, hours: peakHours },
    mostViewed,
    viewedNotBought,
  };
}

function groupTopOptions(options: Map<string, number>) {
  const byGroup = new Map<string, Array<[string, number]>>();
  for (const [key, count] of options) {
    const [group, name] = key.split("\u0000");
    byGroup.set(group, [...(byGroup.get(group) ?? []), [name, count]]);
  }
  return [...byGroup.entries()].flatMap(([group, list]) => list.sort((a, b) => b[1] - a[1]).slice(0, 2).map(([name, count]) => ({ group, name, count })));
}

/** Reads the store's last 90 days and keeps the result for the agents. */
export async function refreshStoreInsights(client: SupabaseClient, organizationId: string, now = new Date()) {
  const since = new Date(now.getTime() - storeInsightsWindowDays * 86400000).toISOString();
  const { data: orders, error } = await client.from("sales_catalog_orders").select("id,status,created_at")
    .eq("organization_id", organizationId).gte("created_at", since).order("created_at", { ascending: false }).limit(2000);
  if (error) throw new Error(error.message);
  const orderIds = (orders ?? []).map(order => order.id as string);
  const items: ItemRow[] = [];
  for (let index = 0; index < orderIds.length; index += 200) {
    const { data } = await client.from("sales_catalog_order_items").select("order_id,title,quantity,catalog_item_id,metadata")
      .eq("organization_id", organizationId).in("order_id", orderIds.slice(index, index + 200));
    items.push(...((data ?? []) as ItemRow[]));
  }
  const viewSince = new Date(now.getTime() - 30 * 86400000).toISOString();
  const { data: sessions } = await client.from("commerce_sessions").select("metadata")
    .eq("organization_id", organizationId).gte("last_seen_at", viewSince).limit(3000);
  const viewedIds = (sessions ?? []).map(session => text(record(session.metadata)?.catalog_item_id) ?? text(record(session.metadata)?.product_id)).filter((id): id is string => Boolean(id));
  const titles = new Map<string, string>();
  if (viewedIds.length) {
    const { data: catalog } = await client.from("sales_catalog_items").select("id,title").eq("organization_id", organizationId).in("id", [...new Set(viewedIds)].slice(0, 300));
    for (const row of catalog ?? []) titles.set(row.id as string, row.title as string);
  }
  const insights = aggregateStoreInsights({
    orders: (orders ?? []) as OrderRow[],
    items,
    views: viewedIds.map(id => ({ productId: id, title: titles.get(id) ?? null })),
    now,
  });
  const { error: saveError } = await client.from("store_market_insights").upsert({ organization_id: organizationId, insights, computed_at: insights.computedAt }, { onConflict: "organization_id" });
  if (saveError) throw new Error(saveError.message);
  return insights;
}

/** Every 6 hours: the stores that sold or were visited in the window. */
export async function refreshAllStoreInsights(client: SupabaseClient, now = new Date()) {
  const since = new Date(now.getTime() - storeInsightsWindowDays * 86400000).toISOString();
  const [orders, sessions] = await Promise.all([
    client.from("sales_catalog_orders").select("organization_id").gte("created_at", since).limit(5000),
    client.from("commerce_sessions").select("organization_id").gte("last_seen_at", new Date(now.getTime() - 30 * 86400000).toISOString()).limit(5000),
  ]);
  const organizations = new Set([...(orders.data ?? []), ...(sessions.data ?? [])].map(row => row.organization_id as string).filter(Boolean));
  let refreshed = 0, failed = 0;
  for (const organizationId of organizations) {
    try { await refreshStoreInsights(client, organizationId, now); refreshed += 1; } catch { failed += 1; }
  }
  return { refreshed, failed };
}

export async function loadStoreInsights(client: SupabaseClient, organizationId: string): Promise<StoreInsights | null> {
  const { data } = await client.from("store_market_insights").select("insights").eq("organization_id", organizationId).maybeSingle();
  const insights = record(data?.insights);
  return insights?.version === 1 ? (insights as unknown as StoreInsights) : null;
}

const groupLabels: Record<string, string> = { borda: "Borda", massa: "Massa" };

/**
 * The agent's instructions: real numbers when there are enough sales, and an explicit ban on
 * inventing a "best seller" when there are not.
 */
export function buildStoreInsightLines(insights: StoreInsights | null): string[] {
  const noData = [
    "INTELIGÊNCIA DA LOJA (vendas reais):",
    "- Esta loja ainda não tem vendas suficientes para dizer o que é mais pedido.",
    "- Se perguntarem a mais vendida, a mais pedida ou a preferida dos clientes, NÃO invente ranking. Diga com naturalidade que cada cliente tem a sua preferida e sugira a partir do gosto dele ou dos destaques do cardápio.",
    "",
  ];
  if (!insights || insights.confidence === "low") return noData;
  const lines = [`INTELIGÊNCIA DA LOJA (pedidos pagos dos últimos ${insights.windowDays} dias, ${insights.paidOrders} pedidos):`];
  if (insights.topProducts.length) lines.push(`- Mais pedidos: ${insights.topProducts.slice(0, 3).map(product => product.title).join(", ")}.`);
  if (insights.topFlavors.length) lines.push(`- Sabores preferidos: ${insights.topFlavors.slice(0, 3).map(flavor => flavor.name).join(", ")}.`);
  if (insights.topSizes.length) lines.push(`- Tamanho mais pedido: ${insights.topSizes[0].name}.`);
  for (const option of insights.topOptions.filter((option, index, list) => list.findIndex(other => other.group === option.group) === index)) {
    lines.push(`- ${groupLabels[option.group] ?? option.group} mais escolhida: ${option.name}.`);
  }
  if (insights.pairings.length) lines.push(`- O que os clientes costumam levar junto: ${insights.pairings.map(pair => `${pair.product} + ${pair.companion}`).join("; ")}.`);
  if (insights.peak.weekday || insights.peak.hours) lines.push(`- Movimento maior: ${[insights.peak.weekday, insights.peak.hours].filter(Boolean).join(", ")}.`);
  lines.push(
    "- Use estes dados quando perguntarem o que é mais pedido ou quando o cliente estiver em dúvida: \"a que mais sai aqui é...\". Fale como quem conhece a casa, sem citar números, relatório ou sistema.",
    "- Ao oferecer bebida, sobremesa ou adicional, prefira o que os clientes realmente levam junto com o item do pedido.",
    "",
  );
  return lines;
}
