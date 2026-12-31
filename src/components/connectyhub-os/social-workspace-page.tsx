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
import { AdminWhatsappCampaignsConsole, type AdminWhatsappCampaignsWorkspace } from "./admin-whatsapp-campaigns-console";
import { ClientWhatsappAutomationStudio } from "./client-whatsapp-automation-studio";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { getMetaWorkspace, requireMetaCompanyAccess } from "@/lib/meta/company-access";
import { getClientMetaOrganicOverview } from "@/lib/meta/organic-publishing";
import { PlanFeatureAccessError } from "@/lib/billing/access-control";
import { socialAccess } from "@/lib/social/access";
import { metaReviewPilot, readMetaReviewAccess } from "@/lib/auth/meta-review-access";
import { readLinkedinReviewAccess } from "@/lib/auth/linkedin-review-access";
import { socialAccountsOverview } from "@/lib/social/connections";
import { socialAreas, socialLabels, socialNavigation, socialPath, type SocialArea, type SocialShell } from "@/lib/social/policy";
import { getPlatformWhatsappAgentsWorkspace } from "@/lib/admin/platform-whatsapp-agents";
import { getAdminPlatformProductCatalog } from "@/lib/platform-products";
import { mapPlatformProductToClientSalesCatalogItem } from "@/lib/platform-products-sales-catalog";
import { getClientAgentsWorkspace } from "@/lib/client-os/agents";
import { currentOrganizationToClientCompany } from "@/lib/client-os/current-company";
import {
  listClientSalesCatalog,
  listClientSalesCatalogSettings,
  listClientSalesCatalogWhatsappInstances,
} from "@/lib/client-os/sales-catalog";


