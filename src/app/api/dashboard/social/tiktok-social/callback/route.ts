import { NextResponse, type NextRequest } from 'next/server';
import { getAppBaseUrl } from '@/lib/client-os/guided-oauth';
import { getMetaWorkspace } from '@/lib/meta/company-access';
import { matchesMetaOAuthCookie } from '@/lib/meta/oauth-state';
import { socialAccess } from '@/lib/social/access';
import { createServiceClient } from '@/lib/supabase/service';
import { claimTikTokSocialAttempt, finishTikTokSocial, tiktokSocialCookie } from '@/lib/tiktok-social/connection';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
/** TikTok returns here after the owner authorizes the account. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams, cookie = tiktokSocialCookie(), mine = request.cookies.get(cookie.name)?.value ?? '', code = q.get('code') ?? '';
  // TikTok's guide does not promise to bring the state back. Without it the cookie still says who started, and the code only works with the verifier kept for that attempt.
  const state = q.get('state') ?? mine; let shell: 'client' | 'admin' = 'client', status = 'error';
  try {
    const workspace = matchesMetaOAuthCookie(state, mine) ? await getMetaWorkspace().catch(() => null) : null;
    if (!workspace) throw Error('invalid');
    const client = createServiceClient(), attempt = await claimTikTokSocialAttempt(client, state, workspace.user.id); ({ shell } = attempt);
    if (!code || code.length > 2000) status = 'cancelled';
    else { await socialAccess(shell, attempt.organizationId, true, 'tiktok'); await finishTikTokSocial(client, attempt.organizationId, workspace.user.id, code, attempt.verifier); status = 'connected'; }
  } catch { /* the page explains without repeating what TikTok sent */ }
  const url = new URL(shell === 'admin' ? '/admin/conexoes' : '/dashboard/integracoes', getAppBaseUrl()); url.searchParams.set('tiktokSocial', status);
  const response = NextResponse.redirect(url); response.cookies.set(cookie.name, '', { ...cookie, maxAge: 0 }); response.headers.set('Cache-Control', 'private, no-store'); response.headers.set('Referrer-Policy', 'no-referrer'); return response;
}
