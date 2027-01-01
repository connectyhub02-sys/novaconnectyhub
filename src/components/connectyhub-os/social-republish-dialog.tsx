'use client';
/* eslint-disable @next/next/no-img-element -- Provider thumbnails are short-lived CDN URLs. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dialog } from 'radix-ui';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ExternalLink, Film, Loader2, RefreshCw, Smartphone, X } from 'lucide-react';
import type { ContentReference } from '@/lib/social/content-groups-model';
import { captionIssue, videoBlocks, type CreatorInfo, type Target } from '@/lib/social/publishing-policy';
import { adaptCaption, canRepeat, placeName, republishOptions, republishTimes, republishTitle, scheduleIssue, sourceStamp, type RepublishAccount, type RepublishDestination, type RepublishDestinations, type RepublishTarget, type RepublishOption, type RepublishProgress } from '@/lib/social/republish-plan';
import { readProgress } from '@/lib/social/read-progress';
import type { RepublishResult, RepublishSource } from '@/lib/social/republish';
import { videoDescription } from '@/lib/social/video-capabilities';
import { isMoment } from '@/lib/social/video-parts';
import { canInvite, inviteExtra, type ContentLink } from '@/lib/social/republish-invite';
import { convertText, textStyle } from '@/lib/social/text-format';
import { FormattedTextarea } from './formatted-textarea';
import { inviteAt, WhatsappInviteEditor, type Cover, type InviteDraft } from './whatsapp-invite';
import { isWhatsapp, type WhatsappChoice } from '@/lib/social/whatsapp-extra';
import type { WhatsappPublishingOverview } from '@/lib/social/whatsapp-delivery';
import { extraIssue, useWhatsappPlaces, WhatsappPlacePicker } from './whatsapp-places';
import type { SocialShell } from '@/lib/social/policy';
import { SocialBrandMark } from './social-brand-marks';
import { SocialVideoUpload } from './social-video-upload';
import { DateTimePicker } from './date-time-picker';
import { PhoneUploadBox } from './phone-upload-box';
import { PickMark, pickBlock, pickInput } from './pick-mark';

export type RepublishItem = {
  key: string; title: string; caption: string; thumb: string | null; origin: ContentReference[]; published: Target[]; pending: Target[]; /** Where it is live, with its address. */ links?: ContentLink[];
};
type Source = RepublishSource | { kind: 'loading' };
type Places = { kind: 'loading' } | { kind: 'error'; message: string } | { kind: 'done'; list: RepublishDestinations };
type Delivery = { id: string; post_id: string; status: string; result_url: string | null; error_message: string | null; parts?: { index: number; total: number } | null };
type Mode = 'now' | 'schedule' | 'draft';
type Text = { caption: string; title: string };
const names: Record<RepublishTarget, string> = { instagram: 'Instagram', facebook: 'Facebook', youtube: 'YouTube', tiktok: 'TikTok', threads: 'Threads', x: 'X', linkedin: 'LinkedIn', whatsapp_channel: 'Canal do WhatsApp', instagram_story: 'Stories do Instagram', facebook_story: 'Stories do Facebook', whatsapp_status: 'Status do WhatsApp', whatsapp_groups: 'Grupos do WhatsApp' };
/** A Story has no written caption: the words have to be in the picture. */
const wordless = (t: RepublishTarget) => t === 'instagram_story' || t === 'facebook_story';
const label = (t: Target) => names[t as RepublishTarget] ?? t;
const steps = ['Redes', 'Textos', 'Quando'] as const;
const found = (s: Source | undefined): s is Exclude<RepublishSource, { kind: 'missing' }> => Boolean(s && s.kind !== 'loading' && s.kind !== 'missing');
/** What the network really answered. In the queue is not published. */
const deliveryTexts: Record<string, string> = { queued: 'Na fila, sai em instantes…', processing: 'Enviada. Aguardando a rede publicar…', published: 'Publicada.', cancelled: 'Cancelada.', uncertain: 'A rede não confirmou o recebimento. Confira lá antes de repetir.' };
/** Real stages, not a guess of the time left. */
const stages: Record<string, number> = { waiting: 10, queued: 30, processing: 65 };
const intervals = [[60, '1 hora'], [180, '3 horas'], [360, '6 horas'], [720, '12 horas'], [1440, '1 dia'], [2880, '2 dias'], [10080, '1 semana']] as const;
const tiktokPrivacy: Record<string, string> = { PUBLIC_TO_EVERYONE: 'Todos', MUTUAL_FOLLOW_FRIENDS: 'Amigos', FOLLOWER_OF_CREATOR: 'Seguidores', SELF_ONLY: 'Somente eu' };
const plain = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50';
const strong = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-50';
const field = 'mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900';
const white = { color: '#FFFFFF' };
const day = (v: string | number) => new Date(v).toLocaleDateString('pt-BR');
const moment = (v: number) => new Date(v).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const localInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const tomorrowAtNine = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); return localInput(d); };

