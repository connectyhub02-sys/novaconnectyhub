import type { Target } from './publishing-policy';

/** What a publication can carry on WhatsApp besides the photo, the video and the text. */
export type WhatsappButton = { type: 'link' | 'reply' | 'call' | 'copy'; label: string; value: string };
export type WhatsappExtra =
  | { kind: 'buttons'; buttons: WhatsappButton[] }
  | { kind: 'list'; open: string; options: { title: string; note?: string }[] }
  | { kind: 'poll'; question: string; options: string[]; many: boolean };
/** Several numbers at once: the Status of each one, and groups and channels that may belong to any of them. */
export type WhatsappChoice = { instanceId?: string; statusIds?: string[]; targetIds?: string[]; channelIds?: string[]; extra?: WhatsappExtra; /** More photos after the first one, in order. */ gallery?: string[] };

export const extraLimits = { buttons: 3, buttonLabel: 25, listOptions: 10, listTitle: 24, listNote: 72, pollOptions: 12, pollOption: 100, question: 255, gallery: 9, places: 100 } as const;
export const extraNames = { buttons: 'Botões', list: 'Lista', poll: 'Pesquisa' } as const;
export const buttonNames: Record<WhatsappButton['type'], string> = { link: 'Abrir link', reply: 'Resposta', call: 'Ligar', copy: 'Copiar código' };
export const whatsappTargets = ['whatsapp_status', 'whatsapp_groups', 'whatsapp_channel'] as const satisfies readonly Target[];
export const isWhatsapp = (t: unknown): t is typeof whatsappTargets[number] => whatsappTargets.includes(t as typeof whatsappTargets[number]);

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const line = (v: unknown, limit: number, what: string) => {
  const text = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  if (!text) throw Error(`Preencha ${what}.`);
  // The provider reads these signs as commands of the menu.
  if (/[|\r\n]/.test(text) || /^[[{]/.test(text)) throw Error(`Tire os sinais |, [ e { de ${what}.`);
  if (text.length > limit) throw Error(`Encurte ${what} para até ${limit} caracteres.`);
  return text;
};
const distinct = (list: string[], what: string) => { if (new Set(list.map(v => v.toLocaleLowerCase('pt-BR'))).size !== list.length) throw Error(`Há ${what} repetidas.`); };

export function parseWhatsappExtra(raw: unknown): WhatsappExtra | undefined {
  if (raw === undefined || raw === null) return undefined;
  const v = raw as WhatsappExtra;
  if (v.kind === 'buttons') {
    if (!Array.isArray(v.buttons) || !v.buttons.length || v.buttons.length > extraLimits.buttons) throw Error(`Use de 1 a ${extraLimits.buttons} botões.`);
    const buttons = v.buttons.map((b, i): WhatsappButton => {
      const what = `o texto do botão ${i + 1}`, label = line(b?.label, extraLimits.buttonLabel, what), value = typeof b.value === 'string' ? b.value.trim() : '';
      if (b.type === 'reply') return { type: 'reply', label, value: '' };
      if (b.type === 'link') {
        let url: URL; try { url = new URL(value); } catch { throw Error(`Confira o link do botão ${i + 1}. Ele começa com https://.`); }
        if (url.protocol !== 'https:' || url.username || url.password || value.length > 2000) throw Error(`Confira o link do botão ${i + 1}. Ele começa com https://.`);
        return { type: 'link', label, value: url.toString() };
      }
      if (b.type === 'call') {
        const digits = value.replace(/\D/g, ''), phone = digits.length <= 11 ? `55${digits}` : digits;
        if (phone.length < 12 || phone.length > 15) throw Error(`Confira o telefone do botão ${i + 1}, com DDD.`);
        return { type: 'call', label, value: `+${phone}` };
      }
      if (b.type === 'copy') return { type: 'copy', label, value: line(value, 200, `o código do botão ${i + 1}`) };
      throw Error('Tipo de botão inválido.');
    });
    distinct(buttons.map(b => b.label), 'opções');
    // WhatsApp Web hides a message that mixes the two families, and Android only shows a copy button when it is alone.
    if (buttons.some(b => b.type === 'reply') && buttons.some(b => b.type !== 'reply')) throw Error('Botões de resposta não se misturam com link, ligação ou código. Use só um dos dois tipos.');
    if (buttons.length > 1 && buttons.some(b => b.type === 'copy')) throw Error('O botão de copiar código vai sozinho.');
    return { kind: 'buttons', buttons };
  }
  if (v.kind === 'list') {
    if (!Array.isArray(v.options) || !v.options.length || v.options.length > extraLimits.listOptions) throw Error(`A lista aceita de 1 a ${extraLimits.listOptions} opções.`);
    const options = v.options.map((o, i) => { const title = line(o?.title, extraLimits.listTitle, `a opção ${i + 1} da lista`), note = typeof o.note === 'string' && o.note.trim() ? line(o.note, extraLimits.listNote, `a descrição da opção ${i + 1}`) : ''; return { title, ...(note ? { note } : {}) }; });
    distinct(options.map(o => o.title), 'opções');
    return { kind: 'list', open: line(v.open, extraLimits.buttonLabel, 'o texto que abre a lista'), options };
  }
  if (v.kind === 'poll') {
    if (!Array.isArray(v.options) || v.options.length < 2 || v.options.length > extraLimits.pollOptions) throw Error(`A pesquisa precisa de 2 a ${extraLimits.pollOptions} opções.`);
    const options = v.options.map((o, i) => line(o, extraLimits.pollOption, `a opção ${i + 1} da pesquisa`)); distinct(options, 'opções');
    return { kind: 'poll', question: line(v.question, extraLimits.question, 'a pergunta da pesquisa'), options, many: v.many === true };
  }
  throw Error('Recurso do WhatsApp inválido.');
}
/** Only a link can go to a channel: WhatsApp accepts neither buttons nor lists there. */
export const channelAccepts = (extra: WhatsappExtra | undefined) => !extra || (extra.kind === 'buttons' && extra.buttons.every(b => b.type === 'link'));
export const channelExtraIssue = 'No canal só entra botão de link, escrito no fim do texto. Tire o canal ou troque o recurso por um link.';

export function parseWhatsappChoice(raw: unknown, targets: readonly Target[]): WhatsappChoice | undefined {
  if (raw === undefined) return undefined;
  if (typeof raw !== 'object' || raw === null) throw Error('Opções do WhatsApp inválidas.');
  const v = raw as WhatsappChoice;
  const ids = (value: unknown, limit: number, message: string) => {
    if (value === undefined) return undefined;
    if (!Array.isArray(value) || value.length > limit || value.some(id => typeof id !== 'string' || !uuid.test(id))) throw Error(message);
    return [...new Set(value as string[])];
  };
  const instanceId = typeof v.instanceId === 'string' && v.instanceId.trim() ? v.instanceId.trim() : undefined;
  if (instanceId && !uuid.test(instanceId)) throw Error('Instância WhatsApp inválida.');
  const statusIds = ids(v.statusIds, 20, 'Escolha números válidos para o Status.'), targetIds = ids(v.targetIds, extraLimits.places, 'Selecione grupos ou canais válidos do WhatsApp.'),
    channelIds = ids(v.channelIds, extraLimits.places, 'Selecione grupos ou canais válidos do WhatsApp.'), gallery = ids(v.gallery, extraLimits.gallery, 'Use até 10 fotos.'), extra = parseWhatsappExtra(v.extra);
  if (targets.includes('whatsapp_status') && statusIds && !statusIds.length) throw Error('Escolha pelo menos um número para o Status.');
  if (extra && targets.includes('whatsapp_channel') && !channelAccepts(extra)) throw Error(channelExtraIssue);
  const out = { ...(instanceId ? { instanceId } : {}), ...(statusIds ? { statusIds } : {}), ...(targetIds ? { targetIds } : {}), ...(channelIds ? { channelIds } : {}), ...(extra ? { extra } : {}), ...(gallery?.length ? { gallery } : {}) };
  return Object.keys(out).length ? out : undefined;
}

export type WhatsappFile = { url: string; type: 'image' | 'video' };
export type WhatsappStep = { path: '/send/text' | '/send/media' | '/send/menu'; body: Record<string, unknown> };
const choicePrefix = 'pub_';
const buttonLine = (b: WhatsappButton, i: number) => `${b.label}|${b.type === 'link' ? b.value : b.type === 'call' ? `call:${b.value}` : b.type === 'copy' ? `copy:${b.value}` : `${choicePrefix}${i + 1}`}`;
/** The messages one group or channel receives, in order. */
export function whatsappSteps(input: { files: WhatsappFile[]; text: string; extra?: WhatsappExtra; channel: boolean }): WhatsappStep[] {
  const { files, extra, channel } = input, text = input.text.trim();
  const media = (list: WhatsappFile[], caption: string): WhatsappStep[] => list.map((f, i) => ({ path: '/send/media', body: { type: f.type, file: f.url, ...(i === 0 && caption ? { text: caption } : {}) } }));
  const plain = (body: string): WhatsappStep[] => files.length ? media(files, body) : body ? [{ path: '/send/text', body: { text: body, linkPreview: true } }] : [];
  if (channel) {
    const links = extra?.kind === 'buttons' ? extra.buttons.filter(b => b.type === 'link').map(b => `👉 ${b.label}: ${b.value}`) : [];
    return plain([text, ...links].filter(Boolean).join('\n\n'));
  }
  if (!extra) return plain(text);
  if (extra.kind === 'buttons') {
    const choices = extra.buttons.map(buttonLine);
    // On Android a copy button only shows when it is alone and without a photo.
    if (extra.buttons[0].type === 'copy') return [...(files.length ? media(files, text) : []), { path: '/send/menu', body: { type: 'button', text: files.length || !text ? 'Toque para copiar.' : text, choices } }];
    const last = files.at(-1);
    return [...media(files.slice(0, -1), ''), { path: '/send/menu', body: { type: 'button', text: text || 'Toque no botão abaixo.', choices, ...(last ? { file: last.url, mimetype: last.type } : {}) } }];
  }
  if (extra.kind === 'list') return [...(files.length ? media(files, text) : []), { path: '/send/menu', body: { type: 'list', text: files.length || !text ? `Toque em “${extra.open}” para escolher.` : text, listButton: extra.open, choices: extra.options.map((o, i) => `${o.title}|${choicePrefix}${i + 1}${o.note ? `|${o.note}` : ''}`) } }];
  return [...plain(text), { path: '/send/menu', body: { type: 'poll', text: extra.question, choices: extra.options, selectableCount: extra.many ? extra.options.length : 1 } }];
}
export const extraOptions = (extra: WhatsappExtra | undefined): string[] => !extra ? [] : extra.kind === 'poll' ? extra.options : extra.kind === 'list' ? extra.options.map(o => o.title) : extra.buttons.filter(b => b.type === 'reply').map(b => b.label);
/** Which options an answer names. A vote may bring several, and the empty one takes the vote back. */
export function pickedOptions(options: string[], answer: { id: string; text: string }): string[] {
  const index = answer.id.startsWith(choicePrefix) ? Number(answer.id.slice(choicePrefix.length)) - 1 : -1;
  if (options[index]) return [options[index]];
  const same = (a: string, b: string) => a.trim().toLocaleLowerCase('pt-BR') === b.trim().toLocaleLowerCase('pt-BR');
  const whole = options.find(o => same(o, answer.text) || same(o, answer.id)); if (whole) return [whole];
  const pieces = answer.text.split(/\s*[,;|\n]\s*/).filter(Boolean);
  return options.filter(o => pieces.some(p => same(o, p)));
}
/** A Status has no buttons and WhatsApp refuses links written there through this route. */
export const statusText = (text: string) => text.replace(/https?:\/\/[^\s<>"']+/gi, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
