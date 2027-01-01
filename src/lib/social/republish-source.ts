import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { loadInboxContext, readInboxPost } from '@/lib/meta/inbox-content';
import { safeSocialUrl, type InboxMedia } from '@/lib/meta/inbox-model';
import { uploadClientMetaOrganicMedia } from '@/lib/meta/organic-publishing';
import { socialNetworkVisible } from './policy';
import { contentReferenceKey as key, parseContentOrigin, type ContentReference } from './content-groups-model';
import { contentText } from './content-match';
import { readExtendedPost, readThreadsPost } from './extended-content';
import { readHistory } from './history-scan';
import { boundedBytes, checkStoredVideo, inspectVideo, maxVideoBytes, socialMedia, socialVideoBytes, uploadSocialVideo } from './media';
import { readVideoFacts } from './provider-content';
import { destinationMediaId, type SocialDraft, type Target, type VideoCheck } from './publishing-policy';
import { likeness, type OriginFacts } from './republish-match';
import { isReadableNetwork, isRepublishNetwork, networkNames, type RepublishAttempt, type RepublishCandidate, type RepublishProgress } from './republish-plan';
import { contentState } from './republish-state';
import { brandCheck, sameScene, videoFrames } from './video-frames';
import { jumpingStamp } from './frame-analysis';

type Stored = { id: string; url: string; type: 'image' | 'video' };
export type RepublishSource =
  | { kind: 'video'; mediaId: string; url: string; check: VideoCheck; from: string; /** Another network's stamp was found: the owner decides. */ marked?: boolean; /** The network this very file came from, which therefore already has the content. */ at?: Target; use?: ContentReference }
  | { kind: 'image' | 'carousel'; items: Stored[]; from: string; use?: ContentReference }
  | { kind: 'missing'; message: string; tried?: RepublishAttempt[]; candidates?: RepublishCandidate[] };
type Report = (step: RepublishProgress) => void;
type Facts = { title: string; caption: string; timestamp: string; duration: number | null; covers: (string | null)[]; media: InboxMedia[] };
const label = (n: Target) => networkNames[n] ?? n;
/** A reason the owner can read. Everything else becomes a generic sentence, never a raw provider answer. */
class SourceIssue extends Error {}
const minimumSide = 540;
const copyable = ['instagram', 'facebook', 'threads', 'linkedin', 'x'] as const;
type Copyable = typeof copyable[number];
const isCopyable = (n: Target): n is Copyable => copyable.includes(n as Copyable);

export function readingIssue(error: unknown, network: Target): string {
  if (error instanceof SourceIssue) return error.message;
  const name = error instanceof Error ? error.name : '', detail = error as { httpStatus?: number; providerCode?: unknown; cause?: { status?: number; code?: unknown } };
  const status = detail?.cause?.status ?? detail?.httpStatus, code = Number(detail?.cause?.code ?? detail?.providerCode);
  if (name === 'TimeoutError' || name === 'AbortError') return `${label(network)} demorou demais para responder. Tente de novo em alguns minutos.`;
  if (status === 401 || code === 190) return `A autorização do ${label(network)} venceu. Reconecte em Contas conectadas.`;
  if (status === 429 || [4, 17, 32, 613].includes(code)) return `${label(network)} limitou as consultas por agora. Tente de novo mais tarde.`;
  if (status === 403 || code === 10 || code >= 200 && code < 300) return `Falta permissão de leitura no ${label(network)}. Confira em Contas conectadas.`;
  if (status === 404 || code === 100) return `A publicação não foi encontrada nesta conta do ${label(network)}. Ela pode ter sido apagada ou ser de outra conta.`;
  if (status && status >= 500) return `${label(network)} está instável agora. Tente de novo em alguns minutos.`;
  if (error instanceof Error && /^(Conecte|Selecione|Reconecte|A conta está|A conexão mudou|Publicação fora|Post de outra|Publicação indisponível)/.test(error.message)) return error.message;
  return `Não foi possível ler esta publicação no ${label(network)}.`;
}

