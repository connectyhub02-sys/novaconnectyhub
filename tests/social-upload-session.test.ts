import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearPendingUpload,
  formatBytesCompact,
  formatDurationShort,
  formatTimestampClock,
  readPendingUpload,
  savePendingUpload,
} from '@/lib/social/upload-session';

function stubStorage() {
  const store = new Map<string, string>();
  const sessionStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  vi.stubGlobal('window', { sessionStorage });
  return store;
}

afterEach(() => vi.unstubAllGlobals());

describe('pending upload session persistence and formatting', () => {
  it('isolates pending uploads per shell and company and clears cleanly', () => {
    stubStorage();
    savePendingUpload('client', 'org-a', { id: 'up-1', name: 'video-a.mp4', size: 1024 }, 1000);
    savePendingUpload('admin', 'org-a', { id: 'up-2', name: 'video-admin.mp4', size: 2048 }, 1000);

    expect(readPendingUpload('client', 'org-a', 2000)).toMatchObject({ id: 'up-1', name: 'video-a.mp4' });
    expect(readPendingUpload('client', 'org-b', 2000)).toBeNull();
    expect(readPendingUpload('admin', 'org-a', 2000)).toMatchObject({ id: 'up-2', name: 'video-admin.mp4' });

    clearPendingUpload('client', 'org-a');
    expect(readPendingUpload('client', 'org-a', 2000)).toBeNull();
    expect(readPendingUpload('admin', 'org-a', 2000)).not.toBeNull();
  });

  it('expires stale pending uploads older than 48 hours', () => {
    stubStorage();
    savePendingUpload('client', 'org-a', { id: 'up-old', name: 'old.mp4', size: 100 }, 1000);
    const after49h = 1000 + 49 * 60 * 60 * 1000;
    expect(readPendingUpload('client', 'org-a', after49h)).toBeNull();
  });

  it('formats bytes, durations and cover timestamps consistently', () => {
    expect(formatBytesCompact(512)).toBe('512 B');
    expect(formatDurationShort(100)).toBe('1m40s');
    expect(formatDurationShort(42)).toBe('42s');
    expect(formatTimestampClock(65000)).toBe('01:05');
  });
});
