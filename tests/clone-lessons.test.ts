import { describe, expect, it } from "vitest";
import { activeLessonLists, appendCloneLesson, normalizeCloneLessons, readLessonCandidate, scrubLessonText } from "@/lib/whatsapp/clone-lessons";
import { normalizeWhatsappCloneMemory } from "@/lib/whatsapp/agent-behavior";

const base = { why: "O cliente reclamou", trigger: "correction" as const, excerpt: "", conversationId: "c1", leadId: "l1", leadLabel: "Ana", at: "2026-12-14T12:00:00Z" };

describe("clone lessons", () => {
  it("keeps origin, counts repeats and never revives a discarded lesson", () => {
    let lessons = appendCloneLesson([], { ...base, id: "a", kind: "correction", text: "Confirmar o sabor antes de fechar o pedido." });
    lessons = appendCloneLesson(lessons, { ...base, id: "b", kind: "correction", text: "Confirmar o sabor antes de fechar o pedido!" });
    expect(lessons).toHaveLength(1);
    expect(lessons[0].seen).toBe(2);
    lessons = lessons.map(lesson => ({ ...lesson, status: "discarded" as const }));
    expect(appendCloneLesson(lessons, { ...base, id: "c", kind: "correction", text: "Confirmar o sabor antes de fechar o pedido." })[0].status).toBe("discarded");
    expect(activeLessonLists(lessons).correction).toEqual([]);
  });

  it("reads only real lessons from the model and strips contact data", () => {
    expect(readLessonCandidate({ lesson: null })).toBeNull();
    expect(readLessonCandidate({ lesson: { kind: "invalid", text: "qualquer coisa longa" } })).toBeNull();
    const lesson = readLessonCandidate({ lesson: { kind: "avoid", text: "Não mandar dois links seguidos.", why: "x", trigger: "correction", excerpt: "me liga 11 98765-4321 ou a@b.com https://x.com" } });
    expect(lesson?.excerpt).toBe("me liga [telefone] ou [e-mail] [link]");
    expect(scrubLessonText("+55 (11) 98765-4321")).toBe("[telefone]");
  });

  it("old memories without lessons still load", () => {
    const memory = normalizeWhatsappCloneMemory({ summary: "antigo", stylePatterns: ["curto"] });
    expect(memory.lessons).toEqual([]);
    expect(normalizeCloneLessons([{ id: "x", kind: "style", text: "Falar curto e direto." }])[0]).toMatchObject({ status: "active", seen: 1, trigger: "conversation" });
  });
});
