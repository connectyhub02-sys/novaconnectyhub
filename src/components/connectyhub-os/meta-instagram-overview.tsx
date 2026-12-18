import { createServiceClient } from "@/lib/supabase/service";
import { insightAccess } from "@/lib/connectyhub-api/meta-capabilities";
import { selectedMetaAsset, metaRecord } from "@/lib/meta/ads-leads-context";
import { MetaProfileInsights } from "./meta-profile-insights";
import { Camera, ExternalLink, Eye, Heart, Images, MessageCircle, UserPlus, Users } from "lucide-react";
import { getInstagramOverview, safeInstagramPermalink } from "@/lib/meta/instagram-reader";
import { EmptyState, StatCard, uiCard } from "./ui-kit";

const count = (value: number | null | undefined) => typeof value === "number" ? value.toLocaleString("pt-BR") : "—";
import { cn } from "@/lib/utils";

const mediaTypeLabels: Record<string, string> = { IMAGE: "Foto", VIDEO: "Vídeo", CAROUSEL_ALBUM: "Carrossel", REELS: "Reels" };

export async function MetaInstagramOverview({ userId, organizationId, admin = false }: { userId: string; organizationId: string; admin?: boolean }) {
  const overview = await getInstagramOverview(userId, organizationId);
  const { data, error } = await createServiceClient().from("organization_integrations")
    .select("status,scopes,metadata")
    .eq("organization_id", organizationId).eq("provider_id", "meta-ads").maybeSingle();
  const metadata = metaRecord(data?.metadata);
  const access = error ? undefined : insightAccess({
    connected: data?.status === "connected",
    grantedPermissions: Array.isArray(data?.scopes) ? data.scopes : [],
    facebookPageId: selectedMetaAsset(metadata, "facebook_page_id"),
    instagramBusinessId: selectedMetaAsset(metadata, "instagram_business_id"),
    adAccountId: null,
  });
  return <MetaProfileInsights key={organizationId} companyId={organizationId} access={access}
    connectionHref={admin ? "/admin/meta/social" : "/dashboard/integracoes"}>
    <InstagramDetail overview={overview} admin={admin} />
  </MetaProfileInsights>;
}

function InstagramDetail({overview, admin}: {overview: Awaited<ReturnType<typeof getInstagramOverview>>; admin: boolean}) {
  if (overview.error) {
    return <p role="status" className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{overview.error}</p>;
  }
  if (!overview.profile) {
    return <EmptyState
      icon={Camera}
      tone="pink"
      title="Conecte seu Instagram profissional"
      description="Veja o perfil e as publicações recentes da sua empresa."
      action={{ label: "Conectar Instagram", href: admin ? "/admin/meta/social" : "/dashboard/integracoes" }}
    />;
  }
  const profile = overview.profile;
  return <div className="space-y-5">
    <div className={cn(uiCard, "flex flex-wrap items-center gap-4 p-5")}>
      {profile.profile_picture_url
        // eslint-disable-next-line @next/next/no-img-element -- Instagram CDN URL, short-lived and not in next/image domains.
        ? <img src={profile.profile_picture_url} alt="" referrerPolicy="no-referrer" className="size-14 shrink-0 rounded-full object-cover" />
        : <span className="grid size-14 shrink-0 place-items-center rounded-full bg-pink-50 text-lg font-bold uppercase text-pink-700">{profile.username.slice(0, 2)}</span>}
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-base font-semibold text-slate-900">@{profile.username}</h2>
        {profile.name ? <p className="truncate text-sm text-slate-500">{profile.name}</p> : null}
        {profile.biography ? <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-slate-600">{profile.biography}</p> : null}
      </div>
    </div>
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
      <StatCard icon={Users} tone="pink" label="Seguidores" value={count(profile.followers_count)} />
      <StatCard icon={UserPlus} tone="blue" label="Seguindo" value={count(profile.follows_count)} />
      <StatCard icon={Images} tone="indigo" label="Publicações" value={count(profile.media_count)} />
      <StatCard icon={Eye} tone="teal" label="Alcance" value={count(overview.reach28d)} hint={overview.reach28d == null ? "Requer permissão de métricas" : "Últimos 28 dias"} />
    </div>
    <div>
      <h3 className="text-base font-semibold text-slate-900">Publicações recentes</h3>
      {!overview.media.length ? <p className="mt-2 text-sm text-slate-500">A Meta não retornou publicações para esta conta.</p> : null}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{overview.media.map(item => {
        const href = safeInstagramPermalink(item.permalink);
        const image = item.media_type === "VIDEO" ? item.thumbnail_url : item.media_url;
        return <article key={item.id} className={cn(uiCard, "flex flex-col overflow-hidden")}>
          {image
            // eslint-disable-next-line @next/next/no-img-element -- Instagram CDN URL, short-lived and not in next/image domains.
            ? <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-square w-full object-cover" />
            : null}
          <div className="flex flex-1 flex-col p-4">
          <p className="text-xs font-medium text-slate-500">
            {mediaTypeLabels[item.media_type ?? ""] ?? "Publicação"}
            {item.timestamp ? ` · ${new Date(item.timestamp).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : ""}
          </p>
          <p className="mt-2 line-clamp-3 flex-1 whitespace-pre-wrap text-sm text-slate-700">{item.caption || "Publicação sem legenda"}</p>
          <div className="mt-3 flex items-center gap-4 text-sm text-slate-600">
            <span className="inline-flex items-center gap-1"><Heart className="size-4 text-pink-600" />{count(item.like_count)}</span>
            <span className="inline-flex items-center gap-1"><MessageCircle className="size-4 text-slate-500" />{count(item.comments_count)}</span>
            {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1.5 font-medium text-blue-700 hover:text-blue-600">Abrir <ExternalLink className="size-3.5" /></a> : null}
          </div>
          </div>
        </article>;
      })}</div>
    </div>
  </div>;
}
