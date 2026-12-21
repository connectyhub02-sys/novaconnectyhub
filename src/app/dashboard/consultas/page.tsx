import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getOperationWorkspace } from '@/lib/admin/operation-workspace';
import { ConnectyShell } from '@/components/connectyhub-os/connecty-shell';
import { IntelligenceConsole } from '@/components/connectyhub-os/intelligence-console';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Consultas e Pesquisa | ConnectyHub',
  robots: { index: false, follow: false },
};

export default async function ConsultasDashboardPage() {
  const workspace = await getOperationWorkspace({ allowRestricted: true, account: true });
  if (!workspace) {
    redirect('/login?next=/dashboard/consultas');
  }

  return (
    <ConnectyShell
      mode="client"
      activeHref="/dashboard/consultas"
      workspaceName={workspace.organization?.name ?? 'ConnectyHub'}
      userLabel={workspace.profile.fullName ?? workspace.user.email ?? 'Conta'}
      userAvatarUrl={workspace.profile.avatarUrl}
    >
      <IntelligenceConsole
        internal={workspace.profile.isPlatformAdmin && workspace.organization?.planCode === 'internal'}
      />
    </ConnectyShell>
  );
}
