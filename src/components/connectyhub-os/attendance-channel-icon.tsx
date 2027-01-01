import { BarChart3, Settings2, Zap } from "lucide-react";
import { MetaLogo } from "@/components/brand/meta-logo";
import {
  InstagramBrandIcon,
  MessengerBrandIcon,
  WhatsAppBrandIcon,
} from "@/components/marketing/brand-icons";
import type { AttendanceChannelIcon } from "@/lib/ui/panel-navigation";

export function InboxChannelMark({ channel }: { channel?: string | null }) {
  const Icon = channel === "whatsapp" ? WhatsAppBrandIcon
    : channel === "instagram_direct" ? InstagramBrandIcon
    : channel === "facebook_messenger" ? MessengerBrandIcon : null;
  return Icon ? <Icon size={16} className="mr-1 inline-block shrink-0 align-text-bottom" /> : null;
}

/** Brand marks for the Atendimento channel tabs; decorative, the tab text names the channel. */
export function AttendanceChannelIconMark({ icon }: { icon?: AttendanceChannelIcon }) {
  if (icon === "whatsapp-official") return <MetaLogo size={18}/>;
  if (icon === "whatsapp" || icon === "meta-direct")
    return (
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {icon === "whatsapp" && <WhatsAppBrandIcon size={19} />}
        <InstagramBrandIcon size={19} />
        <MessengerBrandIcon size={20} />
      </span>
    );
  if (icon === "automations")
    return <span className="inline-flex items-center gap-0.5" aria-hidden="true"><Zap size={17} color="#d97706" fill="#fbbf24" strokeWidth={1.8} /><WhatsAppBrandIcon size={17} /></span>;
  if (icon === "performance") return <BarChart3 size={17} color="#2563eb" aria-hidden="true" />;
  if (icon === "settings") return <Settings2 size={16} aria-hidden="true" />;
  if (icon === "visitors")
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4" /><circle cx="12" cy="10" r="2.2" />
      </svg>
    );
  return null;
}