export function SocialRepublishDialog({ items, companyId, shell, networks, accounts, facebookVideo, uploads, whatsapp, onClose, onDone }: {
  items: RepublishItem[]; companyId: string; shell: SocialShell; networks: readonly RepublishTarget[]; accounts?: Partial<Record<Target, RepublishAccount>>;
  facebookVideo: boolean; uploads: boolean; whatsapp?: WhatsappPublishingOverview; onClose: () => void; onDone: () => void;
}) {
  const [step, setStep] = useState(0), [sources, setSources] = useState<Record<string, Source>>({});
  const [toggled, setToggled] = useState<Record<string, boolean>>({}), [texts, setTexts] = useState<Record<string, Text>>({});
  const [current, setCurrent] = useState(0), [network, setNetwork] = useState<RepublishTarget | null>(null), [uploading, setUploading] = useState<string | null>(null), [phone, setPhone] = useState<string | null>(null);
  const [youtube, setYoutube] = useState<{ privacy: string; madeForKids: string; synthetic: boolean }>({ privacy: 'public', madeForKids: '', synthetic: false });
  const [creator, setCreator] = useState<{ accountId: string; info: CreatorInfo } | null>(null), [creatorError, setCreatorError] = useState('');
  const [tiktok, setTiktok] = useState({ privacy: '', comments: true, isAigc: false, consent: false });
  const [marked, setMarked] = useState<WhatsappChoice>({}), [split, setSplit] = useState(true);
  const [invite, setInvite] = useState<InviteDraft>({}), [covers, setCovers] = useState<Record<string, Cover>>({});
  const [mode, setMode] = useState<Mode | null>(null), [start, setStart] = useState(tomorrowAtNine), [every, setEvery] = useState(1440);
  const [results, setResults] = useState<Record<string, RepublishResult[] | string>>({}), [sending, setSending] = useState(false), [error, setError] = useState(''), [now, setNow] = useState(() => Date.now());
  const [progress, setProgress] = useState<Record<string, RepublishProgress>>({}), [places, setPlaces] = useState<Record<string, Places>>({});
  const [reviewed, setReviewed] = useState<Record<string, string>>({}), [cleared, setCleared] = useState<Record<string, Partial<Record<Target, string[]>>>>({}), [same, setSame] = useState<Record<string, boolean>>({});
  const [deliveries, setDeliveries] = useState<Delivery[]>([]), [retrying, setRetrying] = useState<string | null>(null);
  const asked = useRef(new Set<string>()), busy = useRef(false), requests = useRef<Record<string, string>>({}), leave = useRef<AbortController | null>(null);
  const call = useCallback(async (body: Record<string, unknown>) => {
    const r = await fetch(`/api/dashboard/social/publishing?shell=${shell}&companyId=${encodeURIComponent(companyId)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shell, companyId, ...body }) });
    const data = await r.json().catch(() => null);
    if (!r.ok || !data) throw Error(data?.error ?? 'Não foi possível concluir. Tente de novo.');
    return data;
  }, [companyId, shell]);
  const follow = useCallback(<T,>(key: string, body: Record<string, unknown>) => readProgress<T>(`/api/dashboard/social/publishing?shell=${shell}&companyId=${encodeURIComponent(companyId)}`, { shell, companyId, stream: true, ...body },
    p => setProgress(s => ({ ...s, [key]: p })), { signal: leave.current?.signal }), [companyId, shell]);
  const find = useCallback(async (key: string, body: Record<string, unknown>) => {
    setSources(s => ({ ...s, [key]: { kind: 'loading' } })); setReviewed(r => ({ ...r, [key]: '' }));
    let result: Source;
    try { result = await follow<RepublishSource>(key, { action: 'republish-source', ...body }); }
    catch (e) { result = { kind: 'missing', message: e instanceof Error ? e.message : 'Arquivo indisponível.' }; }
    if (!leave.current?.signal.aborted) setSources(s => ({ ...s, [key]: result }));
  }, [follow]);
  const check = useCallback(async (item: RepublishItem) => {
    const open = networks.filter(n => !item.published.includes(n) && !item.pending.includes(n) && accounts?.[n]?.ready !== false && accounts?.[n]?.availability?.enabled !== false);
    setPlaces(s => ({ ...s, [item.key]: { kind: 'loading' } }));
    let result: Places;
    try { result = { kind: 'done', list: open.length ? (await follow<{ destinations: RepublishDestinations }>(`${item.key}:places`, { action: 'republish-check', origin: item.origin, networks: open })).destinations : {} }; }
    catch (e) { result = { kind: 'error', message: e instanceof Error ? e.message : 'Não foi possível conferir as redes.' }; }
    if (!leave.current?.signal.aborted) setPlaces(s => ({ ...s, [item.key]: result }));
  }, [follow, networks, accounts]);
  useEffect(() => { const c = new AbortController(), done = asked.current; leave.current = c; return () => { c.abort(); done.clear(); }; }, []);
  // One content at a time: each may copy a video from the network.
  const launch = useRef({ find, check }); useEffect(() => { launch.current = { find, check }; });
  useEffect(() => {
    let alive = true;
    void (async () => { for (const item of items) { if (!alive) return; if (asked.current.has(item.key)) continue; asked.current.add(item.key); await Promise.all([launch.current.check(item), launch.current.find(item.key, { origin: item.origin })]); } })();
    return () => { alive = false; };
  }, [items]);

  const options = useMemo(() => Object.fromEntries(items.map(item => {
    const source = sources[item.key], place = places[item.key], list = place?.kind === 'done' ? place.list : {};
    const calls = (target: RepublishTarget, note: string): RepublishOption => { const p = list[target]; return !p ? { target, state: 'blocked', note: place?.kind === 'error' ? 'Ainda não conferida.' : 'Conferindo…' } : p.state !== 'free' ? { target, state: p.state === 'published' ? 'published' : 'blocked', note: p.note } : { target, state: 'ready', note }; };
    // Without the file the post can still call people to where it is.
    if (!found(source)) return [item.key, source?.kind === 'missing' && item.links?.length ? networks.filter(n => canInvite(n) && !item.published.includes(n) && !item.pending.includes(n)).map(n => calls(n, 'Convite com a capa e o botão da publicação. Não precisa do vídeo.')) : [] as RepublishOption[]];
    const state = (t: RepublishTarget) => list[t]?.state;
    return [item.key, republishOptions({ media: source.kind === 'video' ? { kind: 'video', check: source.check } : { kind: source.kind, items: source.items },
      published: [...item.published, ...networks.filter(n => state(n) === 'published' || same[`${item.key}:${n}`] || source.use?.network === n || source.kind === 'video' && source.at === n)], pending: item.pending, networks, accounts, facebookVideo, tiktokMaxSeconds: creator?.info.max_video_post_duration_sec }).map((o): RepublishOption => {
        if (o.state === 'blocked' && canInvite(o.target) && item.links?.length && !item.pending.includes(o.target) && source.kind === 'video' && videoBlocks(source.check, o.target, 'reel', true).length) return calls(o.target, 'O vídeo é grande demais para ir aqui. Vai a capa com o botão da publicação.');
        if (o.state !== 'ready') return o;
        const p = list[o.target];
        if (!p) return { ...o, state: 'blocked', note: place?.kind === 'error' ? 'Ainda não conferida.' : 'Conferindo se já está nesta rede…' };
        return p.state === 'pending' ? { ...o, state: 'blocked', note: p.note } : p.state === 'doubt' && !cleared[item.key]?.[o.target] ? { ...o, state: 'blocked', note: p.note } : p.note && canRepeat(o.target) ? { ...o, note: `${o.note} ${p.note}` } : o;
      })];
  })), [items, sources, networks, accounts, facebookVideo, creator, places, same, cleared]);
  const stamp = (item: RepublishItem) => { const source = sources[item.key]; return found(source) ? sourceStamp(source) : null; };
  const isOn = (item: RepublishItem, option: RepublishOption) => option.state === 'ready' && (toggled[`${item.key}:${option.target}`] ?? !canRepeat(option.target));
  const doubt = (item: RepublishItem, o: RepublishOption): RepublishDestination | null => { const p = places[item.key], d = p?.kind === 'done' ? p.list[o.target] : undefined; return o.state === 'blocked' && d?.state === 'doubt' && o.note === d.note ? d : null; };
  const chosen = items.map(item => ({ item, targets: (options[item.key] ?? []).filter(o => isOn(item, o)).map(o => o.target) })).filter(c => c.targets.length);
  const total = chosen.reduce((n, c) => n + c.targets.length, 0);
  const uses = (t: RepublishTarget) => chosen.some(c => c.targets.includes(t));
  const wantsTiktok = uses('tiktok');
  const wantsWhatsapp = uses('whatsapp_status') || uses('whatsapp_groups') || uses('whatsapp_channel');
  const waPlaces = useWhatsappPlaces({ shell, companyId, active: wantsWhatsapp, known: whatsapp }), onlyChannels = waPlaces.targets.filter(t => t.type === 'newsletter');
  // With a single number or channel there is nothing to pick. Groups are always chosen on purpose.
  const choice: WhatsappChoice = { ...marked, statusIds: marked.statusIds ?? (waPlaces.instances.length === 1 ? [waPlaces.instances[0].id] : []), channelIds: marked.channelIds ?? (onlyChannels.length === 1 ? [onlyChannels[0].id] : []) };
  /** Nothing but the invitation fits: the file is missing or too big for WhatsApp. */
  const inviteMust = (item: RepublishItem) => { const s = sources[item.key]; return !found(s) || s.kind === 'video' && videoBlocks(s.check, 'whatsapp_groups', 'reel', true).length > 0; };
  const isPhoto = (item: RepublishItem) => { const s = sources[item.key]; return found(s) && s.kind !== 'video'; };
  const filesOf = (item: RepublishItem) => { const s = sources[item.key]; return !found(s) ? [] : s.kind === 'video' ? [{ url: s.url, type: 'video' as const }] : s.items.map(({ url, type }) => ({ url, type })); };
  const inviteOf = (item: RepublishItem) => inviteAt(invite, item.links ?? [], inviteMust(item), isPhoto(item));
  const extraOf = (item: RepublishItem) => { const v = inviteOf(item); return v.along === 'link' ? inviteExtra(v.to, v.labels) : choice.extra; };
  const textOf = (item: RepublishItem, target: RepublishTarget): Text => texts[`${item.key}:${target}`] ?? { caption: adaptCaption(target, item.caption), title: republishTitle(item.title, item.caption) };
  const setText = (item: RepublishItem, target: RepublishTarget, patch: Partial<Text>) => setTexts(t => ({ ...t, [`${item.key}:${target}`]: { ...textOf(item, target), ...patch } }));
  useEffect(() => {
    if (!wantsTiktok || creator || creatorError) return;
    let alive = true;
    void call({ action: 'creator' }).then(r => { if (!alive) return; setCreator(r); const levels: string[] = r.info.privacy_level_options; setTiktok(t => ({ ...t, privacy: levels.length === 1 ? levels[0] : '', comments: !r.info.comment_disabled })); })
      .catch(e => { if (alive) setCreatorError(e instanceof Error ? e.message : 'TikTok indisponível.'); });
    return () => { alive = false; };
  }, [wantsTiktok, creator, creatorError, call]);

  const looking = items.some(i => !sources[i.key] || sources[i.key].kind === 'loading' || !places[i.key] || places[i.key].kind === 'loading');
  const stamped = chosen.some(c => { const s = sources[c.item.key]; return found(s) && s.kind === 'video' && s.marked; }), blockedFile = !looking && items.some(i => sources[i.key].kind === 'missing'), nothingLeft = !looking && !blockedFile && !total && !items.some(i => (options[i.key] ?? []).some(o => o.state === 'ready' || doubt(i, o)));
  const textIssue = chosen.flatMap(c => c.targets.filter(t => !wordless(t)).map(t => { const v = textOf(c.item, t); return captionIssue(t, v.caption) ?? (!v.title.trim() ? `Falta o título para ${names[t]}.` : null); })).find(Boolean) ?? null;
  const groupIssue = chosen.map(c => { if (!c.targets.some(canInvite)) return null; const extra = extraOf(c.item); return extraIssue(extra, c.targets.includes('whatsapp_channel')) ?? (inviteOf(c.item).show === 'text' && !extra && c.targets.some(t => canInvite(t) && !textOf(c.item, t).caption.trim()) ? 'Escreva o texto dos grupos ou escolha um botão.' : null); }).find(Boolean) ?? null;
  const settingsIssue = uses('whatsapp_status') && !choice.statusIds?.length ? 'Escolha o WhatsApp do Status.' : uses('whatsapp_groups') && !choice.targetIds?.length ? 'Escolha os grupos.' : uses('whatsapp_channel') && !choice.channelIds?.length ? 'Escolha o canal do WhatsApp.' : groupIssue ? groupIssue : uses('youtube') && !youtube.madeForKids ? 'Diga se o vídeo do YouTube é feito para crianças.'
    : wantsTiktok && creatorError ? 'O TikTok não respondeu. Tire o TikTok da seleção ou tente de novo.'
    : wantsTiktok && !creator ? 'Aguarde as opções da conta TikTok.' : wantsTiktok && !tiktok.privacy ? 'Escolha quem pode ver no TikTok.' : null;
  const times = republishTimes(Date.parse(start), chosen.length, every);
  const whenIssue = !mode ? 'Escolha publicar agora, agendar ou deixar em rascunho.' : mode === 'schedule' ? scheduleIssue(times, now) : null;
  const consentIssue = wantsTiktok && mode !== 'draft' && !tiktok.consent ? 'Autorize o envio ao TikTok.' : null;
  const issue = step === 0 ? (!total ? (looking ? 'A busca está em andamento.' : nothingLeft ? 'Não há rede liberada para envio.' : uploading ? 'Aguarde o vídeo ser enviado e conferido.' : blockedFile ? items.some(i => (options[i.key] ?? []).some(o => o.state === 'ready')) ? 'Marque os grupos ou envie o vídeo.' : 'Envie o vídeo para continuar.' : 'Escolha pelo menos uma rede.') : looking ? 'Aguarde a conferência terminar.' : null) : step === 1 ? textIssue ?? settingsIssue : whenIssue ?? consentIssue;
  const finished = Object.keys(results).length > 0 && !sending;
  const selected = chosen[Math.min(current, chosen.length - 1)], written: RepublishTarget[] = selected?.targets.filter(t => !wordless(t)) ?? [], shown = network && written.includes(network) ? network : written[0] ?? null;

  /** Going on from the preview is the confirmation of the very files on screen. */
  const next = () => { if (step === 0) setReviewed(r => ({ ...r, ...Object.fromEntries(chosen.map(c => [c.item.key, stamp(c.item) ?? ''])) })); setStep(s => s + 1); };

  async function send() {
    if (busy.current) return;
    busy.current = true; setSending(true); setError(''); setNow(Date.now());
    for (const [index, { item, targets }] of chosen.entries()) {
      const source = sources[item.key], file = found(source) ? source : null, way = targets.some(canInvite) ? inviteOf(item) : null, extra = extraOf(item);
      if (Array.isArray(results[item.key]) || (!file && !targets.every(canInvite))) continue;
      try {
        const r = await call({ action: 'republish', origin: item.origin, requestId: requests.current[item.key] ??= crypto.randomUUID(), reviewed: reviewed[item.key], cleared: cleared[item.key] ?? {},
          ...(file?.kind === 'video' ? { mediaId: file.mediaId } : file ? { use: file.use } : {}), mode, ...(way && way.show !== 'file' ? { invite: { show: way.show, ...(way.show === 'cover' && covers[item.key] ? { coverId: covers[item.key].id } : {}) } } : {}),
          ...(mode === 'schedule' ? { scheduledFor: new Date(times[index]).toISOString() } : {}), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          ...(targets.some(isWhatsapp) ? { whatsapp: { ...(targets.includes('whatsapp_status') ? { statusIds: choice.statusIds } : {}), ...(targets.includes('whatsapp_groups') ? { targetIds: choice.targetIds } : {}), ...(targets.includes('whatsapp_channel') ? { channelIds: choice.channelIds } : {}), ...(extra && targets.some(canInvite) ? { extra } : {}) } } : {}), splitVideo: split,
          networks: targets.map(target => ({ target, ...textOf(item, target) })),
          ...(targets.includes('youtube') ? { youtube: { privacy: youtube.privacy, madeForKids: youtube.madeForKids === 'yes', synthetic: youtube.synthetic, paidPromotion: false, categoryId: '22' } } : {}),
          ...(targets.includes('tiktok') ? { tiktok: { privacy: tiktok.privacy, comments: tiktok.comments, duet: false, stitch: false, ownBrand: false, branded: false, consent: tiktok.consent, isAigc: tiktok.isAigc, accountId: creator?.accountId } } : {}) });
        setResults(s => ({ ...s, [item.key]: r.results }));
      } catch (e) { setResults(s => ({ ...s, [item.key]: e instanceof Error ? e.message : 'Não foi possível preparar este conteúdo.' })); }
    }
    busy.current = false; setSending(false); onDone();
  }
  // The answer of each network, read from the real deliveries until all of them end.
  const waiting = Object.values(results).flatMap(r => Array.isArray(r) ? r : []).filter(r => r.postId && !r.postId.startsWith('meta:') && ['queued', 'processing'].includes(deliveries.find(d => d.post_id === r.postId)?.status ?? r.state)).map(r => r.postId).join(',');
  useEffect(() => {
    if (sending || !waiting) return;
    let alive = true, timer: ReturnType<typeof setTimeout>;
    const until = Date.now() + 15 * 60000, ids = waiting.split(',');
    const look = async () => {
      try { const r = await fetch(`/api/dashboard/social/publishing?shell=${shell}&companyId=${encodeURIComponent(companyId)}`, { cache: 'no-store', signal: AbortSignal.timeout(20000) }); const data = await r.json(); if (alive && r.ok) setDeliveries((data.deliveries as Delivery[]).filter(d => ids.includes(d.post_id) || deliveries.some(x => x.id === d.id))); } catch { /* the next look may answer */ }
      if (alive && Date.now() < until) timer = setTimeout(() => void look(), 8000);
    };
    timer = setTimeout(() => void look(), 1500);
    return () => { alive = false; clearTimeout(timer); };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the known deliveries only keep the finished ones on screen
  }, [waiting, sending, shell, companyId]);
  const lines = Object.fromEntries(chosen.map(({ item, targets }) => { const r = results[item.key]; return [item.key, (Array.isArray(r) ? r : targets.map(target => ({ target, state: 'waiting', message: 'Preparando…', postId: undefined }))).map(x => {
    const all = x.postId ? deliveries.filter(v => v.post_id === x.postId) : [], d = all.find(v => v.status !== 'published') ?? all[0], state = d && !(d.status === 'queued' && x.state === 'scheduled') ? d.status : x.state;
    return { x, d, state: typeof r === 'string' ? 'failed' : state, text: d ? d.status === 'failed' ? `Falhou: ${d.error_message ?? 'a rede recusou o envio.'}` : d.status === 'queued' && x.state === 'scheduled' ? x.message : deliveryTexts[d.status] ?? x.message : x.message, part: d?.parts && d.parts.total > 1 && ['queued', 'processing'].includes(d.status) ? ` Parte ${d.parts.index + 1} de ${d.parts.total}.` : '' };
  })]; }));
  const allLines = Object.values(lines).flat(), running = allLines.filter(l => ['waiting', 'queued', 'processing'].includes(l.state)).length, ended = allLines.length - running;
  const advance = allLines.length ? Math.round(allLines.reduce((n, l) => n + (stages[l.state] ?? 100), 0) / allLines.length) : 0;
  const trouble = allLines.some(l => ['failed', 'uncertain', 'skipped'].includes(l.state) || l.x.message.startsWith('Ficou em rascunho'));
  const showing = sending || finished, live = mode === 'now';
  async function retry(d: Delivery) {
    if (busy.current) return;
    busy.current = true; setRetrying(d.id); setError('');
    try { await call({ action: 'retry', id: d.id }); setDeliveries(l => l.map(x => x.id === d.id ? { ...x, status: 'queued', error_message: null } : x)); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível tentar de novo.'); }
    finally { busy.current = false; setRetrying(null); }
  }
  const phoneBox = (item: RepublishItem) => <PhoneUploadBox shell={shell} companyId={companyId} origin={item.origin} title={item.title} onClose={() => setPhone(null)} onReady={async id => { setPhone(null); await find(item.key, { mediaId: id }); }}/>;
  const Thumb = ({ item }: { item: RepublishItem }) => <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100 text-slate-400">{item.thumb ? <img src={item.thumb} alt="" className="h-full w-full object-cover"/> : <Film size={20}/>}</span>;

  return <Dialog.Root open onOpenChange={open => { if (!open && !sending) onClose(); }}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50"/>
    <Dialog.Content onInteractOutside={e => e.preventDefault()} className="fixed left-1/2 top-1/2 z-50 flex max-h-[94dvh] w-[calc(100%-1rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl bg-white text-slate-900 shadow-2xl">
      <div className="border-b border-slate-200 p-4 sm:p-5"><Dialog.Title className="pr-10 text-lg font-semibold">Republicar nas outras redes</Dialog.Title>
        <Dialog.Description className="mt-1 text-sm text-slate-600">{items.length === 1 ? 'O que já está publicado continua como está.' : `${items.length} conteúdos. O que já está publicado continua como está.`}</Dialog.Description>
        <Dialog.Close aria-label="Fechar" disabled={sending} className="absolute right-4 top-4 rounded-lg p-2 hover:bg-slate-100"><X size={20}/></Dialog.Close>
        <ol className="mt-4 grid grid-cols-3 gap-2">{steps.map((name, i) => <li key={name} aria-current={i === step && !showing ? 'step' : undefined} className={`rounded-lg border-b-4 px-3 py-2 text-sm font-medium ${showing ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : i === step ? 'border-blue-600 bg-blue-50 text-blue-800' : i < step ? 'border-emerald-500 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>{i + 1}. {name}</li>)}</ol>
      </div>
      <div key={`${step}:${sending || finished}`} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {showing ? <>
          <section role="status" className={`rounded-xl p-4 ${running ? 'bg-blue-50 text-blue-950' : trouble ? 'bg-amber-50 text-amber-950' : 'bg-emerald-50 text-emerald-950'}`}>
            <p className="flex items-center gap-2 text-sm font-semibold">{running ? <Loader2 size={18} className="animate-spin"/> : trouble ? <AlertTriangle size={18}/> : <Check size={18}/>}{running ? live ? 'Publicando conteúdo' : 'Preparando conteúdo' : trouble ? 'Terminou, com avisos abaixo' : live ? 'Tudo publicado' : mode === 'draft' ? 'Rascunhos salvos' : 'Tudo agendado'}<span className="ml-auto text-xs font-medium">{ended} de {allLines.length} {allLines.length === 1 ? 'envio' : 'envios'}</span></p>
            <div role="progressbar" aria-label="Andamento" aria-valuemin={0} aria-valuemax={100} aria-valuenow={advance} className="mt-3 h-2.5 overflow-hidden rounded-full bg-white"><div className={`h-full rounded-full transition-all duration-700 ${running ? 'bg-blue-600' : trouble ? 'bg-amber-500' : 'bg-emerald-600'}`} style={{ width: `${advance}%` }}/></div>
            {running > 0 && !sending && <p className="mt-2 text-xs">Pode fechar esta janela. A publicação continua e aparece junto do conteúdo na lista.</p>}
          </section>
          <ul className="space-y-3">{chosen.map(({ item }) => { const r = results[item.key]; return <li key={item.key} className="rounded-xl border border-slate-200 p-3"><div className="flex items-center gap-3"><Thumb item={item}/><strong className="line-clamp-2 min-w-0 flex-1 text-sm">{item.title}</strong></div>
            {typeof r === 'string' ? <p className="mt-2 text-sm text-red-800">{r}</p> : <ul className="mt-3 space-y-2">{lines[item.key].map(({ x, d, state, text, part }) => <li key={x.target} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <SocialBrandMark brand={x.target} size={18}/><span className="font-medium">{names[x.target]}</span><span className={state === 'failed' || x.message.startsWith('Ficou em rascunho') ? 'text-red-800' : ['skipped', 'uncertain'].includes(state) ? 'text-amber-800' : state === 'published' ? 'font-medium text-emerald-700' : 'text-slate-600'}>{text}{part}</span>
              {state === 'published' ? <Check size={16} className="ml-auto text-emerald-600"/> : stages[state] !== undefined && <Loader2 size={15} className="ml-auto animate-spin text-blue-600"/>}
              {d?.status === 'published' && d.result_url && <a className="inline-flex items-center gap-1 text-blue-700 underline" href={d.result_url} target="_blank" rel="noreferrer"><ExternalLink size={14}/>Ver</a>}
              {d?.status === 'failed' && <button type="button" className={plain} disabled={Boolean(retrying)} onClick={() => void retry(d)}>{retrying === d.id ? <Loader2 size={14} className="animate-spin"/> : <RefreshCw size={14}/>}Tentar só esta rede</button>}</li>)}</ul>}</li>; })}</ul></>
        : step === 0 ? items.map(item => { const source = sources[item.key], list = options[item.key] ?? []; return <section key={item.key} className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-start gap-3"><Thumb item={item}/><div className="min-w-0 flex-1"><h3 className="line-clamp-2 text-sm font-semibold">{item.title}</h3>
              <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">Já está em {item.published.map(t => <span key={t} className="inline-flex items-center gap-1"><SocialBrandMark brand={t} size={14}/>{label(t)}</span>)}</p>
              {found(source) && <p className="mt-1 text-xs text-slate-600">{source.from}{source.kind === 'video' ? ` · ${videoDescription(source.check)}` : source.kind === 'carousel' ? ` · ${source.items.length} mídias` : ''}</p>}</div></div>
            {!source ? <p role="status" className="mt-3 text-sm text-slate-600">Na espera do conteúdo anterior.</p> : source.kind === 'loading' && <Working progress={progress[item.key]} first="Procurando o original"/>}
            {source && places[item.key]?.kind === 'loading' && <Working progress={progress[`${item.key}:places`]} first="Conferindo em quais redes falta"/>}
            {places[item.key]?.kind === 'error' && <div role="alert" className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950"><span>{(places[item.key] as { message: string }).message}</span><button type="button" className={plain} onClick={() => void check(item)}><RefreshCw size={16}/>Conferir de novo</button></div>}
            {source?.kind === 'missing' && <div className="mt-3 space-y-3">
              {uploading !== item.key && <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-800"><p className="font-semibold">{source.message}</p>
                {Boolean(source.tried?.length) && <ul aria-label="Onde procurei" className="mt-2 space-y-1 text-xs text-slate-600">{source.tried!.map((t, i) => <li key={i} className="flex items-start gap-2">{t.network ? <SocialBrandMark brand={t.network} size={14}/> : <Film size={14} className="mt-0.5 shrink-0"/>}<span>{t.reason}</span></li>)}</ul>}
                <button type="button" className={`${plain} mt-3`} onClick={() => void find(item.key, { origin: item.origin })}><RefreshCw size={16}/>Procurar de novo</button></div>}
              {uploading !== item.key && source.candidates?.map(c => <div key={`${c.network}:${c.id}`} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm"><SocialBrandMark brand={c.network} size={18}/><span className="min-w-0 flex-1 basis-48"><strong className="line-clamp-1">{c.title}</strong><span className="block text-xs">{label(c.network)}, {day(c.date)}. {c.note}</span></span><button type="button" className={plain} onClick={() => void find(item.key, { use: { network: c.network, id: c.id, accountId: c.accountId } })}>É o mesmo: usar esta cópia</button></div>)}
              {uploading !== item.key && (phone === item.key ? phoneBox(item) : <button type="button" className={strong} style={white} onClick={() => setPhone(item.key)}><Smartphone size={18}/><span className="md:hidden">Escolher deste celular</span><span className="hidden md:inline">Enviar pelo celular</span></button>)}
              {uploads && phone !== item.key && <div className="max-md:hidden"><SocialVideoUpload shell={shell} companyId={companyId} canManage onBusy={on => setUploading(on ? item.key : null)} onReady={async id => { setUploading(null); await find(item.key, { mediaId: id }); }}/></div>}
              {uploading !== item.key && <p className="text-xs text-slate-600">O vídeo fica guardado só até sair em todas as redes escolhidas. Depois de 24 horas, é apagado sozinho.</p>}</div>}
            {found(source) && <div className="mt-3 flex flex-wrap items-start gap-4 rounded-lg bg-slate-50 p-3">
              {source.kind === 'video' ? <video key={source.url} controls preload="metadata" playsInline src={source.url} aria-label="Prévia do arquivo que será enviado" className="max-h-72 w-full rounded-lg bg-black sm:w-44"/> : <ul className="flex flex-wrap gap-2">{source.items.map(m => <li key={m.id} className="h-24 w-20 overflow-hidden rounded-lg bg-slate-200">{m.type === 'video' ? <video src={m.url} controls preload="metadata" className="h-full w-full object-cover"/> : <img src={m.url} alt="" className="h-full w-full object-cover"/>}</li>)}</ul>}
              <div className="min-w-0 flex-1 basis-56 text-sm"><p className="flex items-center gap-2 font-semibold text-emerald-700"><Check size={18}/>{source.kind === 'video' ? 'Vídeo aprovado' : 'Arquivos encontrados'}</p><p className="mt-1 font-medium">É este arquivo que vai para as redes. Escolha abaixo onde publicar.</p><p className="mt-1 text-xs leading-5 text-slate-600">{source.kind === 'video' ? 'Medidas e qualidade conferidas.' : 'Confira as fotos e a ordem.'}{source.kind === 'video' && source.marked ? '' : ' Se aparecer a marca de outra rede nos cantos, a escolha de publicar é sua.'}</p>
                {source.kind === 'video' && source.marked && <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950"><p className="flex items-start gap-2 font-medium"><AlertTriangle size={18} className="mt-0.5 shrink-0"/>Este vídeo tem a marca do TikTok. Quer publicar assim mesmo?</p><p className="mt-1 text-xs leading-5">Algumas redes, como o Instagram, costumam recomendar menos os vídeos com a marca de outra rede.</p>{phone !== item.key && <button type="button" className={`${plain} mt-2`} onClick={() => setPhone(item.key)}><Smartphone size={16}/><span className="md:hidden">Escolher outro deste celular</span><span className="hidden md:inline">Enviar outro pelo celular</span></button>}</div>}
              </div>
              {phone === item.key && <div className="w-full">{phoneBox(item)}</div>}</div>}
            {found(source) && list.length > 0 && !list.some(o => o.state !== 'published' && !canRepeat(o.target)) && <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">Este conteúdo já está em todas as redes disponíveis. {list.some(o => canRepeat(o.target) && o.state === 'ready') ? 'Ainda dá para levar aos grupos, aos Stories e ao Status.' : 'Não há o que enviar.'}</p>}
            {[false, true].map(moments => { const places = list.filter(o => o.state !== 'published' && isMoment(o.target) === moments), long = moments && places.some(o => o.parts); return places.length > 0 && <div key={String(moments)}>
              {moments && <h4 className="mt-4 text-sm font-semibold">Stories e Status <span className="font-normal text-slate-600">· somem em 24 horas</span></h4>}
              {long && <div role="radiogroup" aria-label="Vídeo longo nos Stories e no Status" className="mt-2 flex flex-wrap gap-2">{([[true, 'Vídeo inteiro, em partes'], [false, 'Só o começo']] as const).map(([value, name]) => <button key={name} type="button" role="radio" aria-checked={split === value} onClick={() => setSplit(value)} className={`min-h-9 rounded-lg border px-3 text-sm font-medium ${split === value ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-300 text-slate-700'}`}>{name}</button>)}</div>}
              <ul className={`mt-3 grid gap-2 ${moments ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>{places.map(o => { const on = isOn(item, o), d = doubt(item, o); return <li key={o.target} className={d ? 'rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 sm:col-span-2' : undefined}>{d ? <>
                <p className="flex items-start gap-2"><SocialBrandMark brand={o.target} size={18}/><span><strong className="block">{names[o.target]}</strong><span className="flex gap-1 text-xs leading-5"><AlertTriangle size={14} className="mt-0.5 shrink-0"/>{d.note}</span></span></p>
                {Boolean(d.matches?.length) && <ul className="mt-2 space-y-1 text-xs">{d.matches!.map(m => <li key={m.id} className="line-clamp-1">{day(m.date)} · {m.title}</li>)}{(d.ids?.length ?? 0) > d.matches!.length && <li>e mais {d.ids!.length - d.matches!.length}</li>}</ul>}
                <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={plain} onClick={() => setSame(v => ({ ...v, [`${item.key}:${o.target}`]: true }))}>{d.matches?.length ? 'É o mesmo conteúdo' : 'Já está lá'}</button><button type="button" className={plain} onClick={() => setCleared(v => ({ ...v, [item.key]: { ...v[item.key], [o.target]: d.ids ?? [] } }))}>{d.matches?.length ? 'É outro conteúdo' : 'Conferi, não está lá'}</button></div></>
              : <label className={`flex h-full items-start gap-3 rounded-lg border p-3 text-sm ${o.state === 'blocked' ? 'border-slate-200 bg-slate-50 text-slate-500' : pickBlock(on)}`}>
                <input type="checkbox" className={pickInput} checked={on} disabled={o.state === 'blocked'} onChange={e => setToggled(t => ({ ...t, [`${item.key}:${o.target}`]: e.target.checked }))}/><SocialBrandMark brand={o.target} size={18}/>
                <span className="min-w-0"><strong className="block">{o.place ?? names[o.target]}</strong><span className={`block text-xs leading-5 ${o.warning ? 'font-medium text-amber-800' : ''}`}>{o.warning && <AlertTriangle size={13} className="mr-1 inline"/>}{o.parts && !split ? 'Só os primeiros 30 segundos.' : o.note}</span></span>{o.state !== 'blocked' && <PickMark on={on}/>}</label>}</li>; })}</ul></div>; })}
          </section>; })
        : step === 1 && selected ? <>
            {chosen.length > 1 && <div className="flex items-center justify-between gap-3"><button type="button" className={plain} disabled={current === 0} onClick={() => setCurrent(c => c - 1)}><ArrowLeft size={16}/>Anterior</button><span className="text-sm font-medium">Conteúdo {Math.min(current, chosen.length - 1) + 1} de {chosen.length}</span><button type="button" className={plain} disabled={current >= chosen.length - 1} onClick={() => setCurrent(c => c + 1)}>Próximo<ArrowRight size={16}/></button></div>}
            <section className="rounded-xl border border-slate-200 p-4"><div className="flex items-center gap-3"><Thumb item={selected.item}/><h3 className="line-clamp-2 min-w-0 text-sm font-semibold">{selected.item.title}</h3></div>
              {selected.targets.some(wordless) && <p className="mt-3 flex items-center gap-2 text-xs text-slate-600">{selected.targets.filter(wordless).map(t => <SocialBrandMark key={t} brand={t} size={16}/>)}Stories não têm legenda escrita: sai só a foto ou o vídeo.</p>}
              {shown && <><div role="tablist" aria-label="Rede do texto" className="mt-3 flex flex-wrap gap-2">{written.map(t => <button key={t} type="button" role="tab" aria-selected={t === shown} onClick={() => setNetwork(t)} className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${t === shown ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-300 text-slate-700'}`}><SocialBrandMark brand={t} size={16}/>{names[t]}</button>)}</div>
              {(shown === 'youtube' || shown === 'linkedin') && <label className="mt-3 block text-sm font-medium">Título<input className={field} maxLength={100} value={textOf(selected.item, shown).title} onChange={e => setText(selected.item, shown, { title: e.target.value.replace(/[<>]/g, '') })}/></label>}
              <div className="mt-3 text-sm font-medium">{shown === 'youtube' ? 'Descrição' : 'Legenda'} {shown === 'whatsapp_groups' ? 'nos grupos do WhatsApp' : `no ${placeName(shown)}`}<div className="mt-1"><FormattedTextarea key={`${selected.item.key}:${shown}`} aria-label={`Texto para ${names[shown]}`} rows={7} style={textStyle([shown])} value={textOf(selected.item, shown).caption} onChange={caption => setText(selected.item, shown, { caption })}/></div></div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs"><span className={captionIssue(shown, textOf(selected.item, shown).caption) ? 'text-red-700' : 'text-slate-500'}>{captionIssue(shown, textOf(selected.item, shown).caption) ?? `${textOf(selected.item, shown).caption.length} caracteres${textOf(selected.item, shown).caption !== selected.item.caption && !texts[`${selected.item.key}:${shown}`] ? ' · encurtada para caber nesta rede' : ''}`}</span>
                {written.length > 1 && <button type="button" className={plain} onClick={() => { const caption = textOf(selected.item, shown).caption; for (const t of written) if (t !== shown) setText(selected.item, t, { caption: adaptCaption(t, convertText(caption, textStyle([shown]), textStyle([t]))) }); }}>Usar este texto nas outras redes</button>}</div></>}</section>
            {wantsWhatsapp && <section className="space-y-3 rounded-xl border border-slate-200 p-3 sm:p-4"><h3 className="flex items-center gap-2 text-sm font-semibold"><SocialBrandMark brand="whatsapp" size={18}/>Onde no WhatsApp</h3>
              <WhatsappPlacePicker places={waPlaces} value={choice} onChange={setMarked} shell={shell} tabs={([['whatsapp_groups', 'group'], ['whatsapp_channel', 'newsletter'], ['whatsapp_status', 'status']] as const).filter(([t]) => uses(t)).map(([, tab]) => tab)}/>
              {selected.targets.some(canInvite) && <WhatsappInviteEditor key={selected.item.key} shell={shell} companyId={companyId} draft={invite} onDraft={setInvite} links={selected.item.links ?? []} must={inviteMust(selected.item)} photo={isPhoto(selected.item)} files={filesOf(selected.item)} cover={covers[selected.item.key]} onCover={c => setCovers(s => ({ ...s, [selected.item.key]: c }))}
                readCover={() => { const s = sources[selected.item.key]; return call({ action: 'republish-cover', origin: selected.item.origin, ...(found(s) && s.kind === 'video' ? { mediaId: s.mediaId } : {}) }); }}
                extra={choice.extra} onExtra={extra => setMarked(m => ({ ...m, extra }))} places={waPlaces} toChannel={uses('whatsapp_channel')} text={textOf(selected.item, selected.targets.includes('whatsapp_groups') ? 'whatsapp_groups' : 'whatsapp_channel').caption} place={waPlaces.targets.find(t => t.id === (choice.targetIds?.[0] ?? choice.channelIds?.[0]))?.name}/>}</section>}
            {uses('youtube') && <section className="rounded-xl border border-slate-200 p-4"><h3 className="flex items-center gap-2 text-sm font-semibold"><SocialBrandMark brand="youtube" size={18}/>YouTube</h3><div className="mt-2 grid gap-3 sm:grid-cols-2"><label className="text-sm">Quem pode ver<select className={field} value={youtube.privacy} onChange={e => setYoutube(y => ({ ...y, privacy: e.target.value }))}><option value="public">Público</option><option value="unlisted">Não listado</option><option value="private">Privado</option></select></label><label className="text-sm">Feito para crianças?<select className={field} value={youtube.madeForKids} onChange={e => setYoutube(y => ({ ...y, madeForKids: e.target.value }))}><option value="">Escolha</option><option value="no">Não</option><option value="yes">Sim</option></select></label></div><label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-blue-600" checked={youtube.synthetic} onChange={e => setYoutube(y => ({ ...y, synthetic: e.target.checked }))}/>Tem cenas realistas feitas ou alteradas com IA</label></section>}
            {wantsTiktok && <section className="rounded-xl border border-slate-200 p-4"><h3 className="flex items-center gap-2 text-sm font-semibold"><SocialBrandMark brand="tiktok" size={18}/>TikTok{creator ? ` · ${creator.info.creator_nickname || creator.info.creator_username}` : ''}</h3>
              {creatorError ? <div className="mt-2 text-sm text-red-800"><p>{creatorError}</p><button type="button" className={`${plain} mt-2`} onClick={() => setCreatorError('')}>Tentar de novo</button></div> : !creator ? <p className="mt-2 text-sm text-slate-600">Consultando a conta…</p> : <><label className="mt-2 block text-sm">Quem pode ver<select className={field} value={tiktok.privacy} onChange={e => setTiktok(t => ({ ...t, privacy: e.target.value, consent: false }))}><option value="">Escolha</option>{creator.info.privacy_level_options.map(p => <option key={p} value={p}>{tiktokPrivacy[p] ?? p}</option>)}</select></label>{creator.info.privateOnlyUntilAudit && <p className="mt-1 text-xs text-amber-900">Até o TikTok liberar o aplicativo, os envios ficam visíveis só para você.</p>}
                <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-blue-600" disabled={creator.info.comment_disabled} checked={tiktok.comments} onChange={e => setTiktok(t => ({ ...t, comments: e.target.checked, consent: false }))}/>Permitir comentários</label><label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 accent-blue-600" checked={tiktok.isAigc} onChange={e => setTiktok(t => ({ ...t, isAigc: e.target.checked, consent: false }))}/>Conteúdo gerado por IA</label></>}</section>}
          </>
        : <>
            <div role="radiogroup" aria-label="Quando publicar" className="grid gap-2 sm:grid-cols-3">{([['now', 'Publicar agora', 'Entra na fila e sai em alguns minutos.'], ['schedule', 'Agendar', 'Você escolhe o dia, a hora e o intervalo.'], ['draft', 'Deixar em rascunho', 'Nada é enviado às redes.']] as const).map(([id, name, text]) => <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => { setMode(id); setNow(Date.now()); }} className={`rounded-xl border-2 p-4 text-left ${mode === id ? 'border-blue-600 bg-blue-50' : 'border-slate-200 hover:border-slate-400'}`}><strong className="block text-sm">{name}</strong><span className="mt-1 block text-xs text-slate-600">{text}</span></button>)}</div>
            {mode === 'schedule' && <div className="space-y-3"><DateTimePicker label={chosen.length > 1 ? 'Primeira publicação' : 'Dia e hora'} value={start} onChange={v => { setStart(v); setNow(Date.now()); }}/>{chosen.length > 1 && <label className="block text-sm font-medium">Intervalo entre os conteúdos<select className={field} value={every} onChange={e => setEvery(Number(e.target.value))}>{intervals.map(([v, name]) => <option key={v} value={v}>{name}</option>)}</select></label>}</div>}
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">{chosen.map(({ item, targets }, i) => <li key={item.key} className="flex flex-wrap items-center gap-3 p-3 text-sm"><span className="line-clamp-1 min-w-0 flex-1 basis-48 font-medium">{item.title}</span><span className="flex gap-1">{targets.map(t => <SocialBrandMark key={t} brand={t} size={18}/>)}</span><span className="w-full text-xs text-slate-600 sm:w-44 sm:text-right">{mode === 'schedule' ? Number.isFinite(times[i]) ? moment(times[i]) : '—' : mode === 'draft' ? 'Rascunho' : mode === 'now' ? 'Agora' : ''}</span></li>)}</ul>
            {mode !== 'draft' && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">Se este conteúdo tem música ou trecho de terceiros, outra rede também pode bloquear. A responsabilidade pelo conteúdo é de quem publica.</p>}
            {wantsTiktok && mode !== 'draft' && <label className="flex items-start gap-2.5 text-sm"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-blue-600" checked={tiktok.consent} onChange={e => setTiktok(t => ({ ...t, consent: e.target.checked }))}/><span>Autorizo o envio destes conteúdos ao TikTok e concordo com a <a className="font-medium text-blue-700 underline" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer">confirmação de uso de música</a>.</span></label>}
          </>}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 p-4">
        {finished ? <>{chosen.some(c => typeof results[c.item.key] === 'string') && <button type="button" className={plain} onClick={() => void send()}>Tentar de novo os que faltaram</button>}<button type="button" className={strong} style={white} onClick={onClose}>{running ? 'Fechar e deixar publicando' : <><Check size={16}/>Concluir</>}</button></>
        : <>{issue && <p role="status" className="mr-auto text-sm text-slate-600">{issue}</p>}{step > 0 && <button type="button" className={plain} disabled={sending} onClick={() => setStep(s => s - 1)}><ArrowLeft size={16}/>Voltar</button>}
          {step === 0 && nothingLeft ? <button type="button" className={strong} style={white} onClick={onClose}>Fechar</button> : step < 2 ? <button type="button" className={strong} style={white} disabled={Boolean(issue)} onClick={next}>{step === 0 ? stamped ? 'Conferi, publicar com a marca' : 'Conferi e continuar' : 'Continuar'}<ArrowRight size={16}/></button>
          : <button type="button" className={strong} style={white} disabled={Boolean(issue) || sending} onClick={() => void send()}>{sending ? <><Loader2 size={16} className="animate-spin"/>Preparando…</> : `${mode === 'draft' ? 'Salvar' : mode === 'schedule' ? 'Agendar' : 'Publicar agora'}${mode === 'draft' ? ` ${total} ${total === 1 ? 'rascunho' : 'rascunhos'}` : ` ${total} ${total === 1 ? 'publicação' : 'publicações'}`}`}</button>}</>}
      </div>
    </Dialog.Content></Dialog.Portal></Dialog.Root>;
}
function Working({ progress, first }: { progress?: RepublishProgress; first: string }) {
  return <div role="status" className="mt-3 text-sm text-slate-600"><p className="flex items-center gap-2"><Loader2 size={16} className="shrink-0 animate-spin"/>{progress?.network && <SocialBrandMark brand={progress.network} size={16}/>}<span>{progress?.text ?? first}{progress?.percent ? ` · ${progress.percent}%` : '…'}</span></p>
    {progress?.percent !== undefined && <div className="mt-2 h-2 overflow-hidden rounded bg-slate-100"><div className="h-full rounded bg-blue-600" style={{ width: `${progress.percent}%` }}/></div>}</div>;
}
