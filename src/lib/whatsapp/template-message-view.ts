// Templates (and carousels) as UAZAPI delivers them, rebuilt for the attendance chat like WhatsApp shows them.
// Pure: no I/O. The full-size media of a part is served by the attendance media route (?part=header|card:N).

export type TemplateViewButton = { text: string; kind: "reply" | "url" | "call" | "copy" | "other" };
export type TemplateViewMedia = { kind: "image" | "video" | "document"; thumbnail: string | null; part: string; width: number | null; height: number | null };
export type TemplateViewCard = { media: TemplateViewMedia | null; body: string; buttons: TemplateViewButton[] };
export type TemplateView = {
  header: TemplateViewMedia | { kind: "text"; text: string } | null;
  body: string;
  footer: string;
  buttons: TemplateViewButton[];
  cards: TemplateViewCard[];
};
/** Button labels of the same message as sent through the official API, when WhatsApp hides them from the echo. */
export type TemplateButtonLabels = { buttons: string[]; cards: string[][] };

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

const mediaKinds = [["ImageMessage", "image"], ["VideoMessage", "video"], ["DocumentMessage", "document"]] as const;

/** The encrypted media object of a template part: "header" or "card:N" (1-based). */
export function templatePartMedia(content: unknown, part: string): { kind: "image" | "video" | "document"; media: Rec } | null {
  const view = templateNodes(content);
  if (!view) return null;
  const card = part.match(/^card:(\d{1,2})$/);
  const holder = card ? rec(view.cards[Number(card[1]) - 1]) : part === "header" ? view.header : null;
  if (!holder) return null;
  for (const [key, kind] of mediaKinds) {
    const media = rec(rec(holder.Media)[key] ?? holder[key]);
    if (str(media.mediaKey) && (str(media.directPath) || str(media.URL))) return { kind, media };
  }
  return null;
}

function templateNodes(content: unknown) {
  const c = rec(content);
  const interactive = rec(rec(c.Format).InteractiveMessageTemplate);
  if (Object.keys(interactive).length) {
    const carousel = rec(rec(interactive.InteractiveMessage).CarouselMessage);
    return {
      header: rec(interactive.header),
      body: str(rec(interactive.body).text),
      footer: str(rec(interactive.footer).text),
      buttons: list(rec(rec(interactive.InteractiveMessage).NativeFlowMessage).buttons),
      cards: list(carousel.cards).map(card => {
        const item = rec(card);
        return { ...rec(item.header), body: str(rec(item.body).text), buttons: list(rec(rec(item.InteractiveMessage).NativeFlowMessage).buttons) } as Rec;
      }),
      hydrated: false,
    };
  }
  const hydrated = rec(c.hydratedTemplate ?? rec(rec(c.Format).HydratedFourRowTemplate));
  if (Object.keys(hydrated).length) {
    const title = rec(hydrated.Title);
    return {
      header: Object.keys(title).length ? { Media: title, text: str(hydrated.hydratedTitleText) } as Rec : { text: str(hydrated.hydratedTitleText) } as Rec,
      body: str(hydrated.hydratedContentText),
      footer: str(hydrated.hydratedFooterText),
      buttons: list(hydrated.hydratedButtons),
      cards: [] as Rec[],
      hydrated: true,
    };
  }
  return null;
}

function nativeButton(value: unknown): TemplateViewButton | null {
  const button = rec(value);
  let params: Rec = {};
  try { params = rec(JSON.parse(str(button.buttonParamsJSON) || "{}")); } catch { /* malformed params */ }
  const text = str(params.display_text);
  if (!text) return null;
  const name = str(button.name);
  return { text, kind: name === "quick_reply" ? "reply" : name === "cta_url" ? "url" : name === "cta_call" ? "call" : name === "cta_copy" ? "copy" : "other" };
}

function hydratedButton(value: unknown): TemplateViewButton | null {
  const button = rec(rec(value).HydratedButton ?? value);
  const reply = rec(button.QuickReplyButton ?? button.quickReplyButton);
  const url = rec(button.URLButton ?? button.urlButton);
  const call = rec(button.CallButton ?? button.callButton);
  if (str(reply.displayText)) return { text: str(reply.displayText), kind: "reply" };
  if (str(url.displayText)) return { text: str(url.displayText), kind: "url" };
  if (str(call.displayText)) return { text: str(call.displayText), kind: "call" };
  return null;
}

function media(holder: Rec, part: string): TemplateViewMedia | null {
  for (const [key, kind] of mediaKinds) {
    const item = rec(rec(holder.Media)[key] ?? holder[key]);
    if (!Object.keys(item).length) continue;
    const thumb = str(item.JPEGThumbnail);
    return { kind, part, thumbnail: /^[A-Za-z0-9+/=]{20,200000}$/.test(thumb) ? `data:image/jpeg;base64,${thumb}` : null, width: num(item.width), height: num(item.height) };
  }
  return null;
}

/** Labels the official API record kept, used where WhatsApp delivered unnamed buttons (count must match). */
function labelled(found: TemplateViewButton[], raw: unknown[], labels: string[] | undefined): TemplateViewButton[] {
  if (found.length === raw.length) return found;
  if (labels && labels.length === raw.length) return labels.map(text => ({ text, kind: "reply" as const }));
  return found;
}

export function templateMessageView(content: unknown, labels?: TemplateButtonLabels | null): TemplateView | null {
  const nodes = templateNodes(content);
  if (!nodes) return null;
  const parse = nodes.hydrated ? hydratedButton : nativeButton;
  const read = (raw: unknown[]) => raw.map(parse).filter((b): b is TemplateViewButton => Boolean(b));
  const headerText = str(nodes.header.title) || str(nodes.header.text);
  const view: TemplateView = {
    header: media(nodes.header, "header") ?? (headerText ? { kind: "text", text: headerText } : null),
    body: nodes.body,
    footer: nodes.footer,
    buttons: labelled(read(nodes.buttons), nodes.buttons, labels?.buttons),
    cards: nodes.cards.map((card, index) => ({
      media: media(card, `card:${index + 1}`),
      body: str(card.body),
      buttons: labelled(read(list(card.buttons)), list(card.buttons), labels?.cards[index]),
    })),
  };
  if (!view.header && !view.body && !view.cards.length && !view.buttons.length) return null;
  return view;
}
