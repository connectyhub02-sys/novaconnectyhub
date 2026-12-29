import type { AgendaShift } from "./agenda-shift";

/** What the pool needs to know. Safe for the browser: no server code here. */
export type PoolResource = {
  id: string; name: string; service_name: string; kind: "service" | "table"; capacity: number;
  duration_minutes: number; enabled: boolean; weekly_hours: AgendaShift[] | null; pooled?: boolean;
};
const normal = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();
export const poolKey = (r: Pick<PoolResource, "kind" | "service_name">) => `${r.kind}:${normal(r.service_name)}`;
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "pt-BR", { numeric: true });
const bookable = (r: PoolResource) => r.enabled && !!r.weekly_hours?.length;

/** Same service offered by several tables or people, in the order the company reads them. */
export function agendaGroups<T extends PoolResource>(resources: readonly T[]) {
  const groups = new Map<string, T[]>();
  for (const r of resources) groups.set(poolKey(r), [...(groups.get(poolKey(r)) ?? []), r]);
  return [...groups.values()].map(members => members.sort(byName));
}

/** A table stands for every table of its service. A person only does when the company said anyone can attend. */
export function expandPool<T extends PoolResource>(id: string, resources: readonly T[]): T[] {
  const own = resources.find(r => r.id === id);
  if (!own) return [];
  if (own.kind !== "table" && !own.pooled) return bookable(own) ? [own] : [];
  return resources.filter(r => bookable(r) && poolKey(r) === poolKey(own) && (r.kind === "table" || r.pooled)).sort(byName);
}

/** Item link first, then the company default. With neither, a single service needs no extra setup. */
export function bookablePool<T extends PoolResource>(itemId: string | null | undefined, defaultId: string | null, resources: readonly T[]): T[] {
  if (itemId || defaultId) return expandPool((itemId || defaultId)!, resources);
  const groups = agendaGroups(resources.filter(bookable));
  return groups.length === 1 ? groups[0] : [];
}

export const maxJoinedTables = 6;
/** Largest group the house can seat without asking anyone. */
export function largestParty(tables: readonly PoolResource[], join: boolean) {
  const seats = tables.map(t => t.capacity).sort((a, b) => b - a);
  return join ? Math.min(100, seats.slice(0, maxJoinedTables).reduce((sum, n) => sum + n, 0)) : seats[0] ?? 0;
}

/** Smallest table that fits; when none does and joining is allowed, the fewest tables with the least waste. */
export function chooseTables<T extends PoolResource>(free: readonly T[], party: number, join: boolean): T[] | null {
  const sorted = [...free].sort((a, b) => a.capacity - b.capacity || byName(a, b));
  const single = sorted.find(t => t.capacity >= party);
  if (single) return [single];
  if (!join) return null;
  const big = [...sorted].sort((a, b) => b.capacity - a.capacity || byName(a, b));
  for (let n = 2; n <= Math.min(maxJoinedTables, big.length); n++) {
    const picked = big.slice(0, n);
    let seats = picked.reduce((sum, t) => sum + t.capacity, 0);
    if (seats < party) continue;
    for (let i = n - 1; i >= 0; i--) {
      const smaller = sorted.find(t => !picked.includes(t) && seats - picked[i].capacity + t.capacity >= party);
      if (smaller && smaller.capacity < picked[i].capacity) { seats += smaller.capacity - picked[i].capacity; picked[i] = smaller; }
    }
    return picked.sort(byName);
  }
  return null;
}

/** Options close to what the person asked: same day before and after first, then the next days. */
export function nearestSlots<T extends { starts_at: string }>(slots: readonly T[], wanted: number, dayOf: (at: string) => string, limit = 3, gapMinutes = 30): T[] {
  const day = dayOf(new Date(wanted).toISOString());
  const distance = (s: T) => Math.abs(Date.parse(s.starts_at) - wanted);
  const same = slots.filter(s => dayOf(s.starts_at) === day).sort((a, b) => distance(a) - distance(b));
  const later = slots.filter(s => dayOf(s.starts_at) > day);
  const picked: T[] = [];
  for (const s of [...same, ...later]) {
    if (picked.length >= limit) break;
    if (picked.every(p => Math.abs(Date.parse(p.starts_at) - Date.parse(s.starts_at)) >= gapMinutes * 60000)) picked.push(s);
  }
  return picked.sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}

export function resourceNames(ids: readonly string[], resources: readonly { id: string; name: string }[]) {
  return ids.map(id => resources.find(r => r.id === id)?.name).filter(Boolean).join(" + ");
}

/** Next free numbers for "Mesa 01, Mesa 02...", continuing what already exists. */
export function tableNames(prefix: string, count: number, taken: readonly string[]) {
  const used = new Set(taken.map(name => name.trim().toLowerCase()));
  const pattern = new RegExp(`^${prefix.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*(\\d+)$`, "i");
  let next = Math.max(0, ...taken.map(name => Number(pattern.exec(name.trim())?.[1] ?? 0)));
  const names: string[] = [];
  while (names.length < count) {
    const name = `${prefix.trim()} ${String(++next).padStart(2, "0")}`;
    if (!used.has(name.toLowerCase())) names.push(name);
  }
  return names;
}

const seatsText = (n: number) => `${n} ${n === 1 ? "lugar" : "lugares"}`;
/** "10 de 2, 15 de 4 lugares" */
export function sizesLabel(tables: readonly { capacity: number }[]) {
  const sizes = new Map<number, number>();
  for (const t of tables) sizes.set(t.capacity, (sizes.get(t.capacity) ?? 0) + 1);
  const list = [...sizes].sort(([a], [b]) => a - b);
  return list.map(([seats, n], i) => `${n} de ${i === list.length - 1 ? seatsText(seats) : seats}`).join(", ");
}

/** What can be picked in a list. `any` lets the calendar decide; `split` also shows each table or person. */
export function poolChoices(resources: readonly PoolResource[], split: boolean, selected?: string | null) {
  return agendaGroups(resources).flatMap(group => {
    const table = group[0].kind === "table", service = group[0].service_name;
    const together = split ? group : group.filter(r => table || r.pooled);
    const alone = split ? group : group.filter(r => !together.includes(r));
    const each = (r: PoolResource) => ({ id: r.id, any: false, label: table ? `${r.name} · ${seatsText(r.capacity)}` : `${r.name} · ${service}` });
    if (together.length < 2) return group.map(each);
    return [{ id: together.find(r => r.id === selected)?.id ?? together[0].id, any: true, label: `${table ? "Qualquer mesa livre" : "Quem estiver livre"} · ${service}` }, ...alone.map(each)];
  });
}
