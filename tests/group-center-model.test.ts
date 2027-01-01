import { describe, expect, it } from "vitest";
import { aiAnswers, filterChats, isLive, isQuestion, openQuestions, phoneForms, roomScore, roomState, weekDays } from "../src/lib/whatsapp/group-center-model";
import { attendanceDays, changeOf, readAttendanceCounts } from "../src/lib/client-os/attendance-performance-model";

const chat = (extra = {}) => ({ jid: "1@g.us", targetId: "t", kind: "group", name: "Clientes VIP", participants: 10, isAdmin: true, conversationId: null, last: null, questions: 0, reply: "off", replyLimit: 12, mutedUntil: null, privateInvites: true, room: { open: false, until: null, next: null }, automations: 0, pollOnAir: false, lockedBy: null, ...extra }) as never;

describe("groups, channels and Status in Atendimento", () => {
  it("counts only questions still without an answer", () => {
    expect(isQuestion("quanto custa?")).toBe(true); expect(isQuestion("bom dia")).toBe(false);
    const now = Date.parse("2027-01-01T12:30:00Z"), ask = (at: string, inbound = true, text = "Tem entrega?") => ({ inbound, text, at });
    expect(openQuestions([ask("2027-01-01T12:20:00Z"), ask("2027-01-01T12:10:00Z", true, "oi"), ask("2027-01-01T12:05:00Z"), ask("2027-01-01T12:00:00Z", false), ask("2027-01-01T11:00:00Z")], now)).toBe(2);
    const at = (minute: number) => `2027-01-01T12:${String(minute).padStart(2, "0")}:00.000Z`;
    const list = [{ side: "in", by: "person", text: "Antes?", at: at(0) }, { side: "in", by: "person", text: "Entrega hoje?", at: at(6) }, { side: "out", by: "ai", text: "Sim", at: at(7) }, { side: "in", by: "person", text: "Oi", at: at(8) }] as never;
    expect(roomScore(list, at(5))).toEqual({ asked: 1, answered: 1 });
  });
  it("filters by kind, questions, live and name", () => {
    const list = [chat(), chat({ jid: "2@g.us", name: "Ofertas", questions: 2 }), chat({ jid: "3@g.us", name: "Sala", room: { open: true, until: null, next: null } }), chat({ jid: "4@newsletter", kind: "channel", name: "Novidades" })];
    expect(filterChats(list, "group", "all", "")).toHaveLength(3);
    expect(filterChats(list, "group", "questions", "").map((c: { name: string }) => c.name)).toEqual(["Ofertas"]);
    expect(filterChats(list, "group", "live", "").map((c: { name: string }) => c.name)).toEqual(["Sala"]);
    expect(filterChats(list, "channel", "all", "novi")).toHaveLength(1);
    expect(isLive(chat({ pollOnAir: true }))).toBe(true);
  });
  it("never says the AI answers when the agent is off or someone took over", () => {
    const now = Date.parse("2027-01-01T12:00:00Z");
    expect(aiAnswers(chat({ reply: "mentions" }), true, now)).toBe(true);
    expect(aiAnswers(chat({ reply: "mentions" }), false, now)).toBe(false);
    expect(aiAnswers(chat({ reply: "all", mutedUntil: "2027-01-01T13:00:00Z" }), true, now)).toBe(false);
  });
  it("reads the days and both forms of a Brazilian mobile", () => {
    expect(weekDays([0, 1, 2, 3, 4, 5, 6])).toBe("Todo dia"); expect(weekDays([5, 1, 2, 3, 4])).toBe("Seg a sex"); expect(weekDays([1, 4])).toBe("Seg, Qui");
    expect(phoneForms("5547988887777")).toEqual(expect.arrayContaining(["5547988887777", "554788887777"]));
    const now = Date.parse("2027-01-01T12:30:00Z"), step = (phase: string, status: string, at: string) => ({ jid: "1@g.us", phase, status, scheduledFor: at, publishedAt: status === "published" ? at : null });
    expect(roomState([step("open", "published", "2027-01-01T12:00:00Z"), step("close", "scheduled", "2027-01-01T13:00:00Z")], "1@g.us", now)).toMatchObject({ open: true, until: "2027-01-01T13:00:00Z" });
    expect(roomState([step("open", "published", "2026-12-30T12:00:00Z")], "1@g.us", now).open).toBe(false);
  });
});
describe("Desempenho do atendimento", () => {
  it("fills quiet days, groups a long history by month and compares periods", () => {
    const day = (date: string, ai: number) => ({ date, ai, person: 1, leads: 2 });
    expect(attendanceDays([day("2027-01-02", 3)], "2027-01-01", "2027-01-03").map(d => d.ai)).toEqual([0, 3, 0]);
    const year = attendanceDays([day("2026-01-10", 3), day("2026-01-20", 4)], null, "2026-12-31");
    expect(year).toHaveLength(12); expect(year[0]).toEqual({ date: "2026-01-01", ai: 7, person: 2, leads: 4 });
    expect(changeOf(15, 10)).toBe(50); expect(changeOf(15, 0)).toBeNull(); expect(changeOf(15, undefined)).toBeNull();
    expect(readAttendanceCounts(null)).toMatchObject({ leads: 0, talks: 0, days: [] });
  });
});