import { selectCreativeImages } from "@/lib/social/creative-selection";
import { SocialTabs } from "./social-tabs";
import { SocialComments } from "./social-comments";
import { commentNetworks } from "@/lib/social/comments-model";
import { socialCommentsEnabled } from "@/lib/social/provider-availability";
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
  const publishingOnly = shell === "client" && workspace.organization.planCode === "services"
    && await hasPublishingService(createServiceClient(),workspace.organization.id);
  if (shell === "client" && area === "contas" && !isLinkedinReview && !publishingOnly) {
    redirect(`/dashboard/integracoes${outcome ? `?connection=${encodeURIComponent(outcome)}` : ""}#redes-sociais`);
  }
  if(publishingOnly&&area==="whatsapp")redirect("/dashboard/conhecer?recurso=WhatsApp");
  const company = await requireMetaCompanyAccess({publishing:true, userId: workspace.user.id, companyId: workspace.organization.id });
  const withComments = !isMetaReview && !isLinkedinReview && commentNetworks.some(network => socialCommentsEnabled(network, company.id));
  if (area === "comentarios" && !withComments) redirect(socialPath(shell));
  let content;
  if (area === "contas") {
    const access = await socialAccess(shell);
    const overview = await socialAccountsOverview(access.client, access.organizationId, access.canManage).catch(() => null);
    content = overview
      ? <SocialAccountsConsole overview={overview} companyId={company.id} shell={shell} outcome={outcome}/>
      : <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900">Não foi possível consultar as conexões. Atualize a página para tentar novamente.</p>;
  } else if (area === "whatsapp") {
    if (shell === "admin") {
      const [agentsWorkspace, productCatalog] = await Promise.all([
        getPlatformWhatsappAgentsWorkspace().catch(() => ({ sectors: [], agents: [] })),
        getAdminPlatformProductCatalog().catch(() => ({ products: [] })),
      ]);
      const sectorByCode = new Map(agentsWorkspace.sectors.map((sector) => [sector.sectorCode, sector.id]));
      const fallbackSectorId = agentsWorkspace.sectors[0]?.id ?? "";
      const whatsappWorkspace: AdminWhatsappCampaignsWorkspace = {
        sectors: agentsWorkspace.sectors.map((sector) => ({
          id: sector.id,
          name: sector.name,
          description: sector.description,
          status: sector.status,
        })),
        agents: agentsWorkspace.agents.map((agent) => ({
          id: agent.id,
          companyId: agent.sectorId ?? sectorByCode.get(agent.sectorCode) ?? fallbackSectorId,
          name: agent.name,
          personaName: agent.personaName,
          roleTitle: agent.roleTitle,
          status: agent.status,
        })),
        products: productCatalog.products
          .filter((product) => product.status === "active")
          .map((product) => mapPlatformProductToClientSalesCatalogItem(product, fallbackSectorId || "connectyhub-platform")),
      };
      content = (
        <div className="space-y-4">
          <header>
            <p className="text-xs font-semibold text-[#2F5BEA]">Redes sociais · WhatsApp</p>
            <h1 className="mt-1 text-xl font-semibold text-[#101828] sm:text-2xl">Grupos, canais e status</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Gerencie grupos e canais habilitados, publique no Status e crie automações exclusivas para o WhatsApp da plataforma.
            </p>
          </header>
          <AdminWhatsappCampaignsConsole workspace={whatsappWorkspace} />
        </div>
      );
    } else {
      const client = createServiceClient();
      const [agentWorkspace, settings, products, whatsappInstances] = await Promise.all([
        getClientAgentsWorkspace({
          userId: workspace.user.id,
          organizationId: workspace.organization.id,
          company: currentOrganizationToClientCompany(workspace.organization),
        }).catch(() => null),
        listClientSalesCatalogSettings({ userId: workspace.user.id, client }).catch(() => []),
        listClientSalesCatalog({ userId: workspace.user.id, client }).catch(() => []),
        listClientSalesCatalogWhatsappInstances({ userId: workspace.user.id, client }).catch(() => []),
      ]);
      const companyProducts = products.filter((product) => product.companyId === company.id && product.status === "active");
      const companyInstances = whatsappInstances.filter((instance) => instance.companyId === company.id);
      const companySettings = settings.find((item) => item.companyId === company.id) ?? null;
      const selectedWhatsapp = companyInstances.find((instance) => instance.id === companySettings?.automationSettings.defaultWhatsappInstanceId) ?? null;
      const agents = agentWorkspace?.agents ?? [];
      content = (
        <div className="space-y-4">
          <header>
            <p className="text-xs font-semibold text-[#2F5BEA]">Redes sociais · WhatsApp</p>
            <h1 className="mt-1 text-xl font-semibold text-[#101828] sm:text-2xl">Grupos, canais e status</h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Sincronize seus grupos e canais, publique no Status e crie automações exclusivas para o WhatsApp da sua empresa.
            </p>
          </header>
          <ClientWhatsappAutomationStudio
            key={`${company.id}:${companySettings?.automationSettings.defaultAgentId ?? "whatsapp"}`}
            agents={agents}
            companyId={company.id}
            companyName={company.name}
            products={companyProducts}
            selectedAutomationAgentId={companySettings?.automationSettings.defaultAgentId ?? selectedWhatsapp?.agentId ?? null}
            selectedAutomationWhatsappLabel={selectedWhatsapp?.label ?? null}
            whatsappOptions={companyInstances
              .filter((instance) => instance.agentId && instance.status !== "archived")
              .map((instance) => ({
                agentId: instance.agentId as string,
                label: instance.label,
                status: instance.status,
                avatarUrl: agents.find((agent) => agent.id === instance.agentId)?.avatarUrl ?? null,
              }))}
          />
        </div>
      );
    }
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
  const navItems: { key: SocialArea; label: string; href: string }[] = socialNavigation(shell).filter((item) => (item.key !== "desempenho" || !(isMetaReview||isLinkedinReview)) && (item.key !== "whatsapp" || !(isMetaReview||isLinkedinReview||publishingOnly)) && (item.key !== "contas" || keepAccountsTab || area === "contas") && (item.key !== "calendario" || isMetaReview) && (item.key !== "biblioteca" || isMetaReview || isLinkedinReview || area === "biblioteca"));
  if (withComments) navItems.splice(navItems.findIndex(item => item.key === "publicacoes") + 1, 0, { key: "comentarios", label: socialLabels.comentarios, href: socialPath(shell, "comentarios") });
  // O calendário é uma forma de ver Publicações (Lista | Calendário); a aba Publicações fica marcada.
  const activeTab = area === "calendario" && !isMetaReview ? "publicacoes" : area;
  const body = <>
    <SocialTabs items={navItems} active={activeTab}/>
    {shell === "admin" && !["desempenho","publicacoes","comentarios","calendario"].includes(area) && <p className="mb-3 text-xs text-slate-500">Operação própria · {company.name}</p>}
    {gallery}
    {content}
  </>;
  if (isLinkedinReview) return <main className="min-h-screen bg-slate-50 p-4 text-slate-900 sm:p-8"><div className="mx-auto max-w-7xl"><header className="mb-6"><h1 className="text-xl font-semibold">ConnectyHub · LinkedIn Review</h1><p className="mt-1 text-sm text-slate-600">Ambiente de avaliação isolado. Conecte uma página autorizada, publique um vídeo e confira os resultados do LinkedIn.</p></header>{body}</div></main>;
  return <ConnectyShell mode={shell} activeHref={socialPath(shell, area as SocialArea)} isPlatformAdmin={workspace.profile.isPlatformAdmin} userAvatarUrl={workspace.profile.avatarUrl} userLabel={workspace.profile.email ?? undefined} workspaceName={company.name}>{body}</ConnectyShell>;
}
