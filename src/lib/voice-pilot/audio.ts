import { blocks, steadyAudio } from "./steady-audio";

/** Reserva antes de falar: absorve atraso da rede sem abrir buraco no meio da frase. */
const cushion = 0.15;

// WebSocket PCM16 mono. Only the contact's remote track can enter the recognizer.
export function pcm16(samples: Float32Array) {
  const bytes = new DataView(new ArrayBuffer(samples.length * 2));
  samples.forEach((v, i) =>
    bytes.setInt16(
      2 * i,
      Math.round(Math.max(-1, Math.min(1, v)) * 32767),
      true,
    ),
  );
  return btoa(String.fromCharCode(...new Uint8Array(bytes.buffer)));
}

export function samplesFromPcm(data: string) {
  const bytes = Uint8Array.from(atob(data), (v) => v.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  if (bytes.length % 2) throw Error("pcm");
  return Float32Array.from(
    { length: bytes.length / 2 },
    (_, i) => view.getInt16(2 * i, true) / 32768,
  );
}

export async function audioBridge() {
  const ctx = await steadyAudio();
  const output = ctx.createMediaStreamDestination();
  let receive: (samples: Float32Array<ArrayBuffer>) => void = () => {};
  const capture = blocks(ctx, 640, (samples) => receive(samples));
  capture.connect(ctx.destination);
  let gaps = 0, speaking = 0;
  const wall = performance.now(), clock = ctx.currentTime;
  let input: MediaStreamAudioSourceNode | undefined;
  let cursor = 0;
  const queued = new Set<AudioBufferSourceNode>();
  function interrupt() {
    for (const source of queued) {
      source.stop();
      source.disconnect();
    }
    queued.clear();
    cursor = 0;
  }
  return {
    stream: output.stream,
    capture(stream: MediaStream, send: (block: string) => void, clean: (samples: Float32Array) => Float32Array = (s) => s) {
      input?.disconnect();
      input = ctx.createMediaStreamSource(stream);
      receive = (samples) => send(pcm16(clean(samples)));
      input.connect(capture);
    },
    play(data: string, rate: number) {
      const samples = samplesFromPcm(data);
      if (!samples.length) return;
      const buffer = ctx.createBuffer(1, samples.length, rate);
      buffer.getChannelData(0).set(samples);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(output);
      queued.add(source);
      source.onended = () => {
        queued.delete(source);
        source.disconnect();
      };
      if (cursor < ctx.currentTime + 0.005) {
        // Fila vazia: começo de fala ou, se o último trecho acabou agora há pouco, um buraco real.
        if (cursor && ctx.currentTime - speaking < 0.4) gaps++;
        cursor = ctx.currentTime + cushion;
      }
      source.start(cursor);
      cursor += buffer.duration;
      speaking = cursor;
    },
    interrupt,
    /** Segundos de fala que ainda vão tocar. */
    pending: () => (queued.size ? Math.max(0, cursor - ctx.currentTime) : 0),
    /** Saúde do som nesta ligação: relógio perto de 1 e nenhum buraco. */
    health: () => ({ clock: Number(((ctx.currentTime - clock) / ((performance.now() - wall) / 1000)).toFixed(3)), gaps }),
    async close() {
      interrupt();
      input?.disconnect();
      capture.port.close();
      output.stream.getTracks().forEach((t) => t.stop());
      if (ctx.state !== "closed") await ctx.close();
    },
  };
}
