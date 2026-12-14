/**
 * Learnings with their origin. Each lesson says what the agent learned, in which conversation,
 * why, and (once known) what happened next, so the owner can trust or discard it.
 */
export type CloneLessonKind = "style" | "phrase" | "sales" | "correction" | "avoid";
export type CloneLessonTrigger = "correction" | "sale" | "conversation";
export type CloneLesson = {
  id: string;
  kind: CloneLessonKind;
  text: string;
  why: string;
  trigger: CloneLessonTrigger;
  excerpt: string;
  conversationId: string | null;
  leadId: string | null;
  leadLabel: string | null;
  at: string;
  /** Seen again in later conversations. */
  seen: number;
  status: "active" | "discarded";
  /** Filled by the panel loader: did this customer buy after the lesson? */
  outcome?: { bought: boolean; total?: string | null } | null;
};

export const cloneLessonKinds: CloneLessonKind[] = ["style", "phrase", "sales", "correction", "avoid"];
const maxActiveLessons = 30;
const maxStoredLessons = 60;

const str = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const fold = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();

/** Lessons must never carry contact data: phones, e-mails and links are cut from the excerpt. */
export function scrubLessonText(value: string) {
  return value
    .replace(/https?:\/\/\S+/gi, "[link]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[e-mail]")
    .replace(/\+?\d[\d\s().-]{7,}\d/g, "[telefone]");
}

export function normalizeCloneLessons(value: unknown): CloneLesson[] {
  if (!Array.isArray(value)) return [];
  const lessons: CloneLesson[] = [];
  for (const raw of value.slice(0, maxStoredLessons)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const kind = cloneLessonKinds.includes(item.kind as CloneLessonKind) ? (item.kind as CloneLessonKind) : null;
    const text = str(item.text, 200);
    const id = str(item.id, 40);
    if (!kind || !text || !id) continue;
    lessons.push({
      id, kind, text,
      why: str(item.why, 240),
      trigger: (["correction", "sale", "conversation"] as const).includes(item.trigger as CloneLessonTrigger) ? (item.trigger as CloneLessonTrigger) : "conversation",
      excerpt: scrubLessonText(str(item.excerpt, 160)),
      conversationId: str(item.conversationId, 60) || null,
      leadId: str(item.leadId, 60) || null,
      leadLabel: str(item.leadLabel, 60) || null,
      at: str(item.at, 40) || new Date(0).toISOString(),
      seen: Math.max(1, Math.min(999, Number(item.seen) || 1)),
      status: item.status === "discarded" ? "discarded" : "active",
    });
  }
  return lessons;
}

/** Same lesson again only counts as seen once more; a discarded lesson is never brought back. */
export function appendCloneLesson(lessons: CloneLesson[], lesson: Omit<CloneLesson, "seen" | "status">) {
  const key = `${lesson.kind}:${fold(lesson.text)}`;
  const existing = lessons.find(item => `${item.kind}:${fold(item.text)}` === key);
  if (existing) {
    if (existing.status === "discarded") return lessons;
    return lessons.map(item => item === existing ? { ...item, seen: item.seen + 1, at: lesson.at } : item);
  }
  const next = [{ ...lesson, seen: 1, status: "active" as const }, ...lessons];
  // Keep the newest active lessons; corrections are kept first because they fix real mistakes.
  const active = next.filter(item => item.status === "active");
  if (active.length > maxActiveLessons) {
    const drop = [...active].sort((a, b) => (a.kind === "correction" ? 1 : 0) - (b.kind === "correction" ? 1 : 0) || a.seen - b.seen || a.at.localeCompare(b.at))[0];
    return next.filter(item => item !== drop).slice(0, maxStoredLessons);
  }
  return next.slice(0, maxStoredLessons);
}

export function activeLessonLists(lessons: CloneLesson[]) {
  const pick = (kind: CloneLessonKind) => lessons.filter(item => item.status === "active" && item.kind === kind).map(item => item.text);
  return { style: pick("style"), phrase: pick("phrase"), sales: pick("sales"), correction: pick("correction"), avoid: pick("avoid") };
}

/** Parses the model's answer; most conversations teach nothing new and return null. */
export function readLessonCandidate(value: unknown) {
  const root = value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  const lesson = root?.lesson && typeof root.lesson === "object" ? (root.lesson as Record<string, unknown>) : null;
  if (!lesson) return null;
  const kind = cloneLessonKinds.includes(lesson.kind as CloneLessonKind) ? (lesson.kind as CloneLessonKind) : null;
  const text = str(lesson.text, 200);
  if (!kind || text.length < 8) return null;
  return {
    kind, text,
    why: str(lesson.why, 240),
    trigger: (["correction", "sale", "conversation"] as const).includes(lesson.trigger as CloneLessonTrigger) ? (lesson.trigger as CloneLessonTrigger) : (kind === "correction" ? "correction" as const : "conversation" as const),
    excerpt: scrubLessonText(str(lesson.excerpt, 160)),
  };
}

export const cloneLessonKindLabels: Record<CloneLessonKind, string> = {
  style: "Jeito de falar", phrase: "Frase", sales: "Venda", correction: "Correção", avoid: "Evitar",
};
export const cloneLessonTriggerLabels: Record<CloneLessonTrigger, string> = {
  correction: "O cliente apontou um erro", sale: "Conversa que terminou em venda", conversation: "Conversa de atendimento",
};
