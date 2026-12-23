// Um motor por número com voz ligada. Um processo separado para cada linha: a falha de uma empresa não derruba a outra.
import { spawn, type ChildProcess } from "node:child_process";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getContractAccess } from "@/lib/billing/contract-access";

export type LineKey = { organization_id: string; line_id: string };
type Row = LineKey & { enabled: boolean; session_id: string | null };

/** O que abrir e o que fechar agora. Quem está em ligação nunca é fechado, e o limite protege o servidor. */
export function linePlan(rows: Row[], running: ReadonlySet<string>, waiting: ReadonlySet<string>, max: number) {
  const wanted = rows.filter((r) => r.enabled || (r.session_id && running.has(r.line_id)));
  const stop = [...running].filter((id) => !wanted.some((r) => r.line_id === id));
  const room = max - (running.size - stop.length);
  const missing = wanted.filter((r) => !running.has(r.line_id) && !waiting.has(r.line_id));
  return { stop, start: missing.slice(0, Math.max(0, room)), over: Math.max(0, missing.length - Math.max(0, room)) };
}

export async function keepLines(db: SupabaseClient, report: (text: string) => void, done: () => boolean) {
  const max = Math.max(1, Number(process.env.VOICE_MAX_LINES) || 6);
  const running = new Map<string, { child: ChildProcess; since: number }>();
  const retry = new Map<string, { at: number; tries: number }>();
  let full = false;
  const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const start = ({ organization_id, line_id }: LineKey) => {
    const tag = line_id.slice(0, 8);
    const child = spawn(process.execPath, [process.argv[1], "--line", organization_id, line_id], { stdio: ["ignore", "pipe", "pipe"], env: process.env });
    running.set(line_id, { child, since: Date.now() });
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (d) => { for (const text of String(d).split("\n")) if (text.trim()) console.log(tag, text); });
    child.on("error", () => report("Falha ao abrir a linha " + tag));
    child.on("close", (code) => {
      const lived = Date.now() - (running.get(line_id)?.since ?? 0);
      running.delete(line_id);
      const tries = lived > 300000 ? 1 : (retry.get(line_id)?.tries ?? 0) + 1;
      if (code) retry.set(line_id, { at: Date.now() + Math.min(300000, 10000 * tries), tries });
      else retry.delete(line_id);
      report("Linha " + tag + " fechada, código " + code);
    });
    report("Linha " + tag + " aberta");
  };
  while (!done()) {
    try {
      const { data, error } = await db.from("voice_line_controls")
        .select("line_id,organization_id,enabled,session_id,line:whatsapp_instances!inner(status),org:organizations!inner(status,plan_code)")
        .eq("line.status", "connected").in("org.status", ["active", "trial"]).order("changed_at").limit(200);
      if (error || !data) throw Error();
      const rows = (data as unknown as Array<Row & { org: { plan_code: string } }>).sort((a, b) => Number(b.org.plan_code === "internal") - Number(a.org.plan_code === "internal"));
      const waiting = new Set([...retry].filter(([, r]) => r.at > Date.now()).map(([id]) => id));
      const plan = linePlan(rows, new Set(running.keys()), waiting, max);
      for (const id of plan.stop) running.get(id)?.child.kill("SIGTERM");
      for (const row of plan.start) {
        if ((await getContractAccess(row.organization_id, db)).allowed) start(row);
        else retry.set(row.line_id, { at: Date.now() + 300000, tries: 1 });
      }
      if (plan.over > 0 && !full) report("Limite de " + max + " linhas atingido, " + plan.over + " esperando vaga");
      full = plan.over > 0;
    } catch { report("Falha ao consultar as linhas"); }
    for (let i = 0; i < 16 && !done(); i++) await pause(500);
  }
  for (const { child } of running.values()) child.kill("SIGTERM");
  for (let i = 0; i < 40 && running.size; i++) await pause(500);
}
