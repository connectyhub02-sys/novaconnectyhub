/**
 * Um único relógio de áudio para o SDK e para a ponte de voz.
 * No servidor não há placa de som: com a folga padrão (10 ms) qualquer disputa de CPU fazia o relógio parar por até 230 ms, e a voz picotava.
 * 64 ms = 1024 amostras, o mesmo bloco que o SDK já entrega à ligação.
 */
export const steadyLatency = 0.064;

const processor = `class Blocks extends AudioWorkletProcessor {
  constructor(o){super();this.n=o.processorOptions.size;this.a=new Float32Array(this.n);this.i=0}
  process(input){
    const ch=input[0]?.[0];
    for(let k=0;k<128;k++){
      this.a[this.i++]=ch?ch[k]:0;
      if(this.i===this.n){this.port.postMessage(this.a,[this.a.buffer]);this.a=new Float32Array(this.n);this.i=0}
    }
    return true;
  }
}registerProcessor("steady-blocks",Blocks)`;

const Native = globalThis.AudioContext;

/** Blocos em fila: ao contrário do ScriptProcessor, uma página atrasada não descarta som. */
export function blocks(ctx: AudioContext, size: number, receive: (samples: Float32Array<ArrayBuffer>) => void) {
  const node = new AudioWorkletNode(ctx, "steady-blocks", {
    numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 1, channelCountMode: "explicit", processorOptions: { size },
  });
  node.port.onmessage = (e) => receive(e.data);
  return node;
}

/** Chamar antes de conectar o SDK. Todo `new AudioContext()` da página passa a usar este mesmo relógio. */
export async function steadyAudio() {
  const ctx = new Native({ sampleRate: 16000, latencyHint: steadyLatency });
  const url = URL.createObjectURL(new Blob([processor], { type: "text/javascript" }));
  try {
    await ctx.audioWorklet.addModule(url);
  } finally {
    URL.revokeObjectURL(url);
  }
  await ctx.resume();

  // Fluxos criados aqui dentro viram ligação direta entre nós, sem passar por outra fila com relógio próprio.
  const local = new Map<string, AudioNode>();
  const destination = ctx.createMediaStreamDestination.bind(ctx);
  const source = ctx.createMediaStreamSource.bind(ctx);
  ctx.createMediaStreamDestination = () => {
    const node = destination();
    const tap = ctx.createGain();
    local.set(node.stream.id, tap);
    taps.set(node, tap);
    return node;
  };
  ctx.createMediaStreamSource = (stream: MediaStream) => {
    const tap = local.get(stream.id);
    if (!tap) return source(stream);
    const node = ctx.createGain();
    tap.connect(node);
    const disconnect = node.disconnect.bind(node) as () => void;
    node.disconnect = () => { disconnect(); try { tap.disconnect(node); } catch { /* já desligado */ } };
    return node as unknown as MediaStreamAudioSourceNode;
  };
  ctx.createScriptProcessor = ((size: number) => {
    const node = blocks(ctx, size || 1024, (samples) =>
      (node as unknown as { onaudioprocess?: (e: unknown) => void }).onaudioprocess?.({ inputBuffer: { getChannelData: () => samples } }));
    return node as unknown as ScriptProcessorNode;
  }) as typeof ctx.createScriptProcessor;
  window.AudioContext = function () { return ctx; } as unknown as typeof AudioContext;
  return ctx;
}

const taps = new WeakMap<AudioNode, GainNode>();
const connectNode = typeof AudioNode === "undefined" ? undefined : AudioNode.prototype.connect;
const disconnectNode = typeof AudioNode === "undefined" ? undefined : AudioNode.prototype.disconnect;
if (connectNode && disconnectNode) {
  AudioNode.prototype.connect = function (this: AudioNode, ...args: unknown[]) {
    const tap = taps.get(args[0] as AudioNode);
    if (tap) (connectNode as (n: AudioNode) => AudioNode).call(this, tap);
    return (connectNode as (...a: unknown[]) => AudioNode).apply(this, args);
  } as typeof AudioNode.prototype.connect;
  AudioNode.prototype.disconnect = function (this: AudioNode, ...args: unknown[]) {
    const tap = taps.get(args[0] as AudioNode);
    if (tap) try { (disconnectNode as (n: AudioNode) => void).call(this, tap); } catch { /* já desligado */ }
    return (disconnectNode as (...a: unknown[]) => void).apply(this, args);
  } as typeof AudioNode.prototype.disconnect;
}
