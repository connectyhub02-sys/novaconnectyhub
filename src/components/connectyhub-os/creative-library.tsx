import Link from "next/link";
import Image from "next/image";
import type { ClientMetaOrganicMediaAsset } from "@/lib/meta/organic-publishing";

export function CreativeLibrary({ companyId, media, shell }: {
  companyId: string;
  media: ClientMetaOrganicMediaAsset[];
  shell: "admin" | "client";
}) {
  const images = media.filter(file=>file.companyId===companyId && file.contentType.startsWith("image/") && file.storageUrl);
  const base = shell==="admin" ? "/admin" : "/dashboard";
  return <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 text-slate-900">
    <header className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">Imagens recentes</h2>
      <Link href={base+"/criativos"} className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white">Montar criativo</Link>
    </header>
    {images.length===0 ? <p className="mt-2 text-sm text-slate-600">Nenhuma imagem entre as últimas mídias salvas.</p> :
      <div className="mt-3 grid max-h-80 grid-cols-2 gap-3 overflow-auto sm:grid-cols-3 lg:grid-cols-5">
        {images.map(image=><Link key={image.id} prefetch={false} href={base+"/redes-sociais/publicacoes?artes="+encodeURIComponent(image.id)}
          className="min-w-0 rounded-xl border border-slate-200 p-2 hover:border-blue-400">
          <Image src={image.storageUrl} alt={image.fileName} unoptimized width={210} height={120} referrerPolicy="no-referrer"
            className="h-28 w-full rounded-lg bg-slate-50 object-contain"/>
          <span className="mt-2 block truncate text-xs">{image.fileName}</span>
          <span className="text-xs font-semibold text-blue-700">Preparar publicação</span>
        </Link>)}
      </div>}
  </section>;
}
