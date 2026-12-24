/** Altura de cada barra, de 0 a 1. O volume médio do trecho mostra a fala melhor que o pico isolado. */
export function peaks(samples: Float32Array, bars: number) {
  const size = samples.length / bars;
  const levels = Array.from({ length: bars }, (_, i) => {
    const from = Math.floor(i * size), to = Math.floor((i + 1) * size);
    let sum = 0;
    for (let n = from; n < to; n++) sum += samples[n] * samples[n];
    return to > from ? Math.sqrt(sum / (to - from)) : 0;
  });
  const top = Math.max(...levels);
  return levels.map((level) => (top > 0 ? Math.sqrt(level / top) : 0));
}
