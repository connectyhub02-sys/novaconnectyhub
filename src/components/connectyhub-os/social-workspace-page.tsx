import {assertOrganicPublishingAccess} from "@/lib/meta/organic-publishing-access";
import {hasPublishingService} from "@/lib/billing/publishing-service-access";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { ConnectyShell } from "./connecty-shell";
import { AccessDenied } from "./access-denied";
import { MetaReviewInsights } from "./meta-review-insights";
import { MetaOrganicConsole } from "./meta-organic-console";
import { SocialAccountsConsole } from "./social-accounts-console";
import { FeatureUpgradePanel } from "./feature-upgrade-panel";
import { SocialPublishingConsole } from "./social-publishing-console";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { getMetaWorkspace, requireMetaCompanyAccess } from "@/lib/meta/company-access";
import { getClientMetaOrganicOverview } from "@/lib/meta/organic-publishing";
import { PlanFeatureAccessError } from "@/lib/billing/access-control";
import { socialAccess } from "@/lib/social/access";
import { metaReviewPilot, readMetaReviewAccess } from "@/lib/auth/meta-review-access";
import { readLinkedinReviewAccess } from "@/lib/auth/linkedin-review-access";
import { socialAccountsOverview } from "@/lib/social/connections";
import { groupAutomationsPath, socialAreas, socialLabels, socialNavigation, socialPath, type SocialArea, type SocialShell } from "@/lib/social/policy";


import { selectCreativeImages } from "@/lib/social/creative-selection";
import { SocialTabs } from "./social-tabs";
import { SocialComments } from "./social-comments";
import { SocialPerformance } from "./social-performance";
import { CreativeLibrary } from "./creative-library";

