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
  const ctx = new AudioContext({
    sampleRate: 16000,
    latencyHint: "interactive",
  });
  await ctx.resume();
  const output = ctx.createMediaStreamDestination();
  const worklet = new Blob(
    [
      `class Input extends AudioWorkletProcessor {
    constructor(){super(); this.a=new Float32Array(640);this.i=0}
    process(input){
      const ch=input[0]?.[0];
      if(ch) for(const n of ch){
        this.a[this.i++]=n;
        if(this.i===this.a.length){this.port.postMessage(this.a);this.i=0}
      }
      return true;
    }
  }registerProcessor("remote-pcm",Input)`,
    ],
    { type: "text/javascript" },
  );
  const url = URL.createObjectURL(worklet);
  try {
    await ctx.audioWorklet.addModule(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  const capture = new AudioWorkletNode(ctx, "remote-pcm", {
    numberOfOutputs: 0,
    channelCount: 1,
    channelCountMode: "explicit",
  });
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
    capture(stream: MediaStream, send: (block: string) => void) {
      input?.disconnect();
      input = ctx.createMediaStreamSource(stream);
      capture.port.onmessage = (e) => send(pcm16(e.data));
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
      cursor = Math.max(cursor, ctx.currentTime + 0.01);
      source.start(cursor);
      cursor += buffer.duration;
    },
    interrupt,
    close() {
      interrupt();
      input?.disconnect();
      capture.port.close();
      output.stream.getTracks().forEach((t) => t.stop());
      return ctx.close();
    },
  };
}
