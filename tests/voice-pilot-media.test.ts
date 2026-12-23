import { it, vi, expect } from "vitest";
import { SceneMonitor } from "@/lib/voice-pilot/vision";
import { appointmentTools } from "@/lib/voice-pilot/appointments";

function simulation(write = true) {
  let active = true;
  const execute = vi.fn(async (name: string) =>
    name === "ver_horarios"
      ? { ok: true, horarios: [{ inicio: "13h" }] }
      : { ok: true },
  );
  const receipt = vi.fn(async () => ({ envio: "pendente" }));
  const session = appointmentTools(
    {
      enabled: true,
      context: "",
      outcome: { changed: false, actionUrls: [] },
      execute,
      declarations: ["ver_horarios", "agendar_horario", "cancelar"].map(
        (name) => ({ name, parameters: {}, description: "" }),
      ),
    },
    write,
    () => active,
    receipt,
  );
  const ask = (
    id: string,
    extra: Record<string, unknown> = {},
    lookup = false,
  ) =>
    session.invoke({
      tool_call_id: id,
      tool_name: lookup ? "ver_horarios" : "agendar_horario",
      parameters: {
        servico: "S1",
        item: "I1",
        ...(lookup ? {} : { inicio: "13h", confirmado: true }),
        ...extra,
      },
    });
  return {
    execute,
    receipt,
    ask,
    session,
    stop() {
      active = false;
    },
  };
}
it("reserva uma vez após escolha explícita da mesma vaga e do mesmo item", async () => {
  const { ask, execute, receipt } = simulation();
  expect(await ask("1")).toMatchObject({ ok: false });
  await ask("2", {}, true);
  for (const [i, change] of [
    { item: "I2" },
    { servico: "S2" },
    { pessoas: 2 },
    { inicio: "14h" },
    { confirmado: false },
  ].entries())
    expect(await ask("bad" + i, change)).toMatchObject({ ok: false });
  const [a, b] = await Promise.all([ask("3"), ask("3")]);
  expect(a).toEqual({ ok: true, envio: "pendente" });
  expect(b).toEqual(a);
  expect(await ask("4")).toMatchObject({ ok: false });
  expect(execute).toHaveBeenCalledTimes(2);
  expect(receipt).toHaveBeenCalledOnce();
});
it("não altera a agenda em consulta ou após o encerramento", async () => {
  for (const write of [false, true]) {
    const s = simulation(write);
    if (!write)
      expect(s.session.tools.map((t) => t.name)).toEqual(["ver_horarios"]);
    await s.ask("1", {}, true);
    if (write) s.stop();
    expect(await s.ask("2")).toMatchObject({ ok: false });
    expect(s.execute).toHaveBeenCalledOnce();
  }
});
it("não repete gravação com resultado incerto", async () => {
  const s = simulation();
  await s.ask("1", {}, true);
  s.execute.mockRejectedValueOnce(Error("timeout"));
  expect(await s.ask("2")).toMatchObject({ ok: false });
  expect(await s.ask("3")).toMatchObject({ ok: false });
  expect(s.execute).toHaveBeenCalledTimes(2);
});
it("descarta análise de cena anterior, aguarda estabilidade e limita os quadros", async () => {
  const m = new SceneMonitor(2),
    image = vi.fn(() => "jpeg"),
    send = vi.fn();
  const pixels = (v: number) => new Uint8ClampedArray([0, v, 0, 255]);
  m.change(pixels(0), 0);
  const analyze = vi.fn(async () => "tela");
  await m.consider(800, image, analyze, send);
  expect(image).not.toHaveBeenCalled();
  const old = m.consider(901, image, analyze, send);
  m.change(pixels(100), 902);
  await old;
  expect(send).not.toHaveBeenCalled();
  await m.consider(2000, image, analyze, send);
  await m.consider(3000, image, analyze, send);
  m.change(pixels(200), 3100);
  await m.consider(5000, image, analyze, send);
  expect(image).toHaveBeenCalledTimes(2);
  expect(send).toHaveBeenCalledOnce();
});
it("interrompe a análise ao desligar", async () => {
  const m = new SceneMonitor(),
    send = vi.fn();
  m.change(new Uint8ClampedArray(4), 0);
  const work = m.consider(
    2000,
    () => "image",
    async () => "result",
    send,
  );
  m.close();
  await work;
  expect(send).not.toHaveBeenCalled();
});
