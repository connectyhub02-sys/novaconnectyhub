"use client";

import { useId, useState } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, ShieldCheck, X } from "lucide-react";
import {
  FacebookBrandIcon,
  InstagramBrandIcon,
  MessengerBrandIcon,
  WhatsAppBrandIcon,
} from "@/components/marketing/brand-icons";
import { DialogFrame } from "@/components/ui/dialog-frame";
import type { AgentChannelId } from "@/lib/agents/multichannel";

const brands = {
  whatsapp: { Icon: WhatsAppBrandIcon, label: "WhatsApp" },
  instagram_direct: { Icon: InstagramBrandIcon, label: "Instagram Direct" },
  facebook_messenger: { Icon: MessengerBrandIcon, label: "Messenger" },
  instagram_comments: { Icon: InstagramBrandIcon, label: "Comentários do Instagram" },
  facebook_comments: { Icon: FacebookBrandIcon, label: "Comentários do Facebook" },
};

export function ChannelName({ channel, size = 19 }: { channel: AgentChannelId; size?: number }) {
  const { Icon, label } = brands[channel];
  return <span className="inline-flex items-center gap-2 font-medium">
    <Icon size={size} className="shrink-0" />{label}
  </span>;
}

type PrivateChannel = "instagram_direct" | "facebook_messenger";
type CommentChannel = "instagram_comments" | "facebook_comments";

export function SocialSendAuthorization({
  channels, companyName, disabled, busy, onConfirm,
}: {
  channels: PrivateChannel[] | [CommentChannel];
  companyName?: string;
  disabled?: boolean;
  busy: boolean;
  onConfirm: () => Promise<void>;
}) {
  const [host, setHost] = useState<Element | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const comments = channels[0]?.endsWith("_comments");
  const label = comments
    ? channels[0] === "instagram_comments" ? "Autorizar respostas no Instagram" : "Autorizar respostas no Facebook"
    : "Autorizar envio";
  const close = () => setHost(null);
  const button = "ch-btn ch-btn-primary w-full sm:w-auto disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2";

  return <>
    <button type="button" aria-haspopup="dialog" disabled={disabled || busy}
      className={button + " !whitespace-normal py-2 text-center !leading-snug"}
      onClick={event => setHost(event.currentTarget.closest("[data-connecty-mode]") ?? document.body)}>
      {busy ? <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" />
        : <ShieldCheck className="size-[18px] shrink-0" aria-hidden="true" />}
      {busy ? "Autorizando…" : label}
    </button>
    {host && createPortal(
      <DialogFrame aria-labelledby={titleId} aria-describedby={descriptionId} onClose={close}
        onClick={event => { if (event.target === event.currentTarget) close(); }}
        className="fixed inset-0 z-[200] flex items-center justify-center px-4">
        <div className="w-full max-w-[460px] rounded-2xl border bg-white text-slate-950 shadow-2xl">
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                <ShieldCheck aria-hidden="true" className="size-6" />
              </span>
              <div className="min-w-0 flex-1 self-center">
                <h3 id={titleId} className="text-lg font-semibold leading-tight">Autorizar envio de respostas?</h3>
                {companyName && <p className="mt-1 break-words text-sm text-slate-600">{companyName}</p>}
              </div>
              <button type="button" aria-label="Fechar confirmação" onClick={close}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100">
                <X aria-hidden="true" className="size-[18px]" />
              </button>
            </div>
            <div id={descriptionId} className="mt-5 space-y-4 text-sm leading-relaxed text-slate-600">
              <p>Ao confirmar, você declara que o aplicativo da Meta está em produção e autoriza a ConnectyHub a enviar respostas em nome desta empresa.</p>
              <ul className="divide-y divide-slate-200 rounded-xl border bg-slate-50 px-4 text-slate-900">
                {channels.map(channel => <li key={channel} className="flex items-center py-3">
                  <ChannelName channel={channel} size={23} />
                </li>)}
              </ul>
              <p className="text-xs leading-relaxed">{comments
                ? "Para iniciar uma nova automação, ative e salve a regra."
                : "O agente segue o modo de resposta salvo para cada canal. Salve as alterações do agente para aplicar novas escolhas."}</p>
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 border-t p-4 sm:flex-row sm:justify-end sm:px-6">
            <button type="button" className="ch-btn ch-btn-secondary" onClick={close}>Cancelar</button>
            <button type="button" className={button} disabled={disabled || busy}
              onClick={() => { close(); void onConfirm(); }}>
              <ShieldCheck className="size-[18px]" aria-hidden="true" />Confirmar autorização
            </button>
          </div>
        </div>
      </DialogFrame>, host)}
  </>;
}
