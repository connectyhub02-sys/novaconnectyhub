import { Camera, ExternalLink } from "lucide-react";
import { getInstagramOverview, safeInstagramPermalink } from "@/lib/meta/instagram-reader";
import { EmptyState, uiCard } from "./ui-kit";
import { cn } from "@/lib/utils";

const mediaTypeLabels: Record<string, string> = { IMAGE: "Foto", VIDEO: "Vídeo", CAROUSEL_ALBUM: "Carrossel", REELS: "Reels" };

export async function MetaInstagramOverview({ userId, organizationId }: { userId: string; organizationId: string }) {
  const overview = await getInstagramOverview(userId, organizationId);
  if (overview.error) {
    return <p role="status" className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{overview.error}</p>;
  }
  if (!overview.profile) {
    return <EmptyState
      icon={Camera}
      tone="pink"
      title="Conecte seu Instagram profissional"
      description="Veja o perfil e as publicações recentes da sua empresa."
      action={{ label: "Conectar Instagram", href: "/dashboard/integracoes" }}
    />;
  }
  const profile = overview.profile;
  return <div className="space-y-5">
    <div className={cn(uiCard, "flex flex-wrap items-center gap-4 p-5")}>
      <span className="grid size-14 shrink-0 place-items-center rounded-full bg-pink-50 text-lg font-bold uppercase text-pink-700">{profile.username.slice(0, 2)}</span>
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-base font-semibold text-slate-900">@{profile.username}</h2>
        {profile.name ? <p className="truncate text-sm text-slate-500">{profile.name}</p> : null}
        {profile.biography ? <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-slate-600">{profile.biography}</p> : null}
      </div>
      <div className="text-center">
        <p className="text-xl font-semibold tabular-nums text-slate-900">{(profile.media_count ?? 0).toLocaleString("pt-BR")}</p>
        <p className="text-xs text-slate-500">publicações</p>
      </div>
    </div>
    <div>
      <h3 className="text-base font-semibold text-slate-900">Publicações recentes</h3>
      {!overview.media.length ? <p className="mt-2 text-sm text-slate-500">A Meta não retornou publicações para esta conta.</p> : null}
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{overview.media.map(item => {
        const href = safeInstagramPermalink(item.permalink);
        return <article key={item.id} className={cn(uiCard, "flex flex-col p-4")}>
          <p className="text-xs font-medium text-slate-500">
            {mediaTypeLabels[item.media_type ?? ""] ?? "Publicação"}
            {item.timestamp ? ` · ${new Date(item.timestamp).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : ""}
          </p>
          <p className="mt-2 line-clamp-4 flex-1 whitespace-pre-wrap text-sm text-slate-700">{item.caption || "Publicação sem legenda"}</p>
          {href ? <a href={href} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-600">Abrir no Instagram <ExternalLink className="size-3.5" /></a> : null}
        </article>;
      })}</div>
    </div>
  </div>;
}
