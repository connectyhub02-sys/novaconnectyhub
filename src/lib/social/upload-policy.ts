// Shared browser/server limits. Plan quotas may impose a lower limit.
export const socialUploadPartBytes = 8 * 1024 * 1024;
export const socialUploadMaxBytes = 2 * 1024 * 1024 * 1024;
export const socialUploadMaxSeconds = 60 * 60;
export type SocialUploadView = { id: string; name: string; size: number; received: number; status: string; error: string | null; expiresAt: string; mediaId: string | null };
export function uploadManifest(size: unknown, hashes: unknown): { size: number; hashes: string[] } {
  if (!Number.isSafeInteger(size) || (size as number) < 12 || (size as number) > socialUploadMaxBytes || !Array.isArray(hashes)
    || hashes.length !== Math.ceil((size as number) / socialUploadPartBytes) || hashes.some(h => typeof h !== 'string' || !/^[a-f0-9]{64}$/.test(h))) throw Error('Arquivo ou identificação dos blocos inválidos.');
  return { size: size as number, hashes };
}
export function uploadPartLength(size: number, part: number) {
  if (!Number.isInteger(part) || part < 1 || part > Math.ceil(size / socialUploadPartBytes)) throw Error('Bloco inválido.');
  return Math.min(socialUploadPartBytes, size - (part - 1) * socialUploadPartBytes);
}
