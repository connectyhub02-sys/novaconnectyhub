'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  Film,
  Hash,
  Info,
  Loader2,
  Pause,
  RefreshCw,
  Scissors,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
} from 'lucide-react';
import { socialNetworkVisible, socialPath, type SocialShell } from '@/lib/social/policy';
import {
  captionIssue,
  composeNetworkCaption,
  targetLabels,
  youtubeCategories,
  type CreatorInfo,
  type SocialDraft,
  type Target,
  type VideoCheck,
} from '@/lib/social/publishing-policy';
import { composerIssues } from '@/lib/social/composer-readiness';
import { resumableVideoUpload } from '@/lib/social/resumable-upload-client';
import { autoAdaptSpec, videoCompatibility, youtubeLongWarning } from '@/lib/social/video-capabilities';
import { canSplit, isMoment, partsNeeded, tooLongToSplit } from '@/lib/social/video-parts';
import { youtubeFormat } from '@/lib/social/content-view';
import type { SocialUploadView } from '@/lib/social/upload-policy';
import type { SocialDestinationAccountSummary } from '@/lib/social/publishing';
import type { WhatsappPublishingOverview, WhatsappPublishingTarget } from '@/lib/social/whatsapp-delivery';
import {
  clearPendingUpload,
  formatBytesCompact,
  formatDurationShort,
  formatTimestampClock,
  readPendingUpload,
  savePendingUpload,
} from '@/lib/social/upload-session';
import { SocialBrandMark } from './social-brand-marks';
import { SocialVideoFilePicker } from './social-video-file-picker';
import { DateTimePicker } from './date-time-picker';
import { SocialVideoPhonePreview } from './social-video-phone-preview';

export type StudioMediaItem = {
  id: string;
  title: string;
  url: string;
  check: VideoCheck | null;
  retention?: { mode: string; state: string; due_at: string | null; deleted_at?: string | null } | null;
};

export type StudioOverview = {
  threadsReview?: boolean;
  facebookVideoEnabled?: boolean;
  resumableUploads?: boolean;
  media: StudioMediaItem[];
  accounts?: Record<Target, SocialDestinationAccountSummary>;
  whatsapp?: WhatsappPublishingOverview;
  metaPaused: boolean;
};

type UploadStage = 'idle' | 'hashing' | 'uploading' | 'validating' | 'ready' | 'paused' | 'error';

type UploadState = {
  stage: UploadStage;
  uploadId: string | null;
  fileName: string;
  sizeBytes: number;
  receivedBytes: number;
  percent: number;
  statusText: string;
  errorText: string;
};

type ReviewAccount = { target: string; accountId: string; connectionId: string | null; label: string };

const emptyUploadState = (): UploadState => ({
  stage: 'idle',
  uploadId: null,
  fileName: '',
  sizeBytes: 0,
  receivedBytes: 0,
  percent: 0,
  statusText: '',
  errorText: '',
});

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#101828] placeholder:text-slate-400 focus:border-[#2F5BEA] focus:outline-none focus:ring-2 focus:ring-[#2F5BEA]/20';
const secondaryButtonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
const primaryButtonClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#2F5BEA] px-5 py-2.5 text-sm font-semibold text-[#FFFFFF] shadow-sm transition hover:bg-[#234AD4] disabled:cursor-not-allowed disabled:opacity-50';

const networkShortNames: Record<Target, string> = {
  threads: 'Threads', x: 'X', linkedin: 'LinkedIn',
  tiktok: 'TikTok',
  instagram: 'Instagram Reels',
  instagram_story: 'Instagram Stories',
  facebook: 'Facebook',
  facebook_story: 'Facebook Stories',
  youtube: 'YouTube',
  whatsapp_status: 'WhatsApp Status',
  whatsapp_groups: 'WhatsApp Grupos',
  whatsapp_channel: 'Canal do WhatsApp',
};

const privacyLabels: Record<string, string> = {
  PUBLIC_TO_EVERYONE: 'Todos',
  MUTUAL_FOLLOW_FRIENDS: 'Amigos',
  FOLLOWER_OF_CREATOR: 'Seguidores',
  SELF_ONLY: 'Somente eu',
};

const ytPrivacyLabels: Record<string, string> = {
  private: 'Privado',
  unlisted: 'Não listado',
  public: 'Público',
};

function InfoHint({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="group relative inline-flex items-center align-middle">
      <button
        type="button"
        aria-label={text}
        aria-expanded={open}
        onClick={e => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(v => !v);
        }}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-slate-400 transition hover:bg-[#2F5BEA]/10 hover:text-[#2F5BEA] focus:outline-none focus:ring-2 focus:ring-[#2F5BEA]/30"
      >
        <Info size={13} aria-hidden="true" />
      </button>
      <span
        role="tooltip"
        style={{ backgroundColor: '#2F5BEA', color: '#FFFFFF' }}
        className={`pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-64 -translate-x-1/2 rounded-xl px-3.5 py-2.5 text-xs font-medium leading-relaxed shadow-lg ring-1 ring-blue-700/20 transition-opacity ${
          open ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
        }`}
      >
        {text}
      </span>
    </span>
  );
}

