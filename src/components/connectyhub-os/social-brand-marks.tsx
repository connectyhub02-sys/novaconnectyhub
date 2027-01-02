import Image from "next/image";
/** Marcas coloridas das redes para identificação visual; decorativas, o texto ao lado nomeia a rede. */
export type SocialBrand =
  | "instagram"
  | "instagram_story"
  | "facebook"
  | "facebook_story"
  | "whatsapp"
  | "whatsapp_status"
  | "whatsapp_groups"
  | "whatsapp_channel"
  | "youtube"
  | "tiktok"
  | "threads"
  | "x"
  | "linkedin"
  | "google"
  | "bing";

const tiktokNote = "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z";
export function SocialBrandMark({ brand: rawBrand, size = 28 }: { brand: SocialBrand; size?: number }) {
  const brand =
    rawBrand === "instagram_story"
      ? "instagram"
      : rawBrand === "facebook_story"
        ? "facebook"
        : rawBrand === "whatsapp_status" || rawBrand === "whatsapp_groups" || rawBrand === "whatsapp_channel"
          ? "whatsapp"
          : rawBrand;
  if (brand === 'threads' || brand === 'x' || brand === 'linkedin') return <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-md font-bold" style={{width:size,height:size,fontSize:size*0.5,backgroundColor:"#0f172a",color:"#fff"}}>{brand==='linkedin'?'in':brand==='threads'?'@':'X'}</span>;
  const common = { width: size, height: size, viewBox: "0 0 32 32", "aria-hidden": true as const, className: "shrink-0" };

  if (brand === "bing") return <Image src="/brand/bing.svg" alt="" aria-hidden width={size} height={size} className="shrink-0 object-contain" style={{width:size,height:size}} unoptimized/>;

  if (brand === "google") {
    return <svg {...common} viewBox="0 0 48 48">
      <path fill="#4285F4" d="M43.6 24.5c0-1.5-.1-2.9-.4-4.3H24v8.1h11a9.4 9.4 0 0 1-4.1 6.2v5.2h6.6c3.9-3.6 6.1-8.9 6.1-15.2z"/>
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.2c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20.4 20.4 0 0 0 24 44z"/>
      <path fill="#FBBC05" d="M12.6 27.5a12 12 0 0 1 0-7V15H5.8a20 20 0 0 0 0 18l6.8-5.5z"/>
      <path fill="#EA4335" d="M24 12.1c3 0 5.6 1 7.7 3l5.8-5.8A19.5 19.5 0 0 0 24 4 20.4 20.4 0 0 0 5.8 15l6.8 5.5C14.2 15.7 18.7 12.1 24 12.1z"/>
    </svg>;
  }

  if (brand === "instagram") {
    return (
      <svg {...common}>
        <defs>
          <linearGradient id="ch-ig" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#FEDA75" />
            <stop offset="0.3" stopColor="#FA7E1E" />
            <stop offset="0.6" stopColor="#D62976" />
            <stop offset="1" stopColor="#4F5BD5" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="8" fill="url(#ch-ig)" />
        <rect x="7.5" y="7.5" width="17" height="17" rx="5" fill="none" stroke="#fff" strokeWidth="2.2" />
        <circle cx="16" cy="16" r="4" fill="none" stroke="#fff" strokeWidth="2.2" />
        <circle cx="21.2" cy="10.8" r="1.3" fill="#fff" />
      </svg>
    );
  }

  if (brand === "facebook") {
    return (
      <svg {...common}>
        <circle cx="16" cy="16" r="16" fill="#1877F2" />
        <path
          fill="#fff"
          d="M17.6 26v-8.4h2.8l.45-3.3H17.6v-2.1c0-.95.27-1.6 1.63-1.6h1.74V7.65c-.3-.04-1.33-.13-2.53-.13-2.5 0-4.2 1.53-4.2 4.33v2.45h-2.83v3.3h2.83V26h3.36z"
        />
      </svg>
    );
  }

  if (brand === "whatsapp") {
    return (
      <svg {...common}>
        <circle cx="16" cy="16" r="16" fill="#25D366" />
        <path d="M8.5 24l1.2-3.6a8.2 8.2 0 1 1 2.9 2.6L8.5 24z" fill="none" stroke="#fff" strokeWidth="1.9" strokeLinejoin="round" />
        <path
          fill="#fff"
          d="M13.1 11.6c.25-.02.5.1.62.33l.78 1.6c.1.22.06.48-.1.66l-.5.55c.6 1.2 1.55 2.15 2.75 2.75l.55-.5c.18-.16.44-.2.66-.1l1.6.78c.23.12.35.37.33.62-.1 1.12-1.04 1.7-2.03 1.6-3.12-.3-5.6-2.8-5.9-5.9-.1-.99.48-1.93 1.6-2.03z"
        />
      </svg>
    );
  }

  if (brand === "youtube") {
    return (
      <svg {...common}>
        <rect y="5" width="32" height="22" rx="6.5" fill="#FF0000" />
        <path d="M13 11.2v9.6l8.2-4.8z" fill="#fff" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <rect width="32" height="32" rx="8" fill="#000" />
      <g transform="translate(6.4 6.2) scale(.8)">
        <path d={tiktokNote} fill="#25F4EE" transform="translate(-1.1 -1)" />
        <path d={tiktokNote} fill="#FE2C55" transform="translate(1.1 1)" />
        <path d={tiktokNote} fill="#fff" />
      </g>
    </svg>
  );
}
