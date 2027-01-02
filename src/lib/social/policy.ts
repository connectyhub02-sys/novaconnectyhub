export const socialProviders = ['youtube','tiktok','threads','x','linkedin'] as const;
export type SocialProvider = typeof socialProviders[number];
export const socialProviderLabels: Record<SocialProvider,string> = {youtube:'YouTube',tiktok:'TikTok',threads:'Threads',x:'X',linkedin:'LinkedIn'};
export type SocialShell = "client" | "admin";
/** X left the product on 2027-01-01: it charges for every call and limits how many people an app can serve. The connector stays in the code, turned off. */
export const socialNetworkVisible = (network: string) => network !== 'x';
export const networkGone = 'O X saiu da plataforma.';
export const socialAreas = ["desempenho", "publicacoes", "comentarios", "whatsapp", "calendario", "biblioteca", "contas"] as const;
export type SocialArea = typeof socialAreas[number];
export const socialLabels: Record<SocialArea, string> = {
  desempenho: "Desempenho", publicacoes: "Publicações", comentarios: "Comentários", whatsapp: "Automações em grupos, canais e Status", calendario: "Calendário de posts", biblioteca: "Biblioteca de mídias", contas: "Contas conectadas",
};
export function socialPath(shell: SocialShell, area: SocialArea = "publicacoes") {
  return `/${shell === "admin" ? "admin" : "dashboard"}/redes-sociais/${area}`;
}
/** The automations in groups, channels and Status live in Atendimento. */
export const groupAutomationsPath = (shell: SocialShell) => shell === "admin" ? "/admin/whatsapp/atendimento/grupos" : "/dashboard/atendimento/grupos";
export function socialNavigation(shell: SocialShell) {
  // The accounts of the network reviewers do not have Comentários; the workspace adds the tab for everyone else.
  // "whatsapp" is an old address: the automations moved to Atendimento.
  return socialAreas.filter(key => key !== "comentarios" && key !== "whatsapp").map(key => ({ key, label: socialLabels[key], href: socialPath(shell, key) }));
}
export function isSocialProvider(value: string): value is SocialProvider { return socialProviders.some(p => p === value); }
export const socialScopes: Record<SocialProvider, string[]> = {
  youtube: ["https://www.googleapis.com/auth/youtube.readonly", "https://www.googleapis.com/auth/youtube.upload"],
  tiktok: ["user.info.basic", "video.publish"],
  threads: ['threads_basic','threads_content_publish'],
  x: ['tweet.read','tweet.write','users.read','media.write','offline.access'],
  linkedin: ['rw_organization_admin','w_organization_social','r_organization_social'],
};
export const socialInsightScopes: Record<SocialProvider, string[]> = {
  youtube: ['https://www.googleapis.com/auth/yt-analytics.readonly'],
  tiktok: ['video.list'],
  threads: ['threads_manage_insights'],
  x: [],
  linkedin: ['r_organization_social'],
};
/** Reading and answering comments. Asked only where the network approved it (or in the company that records the review). */
export const socialCommentScopes: Partial<Record<SocialProvider, string[]>> = {
  youtube: ['https://www.googleapis.com/auth/youtube.force-ssl'],
  threads: ['threads_read_replies','threads_manage_replies'],
};
export function missingSocialCommentScopes(provider: SocialProvider, granted: string[]) {
  return (socialCommentScopes[provider] ?? []).filter(scope => !granted.includes(scope));
}
/** reports.query accepts youtube.readonly for non-monetary reports.
 * Accept existing grants without expanding the scopes requested by OAuth.
 * https://developers.google.com/youtube/reporting/guides/authorization
 */
export function missingSocialInsightScopes(provider: SocialProvider, granted: string[]) {
  if (provider === 'youtube' && granted.includes('https://www.googleapis.com/auth/youtube.readonly')) return [];
  return socialInsightScopes[provider].filter(scope => !granted.includes(scope));
}
export type SocialAccount = { id: string; name: string };
export type SocialConnectionCard = {
  provider: SocialProvider;
  configured: boolean;
  availability?: {enabled:boolean;reason:string|null;privateOnlyUntilAudit?:boolean};
  connected: boolean;
  status: string;
  accounts: SocialAccount[];
  selectedAccountId: string | null;
  checkedAt: string | null;
  insights?: { granted: boolean; requestEnabled: boolean; missingScopes: string[] };
};
export type SocialAccountsOverview = {
  whatsapp?: import("@/lib/meta/whatsapp-connection-summary").OfficialConnectionSummary;
  schemaReady: boolean;
  canManage: boolean;
  meta: { connected: boolean; account: string | null; publishingScopes: boolean; available: boolean; missingInsightScopes?: string[] };
  connections: SocialConnectionCard[];
  /** The authorization for TikTok's comments and numbers, separate from the publishing one. */
  tiktokSocial?: import("@/lib/tiktok-social/connection").TikTokSocialView;
};
export function hasSocialScopes(provider: SocialProvider, granted: string[]) {
  return socialScopes[provider].every(scope => granted.includes(scope));
}
