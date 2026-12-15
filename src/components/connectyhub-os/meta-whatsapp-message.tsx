"use client";
import { Fragment, type ReactNode } from "react";
import { CornerUpLeft, ExternalLink, FileText, ImageIcon, List, MapPin, Paperclip, Phone, Video } from "lucide-react";
import { mediaPlaceholder, templateDisplay, whatsappFormat, type DisplayButton } from "@/lib/meta/whatsapp-message-display";
import { officialStatus, type ChatMessage } from "./meta-whatsapp-types";

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});

/** Text with WhatsApp formatting (*bold*, _italic_, ~strike~, ```mono```). */
export function WhatsAppText({ text, className = "" }: { text: string; className?: string }) {
  if (!text) return null;
  return (
    <p className={`whitespace-pre-wrap break-words leading-[1.45] ${className}`}>
      <WhatsAppFormatted text={text} />
    </p>
  );
}

/** Inline WhatsApp formatting, for use inside an existing paragraph. */
export function WhatsAppFormatted({ text }: { text: string }) {
  return (
    <span className="ch-emoji">
      {whatsappFormat(text).map((s, i) => {
        let node: ReactNode = s.text;
        if (s.mono) node = <code className="rounded bg-black/5 px-1 font-mono text-[0.92em]">{node}</code>;
        if (s.strike) node = <s>{node}</s>;
        if (s.italic) node = <em>{node}</em>;
        if (s.bold) node = <strong className="font-semibold">{node}</strong>;
        return <Fragment key={i}>{node}</Fragment>;
      })}
    </span>
  );
}

function ButtonRow({ button }: { button: DisplayButton }) {
  const Icon = button.type === "URL" ? ExternalLink : button.type === "PHONE_NUMBER" ? Phone : button.type === "FLOW" ? List : CornerUpLeft;
  return (
    <div className="flex items-center justify-center gap-1.5 border-t border-black/[0.07] py-2 text-[13px] font-medium text-[#027eb5]">
      <Icon size={14} /> {button.text}
    </div>
  );
}

function TemplateImage({ src, className }: { src: string | null; className: string }) {
  if (!src)
    return (
      <div className={`${className} flex items-center justify-center bg-slate-200 text-slate-400`}>
        <ImageIcon size={28} />
      </div>
    );
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" className={`${className} object-cover`} />;
}