export async function SocialWorkspacePage({ creativeIds, shell, area, outcome, initialCompose = false, initialMediaId }: { creativeIds?: string; shell: SocialShell; area: string; outcome?: string; initialCompose?: boolean; initialMediaId?: string }) {
  let gallery = null;
  await connection();
  if (!socialAreas.includes(area as SocialArea)) notFound();
  if (shell === "admin" && area === "contas") redirect(`/admin/conexoes${outcome ? `?connection=${encodeURIComponent(outcome)}` : ""}`);
  // Client connected accounts moved into Conexões; keep OAuth outcomes and old links working.
  const workspace = shell === "admin" ? await getMetaWorkspace({allowRestricted:true}) : await getCurrentWorkspace({allowRestricted:true});
  if (!workspace) redirect(`/login?next=${encodeURIComponent(socialPath(shell, area as SocialArea))}`);
  if (shell === "admin" && !workspace.profile.isPlatformAdmin) return <AccessDenied/>;
  if (!workspace.organization) redirect("/dashboard/empresa");
  const isMetaReview = Boolean(readMetaReviewAccess(workspace.user));
  const isLinkedinReview = Boolean(readLinkedinReviewAccess(workspace.user));
  if (area === "whatsapp" && isMetaReview) notFound();
  // Reviewers of the networks only have the screens declared to them.
  if (area === "desempenho" && (isMetaReview || isLinkedinReview)) redirect(socialPath(shell));
  // The month view showed only what was scheduled here, which the Agendado tab already lists.
  if (area === "calendario" && !isMetaReview) redirect(`${socialPath(shell)}#agendado`);
  const publishingOnly = shell === "client" && workspace.organization.planCode === "services"
    && await hasPublishingService(createServiceClient(),workspace.organization.id);
  if (shell === "client" && area === "contas" && !isLinkedinReview && !publishingOnly) {
    redirect(`/dashboard/integracoes${outcome ? `?connection=${encodeURIComponent(outcome)}` : ""}#redes-sociais`);
  }
  if(publishingOnly&&area==="whatsapp")redirect("/dashboard/conhecer?recurso=WhatsApp");
  if (area === "whatsapp") redirect(groupAutomationsPath(shell));
  const company = await requireMetaCompanyAccess({publishing:true, userId: workspace.user.id, companyId: workspace.organization.id });
  const withComments = !isMetaReview && !isLinkedinReview;
  if (area === "comentarios" && !withComments) redirect(socialPath(shell));
  let content;
  if (area === "contas") {
    const access = await socialAccess(shell);
    const overview = await socialAccountsOverview(access.client, access.organizationId, access.canManage).catch(() => null);
    content = overview
      ? <SocialAccountsConsole overview={overview} companyId={company.id} shell={shell} outcome={outcome}/>
      : <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900">Não foi possível consultar as conexões. Atualize a página para tentar novamente.</p>;
  } else {
    const entitlement = await assertOrganicPublishingAccess(createServiceClient(),company.id)
      .then(r => r.entitlement)
      .catch((error: unknown) => error instanceof PlanFeatureAccessError ? error.entitlement : null);
    if (!entitlement) content = <p role="alert">Não foi possível confirmar o acesso a Publicações. Confira seu cadastro e tente novamente.</p>;
    else if (!entitlement.allowed) content = <FeatureUpgradePanel entitlement={entitlement} title="Publicações" description="Disponível nos planos ativos, conforme as permissões da conta."/>;
    else if (area === "desempenho") content = <SocialPerformance key={company.id} companyId={company.id} shell={shell}/>;
    else if (area === "comentarios") content = <SocialComments key={company.id} companyId={company.id} shell={shell}/>;
    else {
      const overview = await getClientMetaOrganicOverview({ userId: workspace.user.id, organizationId: company.id }).catch(() => null);
      const regular = !isLinkedinReview && !isMetaReview && !publishingOnly;
      const canManage = ["owner","admin"].includes(company.role);
      const images = canManage && regular && area==="publicacoes" && creativeIds && overview
        ? selectCreativeImages(creativeIds, company.id, overview.media) : [];
      if (area==="biblioteca" && regular) {
        gallery = overview ? <CreativeLibrary companyId={company.id} shell={shell} media={overview.media}/> :
          <p role="alert" className="mb-4 text-sm text-amber-800">Não foi possível carregar as imagens da empresa.</p>;
      } else if (regular && creativeIds && !canManage) {
        gallery = <p role="alert">Somente responsáveis autorizados podem preparar publicações da empresa.</p>;
      } else if (regular && creativeIds && !images.length) {
        gallery = <p role="alert" className="mb-4 text-sm text-amber-800">As imagens não estão disponíveis na biblioteca recente desta empresa. Selecione a arte novamente.</p>;
      }
      if (area === "publicacoes" && metaReviewPilot(workspace.user, company.id)) {
        content = <>
          <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm">Avaliação do Threads · Conecte seu perfil em Contas conectadas. Escolha apenas Threads e publique agora.</div>
          <SocialPublishingConsole companyId={company.id} shell={shell} area={area} canManage={canManage} initialCompose={initialCompose} initialMediaId={initialMediaId}/>
          {overview && <details className="rounded-xl border bg-white p-4"><summary className="cursor-pointer font-medium">Facebook e Instagram</summary><MetaReviewInsights companyId={company.id}/><MetaOrganicConsole overview={overview} companyId={company.id} initialView="compose"/></details>}
        </>;
      } else content = isMetaReview ? (overview ? <>{area === "publicacoes" && <MetaReviewInsights companyId={company.id}/>}<MetaOrganicConsole overview={overview} companyId={company.id} initialView={area === "calendario" ? "calendar" : area === "biblioteca" ? "library" : "compose"}/></> : <p role="alert">Não foi possível carregar o histórico Meta.</p>) : <SocialPublishingConsole key={`${company.id}:${area}:${images.length ? creativeIds : ""}`} initialArt={images.length>0} companyId={company.id} shell={shell} area={area} initialCompose={initialCompose} initialMediaId={initialMediaId} canManage={canManage} legacyPosts={overview?.items ?? []} photoPosts={!isLinkedinReview && area !== "biblioteca" ? { initial: images } : undefined}/>;
    }
  }
  // Contas conectadas fica no menu lateral; a aba só aparece para quem não tem esse menu.
  const keepAccountsTab = isLinkedinReview || publishingOnly;
  const navItems: { key: SocialArea; label: string; href: string }[] = socialNavigation(shell).filter((item) => (item.key !== "desempenho" || !(isMetaReview||isLinkedinReview)) && (item.key !== "contas" || keepAccountsTab || area === "contas") && (item.key !== "calendario" || isMetaReview) && (item.key !== "biblioteca" || isMetaReview || isLinkedinReview || area === "biblioteca"));
  if (withComments) navItems.splice(navItems.findIndex(item => item.key === "publicacoes") + 1, 0, { key: "comentarios", label: socialLabels.comentarios, href: socialPath(shell, "comentarios") });
  const body = <>
    <SocialTabs items={navItems} active={area}/>
    {shell === "admin" && !["desempenho","publicacoes","comentarios"].includes(area) && <p className="mb-3 text-xs text-slate-500">Operação própria · {company.name}</p>}
    {gallery}
    {content}
  </>;
  if (isLinkedinReview) return <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-8"><div className="mx-auto max-w-7xl"><header className="mb-6"><h1 className="text-xl font-semibold">ConnectyHub · LinkedIn Review</h1><p className="mt-1 text-sm text-slate-600">Ambiente de avaliação isolado. Conecte uma página autorizada, publique um vídeo e confira os resultados do LinkedIn.</p></header>{body}</div></main>;
  return <ConnectyShell mode={shell} activeHref={socialPath(shell, area as SocialArea)} isPlatformAdmin={workspace.profile.isPlatformAdmin} userAvatarUrl={workspace.profile.avatarUrl} userLabel={workspace.profile.email ?? undefined} workspaceName={company.name}>{body}</ConnectyShell>;
}
