// Consolida tests/bateria/resultados/*.jsonl em tests/bateria/resumo.json (contagens e exemplos).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const dir = "tests/bateria/resultados";
const isolated = [];
const sequences = [];
for (const file of readdirSync(dir).filter(name => name.endsWith(".jsonl"))) {
  const rows = readFileSync(`${dir}/${file}`, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line));
  (file.startsWith("isoladas") ? isolated : sequences).push(...rows);
}
const inc = (map, key, by = 1) => { map[key] = (map[key] ?? 0) + by; };
const totals = { turns: isolated.length, turnsWithFinding: 0, byCode: {}, bySeverity: {}, byArchetype: {}, byBusiness: {}, byCategoryCode: {}, handlerByArchetype: {} };
const examples = {};
for (const row of isolated) {
  inc(totals.handlerByArchetype, `${row.archetype} | ${row.handler}`);
  if (row.findings.length) totals.turnsWithFinding++;
  inc(totals.byBusiness, row.business, row.findings.length ? 1 : 0);
  inc(totals.byArchetype, `${row.archetype}|total`);
  if (row.findings.length) inc(totals.byArchetype, `${row.archetype}|quebra`);
  for (const finding of row.findings) {
    inc(totals.byCode, finding.code); inc(totals.bySeverity, finding.severity);
    inc(totals.byCategoryCode, `${finding.code} | ${row.category}`);
    const key = `${finding.code}|${row.archetype}`;
    examples[key] ??= [];
    if (examples[key].length < 4 && !examples[key].some(example => example.phrase === row.phrase))
      examples[key].push({ business: row.business, state: row.state, phrase: row.phrase, text: row.text, handler: row.handler, reply: row.reply.slice(0, 220), buttons: row.buttons });
  }
}
const seq = { sequences: sequences.length, turns: 0, withFinding: 0, byCode: {}, worst: [] };
for (const row of sequences) {
  seq.turns += row.steps.length;
  const broken = row.steps.filter(step => step.findings.length);
  if (broken.length) seq.withFinding++;
  for (const step of broken) for (const finding of step.findings) inc(seq.byCode, finding.code);
  if (row.business === "pizzaria_delivery" && broken.length >= 3 && seq.worst.length < 3) seq.worst.push(row);
}
// Uma empresa por arquétipo, para mostrar como o mesmo pedido é tratado em cada tipo de negócio.
writeFileSync("tests/bateria/resumo.json", JSON.stringify({ totals, seq, examples }, null, 1));
console.log(JSON.stringify({ turns: totals.turns, turnsWithFinding: totals.turnsWithFinding, bySeverity: totals.bySeverity, byCode: totals.byCode,
  byArchetype: totals.byArchetype, seq: { sequences: seq.sequences, turns: seq.turns, withFinding: seq.withFinding, byCode: seq.byCode } }, null, 1));
