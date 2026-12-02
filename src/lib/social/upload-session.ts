import type { SocialShell } from './policy';

export type PendingUploadRef = {
  id: string;
  name: string;
  size: number;
  savedAt: number;
};

const STORAGE_PREFIX = 'connectyhub:social-pending-upload:';
const MAX_PENDING_AGE_MS = 48 * 60 * 60 * 1000;

export function pendingUploadStorageKey(shell: SocialShell, companyId: string): string {
  return `${STORAGE_PREFIX}${shell}:${companyId}`;
}

export function readPendingUpload(shell: SocialShell, companyId: string, nowMs = Date.now()): PendingUploadRef | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(pendingUploadStorageKey(shell, companyId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingUploadRef>;
    if (typeof parsed.id !== 'string' || !parsed.id || typeof parsed.name !== 'string') return null;
    const savedAt = typeof parsed.savedAt === 'number' ? parsed.savedAt : nowMs;
    if (nowMs - savedAt > MAX_PENDING_AGE_MS) {
      window.sessionStorage.removeItem(pendingUploadStorageKey(shell, companyId));
      return null;
    }
    return { id: parsed.id, name: parsed.name, size: Number(parsed.size) || 0, savedAt };
  } catch {
    return null;
  }
}

export function savePendingUpload(shell: SocialShell, companyId: string, ref: Omit<PendingUploadRef, 'savedAt'>, nowMs = Date.now()): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(pendingUploadStorageKey(shell, companyId), JSON.stringify({ ...ref, savedAt: nowMs }));
  } catch {
    // Ignore storage quota or restricted browsing contexts.
  }
}

export function clearPendingUpload(shell: SocialShell, companyId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(pendingUploadStorageKey(shell, companyId));
  } catch {
    // Ignore restricted browsing contexts.
  }
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
}

export function formatDurationShort(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) return `${hrs}h${String(mins).padStart(2, '0')}m`;
  if (mins > 0) return `${mins}m${String(secs).padStart(2, '0')}s`;
  return `${secs}s`;
}

export function formatTimestampClock(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '00:00';
  const total = Math.floor(ms / 1000);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
