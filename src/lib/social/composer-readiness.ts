import { automationPlaces, postAutomationIssue } from './post-comments-model';
import { parseSocialDraft, type CreatorInfo, type SocialDraft } from './publishing-policy';

export type ComposerIssue = { field: string; message: string };
export function composerIssues(draft: SocialDraft, options: {
  mediaReady: boolean; compatibilityBlocks: string[]; creator: CreatorInfo | null;
  creatorLoading: boolean; commercialIncomplete: boolean; mediaDurationSec?: number | null;
}): ComposerIssue[] {
  const issues: ComposerIssue[] = [];
  if (!draft.mediaId || !options.mediaReady) issues.push({ field: 'publication-video', message: 'Escolha um vídeo e aguarde a validação do arquivo.' });
  if (!draft.title.trim()) issues.push({ field: 'publication-title', message: 'Informe o título do vídeo.' });
  if (!draft.targets.length) issues.push({ field: 'publication-targets', message: 'Escolha pelo menos uma rede para publicar.' });
  for (const message of new Set(options.compatibilityBlocks)) issues.push({ field: 'publication-video', message });
  if (typeof options.mediaDurationSec === 'number' && Number.isFinite(options.mediaDurationSec) && options.mediaDurationSec > 0) {
    const maxMs = Math.floor(options.mediaDurationSec * 1000);
    if (draft.targets.includes('tiktok') && typeof draft.tiktok.coverTimestampMs === 'number' && draft.tiktok.coverTimestampMs > maxMs) {
      issues.push({ field: 'publication-cover', message: 'O quadro escolhido para a capa do TikTok ultrapassa a duração do vídeo.' });
    }
    if (draft.targets.includes('instagram') && typeof draft.instagram?.thumbOffsetMs === 'number' && draft.instagram.thumbOffsetMs > maxMs) {
      issues.push({ field: 'publication-cover', message: 'O quadro escolhido para a capa do Instagram ultrapassa a duração do vídeo.' });
    }
  }
  if (draft.targets.includes('youtube') && typeof draft.youtube.madeForKids !== 'boolean') {
    issues.push({ field: 'publication-youtube', message: 'Informe se o vídeo do YouTube foi feito para crianças.' });
  }
  if (draft.targets.includes('whatsapp_groups') && !(draft.whatsapp?.targetIds?.length)) {
    issues.push({ field: 'publication-whatsapp', message: 'Escolha onde publicar no WhatsApp: Status, grupos ou canais.' });
  }
  if (draft.targets.includes('whatsapp_channel') && !(draft.whatsapp?.channelIds?.length)) {
    issues.push({ field: 'publication-whatsapp', message: 'Selecione o canal do WhatsApp.' });
  }
  if (draft.targets.includes('tiktok')) {
    if (!options.creator) issues.push({ field: 'publication-tiktok', message: options.creatorLoading ? 'Aguarde a consulta da conta TikTok.' : 'Selecione a conta em Contas conectadas e clique em Atualizar opções da conta.' });
    else if (!options.creator.privacy_level_options.includes(draft.tiktok.privacy)) issues.push({ field: 'publication-privacy', message: 'Escolha quem pode assistir ao vídeo no TikTok.' });
    if (options.commercialIncomplete) issues.push({ field: 'publication-tiktok', message: 'Informe se o conteúdo comercial promove sua marca ou uma parceria paga.' });
    if (draft.tiktok.branded && draft.tiktok.privacy === 'SELF_ONLY') issues.push({ field: 'publication-privacy', message: 'Parceria paga não pode usar a privacidade Somente eu.' });
    if (!draft.tiktok.consent) issues.push({ field: 'publication-consent', message: 'Confirme a autorização de envio deste conteúdo ao TikTok.' });
  }
  const comments = draft.comments?.mode === 'automation' && automationPlaces(draft.targets).length ? postAutomationIssue(draft.comments) : null;
  if (comments) issues.push({ field: 'publication-comments', message: comments });
  if (!issues.length) {
    try { parseSocialDraft(draft); }
    catch (error) { issues.push({ field: draft.targets.includes('youtube') ? 'publication-youtube' : 'publication-title', message: error instanceof Error ? error.message : 'Confira os dados da publicação.' }); }
  }
  return issues;
}

/** A delayed upload must never replace a title the author has already entered. */
export function selectUploadedVideo(draft: SocialDraft, id: string, name: string): SocialDraft {
  return { ...draft, mediaId: id, title: draft.title.trim() ? draft.title : name.replace(/\.[^.]+$/, '').slice(0, 100), tiktok: { ...draft.tiktok, consent: false } };
}
