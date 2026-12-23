import { expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { rehearsal } from "@/lib/voice-pilot/rehearsal";
import { emptyPilot } from "@/lib/voice-pilot/control";

it("ensaia a segunda ligação, prioriza o retorno autorizado e pausa sem efeito externo", async () => {
  const a = randomUUID(),
    b = randomUUID(),
    c = randomUUID();
  let saved = { state: emptyPilot(5000), revision: 0 };
  const db = {
    from(name: string) {
      if (name === "whatsapp_instances" || name === "leads")
        return {
          select() {
            return this;
          },
          eq() {
            return this;
          },
          single() {
            return { data: { id: "test" } };
          },
        };
      expect(name).toBe("pilot_operations");
      return {
        select() {
          return this;
        },
        match() {
          return this;
        },
        maybeSingle() {
          return { data: structuredClone(saved) };
        },
        update(values: typeof saved) {
          saved = structuredClone(values);
          return this;
        },
        single() {
          return { data: saved };
        },
      };
    },
  };
  const run = (
    kind: Parameters<typeof rehearsal>[1]["kind"],
    lead?: string,
    consent = true,
  ) =>
    rehearsal({ db, org: "org", user:"test" } as never, {
      kind,
      lead,
      consent,
      purpose: "sdr",
      revision: saved.revision,
    });
  const fetch = vi
    .spyOn(globalThis, "fetch")
    .mockRejectedValue(Error("sem rede"));
  try {
    await run("resume");
    await run("add", a);
    await run("add", c);
    await expect(run("start")).rejects.toThrow();
    await run("ask", a);
    await expect(run("start")).rejects.toThrow();
    await run("confirm", a);
    await run("start");
    await run("answer");
    expect(saved.state.active?.lead).toBe(a);
    await expect(run("busy", b, false)).rejects.toThrow();
    await run("video", b);
    await expect(run("busy", b)).rejects.toThrow();
    await run("end");
    expect(saved.state.active).toBeNull();
    await expect(run("start")).rejects.toThrow();
    await run("ask",b);
    await expect(run("confirm",c)).rejects.toThrow();
    await run("confirm",b);
    await run("start");
    expect(saved.state.active?.lead).toBe(b);
    expect(saved.state.waiting.map((j) => j.lead)).toEqual([c]);
    await run("busy", a);
    await run("pause");
    await run("end");
    expect(saved.state.active).toBeNull();
    await run("resume");
    await expect(run("start")).rejects.toThrow();
    await run("ask", a);
    await expect(run("start")).rejects.toThrow();
    await run("confirm", a);
    await run("start");
    await run("unknown");
    expect(saved.state.uncertain).toEqual([a]);
    await expect(run("add", a)).rejects.toThrow();
    await run("resolve", a);
    expect(saved.state.uncertain).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});
