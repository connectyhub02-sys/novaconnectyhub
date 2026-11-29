'use client';
import { SocialContentBrowser } from './social-content-browser';
import type { Target } from '@/lib/social/publishing-policy';
const metaTargets: Target[] = ['facebook','instagram'];
export function MetaReviewInsights({companyId}:{companyId:string}) {
 return <section className="mb-6 space-y-3"><h2 className="text-lg font-semibold">Desempenho das publicações</h2><p className="text-sm text-slate-600">Publicações e métricas das contas Facebook e Instagram selecionadas nesta empresa.</p><SocialContentBrowser companyId={companyId} shell="client" calendar={false} posts={[]} deliveries={[]} media={[]} onOpen={()=>{}} onCreate={()=>{}} canManage={false} allowedTargets={metaTargets}/></section>;
}
