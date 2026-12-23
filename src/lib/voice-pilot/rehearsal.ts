import { readinessWindow } from "./readiness";
import { z } from "zod";
import {
  cancel,
  emptyPilot,
  enqueue,
  finish,
  next,
  openSession,
  onReceipt,
  type Pilot,
} from "./control";
import type { Scope } from "./access";
export const command = z.object({
  kind: z.enum([
    "read",
    "add",
    "busy",
    "video",
    "resolve",
    "block",
    "pause",
    "resume",
    "ask",
    "confirm",
    "decline",
    "start",
    "end",
    "answer",
    "reset",
    "unknown",
  ]),
  revision: z.number().int().nonnegative(),
  lead: z.string().uuid().optional(),
  purpose: z.enum(["support", "demo", "return", "sdr"]).optional(),
  consent: z.boolean().optional(),
  due: z.number().int().optional(),
});
export async function rehearsal(
  { org, db, user }: Scope,
  c: z.infer<typeof command>,
) {
  const owner = { organization_id: org, user_id: user };
  const row = await db
    .from("pilot_operations")
    .select("state,revision")
    .match(owner)
    .maybeSingle();
  if (row.error) throw Error("storage");
  const revision = Number(row.data?.revision ?? 0);
  const s: Pilot = row.data?.state ?? emptyPilot(5000);
  const now = Date.now();
  if (c.kind === "read") return { state: s, revision };
  if (revision !== c.revision) throw Error("conflict");
  if (c.lead) {
    const { data } = await db
      .from("leads")
      .select("id")
      .eq("organization_id", org)
      .eq("id", c.lead)
      .single();
    if (!data) throw Error("selection");
  }
  if (c.kind === "busy" || c.kind === "video") {
    if (!s.active || !c.lead || !c.consent || s.paused)
      throw Error("selection");
    const offer = onReceipt(s, {
      id: crypto.randomUUID(),
      lead: c.lead,
      direction: "in",
      result: "busy",
      video: c.kind === "video",
    });
    if (
      (offer !== "offer-voice" && offer !== "offer-return") ||
      !enqueue(s, {
        lead: c.lead,
        id: crypto.randomUUID(),
        purpose: "return",
        due: now,
        created: now,
        expires: now + 86400000,
        consent: "rehearsal-only",
      })
    )
      throw Error("selection");
  } else if (c.kind === "add") {
    if (!c.lead || !c.purpose || !c.consent) throw Error("selection");
    const due = Math.max(c.due ?? 0, now);
    if (
      !enqueue(s, {
        lead: c.lead,
        id: crypto.randomUUID(),
        purpose: c.purpose,
        due,
        created: now,
        expires: due + 86400000,
        consent: "rehearsal-only",
      })
    )
      throw Error("selection");
  } else if (c.kind === "pause" || c.kind === "resume")
    s.paused = c.kind === "pause";
  else if (c.kind === "block" || c.kind === "resolve") {
    if (!c.lead) throw Error("selection");
    cancel(s, c.lead, c.kind === "block");
  } else if (c.kind === "ask" || c.kind === "confirm" || c.kind === "decline") {
    const job = next(s, now, () => true);
    if (!job || job.lead !== c.lead) throw Error("selection");
    if (c.kind === "decline") cancel(s, job.lead);
    else if (c.kind === "ask") {
      if (job.asked !== undefined) throw Error("selection");
      job.asked = now;
    } else {
      if (
        job.asked === undefined ||
        job.confirmed !== undefined ||
        now >= job.asked + readinessWindow
      )
        throw Error("selection");
      job.confirmed = now;
    }
  } else if (c.kind === "start") {
    const job = next(s, now, () => true);
    if (!job || !openSession(s, job, now, 120, 96)) throw Error("budget");
  } else if (c.kind === "answer" && s.active && !s.active.answered)
    s.active.answered = now;
  else if ((c.kind === "end" || c.kind === "unknown") && s.active) {
    finish(
      s,
      s.active.id,
      now,
      c.kind === "unknown"
        ? "unknown"
        : s.active.answered
          ? "answered"
          : "missed",
    );
  } else if (c.kind === "reset" && !s.active)
    Object.assign(s, emptyPilot(5000));
  else throw Error("selection");
  const values = {
    revision: revision + 1,
    state: s,
    updated_at: new Date().toISOString(),
  };
  const table = db.from("pilot_operations");
  const saved = await (
    row.data
      ? table.update(values).match({ ...owner, revision })
      : table.insert({ ...owner, ...values })
  )
    .select("revision")
    .single();
  if (!saved.data) throw Error("conflict");
  return { revision: revision + 1, state: s };
}