const stamp = (value: string) => new Date(value).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** One chat message drawn as the recipient sees it in WhatsApp. */
export function OfficialMessageBubble({ message: m, mediaUrl, templateImageUrl }: {
  message: ChatMessage;
  mediaUrl: (message: ChatMessage, inline: boolean) => string;
  templateImageUrl: (message: ChatMessage, assetId: string) => string;
}) {
  const outbound = m.direction === "outbound";
  const tone = outbound ? "bg-[#d9fdd3]" : "bg-white";
  const template = m.message_type === "template" ? templateDisplay(m.content, m.text_content) : null;
  const images = (rec(m.content.templateRender).images as unknown[] | undefined) ?? [];
  const image = (index: number | null) => {
    if (index === null) return null;
    const id = images[index];
    return typeof id === "string" && id ? templateImageUrl(m, id) : null;
  };
  const media = rec(m.content[m.message_type]);
  const hasMedia = ["image", "video", "audio", "document", "sticker"].includes(m.message_type) && typeof media.id === "string";
  const caption = typeof media.caption === "string" ? media.caption : "";
  const text = hasMedia ? caption || (mediaPlaceholder(m.text_content) ? "" : m.text_content) : m.text_content;
  const footer = (
    <p className="mt-1 text-right text-[10.5px] text-slate-500">
      {new Date(m.occurred_at).toLocaleDateString("pt-BR")} · {stamp(m.occurred_at)}
      {outbound && <> · {officialStatus[m.status] || m.status}</>}
      {m.error_code ? " · " + m.error_code : ""}
      {m.content.source === "business_app_echo" && " · app WhatsApp Business"}
    </p>
  );
  const bubble = `${tone} rounded-lg shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] text-[14.2px] text-[#111b21]`;
  const align = outbound ? "ml-auto" : "mr-auto";

  if (template) {
    const head = template.header;
    return (
      <div className={`${align} max-w-[min(88%,560px)] space-y-1.5`}>
        <article className={`${bubble} overflow-hidden ${outbound ? "rounded-tr-none" : "rounded-tl-none"}`}>
          {head?.kind === "image" && (
            <div className="p-1 pb-0"><TemplateImage src={image(head.image)} className="aspect-[1.91/1] w-full rounded-md" /></div>
          )}
          {head && head.kind !== "image" && head.kind !== "text" && (
            <div className="m-1 mb-0 flex aspect-[1.91/1] items-center justify-center rounded-md bg-slate-200 text-slate-500">
              {head.kind === "video" ? <Video size={30} /> : head.kind === "location" ? <MapPin size={30} /> : <FileText size={30} />}
            </div>
          )}
          <div className="px-2.5 pb-1.5 pt-2">
            {head?.kind === "text" && <WhatsAppText text={head.text} className="mb-1 font-semibold" />}
            <WhatsAppText text={template.body} />
            {template.footer && <p className="mt-1 text-[13px] text-slate-500">{template.footer}</p>}
            {footer}
          </div>
          {template.buttons.length > 0 && <div className="bg-inherit">{template.buttons.map((b, i) => <ButtonRow key={i} button={b} />)}</div>}
        </article>
        {template.cards.length > 0 && (
          <div className="flex snap-x gap-2 overflow-x-auto pb-1">
            {template.cards.map((card, i) => (
              <article key={i} className={`${bubble} w-[230px] shrink-0 snap-start overflow-hidden`}>
                <div className="p-1 pb-0"><TemplateImage src={image(card.image)} className="aspect-square w-full rounded-md" /></div>
                {card.body && <div className="px-2.5 py-2"><WhatsAppText text={card.body} className="text-[13.5px]" /></div>}
                {card.buttons.map((b, j) => <ButtonRow key={j} button={b} />)}
              </article>
            ))}
          </div>
        )}
      </div>
    );
  }

  const interactive = m.content.interactive;
  const mime = String(media.mime_type || "");
  return (
    <article className={`${align} ${bubble} max-w-[min(88%,560px)] overflow-hidden ${outbound ? "rounded-tr-none" : "rounded-tl-none"}`}>
      {hasMedia && (m.message_type === "image" || m.message_type === "sticker") && (
        <a href={mediaUrl(m, true)} target="_blank" rel="noreferrer" className="block p-1 pb-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mediaUrl(m, true)} alt="" loading="lazy" className={m.message_type === "sticker" ? "h-36 w-36 object-contain" : "max-h-80 w-full rounded-md object-cover"} />
        </a>
      )}
      {hasMedia && m.message_type === "video" && (
        <div className="p-1 pb-0"><video controls preload="metadata" src={mediaUrl(m, true)} className="max-h-80 w-full rounded-md bg-black" /></div>
      )}
      {hasMedia && m.message_type === "audio" && (
        <div className="px-2 pt-2"><audio controls preload="metadata" src={mediaUrl(m, true)} className="h-10 w-[min(300px,70vw)]" /></div>
      )}
      {hasMedia && m.message_type === "document" && (
        <a href={mediaUrl(m, false)} className="m-1 mb-0 flex items-center gap-2 rounded-md bg-black/5 p-3 text-[13px] text-[#111b21]">
          <FileText size={22} className="text-slate-500" />
          <span className="min-w-0 flex-1 truncate">{String(media.filename || "Documento")}</span>
          <Paperclip size={14} className="text-slate-500" />
        </a>
      )}
      <div className="px-2.5 pb-1.5 pt-1.5">
        {interactive?.header?.text && <WhatsAppText text={interactive.header.text} className="mb-1 font-semibold" />}
        <WhatsAppText text={text} />
        {interactive?.footer?.text && <p className="mt-1 text-[13px] text-slate-500">{interactive.footer.text}</p>}
        {hasMedia && m.message_type !== "document" && mime && !/^(image|audio|video)\//.test(mime) && (
          <a className="mt-1 inline-flex items-center gap-1 text-xs text-[#027eb5] underline" href={mediaUrl(m, false)}><Paperclip size={12} /> Baixar arquivo</a>
        )}
        {footer}
      </div>
      {interactive?.action?.buttons?.map((b, i) => <ButtonRow key={i} button={{ type: "QUICK_REPLY", text: b.reply.title }} />)}
      {interactive?.type === "list" && (
        <details className="border-t border-black/[0.07]">
          <summary className="flex cursor-pointer items-center justify-center gap-1.5 py-2 text-[13px] font-medium text-[#027eb5]"><List size={14} /> {interactive.action?.button || "Ver opções"}</summary>
          <div className="bg-white px-3 pb-2">
            {interactive.action?.sections?.flatMap((s) => s.rows).map((r) => (
              <div key={r.id} className="border-t border-slate-100 py-2"><strong className="text-xs">{r.title}</strong>{r.description && <p className="text-xs text-slate-500">{r.description}</p>}</div>
            ))}
          </div>
        </details>
      )}
    </article>
  );
}