const factsCache = new Map<string, { at: number; facts: Facts }>();
/** What a network officially tells about one own post. */
export async function postFacts(client: SupabaseClient, org: string, ref: ContentReference, fresh = false): Promise<Facts> {
  const id = `${org}:${key(ref)}`, old = factsCache.get(id);
  if (!fresh && old && Date.now() - old.at < 5 * 60000) return old.facts;
  let facts: Facts;
  if (ref.network === 'tiktok' || ref.network === 'youtube') facts = { ...await readVideoFacts(client, org, ref.network, ref.id), media: [{ type: 'video', url: null, thumbnail: null }] };
  else {
    const post = ref.network === 'threads' ? await readThreadsPost(client, org, ref.id)
      : ref.network === 'x' || ref.network === 'linkedin' ? await readExtendedPost(client, org, ref.network, ref.id)
      : await readInboxPost(await loadInboxContext(client, org), ref.network as 'instagram' | 'facebook', ref.id);
    facts = { title: '', caption: post.caption, timestamp: post.timestamp, duration: null, covers: post.media.map(m => m.thumbnail), media: post.media };
  }
  if (factsCache.size > 500) factsCache.clear();
  factsCache.set(id, { at: Date.now(), facts });
  return facts;
}

async function download(url: string, network: Target, report: Report) {
  const say = (percent?: number) => report({ step: 'download', network, text: `Baixando o arquivo do ${label(network)}`, percent });
  say();
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(90000), cache: 'no-store' });
  const type = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase(), size = Number(response.headers.get('content-length'));
  const refuse = async (reason: string) => { await response.body?.cancel(); throw new SourceIssue(reason); };
  if (response.status === 403 || response.status === 404 || response.status === 410) await refuse('expired');
  if (!response.ok || !response.body) await refuse(`${label(network)} não entregou o arquivo agora. Tente de novo em alguns minutos.`);
  if (size > maxVideoBytes) await refuse(`O arquivo no ${label(network)} passa de 100 MB.`);
  if (!['image/jpeg', 'image/png', 'image/webp', 'video/mp4'].includes(type)) await refuse(`${label(network)} entregou um formato que não serve para publicar.`);
  let read = 0, shown = 0;
  const counted = response.body!.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({ transform(chunk, out) {
    read += chunk.length; const percent = size > 0 ? Math.floor(read / size * 100) : 0;
    if (percent >= shown + 10) { shown = percent; say(percent); } out.enqueue(chunk);
  } }));
  return { type, bytes: await boundedBytes(counted, maxVideoBytes) };
}
/** An address of a file lives for a few hours: when it is refused, the post is read again once. */
async function downloadItem(client: SupabaseClient, org: string, ref: ContentReference, facts: Facts, index: number, report: Report) {
  const address = (f: Facts) => { const url = f.media[index]?.url; return ref.network === 'x' || ref.network === 'linkedin' ? url : safeSocialUrl(url, true); };
  const url = address(facts);
  if (!url) throw new SourceIssue(withheld(ref.network));
  try { return await download(url, ref.network, report); }
  catch (error) {
    if (!(error instanceof SourceIssue) || error.message !== 'expired') throw error;
    const again = address(await postFacts(client, org, ref, true));
    try { if (again) return await download(again, ref.network, report); } catch (e) { if (!(e instanceof SourceIssue) || e.message !== 'expired') throw e; }
    throw new SourceIssue(`${label(ref.network)} recusou o endereço do arquivo, mesmo renovado.`);
  }
}
/** The network answered, listed the post and left the file out. */
const withheld = (network: Target) => network === 'instagram'
  ? 'O Instagram não liberou o arquivo deste vídeo. Isso pode acontecer por causa da música ou de direitos autorais.'
  : `O ${label(network)} mostra esta publicação, mas não liberou o arquivo dela.`;

const seconds = (n: number) => `${Math.round(n)} s`;
function quality(check: VideoCheck): string | null {
  return Math.min(check.width, check.height) < minimumSide ? `a resolução é baixa (${check.width}×${check.height})` : null;
}
async function storedVideo(client: SupabaseClient, org: string, id: string, from: string, report: Report): Promise<Extract<RepublishSource, { kind: 'video' }>> {
  report({ step: 'check', text: 'Conferindo medidas, qualidade e marca de outra rede' });
  const check = await checkStoredVideo(client, org, id);
  const marked = (await brandCheck(client, org, id)).state === 'marked';
  const media = await socialMedia(client, org, id);
  return { kind: 'video', mediaId: id, url: media.url, check, from, ...(marked ? { marked } : {}), ...(isRepublishNetwork(media.metadata?.source_network) ? { at: media.metadata.source_network } : {}) };
}

