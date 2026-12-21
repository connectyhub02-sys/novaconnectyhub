/**
 * Meta placements as the Ads Manager organizes them: sections, the platform and position sent in the ad set
 * targeting, and the preview format Meta renders for it (generatepreviews `ad_format`). Pure code.
 */
export type Platform = "facebook" | "instagram" | "messenger" | "audience_network";
export type PlacementSection = "feeds" | "stories" | "instream" | "search" | "apps";
export type PlacementSpot = { platform: Platform; position: string; label: string; section: PlacementSection; format: string | null; desktopFormat?: string; video?: boolean };

export const platformLabels: Record<Platform, string> = { facebook: "Facebook", instagram: "Instagram", messenger: "Messenger", audience_network: "Audience Network" };
export const sectionLabels: Record<PlacementSection, string> = {
  feeds: "Feeds", stories: "Stories, Status e Reels", instream: "Anúncios em vídeo (in-stream)", search: "Resultados de pesquisa", apps: "Apps e sites",
};
export const placementSpots: PlacementSpot[] = [
  { platform: "facebook", position: "feed", label: "Feed do Facebook", section: "feeds", format: "MOBILE_FEED_STANDARD", desktopFormat: "DESKTOP_FEED_STANDARD" },
  { platform: "facebook", position: "profile_feed", label: "Feed do perfil do Facebook", section: "feeds", format: "FACEBOOK_PROFILE_FEED_MOBILE", desktopFormat: "FACEBOOK_PROFILE_FEED_DESKTOP" },
  { platform: "instagram", position: "stream", label: "Feed do Instagram", section: "feeds", format: "INSTAGRAM_STANDARD", desktopFormat: "INSTAGRAM_FEED_WEB" },
  { platform: "instagram", position: "profile_feed", label: "Feed do perfil do Instagram", section: "feeds", format: "INSTAGRAM_PROFILE_FEED" },
  { platform: "facebook", position: "marketplace", label: "Marketplace do Facebook", section: "feeds", format: "MARKETPLACE_MOBILE" },
  { platform: "facebook", position: "video_feeds", label: "Feeds de vídeo do Facebook", section: "feeds", format: "WATCH_FEED_MOBILE", desktopFormat: "WATCH_FEED_HOME" },
  { platform: "facebook", position: "right_hand_column", label: "Coluna da direita do Facebook", section: "feeds", format: null, desktopFormat: "RIGHT_COLUMN_STANDARD" },
  { platform: "instagram", position: "explore", label: "Explorar do Instagram", section: "feeds", format: "INSTAGRAM_EXPLORE_CONTEXTUAL" },
  { platform: "instagram", position: "explore_home", label: "Página inicial do Explorar do Instagram", section: "feeds", format: "INSTAGRAM_EXPLORE_GRID_HOME" },
  { platform: "instagram", position: "story", label: "Stories do Instagram", section: "stories", format: "INSTAGRAM_STORY", desktopFormat: "INSTAGRAM_STORY_WEB" },
  { platform: "facebook", position: "story", label: "Stories do Facebook", section: "stories", format: "FACEBOOK_STORY_MOBILE" },
  { platform: "messenger", position: "story", label: "Stories do Messenger", section: "stories", format: "MESSENGER_MOBILE_STORY_MEDIA" },
  { platform: "instagram", position: "reels", label: "Reels do Instagram", section: "stories", format: "INSTAGRAM_REELS", desktopFormat: "INSTAGRAM_REELS_WEB" },
  { platform: "instagram", position: "profile_reels", label: "Reels do perfil do Instagram", section: "stories", format: "INSTAGRAM_PROFILE_REELS" },
  { platform: "facebook", position: "facebook_reels", label: "Reels do Facebook", section: "stories", format: "FACEBOOK_REELS_MOBILE" },
  { platform: "facebook", position: "instream_video", label: "Vídeos in-stream do Facebook", section: "instream", format: "INSTREAM_VIDEO_MOBILE", desktopFormat: "INSTREAM_VIDEO_DESKTOP", video: true },
  { platform: "facebook", position: "search", label: "Resultados de pesquisa do Facebook", section: "search", format: null },
  { platform: "instagram", position: "ig_search", label: "Resultados de pesquisa do Instagram", section: "search", format: "INSTAGRAM_SEARCH_GRID" },
  { platform: "audience_network", position: "classic", label: "Nativo, banner e intersticial do Audience Network", section: "apps", format: "MOBILE_NATIVE" },
  { platform: "audience_network", position: "rewarded_video", label: "Vídeos com premiação do Audience Network", section: "apps", format: "AUDIENCE_NETWORK_REWARDED_VIDEO", video: true },
];
export const previewFormats = new Set(placementSpots.flatMap(s => [s.format, s.desktopFormat]).filter((f): f is string => Boolean(f)));
/** Positions accepted per platform, in the ad set targeting. */
export const placementOptions = Object.fromEntries((Object.keys(platformLabels) as Platform[])
  .map(p => [p, placementSpots.filter(s => s.platform === p).map(s => [s.position, s.label] as const)])) as Record<Platform, (readonly [string, string])[]>;

export type Devices = "all" | "mobile" | "desktop";
export type MobileOs = "all" | "android" | "ios";
export type Placements = { automatic: true } | { automatic: false; positions: Partial<Record<Platform, string[]>>; devices?: Devices; os?: MobileOs };
/** What Meta's own "Placements" shows by default when manual is chosen. */
export const defaultPositions: Partial<Record<Platform, string[]>> = {
  facebook: ["feed", "profile_feed", "marketplace", "video_feeds", "story", "facebook_reels", "search"],
  instagram: ["stream", "profile_feed", "explore", "explore_home", "story", "reels", "profile_reels", "ig_search"],
  messenger: ["story"], audience_network: ["classic", "rewarded_video"],
};

/** Ad set targeting fields for the placements. Automatic (Advantage+) sends nothing: Meta picks. */
export function placementTargeting(p: Placements | undefined, fail: (m: string) => never): Record<string, unknown> {
  if (!p || p.automatic !== false) return {};
  const positions = p.positions ?? {};
  const platforms = (Object.keys(placementOptions) as Platform[]).filter(k => (positions[k] ?? []).length);
  if (!platforms.length) fail("Escolha pelo menos um posicionamento.");
  const t: Record<string, unknown> = { publisher_platforms: platforms };
  for (const k of platforms) {
    const allowed = placementOptions[k].map(([v]) => v);
    const chosen = [...new Set(positions[k] ?? [])];
    if (chosen.some(c => !allowed.includes(c))) fail("Posicionamento inválido.");
    t[`${k}_positions`] = chosen;
  }
  const devices = p.devices ?? "all", os = p.os ?? "all";
  if (!["all", "mobile", "desktop"].includes(devices) || !["all", "android", "ios"].includes(os)) fail("Aparelho inválido.");
  if (os !== "all" && devices !== "mobile") fail("Para escolher Android ou iPhone, escolha só celular.");
  if (devices !== "all") t.device_platforms = [devices];
  if (os !== "all") t.user_os = [os === "android" ? "Android" : "iOS"];
  return t;
}
/** Spots shown in the preview: the chosen ones, or every spot when Meta picks (Advantage+). */
export function previewSpots(p: Placements | undefined) {
  if (!p || p.automatic !== false) return placementSpots;
  return placementSpots.filter(s => (p.positions[s.platform] ?? []).includes(s.position));
}
