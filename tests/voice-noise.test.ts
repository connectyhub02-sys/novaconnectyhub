import { describe, expect, it } from "vitest";
import { noiseGate } from "@/lib/voice-pilot/noise";

const tone = (level: number) => Float32Array.from({ length: 640 }, (_, i) => Math.sin(i / 4) * level);
const run = (gate: ReturnType<typeof noiseGate>, level: number, seconds: number, waiting = true) =>
  Array.from({ length: Math.round(seconds * 25) }, () => gate.pass(tone(level), waiting));
const silent = (b: Float32Array) => b.every((v) => v === 0);

describe("fim de fala com barulho", () => {
  it("não mexe na ligação silenciosa, nem na pausa de quem pensa", () => {
    const gate = noiseGate();
    for (const [level, seconds] of [[0.15, 5], [0.002, 4], [0.15, 3], [0.002, 6]]) expect(run(gate, level, seconds).some(silent)).toBe(false);
    expect(gate.used()).toBe(0);
  });
  it("põe silêncio quando a voz some e só sobra o fundo", () => {
    const gate = noiseGate();
    expect(run(gate, 0.15, 5).some(silent)).toBe(false);
    const after = run(gate, 0.06, 4);
    expect(after.filter(silent).length).toBeGreaterThan(40);
    expect(gate.used()).toBeGreaterThan(0);
  });
  it("devolve o começo da palavra quando a pessoa volta a falar", () => {
    const gate = noiseGate();
    run(gate, 0.15, 5);
    let i = 0;
    while (!silent(gate.pass(tone(0.06), true)) && i++ < 200);
    run(gate, 0.06, 0.4);
    const back = gate.pass(tone(0.3), true);
    expect(back.length).toBe(640 * 6);
    expect(silent(back)).toBe(false);
  });
  it("não age enquanto o agente fala", () => {
    const gate = noiseGate();
    run(gate, 0.15, 5, false); run(gate, 0.06, 30, false);
    expect(gate.used()).toBe(0);
  });
});
