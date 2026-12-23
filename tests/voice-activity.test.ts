import { describe, it, expect } from "vitest";
import { activity, duration, type Call } from "@/lib/voice-pilot/activity";
import { audienceContact } from "@/lib/voice-pilot/audience";
const call: Call = {
  id: "one",
  at: "2026-12-23T02:30:00Z",
  ending: "0011",
  result: "ended",
  inbound: false,
  video: false,
  seconds: 102,
};
const calls = [
  call,
  {
    ...call,
    id: "two",
    at: "2026-12-23T14:00:00Z",
    inbound: true,
    seconds: null,
    ending: "1234",
  },
];
describe("Painel de ligações", () => {
  it("separa entradas e saídas por dia em Brasília e ignora durações ausentes", () => {
    expect(activity(calls, "", "")).toMatchObject({
      incoming: 1,
      outgoing: 1,
      total: 102,
      average: 102,
      measured: 1,
      bins: [
        { label: "22/12/2026", outgoing: 1 },
        { label: "23/12/2026", incoming: 1 },
      ],
    });
    expect(activity(calls, "in", "1234")).toMatchObject({
      outgoing: 0,
      total: null,
      average: null,
    });
    expect(activity(calls, "out", "1234").rows).toHaveLength(0);
    expect(duration(3722)).toBe("01:02:02");
    expect(duration(null)).toBe("—");
  });
  it("distingue duração zero e chamada sem duração", () => {
    expect(
      activity([...calls, { ...call, id: "zero", seconds: 0 }], "", ""),
    ).toMatchObject({ average: 51, measured: 2 });
  });
  it("respeita o opt-out e a temperatura e não corrige DDI por suposição", () => {
    const lead = {
      phone_number: "+55 (11) 99999-0000",
      display_name: "Contato",
    };
    expect(audienceContact(lead, true)).toBeNull();
    expect(
      audienceContact(
        { ...lead, metadata: { lead_qualification: { temperature: "hot" } } },
        true,
      )?.phone,
    ).toBe("5511999990000");
    expect(
      audienceContact({ ...lead, metadata: { whatsapp_opt_out: true } }, false),
    ).toBeNull();
    expect(
      audienceContact(
        { ...lead, metadata: { opt_out: { requested_at: "ontem" } } },
        false,
      ),
    ).toBeNull();
    expect(
      audienceContact({ ...lead, phone_number: "errado" }, false),
    ).toBeNull();
  });
});
