import { notFound, redirect } from "next/navigation";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { WhatsappBusinessConsole } from "@/components/connectyhub-os/whatsapp-business-console";
import { listOrganizationNumbers, listProxyCities, loadBusinessOverview, type BusinessOverview } from "@/lib/orkesio/business";
import { getMetaWorkspace } from "@/lib/meta/company-access";
import { createServiceClient } from "@/lib/supabase/service";
import { loadUazapiCredentials } from "@/lib/whatsapp/uazapi-credentials";

const tabs = new Set(["perfil", "respostas", "bloqueados", "protecao"]);

type PageProps = { searchParams?: Promise<{ n?: string; aba?: string; ok?: string; erro?: string; uf?: string }> };

export async function WhatsappBusinessWorkspace({ searchParams, admin }: PageProps & { admin: boolean }) {
  const params = (await searchParams) ?? {};
  const workspace = await getMetaWorkspace();
  if (admin && (!workspace?.profile.isPlatformAdmin || workspace.organization?.planCode !== "internal")) notFound();
  if (!admin && workspace?.profile.isPlatformAdmin) redirect("/admin/whatsapp-business");
  if (!workspace) redirect("/login?next=%2Fdashboard%2Fwhatsapp-business");
  if (!workspace.organization) redirect("/dashboard/empresa");
  const organization = workspace.organization;
  const profile = workspace.profile;

  const client = createServiceClient();
  const numbers = await listOrganizationNumbers(client, organization.id).catch(() => null);
  if (!numbers) return <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Não foi possível carregar os números do WhatsApp. Atualize a página para tentar novamente.</p>;
  const selected = numbers.find((number) => number.id === params.n) ?? numbers.find((number) => number.connected) ?? numbers[0] ?? null;
  const tab = params.aba && tabs.has(params.aba) ? params.aba : "perfil";

  let overview: BusinessOverview | null = null;
  let loadError: string | null = null;
  let cities: Awaited<ReturnType<typeof listProxyCities>> = [];
  if (selected?.connected) {
    try {
      overview = await loadBusinessOverview(client, organization.id, selected);
      if (tab === "protecao") {
        const credentials = await loadUazapiCredentials(client);
        cities = await listProxyCities(credentials.baseUrl, params.uf && /^[a-z]{2}$/.test(params.uf) ? params.uf : overview.protection?.state ?? null).catch(() => []);
      }
    } catch {
      loadError = "Não foi possível falar com o WhatsApp deste número agora. Tente de novo em instantes.";
    }
  }

  // An ordinary number has no commercial profile; the other three work the same.
  const shown = tab === "perfil" && overview?.business === false ? "respostas" : tab;

  return (
    <ConnectyShell
      activeHref={admin ? "/admin/whatsapp-business" : "/dashboard/whatsapp-business"}
      isPlatformAdmin={profile.isPlatformAdmin}
      mode={admin ? "admin" : "client"}
      userAvatarUrl={profile.avatarUrl}
      userLabel={profile.email ?? undefined}
      workspaceName={organization.name ?? profile.companyName ?? "Workspace"}
    >
      <WhatsappBusinessConsole
        admin={admin}
        numbers={numbers}
        selectedId={selected?.id ?? null}
        tab={shown}
        overview={overview}
        loadError={loadError}
        cities={cities}
        selectedState={params.uf ?? overview?.protection?.state ?? null}
        notice={params.ok ? { tone: "success", text: params.ok.slice(0, 200) } : params.erro ? { tone: "error", text: params.erro.slice(0, 200) } : null}
      />
    </ConnectyShell>
  );
}
