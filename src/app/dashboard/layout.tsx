import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { readLinkedinReviewAccess } from '@/lib/auth/linkedin-review-access';

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default async function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const workspace = await getCurrentWorkspace({ allowRestricted: true });

  if (!workspace) {
    return <>{children}</>;
  }

  const profile = workspace.profile;
  const organization = workspace.organization;
  if (readLinkedinReviewAccess(workspace.user)) return <>{children}</>;

  if (profile.isPlatformAdmin) {
    redirect("/admin");
  }

  return (
    <ConnectyShell
      isPlatformAdmin={profile.isPlatformAdmin}
      mode="client"
      userAvatarUrl={profile.avatarUrl}
      userLabel={profile.email ?? undefined}
      workspaceName={organization?.name ?? profile.companyName ?? "Workspace"}
    >
      {children}
    </ConnectyShell>
  );
}
