// Pure helpers that rebuild, from what was stored when sending, how an official
// WhatsApp message looks on the recipient's phone (template structure, carousel,
// header images, formatting). Nothing here calls Meta.
import type { TemplateComponent } from "./whatsapp-workspace-policy";

export type FormatSegment = { text: string; bold?: boolean; italic?: boolean; strike?: boolean; mono?: boolean };

const markers: Array<[string, keyof Omit<FormatSegment, "text">]> = [["*", "bold"], ["_", "italic"], ["~", "strike"]];

/** WhatsApp inline formatting: *bold*, _italic_, ~strike~ and ```mono```. */
export function whatsappFormat(text: string, inherited: Omit<FormatSegment, "text"> = {}): FormatSegment[] {
  const out: FormatSegment[] = [];
  const push = (value: string, style: Omit<FormatSegment, "text">) => {
    if (!value) return;
    const last = out.at(-1);
    if (last && !!last.bold === !!style.bold && !!last.italic === !!style.italic && !!last.strike === !!style.strike && !!last.mono === !!style.mono) last.text += value;
    else out.push({ text: value, ...style });
  };
  let i = 0, plain = "";
  const boundaryBefore = (at: number) => at === 0 || /[\s\p{P}\p{S}]/u.test(text[at - 1]);
  const boundaryAfter = (at: number) => at >= text.length || /[\s\p{P}\p{S}]/u.test(text[at]);
  while (i < text.length) {
    if (!inherited.mono && text.startsWith("```", i)) {
      const end = text.indexOf("```", i + 3);
      if (end > i + 3) { push(plain, inherited); plain = ""; push(text.slice(i + 3, end), { ...inherited, mono: true }); i = end + 3; continue; }
    }
    const marker = markers.find(([m]) => text[i] === m);
    if (marker && !inherited.mono && boundaryBefore(i)) {
      const [m, key] = marker;
      // Repeated markers (**text**) are shown as one emphasis, as most senders intend.
      let open = i; while (text[open] === m) open++;
      let close = -1;
      for (let j = open + 1; j <= text.length; j++) {
        if (text[j] === "\n") break;
        if (text[j] === m && !/\s/.test(text[j - 1] ?? "") && text[j - 1] !== m) {
          let after = j; while (text[after] === m) after++;
          if (boundaryAfter(after)) { close = j; break; }
        }
      }
      if (close > open && !/\s/.test(text[open])) {
        let after = close; while (text[after] === m) after++;
        push(plain, inherited); plain = "";
        for (const part of whatsappFormat(text.slice(open, close), { ...inherited, [key]: true })) push(part.text, part);
        i = after; continue;
      }
    }
    plain += text[i++];
  }
  push(plain, inherited);
  return out;
}

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => v && typeof v === "object" && !Array.isArray(v) ? v as Rec : {};
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : [];

export type DisplayButton = { type: string; text: string };
export type DisplayCard = { image: number | null; body: string; buttons: DisplayButton[] };
export type TemplateDisplay = {
  header: { kind: "text"; text: string } | { kind: "image"; image: number } | { kind: "video" | "document" | "location" } | null;
  body: string;
  footer: string;
  buttons: DisplayButton[];
  cards: DisplayCard[];
  imageCount: number;
};

function fill(text: string, params: string[]) {
  return text.replace(/\{\{(\d+)\}\}/g, (all, n) => params[Number(n) - 1] ?? all);
}
function buttons(c: TemplateComponent | undefined): DisplayButton[] {
  return (c?.buttons ?? []).map(b => ({ type: b.type, text: b.text }));
}

/** Rebuilds the template as sent. `content` is meta_whatsapp_messages.content. */
export function templateDisplay(content: unknown, fallbackText = ""): TemplateDisplay | null {
  const c = rec(content);
  const components = list(c.templatePreview) as TemplateComponent[];
  if (!components.length) return null;
  const sent = list(rec(c.template).components).map(rec);
  const bodyParams = list(rec(sent.find(p => p.type === "body")).parameters).map(p => String(rec(p).text ?? ""));
  const render = rec(c.templateRender);
  let imageCount = 0;
  const display: TemplateDisplay = { header: null, body: "", footer: "", buttons: [], cards: [], imageCount: 0 };
  for (const part of components) {
    if (part.type === "HEADER") {
      if (part.format === "IMAGE") display.header = { kind: "image", image: imageCount++ };
      else if (part.format === "TEXT" || !part.format) display.header = { kind: "text", text: part.text ?? "" };
      else display.header = { kind: part.format === "VIDEO" ? "video" : part.format === "LOCATION" ? "location" : "document" };
    } else if (part.type === "BODY") display.body = typeof render.body === "string" ? render.body : fill(part.text ?? "", bodyParams);
    else if (part.type === "FOOTER") display.footer = part.text ?? "";
    else if (part.type === "BUTTONS") display.buttons = buttons(part);
    else if (part.type === "CAROUSEL") display.cards = (part.cards ?? []).map(card => {
      const header = card.components.find(p => p.type === "HEADER");
      return {
        image: header?.format === "IMAGE" ? imageCount++ : null,
        body: card.components.find(p => p.type === "BODY")?.text ?? "",
        buttons: buttons(card.components.find(p => p.type === "BUTTONS")),
      };
    });
  }
  if (!display.body && !display.cards.length) display.body = fallbackText;
  display.imageCount = imageCount;
  return display;
}

/** Meta media IDs used in the template header images, in display order. */
export function templateSentMediaIds(content: unknown) {
  const ids: string[] = [];
  const header = (p: Rec) => { for (const param of list(p.parameters)) { const id = rec(rec(param).image).id; if (typeof id === "string") ids.push(id); } };
  for (const part of list(rec(rec(content).template).components).map(rec)) {
    if (part.type === "header") header(part);
    if (part.type === "carousel") for (const card of list(part.cards).map(rec)) for (const p of list(card.components).map(rec)) if (p.type === "header") header(p);
  }
  return ids;
}

const inlineTypes: Record<string, RegExp> = {
  image: /^image\/(jpeg|png|webp)$/,
  audio: /^audio\/(ogg|mpeg|mp4|aac|amr|webm)$/,
  video: /^video\/(mp4|3gpp)$/,
};
/** Media shown inside the chat; anything else is offered only as a download. */
export function inlineMediaType(kind: string, mime: string) {
  const base = mime.split(";")[0].trim().toLowerCase();
  return inlineTypes[kind]?.test(base) ? base : null;
}

/** Placeholder texts stored for media without caption; hidden when the media is shown. */
export function mediaPlaceholder(text: string) {
  return /^\[(image|audio|video|document|sticker|[a-z_]+): [^\]]*\]$/.test(text.trim());
}
