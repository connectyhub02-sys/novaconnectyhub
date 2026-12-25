/**
 * Fim de fala em lugar barulhento. O serviço de voz espera silêncio para responder; no meio de um aeroporto o silêncio
 * nunca chega e a pessoa fica sem resposta. Aqui, quando a voz principal some e só sobra o fundo, vai silêncio no lugar dele.
 * Em ligação sem barulho não faz nada: a pausa já é silenciosa e o serviço percebe sozinho.
 */
const blockMs = 40;
const loud = 3e-5; // energia média de cerca de -45 dBFS: abaixo disto a pausa já é silenciosa
export function noiseGate() {
  let short = 0, quick = 0, peak = 0, waited = 0, fallen = 0, noisyFor = 0, hush = 0, used = 0;
  let held: Float32Array[] = [];
  const restart = () => { peak = 0; waited = 0; fallen = 0; noisyFor = 0; hush = 0; held = []; };
  return {
    /** Quantas vezes precisou agir nesta ligação. */
    used: () => used,
    /** waiting: o agente está calado, esperando a pessoa. Devolve o som a enviar. */
    pass(samples: Float32Array, waiting: boolean): Float32Array {
      let power = 0;
      for (const v of samples) power += v * v;
      power /= samples.length || 1;
      short += (power - short) * 0.05;
      quick += (power - quick) * 0.25;
      if (!waiting) { restart(); return samples; }
      waited += blockMs;
      if (hush > 0) {
        hush -= blockMs;
        held = [...held.slice(-5), samples];
        // A pessoa voltou a falar: envia também o quarto de segundo anterior, para não perder o começo da palavra.
        if (power > peak * 1.4) {
          const all = new Float32Array(held.reduce((n, b) => n + b.length, 0));
          let at = 0;
          for (const b of held) { all.set(b, at); at += b.length; }
          hush = 0; held = [];
          return all;
        }
        if (hush <= 0) { held = []; waited = 0; fallen = 0; noisyFor = 0; peak = 0; }
        return new Float32Array(samples.length);
      }
      if (waited < 600) return samples;
      peak = Math.max(peak, short);
      noisyFor = quick > loud ? noisyFor + blockMs : 0;
      fallen = quick > loud && short < peak * 0.5 ? fallen + blockMs : 0;
      if ((waited > 3000 && fallen >= 1000) || noisyFor > 20000) {
        hush = 2200; used++; held = [samples];
        return new Float32Array(samples.length);
      }
      return samples;
    },
  };
}