/** Copies of one post already in the library, in the order of the post. */
async function libraryCopies(client: SupabaseClient, org: string, ref: ContentReference): Promise<Map<number, Stored>> {
  const [rows, gone] = await Promise.all([
    client.from('content_pipeline_items').select('id,metadata').eq('organization_id', org).eq('scope', 'organization').eq('content_type', 'meta_organic_media').contains('metadata', { source_network: ref.network, source_post_id: ref.id }),
    client.from('social_media_retention').select('media_id').eq('organization_id', org).neq('state', 'available')]);
  if (rows.error || gone.error) throw new SourceIssue('Não foi possível conferir os arquivos recentes. Tente de novo.');
  return new Map(rows.data.filter(r => r.metadata?.storage_url && !r.metadata?.storage_removed_at && !gone.data.some(g => g.media_id === r.id))
    .map(r => [Number(r.metadata.source_index), { id: r.id as string, url: String(r.metadata.storage_url), type: r.metadata.content_type === 'video/mp4' ? 'video' as const : 'image' as const }]));
}
const fileName = (facts: Facts, ref: ContentReference, suffix: string) => `${facts.caption.replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim() || `${ref.network}-${ref.id.replace(/\W+/g, '-')}`}${suffix}`;

/** Photos and carousels: every item in order, reusing copies made before. */
async function pictures(client: SupabaseClient, org: string, user: string, ref: ContentReference, facts: Facts, from: string, report: Report): Promise<RepublishSource> {
  const old = await libraryCopies(client, org, ref), items: Stored[] = [];
  for (const [index, file] of facts.media.slice(0, 10).entries()) {
    const kept = old.get(index);
    if (kept) { items.push({ id: kept.id, url: kept.url, type: file.type }); continue; }
    const { type, bytes } = await downloadItem(client, org, ref, facts, index, report);
    if ((type === 'video/mp4') !== (file.type === 'video')) throw new SourceIssue(`${label(ref.network)} entregou só a capa de um dos vídeos.`);
    const saved = await uploadClientMetaOrganicMedia({ client, organizationId: org, userId: user, fileName: fileName(facts, ref, `${facts.media.length > 1 ? ` ${index + 1}` : ''}.${type === 'video/mp4' ? 'mp4' : 'jpg'}`), contentType: type, bytes, keepFile: false, source: { network: ref.network as Copyable, postId: ref.id, index } });
    items.push({ id: saved.id, url: saved.storageUrl, type: file.type });
  }
  if (!items.length) throw new SourceIssue(`Esta publicação no ${label(ref.network)} não tem foto nem vídeo.`);
  return { kind: items.length > 1 ? 'carousel' : 'image', items, from };
}

type Pick = { ref: ContentReference; facts: Facts; bytes?: Buffer; mediaId?: string; check: VideoCheck; frames?: Awaited<ReturnType<typeof videoFrames>>; from: string; marked?: boolean };
const side = (p: Pick) => Math.min(p.check.width, p.check.height);
/** Reads one video from its network and says why it does not serve, before anything reaches the library. */
async function inspectCopy(client: SupabaseClient, org: string, ref: ContentReference, facts: Facts, from: string, report: Report): Promise<Pick> {
  const kept = (await libraryCopies(client, org, ref)).get(0);
  if (kept) { const s = await storedVideo(client, org, kept.id, from, report); const issue = quality(s.check); if (issue) throw new SourceIssue(`Neste arquivo ${issue}.`); return { ref, facts, mediaId: kept.id, check: s.check, from, marked: s.marked }; }
  const { type, bytes } = await downloadItem(client, org, ref, facts, 0, report);
  if (type !== 'video/mp4') throw new SourceIssue(`${label(ref.network)} entregou só a capa do vídeo.`);
  report({ step: 'check', network: ref.network, text: 'Conferindo medidas, qualidade e marca de outra rede' });
  const check = await inspectVideo(bytes), issue = quality(check);
  if (issue) throw new SourceIssue(`Neste arquivo ${issue}.`);
  const frames = await videoFrames(bytes, check);
  return { ref, facts, bytes, check, frames, from, marked: jumpingStamp(frames) };
}
async function keep(client: SupabaseClient, org: string, user: string, p: Pick, report: Report): Promise<RepublishSource> {
  let id = p.mediaId;
  if (!id) {
    // A copy made only to be posted again leaves the storage a day after it goes live everywhere.
    id = (await uploadSocialVideo(client, org, user, fileName(p.facts, p.ref, '.mp4'), p.bytes!, false, { network: p.ref.network as Copyable, postId: p.ref.id, index: 0 }, p.check)).id;
    await brandCheck(client, org, id, p.frames);
  }
  return storedVideo(client, org, id, p.from, report);
}

