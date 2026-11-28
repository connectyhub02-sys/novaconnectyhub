/** ffprobe data is untrusted input; never use it to construct shell commands. */
export function displayDimensions(stream: { width?: unknown; height?: unknown; tags?: { rotate?: unknown }; side_data_list?: { rotation?: unknown }[]; sample_aspect_ratio?: string }) {
  const encodedWidth = Number(stream.width), encodedHeight = Number(stream.height);
  if (![encodedWidth, encodedHeight].every(n => Number.isInteger(n) && n > 0)) throw Error('Dimensões do vídeo inválidas.');
  const rawRotation = Number(stream.side_data_list?.find(s => s.rotation !== undefined)?.rotation ?? stream.tags?.rotate ?? 0);
  const rotation = ((rawRotation % 360) + 360) % 360;
  if (![0, 90, 180, 270].some(r => Math.abs(rotation - r) < 0.01)) throw Error('Rotação do vídeo não suportada. Exporte uma versão com a orientação aplicada.');
  const [numerator, denominator] = (stream.sample_aspect_ratio ?? '1:1').split(':').map(Number);
  const sar = numerator > 0 && denominator > 0 ? numerator / denominator : 1;
  const displayWidth = Math.round(encodedWidth * sar);
  const sideways = Math.abs(rotation - 90) < 0.01 || Math.abs(rotation - 270) < 0.01;
  return { width: sideways ? encodedHeight : displayWidth, height: sideways ? displayWidth : encodedHeight, rotation, encodedWidth, encodedHeight };
}
