export type PhoneUploadState = { state: 'waiting' | 'opened' | 'sending' | 'checking' | 'ready' | 'failed' | 'expired'; percent?: number; mediaId?: string; error?: string };
export const phoneUploadPath = '/enviar-video';
