import type { Target } from './publishing-policy';
import { isWhatsapp } from './whatsapp-extra';

/** How a place shows styled text. WhatsApp and YouTube read signs around the words. The other networks accept no style
 * through their APIs, so there the letters themselves are swapped for their bold or italic versions. */
export type TextStyle = 'whatsapp' | 'youtube' | 'letters';
export type Mark = 'bold' | 'italic' | 'strike';
export const marks = ['bold', 'italic', 'strike'] as const satisfies readonly Mark[];
const signs: Record<'whatsapp' | 'youtube', Record<Mark, string>> = { whatsapp: { bold: '*', italic: '_', strike: '~' }, youtube: { bold: '*', italic: '_', strike: '-' } };
/** One text for several places uses what all of them show. */
export const textStyle = (targets: readonly Target[]): TextStyle => targets.length > 0 && targets.every(isWhatsapp) ? 'whatsapp' : targets.length > 0 && targets.every(t => t === 'youtube') ? 'youtube' : 'letters';

// Links, hashtags and mentions stop working when their letters change.
const untouched = /(https?:\/\/\S+|[#@][\p{L}\p{N}\p{M}_.]+)/u;
type Unit = { base: string; accents: string; bold: boolean; italic: boolean; strike: boolean; fixed: boolean };
const stroke = '\u0336';
/** First letter of each alphabet of styled letters: capitals, small letters and numbers. */
const alphabets = [[true, false, 0x1d5d4, 0x1d5ee, 0x1d7ec], [false, true, 0x1d608, 0x1d622, 0], [true, true, 0x1d63c, 0x1d656, 0]] as const;
function plainLetter(char: string) {
  const code = char.codePointAt(0)!;
  for (const [bold, italic, upper, lower, digit] of alphabets) {
    if (code >= upper && code < upper + 26) return { base: String.fromCharCode(65 + code - upper), bold, italic };
    if (code >= lower && code < lower + 26) return { base: String.fromCharCode(97 + code - lower), bold, italic };
    if (digit && code >= digit && code < digit + 10) return { base: String.fromCharCode(48 + code - digit), bold, italic };
  }
  return { base: char, bold: false, italic: false };
}
function styledLetter({ base, bold, italic }: Unit) {
  if (!bold && !italic) return base;
  const code = base.charCodeAt(0), number = code >= 48 && code <= 57, [, , upper, lower, digit] = alphabets.find(a => a[0] === bold && a[1] === italic)!;
  if (number) return bold ? String.fromCodePoint((digit || 0x1d7ec) + code - 48) : base;
  return String.fromCodePoint((code <= 90 ? upper : lower) + code - (code <= 90 ? 65 : 97));
}
const canStyle = (u: Unit) => !u.fixed && /^[a-z0-9]$/i.test(u.base);
function units(text: string): Unit[] {
  return text.split(untouched).flatMap((piece, i) => {
    if (i % 2) return [{ base: piece, accents: '', bold: false, italic: false, strike: false, fixed: true }];
    const list: Unit[] = [];
    for (const char of piece.normalize('NFD')) {
      const last = list.at(-1);
      if (last && char === stroke) last.strike = true;
      else if (last && /\p{M}/u.test(char)) last.accents += char;
      else list.push({ ...plainLetter(char), accents: '', strike: false, fixed: false });
    }
    return list;
  });
}
const write = (list: Unit[]) => list.map(u => `${styledLetter(u)}${u.accents}${u.strike ? stroke : ''}`).join('').normalize('NFC');
const takes = (u: Unit, mark: Mark) => mark === 'strike' ? !u.fixed && /\S/.test(u.base) : canStyle(u) && (mark === 'bold' || /[a-z]/i.test(u.base));
function paint(text: string, mark: Mark, on: boolean) { const list = units(text); for (const u of list) if (takes(u, mark)) u[mark] = on; return write(list); }

const escape = (s: string) => s.replace('*', '\\*');
const wrapped = (sign: string) => new RegExp(`(?<![\\p{L}\\p{N}])${escape(sign)}(\\S|\\S[^\\n]*?\\S)${escape(sign)}(?![\\p{L}\\p{N}])`, 'gu');
const sides = (line: string) => { const [, before, core, after] = /^(\s*(?:[-•>] )?\s*)([\s\S]*?)(\s*)$/.exec(line)!; return { before, core, after }; };

/** The chosen piece with the style turned on, or off when all of it already had it. */
export function toggleMark(text: string, mark: Mark, style: TextStyle): string {
  if (style === 'letters') { const able = units(text).filter(u => takes(u, mark)); return able.length ? paint(text, mark, !able.every(u => u[mark])) : text; }
  // The signs only work inside one line.
  const sign = signs[style][mark], lines = text.split('\n'), full = lines.filter(l => l.trim());
  const has = (l: string) => { const { core } = sides(l); return core.length > 2 && core.startsWith(sign) && core.endsWith(sign); };
  const off = full.length > 0 && full.every(has);
  return lines.map(l => { if (!l.trim()) return l; const { before, core, after } = sides(l); return !core ? l : off ? `${before}${core.slice(1, -1)}${after}` : has(l) ? l : `${before}${sign}${core}${sign}${after}`; }).join('\n');
}
/** Turns whole lines into a list or a quote, or back. */
export function toggleLines(text: string, kind: 'list' | 'quote', style: TextStyle): string {
  const sign = kind === 'quote' ? '> ' : style === 'whatsapp' ? '- ' : '• ', lines = text.split('\n'), full = lines.filter(l => l.trim()), off = full.length > 0 && full.every(l => l.startsWith(sign));
  return lines.map(l => !l.trim() && full.length ? l : off ? l.slice(sign.length) : l.startsWith(sign) ? l : `${sign}${l}`).join('\n');
}
/** The same text as another place shows it: bold in WhatsApp stays bold in the Instagram letters, and the other way. */
export function convertText(text: string, from: TextStyle, to: TextStyle): string {
  if (from === to) return text;
  let result = text;
  if (from !== 'letters') {
    if (from === 'whatsapp') result = result.replace(/```([\s\S]+?)```/g, '$1').replace(/^> /gm, '').replace(/^- (?=\S)/gm, '• ');
    for (const mark of marks) result = result.replace(wrapped(signs[from][mark]), (_, inner: string) => paint(inner, mark, true));
  }
  if (to === 'letters') return result;
  return result.split('\n').map(line => {
    let list = units(line);
    for (const mark of marks) {
      const out: Unit[] = [], sign: Unit = { base: signs[to][mark], accents: '', bold: false, italic: false, strike: false, fixed: true };
      for (let i = 0; i < list.length;) {
        if (!(takes(list[i], mark) && list[i][mark])) { out.push(list[i++]); continue; }
        // The run goes on over spaces and signs, and ends at its last styled letter.
        let end = i; for (let j = i; j < list.length && (!takes(list[j], mark) || list[j][mark]); j++) if (takes(list[j], mark)) end = j;
        out.push(sign, ...list.slice(i, end + 1).map(u => takes(u, mark) ? { ...u, [mark]: false } : u), sign); i = end + 1;
      }
      list = out;
    }
    return to === 'whatsapp' ? write(list).replace(/^• /, '- ') : write(list);
  }).join('\n');
}

export const emojis: readonly (readonly [string, string])[] = [
  ['Mais usados', '😍 🔥 🚀 ✅ 👇 👉 ❤️ 👏 🎉 💰 ⚡ 🎁 📲 💬 ⏰ 📍 🛒 ⭐ 💡 🙌 😉 🤩 📢 👀 🎬 ▶️ 🔗 📌 💪 🙏'],
  ['Rostos', '😀 😄 😁 😅 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😋 😜 🤪 😎 🤩 🥳 😏 🤔 🤫 🤭 😐 🙄 😮 😱 😴 😢 😭 😡 🤯 😬 🤗 🥺 😌'],
  ['Mãos e pessoas', '👍 👎 👏 🙌 🙏 🤝 💪 👉 👈 👆 👇 ☝️ ✌️ 🤞 👌 🤙 👋 ✋ ✊ 👊 🫶 🫵 👀 🧠 👩 👨 👶 👨‍👩‍👧 💃 🕺 🏃 🧑‍💻 👩‍🍳 👷 🧑‍⚖️ 💇'],
  ['Vendas', '💰 💵 💳 🛒 🛍️ 🎁 🏷️ 📦 🚚 🏪 🏠 🏢 🔑 🚗 🍕 🍔 🍰 ☕ 🍻 👗 👟 💍 💄 💈 📱 💻 🎧 📸 🎬 🎓 📚 ⚖️ 🩺 🐶 🌱 ✈️'],
  ['Avisos', '✅ ☑️ ✔️ ❌ ⛔ ⚠️ ❗ ❓ 💯 🔥 ⚡ ✨ ⭐ 🌟 🎉 🎊 🏆 🥇 📢 📣 🔔 ⏰ ⏳ 📅 📍 📌 🔗 📲 📞 💬 📩 ▶️ ➡️ ⬇️ 🆕 🆓'],
  ['Corações e cores', '❤️ 🧡 💛 💚 💙 💜 🤎 🖤 🤍 💖 💘 💝 💕 💔 ❣️ 🌹 🌸 🌻 ☀️ 🌙 🌈 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🔶 🔷 1️⃣ 2️⃣ 3️⃣ 4️⃣ 5️⃣'],
];