export function SocialVideoStudioComposer({
  shell,
  companyId,
  canManage,
  data,
  draft,
  selected,
  dirty,
  busy,
  error,
  message,
  schedule,
  commercial,
  creator,
  creatorLoading,
  commercialIncomplete,
  onChangeDraft,
  onSelectUploadedVideo,
  onCommercialChange,
  onReloadCreator,
  onScheduleChange,
  onSaveDraft,
  onPrepareReview,
  onApprovePost,
  onLeave,
  onRefreshOverview,
  onClearFeedback,
}: {
  shell: SocialShell;
  companyId: string;
  canManage: boolean;
  data: StudioOverview | null;
  draft: SocialDraft;
  selected: { id: string; revision: number } | null;
  dirty: boolean;
  busy: string;
  error: string;
  message: string;
  schedule: string;
  commercial: boolean;
  creator: CreatorInfo | null;
  creatorLoading: boolean;
  commercialIncomplete: boolean;
  onChangeDraft: (patch: Partial<SocialDraft>) => void;
  onSelectUploadedVideo: (id: string, name: string) => void;
  onCommercialChange: (enabled: boolean) => void;
  onReloadCreator: () => void;
  onScheduleChange: (value: string) => void;
  onSaveDraft: () => Promise<void>;
  onPrepareReview: (draftOverride?: SocialDraft) => Promise<ReviewAccount[] | null>;
  onApprovePost: (args: {
    accounts: ReviewAccount[];
    scheduledFor: string | null;
    tiktokConsent?: boolean;
  }) => Promise<void>;
  onLeave: () => void;
  onRefreshOverview: () => Promise<void>;
  onClearFeedback: () => void;
}) {
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const uploadAttemptRef = useRef(0);
  const pendingReadyRef = useRef<{ id: string; name: string } | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const [step, setStep] = useState<1 | 2 | 3>(() => (draft.mediaId ? 2 : 1));
  const [localBlobUrl, setLocalBlobUrl] = useState<string | null>(null);
  const [localMeta, setLocalMeta] = useState<{ duration: number; width: number; height: number } | null>(null);
  const [uploadLimits, setUploadLimits] = useState<{ enabled: boolean; maxBytes: number } | null>(null);
  const [uploadState, setUploadState] = useState<UploadState>(emptyUploadState);
  const [previewTarget, setPreviewTarget] = useState<Target>(() => draft.targets[0] ?? 'tiktok');
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [showIssues, setShowIssues] = useState(false);
  const [scheduleMode, setScheduleMode] = useState<'now' | 'schedule'>(() => (schedule ? 'schedule' : 'now'));
  const [reviewAccounts, setReviewAccounts] = useState<ReviewAccount[]>([]);
  const [finalConfirm, setFinalConfirm] = useState(false);
  const [refreshRetryNeeded, setRefreshRetryNeeded] = useState(false);
  const [waSearch, setWaSearch] = useState('');
  const [waTypeFilter, setWaTypeFilter] = useState<'all' | 'group' | 'newsletter'>('all');
  const [syncedWaTargets, setSyncedWaTargets] = useState<Record<string, WhatsappPublishingTarget[]>>({});
  const [waSyncingId, setWaSyncingId] = useState<string | null>(null);
  const [waSyncNotice, setWaSyncNotice] = useState('');
  const [previewSeekMs, setPreviewSeekMs] = useState<number | null>(null);
  const syncedWaOnceRef = useRef<Set<string>>(new Set());

  const uploadsUrl = `/api/dashboard/social/uploads?shell=${shell}&companyId=${encodeURIComponent(companyId)}`;
  const publishingUrl = `/api/dashboard/social/publishing?shell=${shell}&companyId=${encodeURIComponent(companyId)}`;

  const serverMedia = data?.media.find(m => m.id === draft.mediaId) ?? null;
  const activeVideoUrl = localBlobUrl ?? serverMedia?.url ?? null;
  const effectiveDurationSec = serverMedia?.check?.duration ?? localMeta?.duration ?? null;
  const effectiveHeight = serverMedia?.check?.height ?? localMeta?.height ?? null;

  // Clean up local object URL on unmount.
  useEffect(() => {
    return () => {
      uploadAbortRef.current?.abort();
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  // Keep preview tab aligned with chosen targets.
  useEffect(() => {
    if (draft.targets.length > 0 && !draft.targets.includes(previewTarget)) {
      setPreviewTarget(draft.targets[0]);
    }
  }, [draft.targets, previewTarget]);

  // If an existing draft with media is opened, move directly to Step 2 and mark ready.
  useEffect(() => {
    if (draft.mediaId && serverMedia && step === 1 && uploadState.stage === 'idle') {
      setStep(2);
      setUploadState({
        stage: 'ready',
        uploadId: serverMedia.id,
        fileName: serverMedia.title,
        sizeBytes: serverMedia.check?.sizeBytes ?? 0,
        receivedBytes: serverMedia.check?.sizeBytes ?? 0,
        percent: 100,
        statusText: 'Vídeo validado e pronto para publicar',
        errorText: '',
      });
    }
  }, [draft.mediaId, serverMedia, step, uploadState.stage]);

  // Restore pending upload after page reload so the user does not lose selection.
  useEffect(() => {
    if (draft.mediaId) return;
    const saved = readPendingUpload(shell, companyId);
    if (!saved) return;
    setStep(2);
    setUploadState({
      stage: 'validating',
      uploadId: saved.id,
      fileName: saved.name,
      sizeBytes: saved.size,
      receivedBytes: saved.size,
      percent: 100,
      statusText: 'Retomando verificação do vídeo enviado…',
      errorText: '',
    });
  }, [shell, companyId, draft.mediaId]);

  // Helper that completes automatic selection even if the overview refresh fails transiently.
  const finalizeReadyMedia = useCallback(
    async (id: string, name: string, attempt: number) => {
      pendingReadyRef.current = { id, name };
      try {
        await onRefreshOverview();
        if (uploadAttemptRef.current !== attempt) return;
        onSelectUploadedVideo(id, name);
        clearPendingUpload(shell, companyId);
        pendingReadyRef.current = null;
        setRefreshRetryNeeded(false);
        setUploadState(prev => ({
          ...prev,
          stage: 'ready',
          uploadId: id,
          fileName: prev.fileName || name,
          percent: 100,
          statusText: 'Pronto para publicar',
          errorText: '',
        }));
      } catch {
        if (uploadAttemptRef.current !== attempt) return;
        setRefreshRetryNeeded(true);
        setUploadState(prev => ({
          ...prev,
          stage: 'validating',
          uploadId: id,
          statusText: 'Vídeo validado no servidor. Atualizando seleção…',
          errorText: 'Falha temporária ao atualizar os dados. Tentando novamente automaticamente.',
        }));
      }
    },
    [companyId, onRefreshOverview, onSelectUploadedVideo, shell],
  );

  // Poll resumable upload status and also retry pendingReady selection if overview refresh failed.
  useEffect(() => {
    if (!data?.resumableUploads) return;
    let alive = true;
    const abort = new AbortController();

    const poll = async () => {
      const attempt = uploadAttemptRef.current;
      // Retry overview refresh if media was already ready but refresh failed earlier.
      if (pendingReadyRef.current) {
        const { id, name } = pendingReadyRef.current;
        await finalizeReadyMedia(id, name, attempt);
        return;
      }
      try {
        const res = await fetch(uploadsUrl, { cache: 'no-store', signal: abort.signal });
        const payload = await res.json();
        if (!res.ok || !alive) return;
        setUploadLimits({
          enabled: Boolean(payload.enabled),
          maxBytes: Number(payload.temporaryMaxBytes || payload.maxBytes) || 2 * 1024 * 1024 * 1024,
        });

        const trackedId = uploadState.uploadId;
        if (!trackedId || uploadState.stage === 'ready' || uploadState.stage === 'idle' || uploadState.stage === 'hashing' || uploadState.stage === 'uploading') {
          return;
        }
        const match = (payload.uploads as SocialUploadView[] | undefined)?.find(u => u.id === trackedId);
        if (!match || !alive || uploadAttemptRef.current !== attempt) return;

        if (match.status === 'ready') {
          await finalizeReadyMedia(match.id, match.name, attempt);
        } else if (match.status === 'failed') {
          clearPendingUpload(shell, companyId);
          setUploadState(prev => ({
            ...prev,
            stage: 'error',
            statusText: 'Validação não concluída',
            errorText: match.error ?? 'O arquivo não passou na validação técnica. Escolha outro vídeo MP4.',
          }));
        } else if (match.status === 'cancelled') {
          clearPendingUpload(shell, companyId);
          setUploadState(emptyUploadState());
          setStep(1);
        } else if (match.status === 'processing') {
          setUploadState(prev => ({
            ...prev,
            stage: 'validating',
            percent: 100,
            statusText: 'Validando formato e integridade no servidor…',
            errorText: '',
          }));
        }
      } catch {
        // Silent retry on next poll tick unless user explicitly acts.
      }
    };

    void poll();
    const timer = setInterval(() => {
      if (!document.hidden) void poll();
    }, 4000);
    return () => {
      alive = false;
      abort.abort();
      clearInterval(timer);
    };
  }, [companyId, data?.resumableUploads, finalizeReadyMedia, shell, uploadState.stage, uploadState.uploadId, uploadsUrl]);

  const startUpload = async (file: File) => {
    onClearFeedback();
    setShowIssues(false);
    setFinalConfirm(false);
    setRefreshRetryNeeded(false);

    // Abort any previous upload and invalidate stale async responses.
    const attempt = ++uploadAttemptRef.current;
    uploadAbortRef.current?.abort();
    pendingReadyRef.current = null;
    clearPendingUpload(shell, companyId);

    // Create immediate local preview URL and enter Step 2 right away (TikTok Studio style).
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    const nextBlobUrl = URL.createObjectURL(file);
    blobUrlRef.current = nextBlobUrl;
    setLocalBlobUrl(nextBlobUrl);
    setLocalMeta(null);
    setStep(2);

    // Clear previous mediaId while the new file uploads so stale video cannot be submitted.
    const baseName = file.name.replace(/\.[^.]+$/, '').slice(0, 100);
    onChangeDraft({
      mediaId: '',
      title: draft.title.trim() ? draft.title : baseName,
      tiktok: { ...draft.tiktok, consent: false, coverTimestampMs: undefined },
      instagram: { ...(draft.instagram ?? { shareToFeed: true }), thumbOffsetMs: undefined },
    });

    const maxBytes = data?.resumableUploads ? (uploadLimits?.maxBytes ?? 2 * 1024 * 1024 * 1024) : 100 * 1024 * 1024;
    if (file.size > maxBytes) {
      const limitLabel = maxBytes >= 1024 * 1024 * 1024
        ? `${(maxBytes / (1024 * 1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`
        : `${Math.round(maxBytes / 1024 / 1024)} MB`;
      setUploadState({
        stage: 'error',
        uploadId: null,
        fileName: file.name,
        sizeBytes: file.size,
        receivedBytes: 0,
        percent: 0,
        statusText: 'Arquivo acima do limite',
        errorText: `O limite atual para este envio é ${limitLabel}.`,
      });
      return;
    }

    const abort = new AbortController();
    uploadAbortRef.current = abort;
    setUploadState({
      stage: 'hashing',
      uploadId: null,
      fileName: file.name,
      sizeBytes: file.size,
      receivedBytes: 0,
      percent: 0,
      statusText: 'Preparando envio…',
      errorText: '',
    });

    // Always apply 24h auto-removal (`keepFile = false`) for new uploads in this publishing flow.
    if (data?.resumableUploads) {
      try {
        const result = await resumableVideoUpload(
          file,
          uploadsUrl,
          abort.signal,
          () => {},
          false,
          progress => {
            if (uploadAttemptRef.current !== attempt) return;
            setUploadState(prev => ({
              ...prev,
              stage: progress.phase === 'hashing' ? 'hashing' : 'uploading',
              receivedBytes: progress.receivedBytes,
              percent: progress.percent,
              statusText: progress.phase === 'hashing' ? `Preparando arquivo (${progress.percent}%)…` : `Enviando vídeo (${progress.percent}%)…`,
              errorText: '',
            }));
          },
        );
        if (uploadAttemptRef.current !== attempt) return;

        savePendingUpload(shell, companyId, { id: result.id, name: result.name, size: file.size });
        setUploadState(prev => ({
          ...prev,
          uploadId: result.id,
          receivedBytes: file.size,
          percent: 100,
        }));

        if (result.status === 'ready') {
          await finalizeReadyMedia(result.id, result.name, attempt);
        } else if (result.status === 'failed') {
          clearPendingUpload(shell, companyId);
          setUploadState(prev => ({
            ...prev,
            stage: 'error',
            statusText: 'Validação não concluída',
            errorText: result.error ?? 'O vídeo não pôde ser validado pelo servidor.',
          }));
        } else {
          setUploadState(prev => ({
            ...prev,
            stage: 'validating',
            statusText: 'Validando formato e integridade no servidor…',
            errorText: '',
          }));
        }
      } catch (e) {
        if (uploadAttemptRef.current !== attempt) return;
        if (abort.signal.aborted) {
          setUploadState(prev => ({
            ...prev,
            stage: 'paused',
            statusText: 'Envio pausado',
            errorText: 'Selecione o mesmo arquivo em Trocar vídeo para retomar de onde parou.',
          }));
        } else {
          setUploadState(prev => ({
            ...prev,
            stage: 'error',
            statusText: 'Envio interrompido',
            errorText: e instanceof Error ? e.message : 'Conexão interrompida. Selecione o mesmo arquivo para retomar.',
          }));
        }
      } finally {
        if (uploadAttemptRef.current === attempt) uploadAbortRef.current = null;
      }
      return;
    }

    // Direct upload fallback (when resumable uploads are disabled for this org/env).
    try {
      setUploadState(prev => ({ ...prev, stage: 'uploading', statusText: 'Enviando vídeo (0%)…' }));
      const uploaded = await new Promise<{ id: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', `${publishingUrl}&upload=1&keepFile=false&name=${encodeURIComponent(file.name)}`);
        xhr.setRequestHeader('Content-Type', 'video/mp4');
        xhr.timeout = 240000;
        abort.signal.addEventListener('abort', () => xhr.abort());
        xhr.upload.onprogress = ev => {
          if (!ev.lengthComputable || uploadAttemptRef.current !== attempt) return;
          const pct = Math.round((ev.loaded / ev.total) * 100);
          setUploadState(prev => ({
            ...prev,
            stage: pct >= 100 ? 'validating' : 'uploading',
            receivedBytes: ev.loaded,
            percent: pct,
            statusText: pct >= 100 ? 'Validando formato e integridade no servidor…' : `Enviando vídeo (${pct}%)…`,
          }));
        };
        xhr.onerror = () => reject(Error('Envio interrompido. Tente selecionar o arquivo novamente.'));
        xhr.ontimeout = () => reject(Error('O envio demorou mais que o esperado. Tente novamente.'));
        xhr.onabort = () => reject(Error('ABORTED'));
        xhr.onload = () => {
          try {
            const parsed = JSON.parse(xhr.responseText);
            if (xhr.status >= 400) reject(Error(parsed.error ?? 'Não foi possível validar o vídeo.'));
            else resolve(parsed);
          } catch {
            reject(Error('Não foi possível confirmar o envio. Tente novamente.'));
          }
        };
        xhr.send(file);
      });
      if (uploadAttemptRef.current !== attempt) return;
      await finalizeReadyMedia(uploaded.id, file.name, attempt);
    } catch (e) {
      if (uploadAttemptRef.current !== attempt) return;
      if (e instanceof Error && e.message === 'ABORTED') {
        setUploadState(prev => ({ ...prev, stage: 'paused', statusText: 'Envio cancelado', errorText: 'Selecione um vídeo para enviar.' }));
      } else {
        setUploadState(prev => ({
          ...prev,
          stage: 'error',
          statusText: 'Envio não concluído',
          errorText: e instanceof Error ? e.message : 'Não foi possível enviar o vídeo.',
        }));
      }
    } finally {
      if (uploadAttemptRef.current === attempt) uploadAbortRef.current = null;
    }
  };

  // Compatibility checks only for chosen networks (allowing automatic server-side trim/compression where supported).
  const compatibilityBlocks = draft.targets.flatMap(t => {
    if (!serverMedia) return [];
    if (serverMedia.check?.version !== 2) return ['Aguardando verificação técnica do arquivo.'];
    return [
      ...videoCompatibility(serverMedia.check, t, t === 'tiktok' ? creator : null, draft.facebookFormat, { allowAutoAdapt: true }).blocks,
      ...(t === 'facebook' && draft.facebookFormat==='video'&&draft.facebook?.isAiGenerated ? ['O rótulo de IA está disponível em Reels. Para vídeo completo com esse rótulo, use o Meta Business Suite.'] : []),
      ...(t === 'facebook' && draft.facebookFormat === 'video' && !data?.facebookVideoEnabled
        ? ['Vídeo convencional Facebook aguarda homologação. Use Reels ou outro destino.']
        : []),
    ];
  });

  const effectiveCheckForAdapt = serverMedia?.check
    ?? (effectiveDurationSec ? { duration: effectiveDurationSec, sizeBytes: uploadState.sizeBytes || undefined } : null);
  const activeAdaptations = draft.targets
    .map(target => ({
      target,
      spec: autoAdaptSpec(effectiveCheckForAdapt, target, draft.facebookFormat),
    }))
    .filter((entry): entry is { target: Target; spec: NonNullable<ReturnType<typeof autoAdaptSpec>> } => Boolean(entry.spec));

  // For Step 2 validation, TikTok consent is confirmed in Step 3 (Review), so we validate it there!
  const step2DraftForValidation: SocialDraft = {
    ...draft,
    title: draft.title.trim() || uploadState.fileName.replace(/\.[^.]+$/, '').slice(0, 100) || 'Publicação de vídeo',
    tiktok: { ...draft.tiktok, consent: true },
  };
  const step2Issues = composerIssues(step2DraftForValidation, {
    mediaReady: Boolean(serverMedia && uploadState.stage !== 'hashing' && uploadState.stage !== 'uploading' && uploadState.stage !== 'validating'),
    compatibilityBlocks,
    creator,
    creatorLoading,
    commercialIncomplete,
    mediaDurationSec: effectiveDurationSec,
  });

  const isVideoReadyOnServer = Boolean(serverMedia && draft.mediaId && uploadState.stage !== 'hashing' && uploadState.stage !== 'uploading' && uploadState.stage !== 'validating');
  const maxCaptionLimit = Math.min(5000, ...draft.targets.map(t =>
    t === 'x' ? 280 : t === 'threads' ? 500 : t === 'linkedin' ? 3000 :
    ['tiktok', 'instagram', 'instagram_story', 'whatsapp_status', 'whatsapp_groups'].includes(t) ? 2200 : 5000));
  const combinedCaptionLength = composeNetworkCaption(draft, draft.targets[0] ?? 'tiktok').length;
  const showTitleProminent = draft.targets.includes('youtube') || (draft.targets.includes('facebook') && draft.facebookFormat === 'video');
  const showCoverSelector = (draft.targets.includes('tiktok') || draft.targets.includes('instagram')) && effectiveDurationSec !== null && effectiveDurationSec > 0;
  const currentCoverMs = draft.tiktok.coverTimestampMs ?? draft.instagram?.thumbOffsetMs ?? 0;

  const waInstances = data?.whatsapp?.instances ?? [];
  const activeWaInstanceId =
    draft.whatsapp?.instanceId && waInstances.some(i => i.id === draft.whatsapp?.instanceId)
      ? draft.whatsapp.instanceId
      : waInstances[0]?.id ?? '';
  const activeWaInstance = waInstances.find(i => i.id === activeWaInstanceId) ?? null;
  const waInstanceTargets: WhatsappPublishingTarget[] =
    (activeWaInstanceId ? syncedWaTargets[activeWaInstanceId] : undefined)
    ?? (data?.whatsapp?.targets ?? []).filter(t => !activeWaInstanceId || t.instanceId === activeWaInstanceId);
  const waGroupTargets = waInstanceTargets.filter(t => t.type === 'group');
  const waChannelTargets = waInstanceTargets.filter(t => t.type === 'newsletter');
  const selectedWaTargetIds = [...new Set([...(draft.whatsapp?.targetIds ?? []), ...(draft.whatsapp?.channelIds ?? [])])].filter(id => waInstanceTargets.some(t => t.id === id));
  const waTargets: Target[] = ['whatsapp_status', 'whatsapp_groups', 'whatsapp_channel'];
  const waSelected = draft.targets.some(t => waTargets.includes(t));
  /** Groups and channels are ticked in one list and leave as two destinations. */
  const waPick = (ids: string[], base: Target[] = draft.targets): Pick<SocialDraft, 'targets' | 'whatsapp'> => {
    const channelIds = ids.filter(id => waChannelTargets.some(t => t.id === id)), targetIds = ids.filter(id => !channelIds.includes(id));
    const next = (['whatsapp_groups', 'whatsapp_channel'] as const).reduce<Target[]>((list, target) => {
      const wanted = target === 'whatsapp_groups' ? targetIds.length > 0 : channelIds.length > 0;
      return wanted === list.includes(target) ? list : wanted ? [...list, target] : list.filter(t => t !== target);
    }, base);
    // With nothing ticked the panel stays open, waiting for a choice.
    return { targets: next.some(t => waTargets.includes(t)) ? next : [...next, 'whatsapp_groups'], whatsapp: { instanceId: activeWaInstanceId, targetIds, channelIds } };
  };

  const syncWhatsappTargetsForInstance = useCallback(
    async (instanceId: string, force = false) => {
      if (!instanceId) return;
      if (!force && syncedWaOnceRef.current.has(instanceId)) return;
      syncedWaOnceRef.current.add(instanceId);
      setWaSyncingId(instanceId);
      setWaSyncNotice('');
      try {
        const res = await fetch('/api/dashboard/social/whatsapp-targets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ shell, companyId, instanceId }),
        });
        const payload = (await res.json().catch(() => ({}))) as {
          targets?: WhatsappPublishingTarget[];
          warnings?: string[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(payload.error ?? 'Não foi possível buscar grupos e canais deste WhatsApp.');
        }
        setSyncedWaTargets(prev => ({ ...prev, [instanceId]: payload.targets ?? [] }));
        if (payload.warnings?.length) setWaSyncNotice(payload.warnings[0]);
      } catch (e) {
        if (force) syncedWaOnceRef.current.delete(instanceId);
        setWaSyncNotice(e instanceof Error ? e.message : 'Não foi possível atualizar a lista agora.');
      } finally {
        setWaSyncingId(prev => (prev === instanceId ? null : prev));
      }
    },
    [companyId, shell],
  );

  // Automatically discover groups & channels linked to the connected number the moment WhatsApp is selected.
  useEffect(() => {
    if (!waSelected || !activeWaInstanceId) return;
    void syncWhatsappTargetsForInstance(activeWaInstanceId, false);
  }, [activeWaInstanceId, syncWhatsappTargetsForInstance, waSelected]);

  const handlePartsChange = (target: Target, on: boolean) => {
    onChangeDraft({ parts: [...(draft.parts ?? []).filter(t => t !== target), ...(on ? [target] : [])] });
  };

  const handleTrimStartChange = (target: Target, startSec: number) => {
    const rounded = Math.max(0, Math.round(startSec * 10) / 10);
    onChangeDraft({
      trims: {
        ...(draft.trims ?? {}),
        [target]: { startSec: rounded },
      },
    });
    setPreviewTarget(target);
    setPreviewSeekMs(Math.round(rounded * 1000));
  };

  const selectAllAvailableTargets = () => {
    if (data?.threadsReview) { onChangeDraft({targets:["threads"]}); return; }
    const next: Target[] = ['youtube', ...(['tiktok','threads','x','linkedin'] as const).filter(p=>socialNetworkVisible(p,shell)&&data?.accounts?.[p]?.availability?.enabled)];
    if (!data?.metaPaused) {
      next.push('instagram', 'instagram_story', 'facebook', 'facebook_story');
    }
    if (activeWaInstanceId) {
      next.push('whatsapp_status');
    }
    onChangeDraft({
      targets: next,
      ...(activeWaInstanceId ? waPick(selectedWaTargetIds, next) : {}),
    });
  };

  const focusField = (fieldId: string) => {
    const el = document.getElementById(fieldId);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.focus({ preventScroll: true });
  };

  const toggleTarget = (target: Target) => {
    const exists = draft.targets.includes(target);
    const nextTargets = exists ? draft.targets.filter(t => t !== target) : [...draft.targets, target];
    const patch: Partial<SocialDraft> = { targets: nextTargets };
    if (!exists && waTargets.includes(target) && activeWaInstanceId) {
      patch.whatsapp = waPick(selectedWaTargetIds).whatsapp;
    }
    onChangeDraft(patch);
    if (!exists) setPreviewTarget(target);
  };

  const toggleDestinationFamily = (family: 'threads' | 'x' | 'linkedin' | 'tiktok' | 'instagram' | 'facebook' | 'youtube' | 'whatsapp') => {
    if (family === 'threads' || family === 'x' || family === 'linkedin' || family === 'tiktok' || family === 'youtube') {
      toggleTarget(family);
      return;
    }
    if (family === 'instagram') {
      const active = draft.targets.includes('instagram') || draft.targets.includes('instagram_story');
      const next = active
        ? draft.targets.filter(t => t !== 'instagram' && t !== 'instagram_story')
        : [...draft.targets, 'instagram' as const];
      onChangeDraft({ targets: next });
      if (!active) setPreviewTarget('instagram');
      return;
    }
    if (family === 'facebook') {
      const active = draft.targets.includes('facebook') || draft.targets.includes('facebook_story');
      const next = active
        ? draft.targets.filter(t => t !== 'facebook' && t !== 'facebook_story')
        : [...draft.targets, 'facebook' as const];
      onChangeDraft({ targets: next });
      if (!active) setPreviewTarget('facebook');
      return;
    }
    const waActive = waSelected;
    const next = waActive
      ? draft.targets.filter(t => !waTargets.includes(t))
      : [...draft.targets, 'whatsapp_status' as const];
    onChangeDraft({
      targets: next,
      ...(!waActive && activeWaInstanceId ? waPick(selectedWaTargetIds, next) : {}),
    });
    if (!waActive) setPreviewTarget('whatsapp_status');
  };

  const handleCoverChange = (ms: number) => {
    const clamped = Math.max(0, Math.floor(ms));
    setPreviewSeekMs(null);
    onChangeDraft({
      tiktok: { ...draft.tiktok, coverTimestampMs: clamped },
      instagram: { ...(draft.instagram ?? { shareToFeed: true }), thumbOffsetMs: clamped },
    });
  };

  const handleContinueToReview = async () => {
    setShowIssues(true);
    onClearFeedback();
    if (!isVideoReadyOnServer) {
      focusField('publication-video');
      return;
    }
    if (scheduleMode === 'schedule' && !schedule) {
      focusField('publication-schedule');
      return;
    }
    if (step2Issues.length > 0) {
      focusField(step2Issues[0].field);
      return;
    }
    // Auto-fill title cleanly from filename if user didn't need to edit it (e.g., TikTok/Instagram only).
    const ensuredTitle = draft.title.trim() || serverMedia?.title.replace(/\.[^.]+$/, '').slice(0, 100) || 'Vídeo';
    const nextDraft = ensuredTitle !== draft.title ? { ...draft, title: ensuredTitle } : draft;
    if (ensuredTitle !== draft.title) onChangeDraft({ title: ensuredTitle });

    const accounts = await onPrepareReview(nextDraft);
    if (accounts) {
      setReviewAccounts(accounts);
      setFinalConfirm(false);
      setShowIssues(false);
      setStep(3);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleFinalPublish = async () => {
    if (!finalConfirm) return;
    if (draft.targets.includes('tiktok') && !draft.tiktok.consent) return;
    const scheduledIso = scheduleMode === 'schedule' && schedule ? new Date(schedule).toISOString() : null;
    await onApprovePost({
      accounts: reviewAccounts,
      scheduledFor: scheduledIso,
      tiktokConsent: draft.targets.includes('tiktok') ? draft.tiktok.consent : undefined,
    });
  };

  const accountForPreview = (() => {
    if (previewTarget === 'tiktok' && creator?.creator_username) return `@${creator.creator_username}`;
    if (waTargets.includes(previewTarget) && activeWaInstance) {
      return activeWaInstance.label;
    }
    const summary = data?.accounts?.[previewTarget];
    if (summary?.username) return `@${summary.username}`;
    if (summary?.label) return summary.label;
    return '@suaempresa';
  })();

  const maxLimitBytes = data?.resumableUploads ? (uploadLimits?.maxBytes ?? 2 * 1024 * 1024 * 1024) : 100 * 1024 * 1024;
  const maxLimitLabel = maxLimitBytes >= 1024 * 1024 * 1024
    ? `${(maxLimitBytes / (1024 * 1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`
    : `${Math.round(maxLimitBytes / 1024 / 1024)} MB`;

  return (
    <div className="space-y-5">
      {/* Clean 3-step indicator — single horizontal row on mobile (only active step shows title) */}
      <nav aria-label="Etapas da publicação" className="flex items-center justify-between gap-1.5 rounded-2xl border border-slate-200/90 bg-white px-3 py-2.5 shadow-xs sm:justify-start sm:gap-2 sm:px-4 sm:py-3">
        {[
          { num: 1 as const, label: 'Vídeo' },
          { num: 2 as const, label: 'Detalhes e redes' },
          { num: 3 as const, label: 'Revisar e publicar' },
        ].map((item, idx) => {
          const active = step === item.num;
          const completed = step > item.num;
          const clickable = item.num === 1 || (item.num === 2 && Boolean(activeVideoUrl || draft.mediaId)) || (item.num === 3 && reviewAccounts.length > 0 && !dirty);
          return (
            <div key={item.num} className={`flex items-center gap-1.5 sm:gap-2 ${idx < 2 ? 'min-w-0 flex-1 sm:flex-none' : 'shrink-0'}`}>
              <button
                type="button"
                disabled={!clickable || Boolean(busy)}
                onClick={() => clickable && setStep(item.num)}
                aria-current={active ? 'step' : undefined}
                aria-label={`${item.num}. ${item.label}`}
                className={`inline-flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-1.5 text-sm font-semibold transition sm:px-3 ${
                  active
                    ? 'bg-[#2F5BEA]/10 text-[#2F5BEA]'
                    : completed
                      ? 'text-[#101828] hover:bg-slate-100'
                      : 'text-slate-400'
                } disabled:cursor-default`}
              >
                <span
                  style={active || completed ? { color: '#FFFFFF' } : undefined}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${
                    active
                      ? 'bg-[#2F5BEA]'
                      : completed
                        ? 'bg-emerald-600'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {completed ? <Check size={12} /> : item.num}
                </span>
                <span className={active ? 'truncate' : 'hidden sm:inline'}>{item.label}</span>
              </button>
              {idx < 2 && (
                <>
                  <span className={`h-px flex-1 sm:hidden ${completed ? 'bg-emerald-300' : 'bg-slate-200'}`} aria-hidden="true" />
                  <span className="hidden text-slate-300 sm:inline" aria-hidden="true">/</span>
                </>
              )}
            </div>
          );
        })}
      </nav>

      {/* Global alerts */}
      {error && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {message && !error && (
        <div role="status" className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}

      {/* Hidden replace file input */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="video/mp4,.mp4"
        aria-label="Trocar arquivo de vídeo"
        hidden
        onChange={e => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void startUpload(f);
        }}
      />

      {/* ================= STEP 1: CLEAN UPLOAD (TIKTOK STUDIO STYLE) ================= */}
      {step === 1 && (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-8">
          <SocialVideoFilePicker
            variant="hero"
            disabled={!canManage || !data || Boolean(busy)}
            maxLabel={`MP4 · até ${maxLimitLabel} · até 60 minutos`}
            onSelect={file => void startUpload(file)}
          />
          {!canManage && (
            <p className="mt-4 text-center text-sm text-slate-600">
              Peça a um gestor desta empresa para carregar e publicar vídeos.
            </p>
          )}
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Film, title: 'Tamanho e duração', desc: `Até ${maxLimitLabel} (Instagram Reels: até 300 MB) · até 60 min.` },
              { icon: Upload, title: 'Formato aceito', desc: 'Vídeo MP4 (H.264 e áudio AAC) com retomada automática.' },
              { icon: Smartphone, title: 'Proporção ideal', desc: '9:16 vertical para Reels, TikTok e Shorts, ou 16:9 no YouTube.' },
              { icon: Clock, title: 'Exclusão em 24h', desc: 'Removido da ConnectyHub 24h após confirmação em todas as redes.' },
            ].map(spec => (
              <div key={spec.title} className="rounded-xl border border-slate-200/80 bg-[#F3F5F9]/60 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
                  <spec.icon size={15} className="text-[#2F5BEA]" aria-hidden="true" />
                  <span>{spec.title}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{spec.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================= STEP 2: EDITOR + LIVE TOP UPLOAD BAR + STICKY PHONE ================= */}
      {step === 2 && (
        <div className="space-y-4">
          {/* Thin top file & upload status bar (TikTok Studio style) */}
          <div
            id="publication-video"
            tabIndex={-1}
            className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-[#101828]">
                    {uploadState.fileName || serverMedia?.title || 'Vídeo selecionado'}
                  </p>
                  {effectiveHeight ? (
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {effectiveHeight >= 2160 ? '4K' : effectiveHeight >= 1080 ? '1080p' : `${effectiveHeight}p`}
                    </span>
                  ) : null}
                  {uploadState.stage === 'ready' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 size={13} aria-hidden="true" /> Pronto
                    </span>
                  )}
                  {(uploadState.stage === 'hashing' || uploadState.stage === 'uploading' || uploadState.stage === 'validating') && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2F5BEA]">
                      <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                      {uploadState.stage === 'validating' ? 'Validando…' : `${uploadState.percent}%`}
                    </span>
                  )}
                  {uploadState.stage === 'error' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                      <AlertCircle size={13} aria-hidden="true" /> Falhou
                    </span>
                  )}
                </div>

                <p className="mt-1 text-xs text-slate-600" role="status">
                  {uploadState.sizeBytes > 0 && (
                    <span>
                      {uploadState.stage === 'uploading'
                        ? `${formatBytesCompact(uploadState.receivedBytes)} / ${formatBytesCompact(uploadState.sizeBytes)}`
                        : formatBytesCompact(uploadState.sizeBytes)}
                      {' · '}
                    </span>
                  )}
                  {effectiveDurationSec ? <span>Duração: {formatDurationShort(effectiveDurationSec)} · </span> : null}
                  <span>{uploadState.statusText || (isVideoReadyOnServer ? 'Pronto para publicar' : 'Aguardando vídeo')}</span>
                </p>

                {uploadState.errorText && (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                    {uploadState.errorText}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {refreshRetryNeeded && (
                  <button
                    type="button"
                    className={secondaryButtonClass}
                    onClick={() => pendingReadyRef.current && void finalizeReadyMedia(pendingReadyRef.current.id, pendingReadyRef.current.name, uploadAttemptRef.current)}
                  >
                    <RefreshCw size={15} /> Atualizar agora
                  </button>
                )}
                {(uploadState.stage === 'hashing' || uploadState.stage === 'uploading') && (
                  <button
                    type="button"
                    className={secondaryButtonClass}
                    onClick={() => uploadAbortRef.current?.abort()}
                  >
                    <Pause size={15} /> Pausar
                  </button>
                )}
                <button
                  type="button"
                  disabled={!canManage || Boolean(busy)}
                  className={secondaryButtonClass}
                  onClick={() => replaceInputRef.current?.click()}
                >
                  <Upload size={15} /> Trocar vídeo
                </button>
                <button
                  type="button"
                  className={`${secondaryButtonClass} lg:hidden`}
                  onClick={() => setShowMobilePreview(v => !v)}
                >
                  <Eye size={15} /> {showMobilePreview ? 'Ocultar prévia' : 'Ver prévia'}
                </button>
              </div>
            </div>

            {/* Bottom progress line */}
            <div className="h-1 w-full bg-slate-100">
              <div
                className={`h-full transition-all duration-300 ${
                  uploadState.stage === 'ready'
                    ? 'bg-emerald-500'
                    : uploadState.stage === 'error'
                      ? 'bg-red-500'
                      : uploadState.stage === 'validating'
                        ? 'animate-pulse bg-[#2F5BEA]'
                        : 'bg-[#2F5BEA]'
                }`}
                style={{ width: `${uploadState.stage === 'idle' ? 0 : Math.max(6, uploadState.percent)}%` }}
              />
            </div>

            {/* Automatic per-destination trimming & size optimization info strip */}
            {activeAdaptations.length > 0 && (
              <div className="border-t border-blue-200/80 bg-[#2F5BEA]/[0.04] px-4 py-3 text-xs text-[#101828] sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 font-semibold text-[#2F5BEA]">
                    <Scissors size={14} aria-hidden="true" />
                    <span>Adaptação automática por rede (o vídeo original permanece intacto para as demais redes)</span>
                  </p>
                </div>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {activeAdaptations.map(({ target, spec }) => {
                    const splittable = canSplit(effectiveCheckForAdapt, target), inParts = splittable && Boolean(draft.parts?.includes(target));
                    const maxStart = !inParts && spec.needsTrim && spec.maxSeconds && effectiveDurationSec
                      ? Math.max(0, Math.floor(effectiveDurationSec - spec.maxSeconds))
                      : 0;
                    const startSec = Math.min(draft.trims?.[target]?.startSec ?? 0, maxStart);
                    const endSec = spec.maxSeconds ? Math.min(effectiveDurationSec ?? spec.maxSeconds, startSec + spec.maxSeconds) : effectiveDurationSec ?? 0;
                    return (
                      <div key={target} className="rounded-xl border border-blue-200/70 bg-white p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#101828]">
                            <SocialBrandMark brand={target} size={15} />
                            <span>{networkShortNames[target]}</span>
                          </span>
                          <span className="rounded-md bg-[#2F5BEA]/10 px-2 py-0.5 text-[11px] font-semibold text-[#2F5BEA]">
                            {inParts ? `${partsNeeded(effectiveCheckForAdapt, target)} partes, na ordem` : spec.needsTrim && spec.maxSeconds
                              ? `${formatTimestampClock(startSec * 1000)} – ${formatTimestampClock(endSec * 1000)} (${spec.maxSeconds}s)`
                              : `Otimizado ≤ ${Math.round((spec.maxBytes ?? 0) / 1024 / 1024)} MB`}
                          </span>
                        </div>
                        {splittable && (
                          <div role="radiogroup" aria-label={`Vídeo longo em ${networkShortNames[target]}`} className="mt-2 flex gap-1.5">
                            {([[true, 'Inteiro, em partes'], [false, 'Só um trecho']] as const).map(([value, name]) => (
                              <button key={name} type="button" role="radio" aria-checked={inParts === value} onClick={() => handlePartsChange(target, value)}
                                className={`min-h-8 rounded-lg border px-2.5 text-[11px] font-semibold ${inParts === value ? 'border-[#2F5BEA] bg-[#2F5BEA]/10 text-[#2F5BEA]' : 'border-slate-300 text-slate-600'}`}>{name}</button>
                            ))}
                          </div>
                        )}
                        {isMoment(target) && tooLongToSplit(effectiveCheckForAdapt) && (
                          <p className="mt-1.5 text-[11px] font-medium text-amber-800">Passa de 3 minutos: não é dividido. Vai só este trecho de 30 segundos. Se preferir, desmarque este lugar.</p>
                        )}
                        {spec.needsTrim && spec.needsCompress && spec.maxBytes && (
                          <p className="mt-1 text-[11px] text-slate-500">
                            Também otimizado automaticamente para até {Math.round(spec.maxBytes / 1024 / 1024)} MB.
                          </p>
                        )}
                        {spec.needsTrim && maxStart > 0 && (
                          <div className="mt-2">
                            <div className="flex items-center justify-between text-[11px] text-slate-500">
                              <span>Ajustar início do corte</span>
                              <span>início em {formatTimestampClock(startSec * 1000)}</span>
                            </div>
                            <input
                              type="range"
                              aria-label={`Início do corte para ${networkShortNames[target]}`}
                              min={0}
                              max={maxStart}
                              step={1}
                              value={Math.round(startSec)}
                              onChange={e => handleTrimStartChange(target, Number(e.target.value))}
                              className="mt-1 w-full accent-[#2F5BEA]"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {draft.targets.includes('youtube') && (effectiveDurationSec ?? 0) > 900 && (
              <p role="status" className="border-t border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-950 sm:px-5">{youtubeLongWarning}</p>
            )}

            {/* Technical compatibility warnings ONLY when there is a real non-adaptable block */}
            {compatibilityBlocks.length > 0 && (
              <div role="alert" className="border-t border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:px-5">
                <p className="font-semibold">Ajuste necessário para as redes escolhidas:</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {[...new Set(compatibilityBlocks)].map(block => (
                    <li key={block}>{block}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Mobile collapsible preview + cover frame right next to video */}
          {showMobilePreview && (
            <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs lg:hidden">
              <SocialVideoPhonePreview
                  facebookFormat={draft.facebookFormat}
                videoUrl={activeVideoUrl}
                coverTimestampMs={previewSeekMs ?? currentCoverMs}
                activeTarget={previewTarget}
                selectedTargets={draft.targets}
                onSelectTarget={setPreviewTarget}
                accountLabel={accountForPreview}
                title={draft.titles?.[previewTarget] ?? draft.title}
                captionText={composeNetworkCaption(draft, previewTarget)}
                onMetadataLoaded={setLocalMeta}
              />
              {showCoverSelector && (
                <div className="rounded-xl border border-slate-200 bg-[#F3F5F9]/70 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101828]">
                      <span>Quadro da capa</span>
                      <InfoHint text="Define o segundo exato do vídeo usado como capa no TikTok e no Instagram Reels. Arraste olhando o vídeo acima." />
                    </span>
                    <span className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-[#2F5BEA] ring-1 ring-slate-200">
                      {formatTimestampClock(currentCoverMs)}
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Selecionar quadro da capa do vídeo"
                    min={0}
                    max={Math.max(0, Math.floor((effectiveDurationSec ?? 0) * 1000))}
                    step={250}
                    value={Math.min(currentCoverMs, Math.floor((effectiveDurationSec ?? 0) * 1000))}
                    onChange={e => handleCoverChange(Number(e.target.value))}
                    className="mt-2.5 w-full accent-[#2F5BEA]"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                    <span>00:00</span>
                    <span>
                      {[draft.targets.includes('tiktok') && 'TikTok', draft.targets.includes('instagram') && 'Instagram'].filter(Boolean).join(' e ')}
                    </span>
                    <span>{formatTimestampClock((effectiveDurationSec ?? 0) * 1000)}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Main 2-column layout */}
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_310px]">
            {/* Left column: details & networks */}
            <div className="space-y-5">
              {/* 1. Destinations / connected accounts — all networks & inline WhatsApp side panel */}
              <section id="publication-targets" tabIndex={-1} className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#101828]">Onde publicar</h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Escolha apenas uma rede (como só WhatsApp) ou marque todas juntas. Cada destino respeita o seu limite automaticamente.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => (draft.targets.length > 0 ? onChangeDraft({ targets: [] }) : selectAllAvailableTargets())}
                      className="text-xs font-semibold text-slate-600 hover:text-[#2F5BEA] hover:underline"
                    >
                      {draft.targets.length > 0 ? 'Limpar seleção' : 'Selecionar todas'}
                    </button>
                    <Link
                      href={socialPath(shell, 'contas')}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-[#2F5BEA] hover:underline"
                    >
                      Gerenciar contas
                    </Link>
                  </div>
                </div>

                <div className="mt-4 grid items-start gap-2.5 sm:grid-cols-2">
                  {([
                    {
                      id: 'tiktok' as const,
                      label: 'TikTok',
                      checked: draft.targets.includes('tiktok'),
                      account: data?.accounts?.tiktok,
                      disabled: data?.accounts?.tiktok?.availability?.enabled !== true,
                      pills: null as Array<{ target: Target; label: string; active: boolean }> | null,
                    },
                    {
                      id: 'instagram' as const,
                      label: 'Instagram',
                      checked: draft.targets.includes('instagram') || draft.targets.includes('instagram_story'),
                      account: data?.accounts?.instagram,
                      disabled: Boolean(data?.metaPaused),
                      pills: [
                        { target: 'instagram' as const, label: 'Reels', active: draft.targets.includes('instagram') },
                        { target: 'instagram_story' as const, label: 'Stories', active: draft.targets.includes('instagram_story') },
                      ],
                    },
                    {
                      id: 'facebook' as const,
                      label: 'Facebook',
                      checked: draft.targets.includes('facebook') || draft.targets.includes('facebook_story'),
                      account: data?.accounts?.facebook,
                      disabled: Boolean(data?.metaPaused),
                      pills: [
                        { target: 'facebook' as const, label: draft.facebookFormat === 'video' ? 'Vídeo' : 'Reels (90s)', active: draft.targets.includes('facebook') },
                        { target: 'facebook_story' as const, label: 'Stories', active: draft.targets.includes('facebook_story') },
                      ],
                    },
                    {id: 'threads' as const,label:'Threads',checked:draft.targets.includes('threads'),account:data?.accounts?.threads,disabled:data?.accounts?.threads?.availability?.enabled!==true,pills:null as Array<{target:Target;label:string;active:boolean}>|null},
                    {id: 'x' as const,label:'X',checked:draft.targets.includes('x'),account:data?.accounts?.x,disabled:data?.accounts?.x?.availability?.enabled!==true,pills:null as Array<{target:Target;label:string;active:boolean}>|null},
                    {id: 'linkedin' as const,label:'LinkedIn',checked:draft.targets.includes('linkedin'),account:data?.accounts?.linkedin,disabled:data?.accounts?.linkedin?.availability?.enabled!==true,pills:null as Array<{target:Target;label:string;active:boolean}>|null},
                    {
                      id: 'youtube' as const,
                      label: 'YouTube',
                      checked: draft.targets.includes('youtube'),
                      account: data?.accounts?.youtube,
                      disabled: false,
                      pills: null as Array<{ target: Target; label: string; active: boolean }> | null,
                    },
                    {
                      id: 'whatsapp' as const,
                      label: 'WhatsApp',
                      checked: waSelected,
                      account: data?.accounts?.whatsapp_status,
                      disabled: false,
                      pills: null as Array<{ target: Target; label: string; active: boolean }> | null,
                    },
                  ]).filter(item => data?.threadsReview ? item.id === "threads" : socialNetworkVisible(item.id, shell)).map(item => {
                    const statusBadge = item.disabled
                      ? { text: 'Em breve · aguardando liberação', tone: 'text-amber-700 bg-amber-50' }
                      : item.id === 'whatsapp'
                        ? activeWaInstance
                          ? { text: activeWaInstance.label, tone: 'text-emerald-700 bg-emerald-50' }
                          : { text: 'Conectar WhatsApp', tone: 'text-slate-500 bg-slate-100' }
                        : item.account?.ready
                          ? { text: item.account.username ? `@${item.account.username}` : item.account.label ?? 'Conectada', tone: 'text-emerald-700 bg-emerald-50' }
                          : item.account?.needsSelection
                            ? { text: 'Selecionar conta', tone: 'text-amber-700 bg-amber-50' }
                            : { text: 'Não conectada', tone: 'text-slate-500 bg-slate-100' };

                    const waSubSummary =
                      item.id === 'whatsapp' && waSelected
                        ? [
                            draft.targets.includes('whatsapp_status') && 'Status',
                            selectedWaTargetIds.length > 0 && `${selectedWaTargetIds.length} destino(s)`,
                          ]
                            .filter(Boolean)
                            .join(' + ') || 'Escolha ao lado'
                        : null;

                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-3.5 transition ${
                          item.checked
                            ? 'border-[#2F5BEA] bg-[#2F5BEA]/[0.05] ring-1 ring-[#2F5BEA]'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                        } ${item.disabled ? 'opacity-55' : ''}`}
                      >
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={item.checked}
                          disabled={item.disabled}
                          onClick={() => toggleDestinationFamily(item.id)}
                          className="flex w-full items-center gap-3 text-left disabled:cursor-not-allowed"
                        >
                          <SocialBrandMark brand={item.id} size={28} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-[#101828]">{item.label}</span>
                              <span
                                style={item.checked ? { color: '#FFFFFF' } : undefined}
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                  item.checked ? 'border-[#2F5BEA] bg-[#2F5BEA]' : 'border-slate-300 bg-white'
                                }`}
                                aria-hidden="true"
                              >
                                {item.checked && <Check size={13} />}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <span className={`inline-block max-w-full truncate rounded-md px-2 py-0.5 text-[11px] font-medium ${statusBadge.tone}`}>
                                {statusBadge.text}
                              </span>
                              {waSubSummary && (
                                <span className="inline-block rounded-md bg-emerald-600/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                  {waSubSummary}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        {item.pills && !item.disabled && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-200/70 pt-2.5">
                            {item.pills.map(pill => (
                              <button
                                key={pill.target}
                                type="button"
                                aria-pressed={pill.active}
                                onClick={() => toggleTarget(pill.target)}
                                style={pill.active ? { backgroundColor: '#2F5BEA', color: '#FFFFFF' } : undefined}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                  pill.active
                                    ? 'shadow-xs'
                                    : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-[#101828]'
                                }`}
                              >
                                {pill.active && <Check size={11} aria-hidden="true" />}
                                <span>{pill.label}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Inline WhatsApp destinations panel RIGHT NEXT TO the WhatsApp card */}
                  {waSelected && (() => {
                    const hasWaStatus = draft.targets.includes('whatsapp_status');
                    const normalizedWaQuery = waSearch.trim().toLocaleLowerCase('pt-BR');
                    const typedTargets =
                      waTypeFilter === 'group'
                        ? waGroupTargets
                        : waTypeFilter === 'newsletter'
                          ? waChannelTargets
                          : waInstanceTargets;
                    const filteredWaTargets = normalizedWaQuery
                      ? typedTargets.filter(t => t.name.toLocaleLowerCase('pt-BR').includes(normalizedWaQuery))
                      : typedTargets;
                    const whatsappConnectHref = shell === 'admin' ? '/admin/whatsapp/agentes' : '/dashboard/whatsapp';

                    const toggleWaTargetItem = (targetId: string) => {
                      const exists = selectedWaTargetIds.includes(targetId);
                      const nextIds = exists
                        ? selectedWaTargetIds.filter(id => id !== targetId)
                        : [...selectedWaTargetIds, targetId].slice(0, 50);
                      if (!exists) setPreviewTarget(waChannelTargets.some(t => t.id === targetId) ? 'whatsapp_channel' : 'whatsapp_groups');
                      onChangeDraft(waPick(nextIds));
                    };

                    return (
                      <div
                        id="publication-whatsapp"
                        tabIndex={-1}
                        className="space-y-2.5 rounded-xl border border-emerald-300/80 bg-emerald-50/40 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#101828]">
                            Destinos neste WhatsApp
                          </span>
                          {activeWaInstanceId && (
                            <button
                              type="button"
                              disabled={waSyncingId === activeWaInstanceId}
                              onClick={() => void syncWhatsappTargetsForInstance(activeWaInstanceId, true)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2F5BEA] hover:underline disabled:opacity-50"
                            >
                              <RefreshCw size={11} className={waSyncingId === activeWaInstanceId ? 'animate-spin' : ''} aria-hidden="true" />
                              {waSyncingId === activeWaInstanceId ? 'Buscando…' : 'Atualizar'}
                            </button>
                          )}
                        </div>

                        {waInstances.length === 0 ? (
                          <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-950">
                            Conecte um WhatsApp em{' '}
                            <Link href={whatsappConnectHref} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                              {shell === 'admin' ? 'Agentes internos' : 'Conexão WhatsApp'}
                            </Link>{' '}
                            para carregar Status, grupos e canais aqui.
                          </div>
                        ) : (
                          <>
                            {waInstances.length > 1 && (
                              <select
                                aria-label="Escolher número do WhatsApp"
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#101828]"
                                value={activeWaInstanceId}
                                onChange={e =>
                                  onChangeDraft({
                                    targets: hasWaStatus ? draft.targets.filter(t => t === 'whatsapp_status' || !waTargets.includes(t)) : [...draft.targets.filter(t => !waTargets.includes(t)), 'whatsapp_groups'],
                                    whatsapp: { instanceId: e.target.value, targetIds: [], channelIds: [] },
                                  })
                                }
                              >
                                {waInstances.map(inst => (
                                  <option key={inst.id} value={inst.id}>
                                    {inst.label}
                                  </option>
                                ))}
                              </select>
                            )}

                            {/* Status toggle (always available on connected number) */}
                            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-[#101828]">
                              <span className="inline-flex items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  className="h-3.5 w-3.5 accent-[#2F5BEA]"
                                  checked={hasWaStatus}
                                  onChange={() => toggleTarget('whatsapp_status')}
                                />
                                <span>Status (até 30s)</span>
                                <InfoHint text="Publica no Status do WhatsApp conectado. Se o vídeo passar de 30 segundos, cortamos automaticamente em 30s (você pode ajustar o início no topo)." />
                              </span>
                              <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">24h</span>
                            </label>

                            {/* Groups & Channels discovered automatically for this number */}
                            {waSyncingId === activeWaInstanceId && waInstanceTargets.length === 0 ? (
                              <p className="flex items-center gap-2 py-2 text-xs text-slate-600" role="status">
                                <Loader2 size={13} className="animate-spin text-[#2F5BEA]" />
                                Buscando grupos e canais deste número…
                              </p>
                            ) : waInstanceTargets.length === 0 ? (
                              <p className="text-[11px] leading-relaxed text-slate-600">
                                Nenhum grupo ou canal encontrado neste número. O Status já está pronto para publicar.
                              </p>
                            ) : (
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex flex-wrap gap-1">
                                    {([
                                      { key: 'all' as const, label: `Todos (${waInstanceTargets.length})` },
                                      ...(waGroupTargets.length > 0 ? [{ key: 'group' as const, label: `Grupos (${waGroupTargets.length})` }] : []),
                                      ...(waChannelTargets.length > 0 ? [{ key: 'newsletter' as const, label: `Canais (${waChannelTargets.length})` }] : []),
                                    ]).map(tab => (
                                      <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setWaTypeFilter(tab.key)}
                                        style={waTypeFilter === tab.key ? { backgroundColor: '#2F5BEA', color: '#FFFFFF' } : undefined}
                                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold transition ${
                                          waTypeFilter === tab.key ? '' : 'border border-slate-200 bg-white text-slate-600 hover:text-[#101828]'
                                        }`}
                                      >
                                        {tab.label}
                                      </button>
                                    ))}
                                  </div>
                                  <div className="flex items-center gap-2 text-[11px] font-semibold text-[#2F5BEA]">
                                    <button
                                      type="button"
                                      className="hover:underline"
                                      onClick={() => {
                                        const ids = typedTargets.slice(0, 50).map(t => t.id);
                                        onChangeDraft(waPick(ids));
                                      }}
                                    >
                                      Todos
                                    </button>
                                    {selectedWaTargetIds.length > 0 && (
                                      <button
                                        type="button"
                                        className="text-slate-500 hover:underline"
                                        onClick={() =>
                                          onChangeDraft(waPick([]))
                                        }
                                      >
                                        Limpar
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {waInstanceTargets.length > 4 && (
                                  <div className="relative">
                                    <Search size={12} className="pointer-events-none absolute left-2.5 top-2 text-slate-400" aria-hidden="true" />
                                    <input
                                      type="search"
                                      value={waSearch}
                                      onChange={e => setWaSearch(e.target.value)}
                                      placeholder="Filtrar grupos e canais…"
                                      className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-7 pr-2.5 text-xs text-[#101828] placeholder:text-slate-400 focus:border-[#2F5BEA] focus:outline-none"
                                    />
                                  </div>
                                )}

                                <div className="max-h-40 space-y-1 overflow-y-auto pr-0.5">
                                  {filteredWaTargets.map(targetItem => {
                                    const isPicked = selectedWaTargetIds.includes(targetItem.id);
                                    return (
                                      <label
                                        key={targetItem.id}
                                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2 py-1.5 text-xs transition ${
                                          isPicked ? 'border-[#2F5BEA]/50 bg-white ring-1 ring-[#2F5BEA]/30' : 'border-slate-200 bg-white hover:bg-slate-50'
                                        }`}
                                      >
                                        <span className="flex min-w-0 items-center gap-2">
                                          <input
                                            type="checkbox"
                                            className="h-3.5 w-3.5 shrink-0 accent-[#2F5BEA]"
                                            checked={isPicked}
                                            onChange={() => toggleWaTargetItem(targetItem.id)}
                                          />
                                          <span className="truncate font-medium text-[#101828]">{targetItem.name}</span>
                                        </span>
                                        <span
                                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                            targetItem.type === 'newsletter'
                                              ? 'bg-blue-50 text-[#2F5BEA]'
                                              : 'bg-slate-100 text-slate-600'
                                          }`}
                                        >
                                          {targetItem.type === 'newsletter' ? 'Canal' : 'Grupo'}
                                        </span>
                                      </label>
                                    );
                                  })}
                                  {filteredWaTargets.length === 0 && (
                                    <p className="py-2 text-center text-[11px] text-slate-500">
                                      Nenhum resultado para “{waSearch}”.
                                    </p>
                                  )}
                                </div>
                              </div>
                            )}

                            {waSyncNotice && (
                              <p className="text-[11px] text-amber-800">{waSyncNotice}</p>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </section>

              {/* 2. Content: Title, Description, Hashtags, Cover Frame */}
              <section className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#101828]">Detalhes da publicação</h2>
                  <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    Como o texto é publicado
                    <InfoHint text="No YouTube, o Título vai no título do vídeo e Descrição + Hashtags vão na descrição. No TikTok, Reels e WhatsApp, Descrição + Hashtags vão juntos como legenda. Instagram Stories e Facebook Stories exibem apenas o vídeo, sem legenda escrita." />
                  </span>
                </div>

                {showTitleProminent && (
                  <label className="block space-y-1.5 text-sm font-medium text-[#101828]">
                    <span className="inline-flex items-center gap-1.5">
                      <span>Título do vídeo {draft.targets.includes('youtube') ? '(YouTube)' : ''}</span>
                      <InfoHint text="Exibido como título principal no YouTube e usado para identificar o post no seu histórico. No TikTok, Instagram e Facebook, apenas a Descrição e as Hashtags são publicadas." />
                    </span>
                    <input
                      id="publication-title"
                      className={inputClass}
                      value={draft.title}
                      maxLength={100}
                      placeholder="Ex.: Conheça a nova coleção"
                      onChange={e => onChangeDraft({ title: e.target.value })}
                    />
                    <span className="block text-right text-xs font-normal text-slate-400">{draft.title.length}/100</span>
                  </label>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="publication-caption" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#101828]">
                    <span>Descrição</span>
                    <InfoHint text="Texto principal da legenda no TikTok, Instagram e Facebook, e campo de descrição do vídeo no YouTube." />
                  </label>
                  <div className="overflow-hidden rounded-xl border border-slate-300 bg-white focus-within:border-[#2F5BEA] focus-within:ring-2 focus-within:ring-[#2F5BEA]/20">
                    <textarea
                      id="publication-caption"
                      rows={4}
                      maxLength={5000}
                      placeholder="Escreva a legenda do seu vídeo…"
                      value={draft.caption}
                      onChange={e => onChangeDraft({ caption: e.target.value })}
                      className="w-full resize-y border-0 bg-transparent px-3.5 py-2.5 text-sm text-[#101828] placeholder:text-slate-400 focus:outline-none"
                    />
                    <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-500">
                      <button
                        type="button"
                        onClick={() => document.getElementById('publication-hashtags')?.focus()}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-slate-600 hover:bg-slate-200/70 hover:text-[#101828]"
                      >
                        <Hash size={13} aria-hidden="true" /> Hashtags
                      </button>
                      <span className={combinedCaptionLength > maxCaptionLimit ? 'font-semibold text-red-600' : ''}>
                        {combinedCaptionLength}/{maxCaptionLimit}
                      </span>
                    </div>
                  </div>
                </div>

                <label className="block space-y-1.5 text-sm font-medium text-[#101828]">
                  <span className="inline-flex items-center gap-1.5">
                    <span>Hashtags (opcional)</span>
                    <InfoHint text="São adicionadas automaticamente ao final da descrição em todas as redes selecionadas (separadas das tags internas do YouTube)." />
                  </span>
                  <input
                    id="publication-hashtags"
                    className={inputClass}
                    value={draft.hashtags ?? ''}
                    maxLength={1000}
                    placeholder="#novacolecao #suamarca #reels"
                    onChange={e => onChangeDraft({ hashtags: e.target.value })}
                  />
                  <span className="block text-xs font-normal text-slate-500">
                    Anexadas automaticamente ao final da descrição nas redes escolhidas.
                  </span>
                </label>

                {!showTitleProminent && (
                  <div className="rounded-xl border border-slate-200/80 bg-[#F3F5F9]/50 px-3.5 py-2.5">
                    <div className="text-xs font-semibold text-slate-600 flex items-center justify-between">
                      <span>Nome interno da publicação ({draft.title || 'automático'})</span>
                    </div>
                    <div className="mt-3">
                      <input
                        id="publication-title"
                        className={inputClass}
                        value={draft.title}
                        maxLength={100}
                        placeholder="Nome para identificar no histórico"
                        onChange={e => onChangeDraft({ title: e.target.value })}
                      />
                    </div>
                  </div>
                )}
              </section>

              {/* 3. Network-specific settings side-by-side on desktop (ONLY for TikTok, YouTube and Meta; WhatsApp lives inline above) */}
              {draft.targets.length > 0 && (() => {
                const hasTikTok = draft.targets.includes('tiktok');
                const hasYouTube = draft.targets.includes('youtube');
                const hasInstagramReel = draft.targets.includes('instagram');
                const hasInstagramStory = draft.targets.includes('instagram_story');
                const hasInstagram = hasInstagramReel || hasInstagramStory;
                const hasFacebookReel = draft.targets.includes('facebook');
                const hasFacebookStory = draft.targets.includes('facebook_story');
                const hasFacebook = hasFacebookReel || hasFacebookStory;
                const hasMeta = hasInstagram || hasFacebook;
                const cardCount = Number(hasTikTok) + Number(hasYouTube) + Number(hasMeta);
                if (cardCount === 0) return null;
                return (
                  <div className={`grid items-start gap-4 ${cardCount > 1 ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
                    {hasTikTok && (
                      <section id="publication-tiktok" tabIndex={-1} className="space-y-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5">
                            <SocialBrandMark brand="tiktok" size={22} />
                            <div>
                              <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#101828]">
                                <span>TikTok</span>
                                <InfoHint text="O TikTok libera publicação direta apenas para vídeos do feed. Stories do TikTok continuam exclusivos do aplicativo." />
                              </h3>
                              {creator && (
                                <p className="text-xs text-slate-500">
                                  @{creator.creator_username} · até {formatDurationShort(creator.max_video_post_duration_sec)}
                                </p>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="text-xs font-semibold text-[#2F5BEA] hover:underline disabled:opacity-50"
                            disabled={Boolean(busy) || creatorLoading || !canManage}
                            onClick={onReloadCreator}
                          >
                            Atualizar
                          </button>
                        </div>

                        {creatorLoading && (
                          <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
                            <Loader2 size={15} className="animate-spin text-[#2F5BEA]" /> Consultando conta TikTok…
                          </p>
                        )}

                        {!creator && !creatorLoading && (
                          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                            Conecte sua conta TikTok em{' '}
                            <Link href={socialPath(shell, 'contas')} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                              Contas conectadas
                            </Link>{' '}
                            e clique em <strong>Atualizar</strong>.
                          </div>
                        )}

                        {creator && (
                          <>
                            <label className="block space-y-1.5 text-sm font-medium text-[#101828]">
                              <span className="inline-flex items-center gap-1.5">
                                <span>Quem pode assistir?</span>
                                <InfoHint text="Define quem pode ver este vídeo no TikTok, conforme as opções liberadas para a sua conta." />
                              </span>
                              {creator.privateOnlyUntilAudit && (
                                <span className="block rounded-lg bg-amber-50 p-3 text-xs text-amber-950">
                                  O TikTok exige uma conta privada e a opção “Somente eu” até concluir a auditoria de publicação pública.
                                  Você ainda pode consultar as métricas dos vídeos públicos autorizados.
                                </span>
                              )}
                              <select
                                id="publication-privacy"
                                aria-invalid={showIssues && !draft.tiktok.privacy}
                                className={inputClass}
                                value={draft.tiktok.privacy}
                                onChange={e => onChangeDraft({ tiktok: { ...draft.tiktok, privacy: e.target.value, consent: false } })}
                              >
                                <option value="">Escolha a privacidade</option>
                                {creator.privacy_level_options.map(opt => (
                                  <option key={opt} value={opt} disabled={draft.tiktok.branded && opt === 'SELF_ONLY'}>
                                    {privacyLabels[opt] ?? opt}
                                  </option>
                                ))}
                              </select>
                            </label>

                            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F3F5F9]/50 px-3 py-2.5 text-xs sm:text-sm">
                              <span className="inline-flex items-center gap-1.5 font-medium text-[#101828]">
                                <Sparkles size={15} className="shrink-0 text-[#2F5BEA]" aria-hidden="true" />
                                <span>Conteúdo gerado por IA</span>
                                <InfoHint text="Aplica o aviso oficial do TikTok indicando que o vídeo teve cenas, voz ou imagem geradas ou alteradas por IA." />
                              </span>
                              <input
                                type="checkbox"
                                className="h-4 w-4 shrink-0 accent-[#2F5BEA]"
                                checked={Boolean(draft.tiktok.isAigc)}
                                onChange={e => onChangeDraft({ tiktok: { ...draft.tiktok, isAigc: e.target.checked, consent: false } })}
                              />
                            </label>

                            <div className="rounded-xl border border-slate-200/80 px-3.5 py-2.5">
                              <div className="flex items-center justify-between text-xs font-semibold text-[#101828] sm:text-sm">
                                <span>Interações e conteúdo comercial</span>
                              </div>
                              <div className="mt-3 space-y-3 border-t border-slate-100 pt-3 text-xs">
                                <div className="space-y-1.5">
                                  <p className="font-semibold text-slate-600">Permitir interações no vídeo:</p>
                                  <div className="flex flex-wrap gap-2">
                                    {([
                                      { key: 'comments' as const, label: 'Comentários', hint: 'Permite que o público comente no seu vídeo no TikTok.' },
                                      { key: 'duet' as const, label: 'Dueto', hint: 'Permite que outros usuários gravem um vídeo lado a lado com o seu.' },
                                      { key: 'stitch' as const, label: 'Costurar', hint: 'Permite que outros usuários usem até 5 segundos do seu vídeo para continuar o assunto.' },
                                    ]).map(item => {
                                      const disabled = creator[item.key === 'comments' ? 'comment_disabled' : item.key === 'duet' ? 'duet_disabled' : 'stitch_disabled'];
                                      return (
                                        <label
                                          key={item.key}
                                          className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium ${disabled ? 'opacity-50' : 'cursor-pointer hover:bg-slate-50'}`}
                                        >
                                          <input
                                            type="checkbox"
                                            className="h-3.5 w-3.5 accent-[#2F5BEA]"
                                            checked={draft.tiktok[item.key]}
                                            disabled={disabled}
                                            onChange={e => onChangeDraft({ tiktok: { ...draft.tiktok, [item.key]: e.target.checked, consent: false } })}
                                          />
                                          <span>{item.label}</span>
                                          <InfoHint text={item.hint} />
                                        </label>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="border-t border-slate-100 pt-3">
                                  <label className="flex cursor-pointer items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 font-medium text-[#101828]">
                                      <span>Divulgar conteúdo comercial</span>
                                      <InfoHint text="Obrigatório no TikTok quando o vídeo divulga sua própria marca/produto ou uma parceria paga com terceiros." />
                                    </span>
                                    <input
                                      type="checkbox"
                                      role="switch"
                                      className="h-4 w-4 shrink-0 accent-[#2F5BEA]"
                                      checked={commercial}
                                      onChange={e => {
                                        onCommercialChange(e.target.checked);
                                        onChangeDraft({ tiktok: { ...draft.tiktok, ownBrand: false, branded: false, consent: false } });
                                      }}
                                    />
                                  </label>

                                  {commercial && (
                                    <div className="mt-2.5 space-y-2 border-l-2 border-[#2F5BEA]/30 pl-3">
                                      <label className="flex cursor-pointer items-center gap-2">
                                        <input
                                          type="checkbox"
                                          className="h-3.5 w-3.5 accent-[#2F5BEA]"
                                          checked={draft.tiktok.ownBrand}
                                          onChange={e => onChangeDraft({ tiktok: { ...draft.tiktok, ownBrand: e.target.checked, consent: false } })}
                                        />
                                        <span><strong>Sua marca:</strong> promove meu negócio</span>
                                      </label>
                                      <label className="flex cursor-pointer items-center gap-2">
                                        <input
                                          type="checkbox"
                                          className="h-3.5 w-3.5 accent-[#2F5BEA]"
                                          checked={draft.tiktok.branded}
                                          onChange={e =>
                                            onChangeDraft({
                                              tiktok: {
                                                ...draft.tiktok,
                                                branded: e.target.checked,
                                                privacy: e.target.checked && draft.tiktok.privacy === 'SELF_ONLY' ? '' : draft.tiktok.privacy,
                                                consent: false,
                                              },
                                            })
                                          }
                                        />
                                        <span><strong>Parceria paga:</strong> promove terceiros</span>
                                      </label>
                                      {commercialIncomplete ? (
                                        <p className="text-amber-800">Selecione pelo menos uma opção comercial.</p>
                                      ) : (
                                        <p role="status" className="text-slate-600">
                                          Rótulo: <strong>{draft.tiktok.branded ? 'Parceria paga' : 'Conteúdo promocional'}</strong>.
                                        </p>
                                      )}
                                      {draft.tiktok.branded && (
                                        <p className="text-amber-800">Parceria paga não pode usar “Somente eu”.</p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </>
                        )}
                      </section>
                    )}

                    {hasYouTube && (
                      <section id="publication-youtube" tabIndex={-1} className="space-y-3.5 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
                        <div className="flex items-center gap-2.5">
                          <SocialBrandMark brand="youtube" size={22} />
                          <div>
                            <h3 className="text-sm font-semibold text-[#101828]">YouTube</h3>
                            <p className="text-xs text-slate-500">{youtubeFormat(serverMedia?.check)}</p>
                          </div>
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <label className="block space-y-1 text-xs font-medium text-[#101828] sm:text-sm">
                            <span className="inline-flex items-center gap-1">
                              <span>Visibilidade</span>
                              <InfoHint text="Público: qualquer pessoa encontra. Não listado: só quem tiver o link. Privado: apenas você vê." />
                            </span>
                            <select
                              className={inputClass}
                              value={draft.youtube.privacy}
                              onChange={e => onChangeDraft({ youtube: { ...draft.youtube, privacy: e.target.value as SocialDraft['youtube']['privacy'] } })}
                            >
                              <option value="private">Privado</option>
                              <option value="unlisted">Não listado</option>
                              <option value="public">Público</option>
                            </select>
                          </label>

                          <label className="block space-y-1 text-xs font-medium text-[#101828] sm:text-sm">
                            <span className="inline-flex items-center gap-1">
                              <span>Para crianças?</span>
                              <InfoHint text="Obrigatório pelo YouTube. Marque Sim apenas se o vídeo for direcionado ao público infantil." />
                            </span>
                            <select
                              className={inputClass}
                              value={draft.youtube.madeForKids === undefined ? '' : String(draft.youtube.madeForKids)}
                              onChange={e => onChangeDraft({ youtube: { ...draft.youtube, madeForKids: e.target.value === 'true' } })}
                            >
                              <option value="" disabled>Escolha</option>
                              <option value="false">Não</option>
                              <option value="true">Sim</option>
                            </select>
                          </label>
                        </div>

                        <div className="space-y-2">
                          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F3F5F9]/50 px-3 py-2.5 text-xs sm:text-sm">
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#101828]">
                              <Sparkles size={15} className="shrink-0 text-[#2F5BEA]" aria-hidden="true" />
                              <span>Conteúdo alterado por IA</span>
                              <InfoHint text="Declaração do YouTube para vídeos com imagem, voz ou cena realista criada ou alterada por IA." />
                            </span>
                            <input
                              type="checkbox"
                              className="h-4 w-4 shrink-0 accent-[#2F5BEA]"
                              checked={draft.youtube.synthetic}
                              onChange={e => onChangeDraft({ youtube: { ...draft.youtube, synthetic: e.target.checked } })}
                            />
                          </label>

                          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F3F5F9]/50 px-3 py-2.5 text-xs sm:text-sm">
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#101828]">
                              <span>Contém promoção paga</span>
                              <InfoHint text="Exibe o aviso oficial do YouTube quando o vídeo tem patrocínio, publicidade ou produto divulgado mediante pagamento." />
                            </span>
                            <input
                              type="checkbox"
                              className="h-4 w-4 shrink-0 accent-[#2F5BEA]"
                              checked={Boolean(draft.youtube.paidPromotion)}
                              onChange={e => onChangeDraft({ youtube: { ...draft.youtube, paidPromotion: e.target.checked } })}
                            />
                          </label>
                        </div>

                        <div className="rounded-xl border border-slate-200/80 px-3.5 py-2.5">
                          <div className="flex items-center justify-between text-xs font-semibold text-[#101828] sm:text-sm">
                            <span>Categoria e tags</span>
                          </div>
                          <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
                            <label className="block space-y-1 text-xs font-medium text-[#101828] sm:text-sm">
                              <span className="inline-flex items-center gap-1">
                                <span>Categoria</span>
                                <InfoHint text="Ajuda o YouTube a classificar o assunto do seu vídeo nas buscas e recomendações." />
                              </span>
                              <select
                                className={inputClass}
                                value={draft.youtube.categoryId ?? '22'}
                                onChange={e => onChangeDraft({ youtube: { ...draft.youtube, categoryId: e.target.value } })}
                              >
                                {youtubeCategories.map(cat => (
                                  <option key={cat.id} value={cat.id}>{cat.label}</option>
                                ))}
                              </select>
                            </label>

                            <label className="block space-y-1 text-xs font-medium text-[#101828] sm:text-sm">
                              <span className="inline-flex items-center gap-1">
                                <span>Tags do YouTube (opcional)</span>
                                <InfoHint text="Palavras-chave internas do YouTube separadas por vírgula. São diferentes das #hashtags que vão na descrição." />
                              </span>
                              <input
                                className={inputClass}
                                value={(draft.youtube.tags ?? []).join(',')}
                                placeholder="Ex.: marketing, vendas online"
                                onChange={e => onChangeDraft({ youtube: { ...draft.youtube, tags: e.target.value.split(',') } })}
                              />
                            </label>
                          </div>
                        </div>
                      </section>
                    )}

                    {hasMeta && (
                      <section className={`space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 ${cardCount === 3 ? 'md:col-span-2' : ''}`}>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center -space-x-1">
                            {hasInstagram && <SocialBrandMark brand="instagram" size={22} />}
                            {hasFacebook && <SocialBrandMark brand="facebook" size={22} />}
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold text-[#101828]">
                              {hasInstagram && hasFacebook
                                ? 'Meta · Instagram e Facebook'
                                : hasInstagram
                                  ? 'Instagram'
                                  : 'Facebook'}
                            </h3>
                            <p className="text-xs text-slate-500">
                              Escolha o formato de vídeo e os Stories para cada conta
                            </p>
                          </div>
                        </div>

                        <div className="space-y-3">
                          {hasInstagram && (
                            <div className="space-y-2 rounded-xl border border-slate-200/80 bg-[#F3F5F9]/50 p-3">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#101828]">
                                <SocialBrandMark brand="instagram" size={16} />
                                <span>Instagram</span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#101828]">
                                  <input
                                    type="checkbox"
                                    className="h-3.5 w-3.5 accent-[#2F5BEA]"
                                    checked={hasInstagramReel}
                                    onChange={() => toggleTarget('instagram')}
                                  />
                                  <span>Reels</span>
                                  <InfoHint text="Publica como Instagram Reels (até 15 min e 300 MB) com legenda e quadro de capa." />
                                </label>
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#101828]">
                                  <input
                                    type="checkbox"
                                    className="h-3.5 w-3.5 accent-[#2F5BEA]"
                                    checked={hasInstagramStory}
                                    onChange={() => toggleTarget('instagram_story')}
                                  />
                                  <span>Stories</span>
                                  <InfoHint text="Publica como Instagram Story (vídeo vertical de 3s a 60s e até 100 MB, dura 24h). Stories não exibem legenda escrita." />
                                </label>
                              </div>
                              {hasInstagramReel && (
                                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs">
                                  <span className="inline-flex items-center gap-1.5 font-medium text-[#101828]">
                                    <span>Exibir Reels também no feed do perfil</span>
                                    <InfoHint text="Por padrão, todo Reel vai para a aba Reels e para o feed principal (por isso já vem marcado). Desmarque apenas se quiser publicar somente na aba Reels, sem aparecer na grade do perfil." />
                                  </span>
                                  <input
                                    type="checkbox"
                                    role="switch"
                                    className="h-4 w-4 shrink-0 accent-[#2F5BEA]"
                                    checked={draft.instagram?.shareToFeed !== false}
                                    onChange={e => onChangeDraft({ instagram: { ...(draft.instagram ?? {}), shareToFeed: e.target.checked } })}
                                  />
                                </label>
                              )}
                            </div>
                          )}

                          {hasFacebook && (
                            <div className="space-y-2 rounded-xl border border-slate-200/80 bg-[#F3F5F9]/50 p-3">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#101828]">
                                <SocialBrandMark brand="facebook" size={16} />
                                <span>Facebook</span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#101828]">
                                  <input
                                    type="checkbox"
                                    className="h-3.5 w-3.5 accent-[#2F5BEA]"
                                    checked={hasFacebookReel}
                                    onChange={() => toggleTarget('facebook')}
                                  />
                                  <span>{draft.facebookFormat==='video'?'Vídeo completo':'Reels'}</span>
                                  <InfoHint text={draft.facebookFormat==='video'?'Publica o vídeo completo na Página, sem corte automático, com título e legenda.':'Publica como Facebook Reels na sua Página (até 90 segundos) com legenda.'} />
                                </label>
                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#101828]">
                                  <input
                                    type="checkbox"
                                    className="h-3.5 w-3.5 accent-[#2F5BEA]"
                                    checked={hasFacebookStory}
                                    onChange={() => toggleTarget('facebook_story')}
                                  />
                                  <span>Stories</span>
                                  <InfoHint text="Publica nos Stories da sua Página do Facebook (vídeo vertical 9:16; vídeos acima de 30s são cortados automaticamente em 30s, sem legenda escrita)." />
                                </label>
                              </div>
                              {hasFacebookReel && draft.facebookFormat!=='video' && (
                                <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs">
                                  <span className="inline-flex items-center gap-1.5 font-medium text-[#101828]">
                                    <span>Conteúdo gerado por IA</span>
                                    <InfoHint text="Informa ao Facebook se o vídeo possui imagem, voz ou cenas realistas criadas ou alteradas por Inteligência Artificial." />
                                  </span>
                                  <input
                                    type="checkbox"
                                    className="h-4 w-4 shrink-0 accent-[#2F5BEA]"
                                    checked={Boolean(draft.facebook?.isAiGenerated)}
                                    onChange={e => onChangeDraft({ facebook: { ...(draft.facebook ?? {}), isAiGenerated: e.target.checked } })}
                                  />
                                </label>
                              )}
                            </div>
                          )}
                        </div>

                        {hasFacebookReel && draft.facebookFormat==='video'&&<p className="text-xs text-slate-500">O rótulo de IA desta integração está disponível em Reels. Para vídeos completos que exigem esse rótulo, use o Meta Business Suite.</p>}
                        {hasFacebookReel && (data?.facebookVideoEnabled || draft.facebookFormat === 'video') && (
                          <div className="rounded-xl border border-slate-200/80 px-3.5 py-2.5">
                            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                              <span>Formato na Página do Facebook</span>
                            </div>
                            <label className="mt-3 block space-y-1.5 text-sm font-medium text-[#101828]">
                              <span>Formato Facebook</span>
                              <select
                                className={inputClass}
                                value={draft.facebookFormat ?? 'reel'}
                                onChange={e => onChangeDraft({ facebookFormat: e.target.value as 'reel' | 'video' })}
                              >
                                <option value="reel">Reel · até 90 segundos</option>
                                <option value="video">Vídeo completo da Página · até 20 minutos</option>
                              </select>
                              <span className="block text-xs font-normal text-slate-500">{draft.facebookFormat==='video'?'Publica o vídeo completo, sem corte automático. Limite desta integração: 20 minutos e 250 MB.':'Para preservar vídeos com mais de 90 segundos, escolha Vídeo completo da Página.'}</span>
                            </label>
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                );
              })()}

              {/* Optional per-network text overrides (hidden unless user expands; excludes Stories which have no caption) */}
              {(() => {
                const captionTargets = draft.targets.filter(t => t !== 'instagram_story' && t !== 'facebook_story');
                if (captionTargets.length <= 1) return null;
                return (
                <div className="rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-xs">
                  <div className="flex items-center justify-between text-sm font-semibold text-[#101828]">
                    <span className="inline-flex items-center gap-1.5">
                      <span>Personalizar legenda por rede (opcional)</span>
                      <InfoHint text="Use apenas se quiser escrever um texto diferente para uma rede específica. Se deixar em branco, todas usam a Descrição + Hashtags acima." />
                    </span>
                  </div>
                  <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 md:grid-cols-2">
                    {captionTargets.map(t => {
                      const text = composeNetworkCaption(draft, t);
                      const issue = captionIssue(t, text);
                      return (
                        <div key={t} className="space-y-1.5">
                          <label className="flex items-center gap-2 text-xs font-semibold text-[#101828]">
                            <SocialBrandMark brand={t} size={16} />
                            <span>Legenda específica para {networkShortNames[t]}</span>
                          </label>
                          <textarea
                            rows={2}
                            className={inputClass}
                            placeholder="Deixe vazio para usar a descrição principal + hashtags"
                            value={draft.captions[t] ?? ''}
                            onChange={e => {
                              const captions = { ...draft.captions };
                              if (e.target.value) captions[t] = e.target.value;
                              else delete captions[t];
                              onChangeDraft({ captions });
                            }}
                          />
                          {issue && <p className="text-xs text-red-700">{issue}</p>}
                        </div>
                      );
                    })}
                  </div>
                </div>
                );
              })()}

              {/* 4. When to publish */}
              <section className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                <h2 className="text-base font-semibold text-[#101828]">Quando publicar</h2>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    aria-pressed={scheduleMode === 'now'}
                    onClick={() => {
                      setScheduleMode('now');
                      onScheduleChange('');
                    }}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                      scheduleMode === 'now'
                        ? 'border-[#2F5BEA] bg-[#2F5BEA]/10 text-[#2F5BEA]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Check size={15} className={scheduleMode === 'now' ? 'opacity-100' : 'opacity-0'} />
                    Agora
                  </button>
                  <button
                    type="button"
                    hidden={data?.threadsReview}
                    disabled={data?.threadsReview}
                    aria-pressed={scheduleMode === 'schedule'}
                    onClick={() => setScheduleMode('schedule')}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                      scheduleMode === 'schedule'
                        ? 'border-[#2F5BEA] bg-[#2F5BEA]/10 text-[#2F5BEA]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Calendar size={15} />
                    Agendar
                  </button>
                </div>

                {scheduleMode === 'schedule' && (
                  <div className="space-y-1.5 pt-1">
                    <DateTimePicker id="publication-schedule" value={schedule} onChange={onScheduleChange} />
                    <span className="block text-xs text-slate-500">Até 28 dias. Fuso horário: {draft.timezone}</span>
                  </div>
                )}
              </section>

              {/* Validation summary & footer actions */}
              <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                {showIssues && (step2Issues.length > 0 || (scheduleMode === 'schedule' && !schedule)) && (
                  <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
                    <p className="font-semibold">Falta completar antes da revisão:</p>
                    <ul className="mt-2 space-y-1.5">
                      {step2Issues.map((issue, idx) => (
                        <li key={`${issue.field}:${idx}`}>
                          <button type="button" className="text-left underline underline-offset-2" onClick={() => focusField(issue.field)}>
                            {issue.message}
                          </button>
                        </li>
                      ))}
                      {scheduleMode === 'schedule' && !schedule && (
                        <li>
                          <button type="button" className="text-left underline underline-offset-2" onClick={() => focusField('publication-schedule')}>
                            Informe a data e o horário do agendamento.
                          </button>
                        </li>
                      )}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={Boolean(busy) || !canManage || !isVideoReadyOnServer}
                      onClick={() => void handleContinueToReview()}
                      className={primaryButtonClass}
                    >
                      {!isVideoReadyOnServer && (uploadState.stage === 'hashing' || uploadState.stage === 'uploading' || uploadState.stage === 'validating') ? (
                        <>
                          <Loader2 size={16} className="animate-spin" /> Aguardando validação…
                        </>
                      ) : (
                        'Continuar para revisão'
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(busy) || !canManage || !isVideoReadyOnServer}
                      onClick={() => void onSaveDraft()}
                      className={secondaryButtonClass}
                    >
                      Salvar rascunho
                    </button>
                  </div>

                  <button type="button" disabled={Boolean(busy)} onClick={onLeave} className="text-sm font-medium text-slate-500 hover:text-slate-800">
                    Descartar
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  O vídeo só será enviado às redes após sua confirmação final na próxima etapa.
                </p>
              </div>
            </div>

            {/* Right column: sticky phone preview + cover frame right beneath the video */}
            <div className="hidden lg:sticky lg:top-6 lg:block">
              <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                <SocialVideoPhonePreview
                  facebookFormat={draft.facebookFormat}
                  videoUrl={activeVideoUrl}
                  coverTimestampMs={previewSeekMs ?? currentCoverMs}
                  activeTarget={previewTarget}
                  selectedTargets={draft.targets}
                  onSelectTarget={setPreviewTarget}
                  accountLabel={accountForPreview}
                  title={draft.titles?.[previewTarget] ?? draft.title}
                  captionText={composeNetworkCaption(draft, previewTarget)}
                  onMetadataLoaded={setLocalMeta}
                />
                {showCoverSelector && (
                  <div id="publication-cover" tabIndex={-1} className="rounded-xl border border-slate-200 bg-[#F3F5F9]/70 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#101828]">
                        <span>Quadro da capa</span>
                        <InfoHint text="Define o segundo exato do vídeo usado como capa no TikTok e no Instagram Reels. Arraste olhando o vídeo acima." />
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-[#2F5BEA] ring-1 ring-slate-200">
                        {formatTimestampClock(currentCoverMs)}
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Selecionar quadro da capa do vídeo"
                      min={0}
                      max={Math.max(0, Math.floor((effectiveDurationSec ?? 0) * 1000))}
                      step={250}
                      value={Math.min(currentCoverMs, Math.floor((effectiveDurationSec ?? 0) * 1000))}
                      onChange={e => handleCoverChange(Number(e.target.value))}
                      className="mt-2.5 w-full accent-[#2F5BEA]"
                    />
                    <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                      <span>00:00</span>
                      <span>
                        {[draft.targets.includes('tiktok') && 'TikTok', draft.targets.includes('instagram') && 'Instagram'].filter(Boolean).join(' e ')}
                      </span>
                      <span>{formatTimestampClock((effectiveDurationSec ?? 0) * 1000)}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= STEP 3: REVIEW & CONFIRM ================= */}
      {step === 3 && (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_310px]">
          <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6">
            <div>
              <h2 className="text-lg font-semibold text-[#101828]">Confira antes de publicar</h2>
              <p className="mt-1 text-sm text-slate-600">
                Revise as contas, configurações e prévia em cada rede. Cada rede processa a publicação de forma independente.
              </p>
            </div>

            {/* Destination accounts summary */}
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {draft.targets.map(target => {
                const confirmed = reviewAccounts.find(a => a.target === target);
                const details: string[] = [];
                if (target === 'tiktok') {
                  details.push(`Público: ${privacyLabels[draft.tiktok.privacy] ?? draft.tiktok.privacy}`);
                  if (draft.tiktok.isAigc) details.push('Conteúdo IA');
                  if (draft.tiktok.branded) details.push('Parceria paga');
                  else if (draft.tiktok.ownBrand) details.push('Promoção própria');
                  if (draft.tiktok.coverTimestampMs) details.push(`Capa: ${formatTimestampClock(draft.tiktok.coverTimestampMs)}`);
                } else if (target === 'youtube') {
                  details.push(`Visibilidade: ${ytPrivacyLabels[draft.youtube.privacy] ?? draft.youtube.privacy}`);
                  details.push(draft.youtube.madeForKids ? 'Para crianças' : 'Não infantil');
                  if (draft.youtube.synthetic) details.push('Mídia sintética');
                  if (draft.youtube.paidPromotion) details.push('Promoção paga');
                  const cat = youtubeCategories.find(c => c.id === (draft.youtube.categoryId ?? '22'));
                  if (cat) details.push(cat.label);
                } else if (target === 'instagram') {
                  details.push(draft.instagram?.shareToFeed === false ? 'Somente aba Reels' : 'Reels + Feed');
                  if (draft.instagram?.thumbOffsetMs) details.push(`Capa: ${formatTimestampClock(draft.instagram.thumbOffsetMs)}`);
                } else if (target === 'instagram_story') {
                  details.push('Story (24h · sem legenda escrita)');
                } else if (target === 'facebook') {
                  details.push(draft.facebookFormat === 'video' ? 'Vídeo da Página' : 'Reels');
                  if (draft.facebook?.isAiGenerated) details.push('Conteúdo IA');
                } else if (target === 'facebook_story') {
                  details.push('Story da Página (24h · sem legenda escrita)');
                } else if (target === 'whatsapp_status') {
                  details.push('Status do WhatsApp (24h)');
                } else if (target === 'whatsapp_groups') {
                  const pickedGroups = selectedWaTargetIds.filter(id => waGroupTargets.some(t => t.id === id)).length;
                  details.push(`${pickedGroups || (draft.whatsapp?.targetIds?.length ?? 0)} grupo(s)`);
                } else if (target === 'whatsapp_channel') {
                  details.push(waChannelTargets.filter(t => selectedWaTargetIds.includes(t.id)).map(t => t.name).join(', ') || 'Canal escolhido');
                }
                const adapt = autoAdaptSpec(effectiveCheckForAdapt, target, draft.facebookFormat);
                if (adapt) {
                  if (draft.parts?.includes(target) && canSplit(effectiveCheckForAdapt, target)) {
                    details.push(`Vídeo inteiro em ${partsNeeded(effectiveCheckForAdapt, target)} partes, na ordem`);
                  } else if (adapt.needsTrim && adapt.maxSeconds) {
                    const startSec = draft.trims?.[target]?.startSec ?? 0;
                    const endSec = Math.min(effectiveDurationSec ?? adapt.maxSeconds, startSec + adapt.maxSeconds);
                    details.push(`Corte automático: ${formatTimestampClock(startSec * 1000)}–${formatTimestampClock(endSec * 1000)}`);
                  }
                  if (adapt.needsCompress && adapt.maxBytes) {
                    details.push(`Otimizado ≤ ${Math.round(adapt.maxBytes / 1024 / 1024)} MB`);
                  }
                }
                return (
                  <div key={target} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                    <div className="flex items-center gap-3">
                      <SocialBrandMark brand={target} size={24} />
                      <div>
                        <p className="text-sm font-semibold text-[#101828]">{target==='facebook'&&draft.facebookFormat==='video'?'Facebook · vídeo completo':targetLabels[target]}</p>
                        <p className="text-xs text-slate-600">{confirmed?.label ?? 'Conta confirmada'}</p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600">{details.join(' · ')}</p>
                  </div>
                );
              })}
            </div>

            {/* Schedule review */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F3F5F9] px-4 py-3 text-sm">
              <span className="font-medium text-[#101828]">Quando publicar</span>
              <span className="font-semibold text-[#2F5BEA]">
                {scheduleMode === 'schedule' && schedule
                  ? `${new Date(schedule).toLocaleString('pt-BR')} (${draft.timezone})`
                  : 'Publicar imediatamente após aprovação'}
              </span>
            </div>

            {/* 24h auto-retention notice */}
            <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-700">
              <Clock size={16} className="mt-0.5 shrink-0 text-[#2F5BEA]" aria-hidden="true" />
              <span>
                <strong>Armazenamento automático:</strong> o arquivo será excluído da ConnectyHub 24 horas após a publicação ser confirmada em todas as redes escolhidas. Agendamentos, falhas ou pendências preservam o arquivo; o histórico, métricas e links permanecem.
              </span>
            </div>

            {/* Mandatory consents */}
            <div className="space-y-3 rounded-xl border border-slate-200 p-4">
              {draft.targets.includes('tiktok') && (
                <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[#101828]">
                  <input
                    id="publication-consent"
                    type="checkbox"
                    className="mt-1 h-4 w-4 shrink-0 accent-[#2F5BEA]"
                    checked={draft.tiktok.consent}
                    disabled={!creator || creatorLoading || commercialIncomplete}
                    onChange={e => onChangeDraft({ tiktok: { ...draft.tiktok, consent: e.target.checked } })}
                  />
                  <span>
                    Autorizo o envio deste conteúdo ao TikTok e concordo com a{' '}
                    <a
                      className="font-medium text-[#2F5BEA] underline"
                      href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en"
                      target="_blank"
                      rel="noreferrer"
                    >
                      confirmação de uso de música
                    </a>
                    {draft.tiktok.branded && (
                      <>
                        {' '}e com a{' '}
                        <a
                          className="font-medium text-[#2F5BEA] underline"
                          href="https://www.tiktok.com/legal/page/global/bc-policy/en"
                          target="_blank"
                          rel="noreferrer"
                        >
                          política de conteúdo de marca
                        </a>
                      </>
                    )}
                    .
                  </span>
                </label>
              )}

              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[#101828]">
                <input
                  id="publication-final-confirm"
                  type="checkbox"
                  className="mt-1 h-4 w-4 shrink-0 accent-[#2F5BEA]"
                  checked={finalConfirm}
                  onChange={e => setFinalConfirm(e.target.checked)}
                />
                <span>
                  Confirmo a revisão do vídeo, da legenda e das contas selecionadas e autorizo {scheduleMode === 'schedule' && schedule ? 'o agendamento' : 'a publicação'}.
                </span>
              </label>
            </div>

            {/* Final action bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button type="button" disabled={Boolean(busy)} onClick={() => setStep(2)} className={secondaryButtonClass}>
                <ArrowLeft size={15} /> Voltar para editar
              </button>
              <button
                type="button"
                disabled={
                  Boolean(busy) ||
                  !selected ||
                  !finalConfirm ||
                  creatorLoading ||
                  commercialIncomplete ||
                  (draft.targets.includes('tiktok') && (!creator || !draft.tiktok.consent))
                }
                onClick={() => void handleFinalPublish()}
                className={primaryButtonClass}
              >
                <ShieldCheck size={17} />
                {scheduleMode === 'schedule' && schedule ? 'Aprovar e agendar' : 'Aprovar e publicar agora'}
              </button>
            </div>
          </div>

          {/* Phone preview in Step 3 (always visible on both desktop and mobile!) */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs lg:sticky lg:top-6">
            <SocialVideoPhonePreview
                  facebookFormat={draft.facebookFormat}
              videoUrl={activeVideoUrl}
              coverTimestampMs={currentCoverMs}
              activeTarget={previewTarget}
              selectedTargets={draft.targets}
              onSelectTarget={setPreviewTarget}
              accountLabel={accountForPreview}
              title={draft.titles?.[previewTarget] ?? draft.title}
              captionText={composeNetworkCaption(draft, previewTarget)}
              onMetadataLoaded={setLocalMeta}
            />
          </div>
        </div>
      )}
    </div>
  );
}
