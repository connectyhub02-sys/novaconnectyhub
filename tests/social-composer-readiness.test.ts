import { describe, expect, it } from 'vitest';
import { composerIssues, selectUploadedVideo } from '@/lib/social/composer-readiness';
import type { CreatorInfo, SocialDraft } from '@/lib/social/publishing-policy';

const creator: CreatorInfo = { creator_username: 'test', creator_nickname: 'Test', privacy_level_options: ['SELF_ONLY'], comment_disabled: false, duet_disabled: true, stitch_disabled: true, max_video_post_duration_sec: 3600 };
const draft: SocialDraft = { mediaId: '11111111-1111-4111-8111-111111111111', title: 'Título escrito pelo usuário', caption: 'Teste', targets: ['tiktok'], captions: {}, timezone: 'America/Sao_Paulo', youtube: { privacy: 'private', madeForKids: false, synthetic: false }, tiktok: { privacy: 'SELF_ONLY', comments: false, duet: false, stitch: false, ownBrand: false, branded: false, consent: true } };
const options = { mediaReady: true, compatibilityBlocks: [], creator, creatorLoading: false, commercialIncomplete: false };
describe('publication readiness', () => {
  it('accepts a complete new draft before any separate save', () => {
    expect(composerIssues(draft, options)).toEqual([]);
  });
  it('points to privacy and consent without silently choosing either', () => {
    const input = { ...draft, tiktok: { ...draft.tiktok, privacy: '', consent: false } };
    expect(composerIssues(input, options).map(i => i.field)).toEqual(['publication-privacy', 'publication-consent']);
    expect(input.tiktok.privacy).toBe('');
    expect(input.tiktok.consent).toBe(false);
  });
  it('explains missing media, destinations and connection instead of a disabled button', () => {
    expect(composerIssues({ ...draft, mediaId: '', targets: [] }, { ...options, mediaReady: false }).map(i => i.field)).toEqual(['publication-video', 'publication-targets']);
    expect(composerIssues(draft, { ...options, creator: null })[0].message).toContain('Contas conectadas');
  });
  it('blocks incompatible media and mandatory commercial disclosures', () => {
    expect(composerIssues(draft, { ...options, compatibilityBlocks: ['Vídeo excede duração'], commercialIncomplete: true }).map(i => i.field)).toEqual(['publication-video', 'publication-tiktok']);
  });
  it('preserves the edited title and caption when a delayed upload finishes, requiring renewed consent', () => {
    const next = selectUploadedVideo(draft, '22222222-2222-4222-8222-222222222222', 'filename.mp4');
    expect(next.title).toBe(draft.title);
    expect(next.caption).toBe(draft.caption);
    expect(next.mediaId).not.toBe(draft.mediaId);
    expect(next.tiktok.consent).toBe(false);
  });
  it('suggests a filename only when the title is empty', () => {
    expect(selectUploadedVideo({ ...draft, title: '' }, draft.mediaId, 'Teste.mp4').title).toBe('Teste');
  });
});
