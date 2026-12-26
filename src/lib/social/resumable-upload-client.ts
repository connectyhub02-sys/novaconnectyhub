import { socialUploadPartBytes, type SocialUploadView } from './upload-policy';

export type ResumableUploadProgress = {
  phase: 'hashing' | 'uploading';
  percent: number;
  receivedBytes: number;
  totalBytes: number;
};

export async function resumableVideoUpload(
  file: File,
  url: string,
  signal: AbortSignal,
  progress: (message: string) => void,
  keepFile = true,
  onProgress?: (info: ResumableUploadProgress) => void,
  headers: Record<string, string> = {},
) {
  const hashes: string[] = [];
  for (let offset = 0; offset < file.size; offset += socialUploadPartBytes) {
    signal.throwIfAborted();
    const bytes = await file.slice(offset, offset + socialUploadPartBytes).arrayBuffer();
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    hashes.push(Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join(''));
    const processed = Math.min(offset + socialUploadPartBytes, file.size);
    const percent = file.size > 0 ? Math.round((processed / file.size) * 100) : 100;
    progress(`Identificando arquivo: ${percent}%`);
    onProgress?.({ phase: 'hashing', percent, receivedBytes: processed, totalBytes: file.size });
  }
  const request = async (target: string, body: BodyInit, type: string): Promise<SocialUploadView> => {
    signal.throwIfAborted();
    const response = await fetch(target, { method: 'POST', headers: { 'Content-Type': type, ...headers }, body, signal });
    const result = await response.json();
    if (!response.ok) throw Error(result.error ?? 'Não foi possível confirmar o envio. Selecione o mesmo arquivo para retomar.');
    return result;
  };
  let receipt = await request(url, JSON.stringify({ action: 'start', name: file.name, size: file.size, hashes, keepFile }), 'application/json');
  if (['processing', 'ready'].includes(receipt.status)) {
    onProgress?.({ phase: 'uploading', percent: 100, receivedBytes: file.size, totalBytes: file.size });
    return receipt;
  }
  if (receipt.status !== 'uploading') throw Error(receipt.error ?? 'Este envio expirou ou foi interrompido. Remova-o para começar novamente.');
  const offset = receipt.received;
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > file.size || (offset !== file.size && offset % socialUploadPartBytes !== 0)) throw Error('Progresso de upload inválido.');
  const initialPercent = file.size > 0 ? Math.round((offset / file.size) * 100) : 100;
  progress(`Enviando: ${initialPercent}%`);
  onProgress?.({ phase: 'uploading', percent: initialPercent, receivedBytes: offset, totalBytes: file.size });
  for (let pos = offset; pos < file.size; pos += socialUploadPartBytes) {
    receipt = await request(`${url}&action=part&id=${encodeURIComponent(receipt.id)}&part=${pos / socialUploadPartBytes + 1}`, file.slice(pos, pos + socialUploadPartBytes), 'application/octet-stream');
    const percent = file.size > 0 ? Math.round((receipt.received / file.size) * 100) : 100;
    progress(`Enviando: ${percent}%`);
    onProgress?.({ phase: 'uploading', percent, receivedBytes: receipt.received, totalBytes: file.size });
  }
  return request(url, JSON.stringify({ action: 'complete', id: receipt.id }), 'application/json');
}