const running = new Map<string, Promise<RepublishSource>>();
/**
 * Finds the file of a content already published on any network: the original in the library, then the
 * network itself where it officially hands the file over, then a proven copy of the same content elsewhere.
 * A clean copy comes first. When the only one has another network's stamp, it is shown and the owner decides.
 * `use` is a copy the owner recognised; `mediaId` a file the owner picked.
 */
export function republishSource(client: SupabaseClient, org: string, user: string, input: { origin?: unknown; mediaId?: unknown; use?: unknown }, report: Report = () => {}): Promise<RepublishSource> {
  const id = JSON.stringify([org, input.mediaId ?? input.use ?? input.origin]);
  // Two clicks or two tabs share one search, so the library never receives the same copy twice.
  const old = running.get(id); if (old) return old;
  const job = search(client, org, user, input, report).finally(() => running.delete(id));
  running.set(id, job);
  return job;
}
async function search(client: SupabaseClient, org: string, user: string, input: { origin?: unknown; mediaId?: unknown; use?: unknown }, report: Report): Promise<RepublishSource> {
  if (typeof input.mediaId === 'string' && input.mediaId) {
    try { return await storedVideo(client, org, input.mediaId, 'Arquivo escolhido por você', report); }
    catch (e) { if (e instanceof SourceIssue) return { kind: 'missing', message: `${e.message} Escolha outra cópia ou envie outro arquivo.` }; throw e; }
  }
  if (input.use) {
    const [ref] = parseContentOrigin([input.use]), from = `Cópia escolhida por você no ${label(ref.network)}`;
    try {
      const facts = await postFacts(client, org, ref);
      const found = facts.media.length === 1 && facts.media[0].type === 'video' ? await keep(client, org, user, await inspectCopy(client, org, ref, facts, from, report), report) : await pictures(client, org, user, ref, facts, from, report);
      return found.kind === 'missing' ? found : { ...found, use: ref };
    } catch (e) { return { kind: 'missing', message: readingIssue(e, ref.network), tried: [{ network: ref.network, reason: readingIssue(e, ref.network) }] }; }
  }
  const origin = parseContentOrigin(input.origin), tried: RepublishAttempt[] = [];
  // Proven files with a stamp wait here while a clean one is looked for.
  let stamped: Pick | Extract<RepublishSource, { kind: 'video' }> | null = null;
  report({ step: 'library', text: 'Procurando o original nos arquivos recentes' });
  const state = await contentState(client, org, origin), refs = [...new Map([...origin, ...state.refs.filter(r => isReadableNetwork(r.network) && socialNetworkVisible(r.network))].map(r => [key(r), r])).values()];

  // 1. The file ConnectyHub itself sent, whole, before any cut made for one network.
  const receipts = await client.from('social_deliveries').select('target,provider_id,account_id,post_id').eq('organization_id', org).eq('status', 'published').in('provider_id', refs.map(o => o.id));
  if (receipts.error) throw Error('Não foi possível consultar o histórico.');
  const posts = receipts.data.filter(d => refs.some(o => o.network === d.target && o.id === d.provider_id && o.accountId === d.account_id));
  if (posts.length) {
    const drafts = await client.from('social_posts').select('id,draft').eq('organization_id', org).in('id', posts.map(p => p.post_id));
    const ids = new Set((drafts.data ?? []).flatMap(row => { const draft = row.draft as SocialDraft; return [draft.mediaId, ...posts.filter(p => p.post_id === row.id).map(p => destinationMediaId(draft, p.target as Target))]; }));
    for (const id of ids) {
      try { const file = await storedVideo(client, org, id, 'Arquivo original enviado pela ConnectyHub', report); if (!file.marked) return file; stamped ??= file; }
      catch (e) { if (!tried.some(t => !t.network)) tried.push({ reason: e instanceof SourceIssue ? e.message : 'O original já foi apagado daqui, porque os arquivos saem 24 horas depois de publicados.' }); }
    }
  } else tried.push({ reason: `Foi postado direto no ${label(origin[0].network)}, então o original não passou por aqui.` });

  // 2. The network where it was opened, and the ones already confirmed as the same content.
  const known = new Map<string, Facts>(), picks: Pick[] = [];
  const order = (r: ContentReference) => (origin.some(o => key(o) === key(r)) ? 0 : 10) + (isCopyable(r.network) ? copyable.indexOf(r.network) : 9);
  for (const ref of [...refs].sort((a, b) => order(a) - order(b))) {
    report({ step: 'origin', network: ref.network, text: `Consultando a publicação no ${label(ref.network)}` });
    try {
      const facts = await postFacts(client, org, ref); known.set(key(ref), facts);
      if (!isCopyable(ref.network)) { tried.push({ network: ref.network, reason: `O ${label(ref.network)} não entrega o arquivo do vídeo ao painel. Ele informa só a capa, o texto e a duração.` }); continue; }
      if (!facts.media.length) throw new SourceIssue(`${label(ref.network)} mostra esta publicação sem foto nem vídeo.`);
      const from = `Arquivo da publicação no ${label(ref.network)}`;
      if (facts.media.length > 1 || facts.media[0].type === 'image') {
        // Facebook sometimes lists only the cover of a video; another network then says it is a video.
        if (facts.media.length === 1 && [...known.values()].some(f => f.media.length === 1 && f.media[0].type === 'video')) throw new SourceIssue(`${label(ref.network)} entregou só a capa do vídeo.`);
        const found = await pictures(client, org, user, ref, facts, from, report); return found.kind === 'missing' ? found : { ...found, use: ref };
      }
      const pick = await inspectCopy(client, org, ref, facts, from, report);
      const whole = [...known.values()].find(f => f.duration && f.duration - pick.check.duration > 2);
      if (whole) throw new SourceIssue(`Esta cópia está cortada: tem ${seconds(pick.check.duration)} e o original tem ${seconds(whole.duration!)}.`);
      picks.push(pick);
      if (side(pick) >= 1080 && !pick.marked) break;
    } catch (e) { tried.push({ network: ref.network, reason: readingIssue(e, ref.network) }); }
  }
  picks.sort((a, b) => Number(!!a.marked) - Number(!!b.marked) || side(b) - side(a) || b.check.duration - a.check.duration);
  if (picks.length && !picks[0].marked) return keep(client, org, user, picks[0], report);
  stamped ??= picks[0] ?? null;
  const facts = [...known.values()], covers = facts.flatMap(f => f.covers), duration = Math.max(0, ...facts.map(f => f.duration ?? 0)) || null;
  if (facts.length && !facts.some(f => f.media[0]?.type === 'video')) return missing(tried, []);

  // The owner's real videos showed that different ones can open with the same scene (distance 24 to 29), so a
  // cover alone proves nothing: it needs a second sign, and what stays short of that is the owner's to decide.
  // 3. A video of the library nobody linked to this post: same length, same scene and the name of the post.
  const words = facts.flatMap(f => [f.title, f.caption]).map(contentText).filter(t => t.length >= 12);
  report({ step: 'library', text: 'Comparando com os arquivos recentes' });
  const nameMatches = (title: unknown) => { const name = contentText(String(title ?? '').replace(/\.mp4$/i, '').replace(/[-_]+/g, ' ')); return name.length >= 12 && words.some(w => w.startsWith(name)); };
  const library = await client.from('content_pipeline_items').select('id,title,metadata').eq('organization_id', org).eq('scope', 'organization').eq('content_type', 'meta_organic_media').contains('metadata', { content_type: 'video/mp4' }).order('created_at', { ascending: false }).limit(500);
  const alike = (library.data ?? []).filter(r => {
    const check = r.metadata?.social_video_check as VideoCheck | undefined, named = nameMatches(r.title);
    if (!check?.duration || r.metadata.storage_removed_at || r.metadata.source_post_id) return false;
    return duration ? Math.abs(check.duration - duration) <= 1.5 : named;
  }).slice(0, 4);
  for (const row of alike) {
    try {
      const media = await socialMedia(client, org, row.id);
      if (!await sameScene(covers, await videoFrames(await socialVideoBytes(media), media.check!), media.check!)) continue;
      if (!nameMatches(row.title)) { tried.push({ reason: `O arquivo recente “${String(row.title).slice(0, 60)}” é parecido, mas não deu para comprovar que é o mesmo vídeo.` }); continue; }
      const file = await storedVideo(client, org, row.id, `Arquivo recente reconhecido pela imagem: ${String(row.title).slice(0, 60)}`, report);
      if (!file.marked) return file;
      stamped ??= file;
    } catch (e) { if (e instanceof SourceIssue) tried.push({ reason: e.message }); }
  }

  // 4. The same content on another profile of the company, proven by the picture and never by the text alone.
  const candidates: RepublishCandidate[] = [];
  if (facts.length) {
    const missingNetworks = copyable.filter(n => n !== 'x' && !refs.some(r => r.network === n));
    const history = await historyOf(client, org, missingNetworks, n => report({ step: 'copies', text: `Procurando o mesmo conteúdo nas outras redes · ${n} publicações lidas` }));
    const own: OriginFacts = { texts: facts.flatMap(f => [f.title, f.caption]), times: facts.map(f => Date.parse(f.timestamp)).filter(Number.isFinite) };
    const found = history.entries.filter(e => e.kind !== 'image' && e.kind !== 'text' && e.kind !== 'carousel').flatMap(e => { const why = likeness(e, own); return why ? [{ e, why }] : []; }).sort((a, b) => a.why.localeCompare(b.why)).slice(0, 5);
    for (const { e, why } of found) {
      const ref: ContentReference = { network: e.network, id: e.id, accountId: e.accountId };
      report({ step: 'copies', network: e.network, text: `Conferindo uma possível cópia no ${label(e.network)}` });
      try {
        const copy = await postFacts(client, org, ref);
        if (copy.media.length !== 1 || copy.media[0].type !== 'video') continue;
        const pick = await inspectCopy(client, org, ref, copy, `Cópia do mesmo vídeo no ${label(e.network)}, reconhecida pela imagem`, report);
        if (duration && Math.abs(duration - pick.check.duration) > 2) throw new SourceIssue(`A cópia de ${new Date(e.timestamp).toLocaleDateString('pt-BR')} tem duração diferente (${seconds(pick.check.duration)}; o original tem ${seconds(duration)}).`);
        const frames = pick.frames ?? await videoFrames(await socialVideoBytes(await socialMedia(client, org, pick.mediaId!)), pick.check);
        if ((duration || why === 'text') && await sameScene(covers, frames, pick.check)) { if (!pick.marked) return await keep(client, org, user, pick, report); stamped ??= pick; continue; }
        candidates.push({ ...ref, date: e.timestamp, title: (e.title || e.caption).slice(0, 120), note: 'O texto ou o horário combina, mas a imagem não comprovou que é o mesmo vídeo.' });
      } catch (error) { tried.push({ network: e.network, reason: readingIssue(error, e.network) }); }
    }
    if (!found.length) tried.push({ reason: history.incomplete.length ? `Não encontrei cópia no que consegui ler. Leitura incompleta: ${history.incomplete.map(label).join(', ')}.` : missingNetworks.length ? 'Não encontrei cópia deste conteúdo nas outras redes conectadas.' : 'Não há outra rede com download oficial para procurar uma cópia.' });
  }
  if (stamped) return 'kind' in stamped ? stamped : keep(client, org, user, stamped, report);
  return missing(tried, candidates);
}
function missing(tried: RepublishAttempt[], candidates: RepublishCandidate[]): RepublishSource {
  return { kind: 'missing', tried, candidates, message: candidates.length
    ? 'Encontrei vídeos parecidos, mas não tenho certeza. Veja se um destes é o mesmo ou envie o seu vídeo.'
    : 'As redes não deixam baixar este vídeo de volta, pelas regras e pelos direitos autorais delas. Para republicar, envie o seu vídeo.' };
}
/** Follows the reading of the profiles for up to 90 seconds, telling how far it went. */
export async function historyOf(client: SupabaseClient, org: string, networks: readonly Target[], progress: (posts: number) => void, limitMs = 90000) {
  const until = Date.now() + limitMs;
  for (;;) {
    const r = networks.length ? await readHistory(client, org, networks, Math.min(5000, Math.max(100, until - Date.now()))) : { entries: [], history: [], reading: false };
    progress(r.entries.length);
    if (!r.reading || Date.now() >= until) return { entries: r.entries, incomplete: r.history.filter(h => h.state !== 'complete' && !(h.state === 'unavailable' && h.reason === 'Conta não conectada.')).map(h => h.network) };
  }
}
