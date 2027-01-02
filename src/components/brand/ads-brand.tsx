import { MetaLogo } from "./meta-logo";
import { SocialBrandMark } from "@/components/connectyhub-os/social-brand-marks";

/** Ad platforms with their own screen. The colors of each one live in globals.css, under [data-ads]. */
export type AdsBrand = "meta" | "google" | "tiktok";
/** Decorative: the text beside it names the platform. */
export function AdsLogo({ brand, size = 24 }: { brand: AdsBrand; size?: number }) {
  if (brand === "meta") return <MetaLogo size={size}/>;
  if (brand === "tiktok") return <SocialBrandMark brand="tiktok" size={size}/>;
  return <svg width={size} height={size} viewBox="0 0 192 192" aria-hidden="true" style={{ flexShrink: 0 }}>
    <rect x="8" y="62.52" width="96" height="64" fill="#FBBC04" transform="matrix(0.5 -0.866 0.866 0.5 -46.2127 103.666)"/>
    <path fill="#4285F4" d="M180.07 127.99 132.07 44.86c-8.84-15.31-28.41-20.55-43.71-11.72s-20.55 28.41-11.72 43.71l48 83.14c8.84 15.31 28.41 20.55 43.71 11.72s20.56-28.41 11.72-43.72z"/>
    <circle cx="40.01" cy="144" r="32" fill="#34A853"/>
  </svg>;
}
const names: Record<AdsBrand, string> = { meta: "Meta Ads", google: "Google Ads", tiktok: "TikTok Ads" };
export function AdsTitle({ brand }: { brand: AdsBrand }) { return <h1 className="ch-ads-title"><AdsLogo brand={brand} size={28}/>{names[brand]}</h1>; }
/** The menu entry of each platform, by its path after /dashboard or /admin. */
export const adsBrandOf = (href: string): AdsBrand | null => (/\/trafego\/(meta|google|tiktok)-ads$/.exec(href.split(/[?#]/)[0])?.[1] as AdsBrand | undefined) ?? null;
