/** Turns the AI answer (labelled lines, or the older free text) into cards. Citations like [3] stay as numbers that point to the sources. */
export type Cited = { text: string; refs: number[] };
export type Rival = { name: string; site: string; instagram: string; facts: { label: string; value: Cited; tone?: "good" | "gap" | "price" }[] };
export type CompetitorReport = { summary: Cited[]; rivals: Rival[]; patterns: Cited[]; ideas: { title: string; how: Cited }[]; limits: Cited[] };

export function cite(raw: string): Cited {
  const refs = [...new Set([...raw.matchAll(/\[(\d{1,2})\]/g)].map(m => Number(m[1])))];
  return { refs, text: raw.replace(/\s*\[\d{1,2}\]/g, "").replace(/\*+/g, "").replace(/\s+/g, " ").replace(/\s+([.,;:])/g, "$1").trim() };
}
const plain = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const labels: [RegExp, string, Rival["facts"][number]["tone"]?][] = [
  [/^(o que vende|o que oferecem?|oferece|produto)/, "O que vende"], [/^(precos?|planos?)/, "Preço", "price"], [/^(ofertas?|ctas?|chamadas?)/, "Oferta e chamada"],
  [/^(como fala|comunicacao|como se comunica\w*|tom)/, "Como fala"], [/^(pontos? fortes?)/, "Ponto forte", "good"], [/^(brechas?|oportunidade|pontos? fracos?)/, "Brecha para você", "gap"],
];
const emptyValue = /^(nao (informad|encontrad|publicad|localizad|disponiv|identificad|divulgad)\w*|n\/?a|-+)\.?$/;

export function readCompetitorReport(raw: string): CompetitorReport | null {
  const out: CompetitorReport = { summary: [], rivals: [], patterns: [], ideas: [], limits: [] };
  let section: "top" | "rivals" | "patterns" | "ideas" | "limits" = "top";
  let rival: Rival | null = null, tagged = false;
  const open = (name: string) => { const n = cite(name).text; if (!n) return; rival = { name: n, site: "", instagram: "", facts: [] }; out.rivals.push(rival); section = "rivals"; };
  const idea = (v: string) => { const cut = v.includes("|") ? v.indexOf("|") : v.indexOf(":"); const title = cut > 0 && cut < 90 ? cite(v.slice(0, cut)).text : ""; out.ideas.push({ title, how: cite(cut > 0 && cut < 90 ? v.slice(cut + 1) : v) }); };
  for (const source of raw.split(/\r?\n/)) {
    const heading = /^\s*#{1,6}\s/.test(source), numbered = source.match(/^\s*\**(\d{1,2})[.)]\s+(.*)$/);
    const line = source.replace(/^\s*#{1,6}\s+/, "").replace(/\*\*/g, "").replace(/^\s*(?:[*•-]\s+)/, "").trim();
    if (!line || /^[-*_]{3,}$/.test(line)) continue;
    if (/^(pre-?)?\s?analise d[eo]s? concorrentes/.test(plain(line))) continue;
    const pair = line.match(/^([^:|]{2,40}):\s*(.*)$/), key = pair ? plain(pair[1].replace(/\[\d+\]/g, "")) : "", value = pair?.[2] ?? "";
    if (/^(empresa|concorrente)( \d+)?$/.test(key)) { tagged = true; open(value); continue; }
    if (key === "resumo") { if (value) out.summary.push(cite(value)); section = "top"; tagged = true; continue; }
    if (/^padrao( \d+)?$/.test(key)) { out.patterns.push(cite(value)); section = "patterns"; rival = null; continue; }
    if (/^ideia( \d+)?$/.test(key)) { idea(value); section = "ideas"; rival = null; continue; }
    if (/^(limites?|limitacoes( metodologicas)?)$/.test(key)) { out.limits.push(cite(value)); if (tagged) { section = "limits"; rival = null; } continue; }
    // Older answers: sections by heading, companies by number.
    if (!tagged && (heading || !pair) && !numbered && line.length < 90) {
      const h = plain(line);
      if (/padroes|padrao/.test(h)) { section = "patterns"; rival = null; continue; }
      if (/ideias|diferencia/.test(h)) { section = "ideas"; rival = null; continue; }
      if (/limitac/.test(h)) { section = "limits"; rival = null; continue; }
      if (/concorrentes/.test(h)) { section = "rivals"; continue; }
    }
    if (section === "ideas") { idea(numbered ? numbered[2] : line); continue; }
    if (section === "patterns") { out.patterns.push(cite(line)); continue; }
    if (section === "limits") { out.limits.push(cite(line)); continue; }
    if (!tagged && numbered && section === "rivals") { open(numbered[2]); continue; }
    if (rival && pair) {
      const r = rival as Rival, v = cite(value);
      if (!v.text || emptyValue.test(plain(v.text))) continue;
      if (/^(site|dominio|perfil)/.test(key)) { r.site = v.text.match(/(?:[a-z0-9-]+\.)+[a-z]{2,}/i)?.[0].toLowerCase() ?? ""; if (!r.instagram) r.instagram = v.text.match(/@([\w.]{2,30})/)?.[1] ?? ""; continue; }
      if (/^instagram/.test(key)) { r.instagram = v.text.match(/(?:@|instagram\.com\/)([\w.]{2,30})/)?.[1]?.replace(/\.$/, "") ?? ""; continue; }
      const known = labels.find(([re]) => re.test(key));
      r.facts.push({ label: known?.[1] ?? cite(pair[1]).text, value: v, ...(known?.[2] ? { tone: known[2] } : {}) }); continue;
    }
    if (rival) { const last = (rival as Rival).facts.at(-1); const v = cite(line); if (last) { last.value = { text: `${last.value.text} ${v.text}`, refs: [...new Set([...last.value.refs, ...v.refs])] }; } continue; }
    if (section === "top") out.summary.push(cite(line));
  }
  out.rivals = out.rivals.filter(r => r.facts.length || r.site);
  out.ideas = out.ideas.filter(i => i.how.text || i.title);
  return out.rivals.length ? out : null;
}
/** A site is only linked when Google itself returned it as a source; an address written by the AI alone stays as text. */
export function verifiedSite(site: string, sources: { title: string; url: string }[]) {
  if (!site) return null;
  const root = site.replace(/^www\./, "");
  return sources.some(s => { const t = s.title.toLowerCase().replace(/^www\./, ""); return t === root || t.endsWith(`.${root}`) || root.endsWith(`.${t}`); }) ? `https://${site}` : null;
}
