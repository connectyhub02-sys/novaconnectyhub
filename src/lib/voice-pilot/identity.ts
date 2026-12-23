export function numbersBR(input: string) {
  const digits = input.replace(/\D/g, "");
  const n =
    digits.length === 10 || digits.length === 11 ? "55" + digits : digits;
  if (!/^55[1-9]\d[2-9]\d{7,8}$/.test(n)) return [];
  if (/^55\d\d9[6-9]\d{7}$/.test(n)) return [n, n.slice(0, 4) + n.slice(5)];
  if (/^55\d\d[6-9]\d{7}$/.test(n))
    return [n, n.slice(0, 4) + "9" + n.slice(4)];
  return [n];
}
export type Address = { jid: string; lid?: string; isInWhatsapp: boolean };
export function resolveContact(
  input: string,
  results: Address[],
  confirmed?: string,
) {
  const variants = numbersBR(input);
  const active = results.filter(
    (x) =>
      x.isInWhatsapp && variants.some((n) => x.jid === n + "@s.whatsapp.net"),
  );
  const picked = active.find((x) => x.jid === confirmed + "@s.whatsapp.net");
  if (picked) return picked.jid.split("@")[0];
  const unique = new Set(active.map((x) => x.lid || x.jid));
  if (unique.size !== 1 || confirmed) return null;
  return (
    active.find((x) => x.jid.startsWith(variants[0] + "@")) ?? active[0]
  ).jid.split("@")[0];
}
