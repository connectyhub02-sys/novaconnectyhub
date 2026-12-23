import { describe, expect, it, vi, afterEach } from "vitest";
import { numbersBR, resolveContact } from "@/lib/voice-pilot/identity";
import {
  attendedSeconds,
  meeting,
  previewContact,
  selectedContacts,
} from "@/lib/voice-pilot/google";
import { pcm16, samplesFromPcm } from "@/lib/voice-pilot/audio";
import {
  cancel,
  enqueue,
  emptyPilot,
  finish,
  openSession,
  next,
  onReceipt,
} from "@/lib/voice-pilot/control";

afterEach(() => vi.unstubAllGlobals());
const target = "5547999991111",
  old = "554799991111";
const make = (n: string, lid: string) => ({
  jid: n + "@s.whatsapp.net",
  isInWhatsapp: true,
  lid,
});
it("não tenta alternar a conta do WhatsApp sem confirmação", () => {
  expect(numbersBR(target)).toEqual([target, old]);
  const a = [make(target, "a"), make(old, "b")];
  expect(resolveContact(target, a)).toBeNull();
  expect(resolveContact(target, a, old)).toBe(old);
  expect(resolveContact(target, [make(old, "a"), make(target, "a")])).toBe(
    target,
  );
  expect(resolveContact(target, [], old)).toBeNull();
});
it("preserva voz PCM e impõe os limites de amplitude", () => {
  const received = samplesFromPcm(
    pcm16(new Float32Array([-2, -0.4, 0, 0.3, 2])),
  );
  expect(received[0]).toBeCloseTo(-1);
  expect(received[3]).toBeCloseTo(0.3);
  expect(received[4]).toBeCloseTo(1);
  expect(() => samplesFromPcm(btoa("x"))).toThrow();
});
const job = {
  id: "a",
  lead: "L",
  purpose: "sdr" as const,
  due: 10,
  created: 0,
  expires: 50000,
  consent: "aceito",
};
describe("controle de uma linha", () => {
  it("prioriza retorno e revalida antes da discagem", () => {
    const s = emptyPilot(200);
    expect(enqueue(s, job)).toBe(true);
    expect(enqueue(s, job)).toBe(false);
    expect(enqueue(s, { ...job, lead: "b", id: "b", purpose: "return" })).toBe(
      true,
    );
    expect(next(s, 50, () => true)).toBeUndefined();
    s.paused = false;
    expect(next(s, 50, () => true)?.id).toBe("b");
    expect(next(s, 50, (id) => id !== "b")?.id).toBe("a");
    cancel(s, "b", true);
    expect(enqueue(s, { ...job, lead: "b", id: "c" })).toBe(false);
    expect(next(s, 60000, () => true)).toBeUndefined();
    expect(openSession(s, job, 100, 120, 96)).toBe(false);
    Object.assign(s.waiting[0],{asked:70,confirmed:80});
    expect(openSession(s, job, 100, 120, 96)).toBe(true);
    expect(next(s, 100, () => true)).toBeUndefined();
    expect(openSession(s, job, 100, 120, 96)).toBe(false);
    s.active!.answered = 2000;
    expect(finish(s, "a", 32000, "answered")).toBe(true);
    expect(finish(s, "a", 32000, "answered")).toBe(false);
    expect(s.spent).toBe(48);
  });
  it("não oferece retorno de outro atendente ou repetido", () => {
    const s = emptyPilot();
    const e = {
      id: "1",
      lead: "A",
      direction: "in" as const,
      result: "offered",
    };
    expect(onReceipt(s, e)).toBe("review");
    expect(onReceipt(s, { ...e, result: "answered_elsewhere" })).toBe("ignore");
    expect(onReceipt(s, { ...e, result: "busy" })).toBe("ignore");
    expect(onReceipt(s, { ...e, id: "2", result: "busy" })).toBe(
      "offer-return",
    );
    expect(onReceipt(s, { ...e, id: "2", result: "missed" })).toBe("ignore");
    expect(onReceipt(s, { ...e, id: "3", result: "missed", video: true })).toBe(
      "offer-voice",
    );
  });
  it("reserva somente com orçamento e não cobra sem atendimento", () => {
    const s = emptyPilot(150);
    s.paused = false;
    expect(enqueue(s, { ...job, consent: "" })).toBe(false);
    enqueue(s, job);
    Object.assign(s.waiting[0],{asked:70,confirmed:80});
    expect(openSession(s, job, 100, 120, 96)).toBe(false);
    expect(openSession(s, job, 100, 60, 96)).toBe(true);
    finish(s, job.id, 3000, "unknown");
    expect(s.spent).toBe(0);
    expect(s.uncertain).toContain("L");
  });
});
it("revisa números ambíguos e respeita seleção no Google", async () => {
  expect(
    previewContact({
      resourceName: "people/a",
      phoneNumbers: [{ value: old }, { value: target }],
    }).selectable,
  ).toBe(false);
  vi.stubGlobal("fetch", async () =>
    Response.json({
      responses: ["a", "b"].map((n) => ({
        person: { resourceName: "people/" + n, phoneNumbers: [{ value: old }] },
      })),
    }),
  );
  expect(await selectedContacts("fake", ["people/a"])).toHaveLength(1);
});
it("soma os intervalos sem contar reconexões sobrepostas", () => {
  const d = (s: number) => new Date(s * 1000).toISOString();
  expect(
    attendedSeconds([
      { startTime: d(0), endTime: d(60) },
      { startTime: d(40), endTime: d(100) },
      { startTime: d(120), endTime: d(180) },
    ]),
  ).toBe(160);
});
it("não infere presença em reunião inexistente ou ambígua", async () => {
  const b = {
    google_meet_url: "https://meet.google.com/abc-defg-hij",
    starts_at: "2026-12-12T12:00:00Z",
    ends_at: "2026-12-12T13:00:00Z",
  };
  for (const n of [0, 2]) {
    vi.stubGlobal("fetch", async () =>
      Response.json({
        conferenceRecords: Array(n).fill({
          name: "conferenceRecords/a",
          startTime: b.starts_at,
          endTime: b.ends_at,
        }),
      }),
    );
    expect(await meeting("test", b)).toEqual({ status: "review" });
  }
});
