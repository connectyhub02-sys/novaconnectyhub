import { ready, readinessWindow } from "./readiness";
export type Purpose = "return" | "support" | "demo" | "sdr";
type Job = {
  id: string;
  lead: string;
  purpose: Purpose;
  due: number;
  expires: number;
  consent: string;
  asked?: number;
  confirmed?: number;
  created: number;
};
type Session = {
  id: string;
  lead: string;
  start: number;
  answered?: number;
  limit: number;
  rate: number;
  reserve: number;
  purpose: Purpose | "inbound";
};
export type Pilot = {
  active: Session | null;
  waiting: Job[];
  blocked: string[];
  uncertain: string[];
  paused: boolean;
  history: {
    id: string;
    lead: string;
    result: string;
    seconds: number;
    credits: number;
    at: number;
  }[];
  seen: string[];
  spent: number;
  budget: number;
};
export function emptyPilot(budget = 0): Pilot {
  return {
    active: null,
    waiting: [],
    blocked: [],
    uncertain: [],
    paused: true,
    history: [],
    seen: [],
    spent: 0,
    budget,
  };
}
export type CallEvent = {
  id: string;
  direction: "in" | "out";
  lead: string;
  result: string;
  video?: boolean;
};
export function onReceipt(s: Pilot, event: CallEvent) {
  if (!event.id || !event.lead || event.direction !== "in") return "ignore";
  const id = event.id;
  if (s.seen.includes(id)) return "ignore";
  if (["offered", "ended", "unknown"].includes(event.result)) return "review";
  s.seen = [id, ...s.seen].slice(0, 500);
  if (
    !["busy", "missed"].includes(event.result) ||
    s.uncertain.includes(event.lead) ||
    s.blocked.includes(event.lead) ||
    s.waiting.some((t) => t.lead === event.lead) ||
    s.active?.lead === event.lead
  )
    return "ignore";
  return event.video ? "offer-voice" : "offer-return";
}
export function enqueue(s: Pilot, job: Job) {
  s.waiting = s.waiting.filter((x) => x.expires > job.created);
  if (
    s.waiting.length >= 100 ||
    s.active?.lead === job.lead ||
    s.uncertain.includes(job.lead) ||
    !job.consent.trim() ||
    !job.id ||
    !job.lead ||
    job.expires <= job.due ||
    s.blocked.includes(job.lead) ||
    s.waiting.some((j) => j.lead === job.lead || j.id === job.id) ||
    s.history.some((h) => h.id === job.id)
  )
    return false;
  s.waiting.push({ ...job, asked: undefined, confirmed: undefined });
  return true;
}
export function cancel(s: Pilot, lead: string, block = false) {
  s.waiting = s.waiting.filter((x) => x.lead !== lead);
  s.uncertain = s.uncertain.filter((x) => x !== lead);
  if (block && !s.blocked.includes(lead)) s.blocked.push(lead);
}
export function next(
  s: Pilot,
  now: number,
  allowed: (lead: string, job: Job) => boolean,
) {
  if (s.active || s.paused) return;
  const rank = { return: 0, support: 1, demo: 2, sdr: 3 };
  return s.waiting
    .filter(
      (x) =>
        x.due <= now &&
        x.expires > now &&
        (x.asked === undefined || now < x.asked + readinessWindow) &&
        !s.blocked.includes(x.lead) &&
        !s.uncertain.includes(x.lead) &&
        allowed(x.lead, x),
    )
    .sort(
      (a, b) =>
        rank[a.purpose] - rank[b.purpose] ||
        a.due - b.due ||
        a.created - b.created,
    )[0];
}
// Internal, simulated credit ledger. Never charge the production wallet during a rehearsal.
export function openSession(
  s: Pilot,
  job: Pick<Job, "id" | "lead"> & { purpose: Session["purpose"] },
  now: number,
  seconds: number,
  rate: number,
) {
  const reserve = Math.max(5, Math.ceil((seconds * rate) / 60));
  if (
    s.active ||
    !job.id ||
    !job.lead ||
    !Number.isInteger(seconds) ||
    seconds < 1 ||
    seconds > 1800 ||
    !(rate > 0) ||
    reserve + s.spent > s.budget ||
    s.history.some((h) => h.id === job.id)
  )
    return false;
  if (
    job.purpose !== "inbound" &&
    (s.paused ||
      s.blocked.includes(job.lead) ||
      s.uncertain.includes(job.lead) ||
      !s.waiting.some(
        (t) =>
          t.id === job.id &&
          t.lead === job.lead &&
          t.purpose === job.purpose &&
          t.due <= now &&
          now < t.expires &&
          ready(t, now) &&
          t.consent.trim(),
      ))
  )
    return false;
  s.active = {
    id: job.id,
    lead: job.lead,
    purpose: job.purpose,
    start: now,
    rate,
    limit: seconds,
    reserve,
  };
  cancel(s, job.lead);
  return true;
}
export function finish(s: Pilot, id: string, at: number, result: string) {
  const a = s.active;
  if (!a || a.id !== id) return false;
  const seconds =
    a.answered === undefined
      ? 0
      : Math.min(a.limit, Math.max(0, Math.ceil((at - a.answered) / 1000)));
  const credits = seconds
    ? Math.min(a.reserve, Math.max(5, Math.ceil((seconds * a.rate) / 60)))
    : 0;
  s.spent += credits;
  s.history = [
    { id, lead: a.lead, seconds, credits, at, result },
    ...s.history,
  ].slice(0, 200);
  if (result === "unknown" && !s.uncertain.includes(a.lead))
    s.uncertain.push(a.lead);
  s.active = null;
  return true;
}
