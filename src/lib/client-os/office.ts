// Roles are navigation and capability descriptions. Only registry records are attendants.
export const departments = [
  { id: "support", name: "Atendimento", roles: [["Agentes de WhatsApp", "/dashboard/whatsapp"], ["Conversas", "/dashboard/atendimento"]] },
  { id: "sales", name: "Vendas", roles: [["Catálogo de produtos", "/dashboard/links"], ["Loja", "/dashboard/loja"]] },
  { id: "social", name: "Social Media", roles: [["Estúdio de criativos", "/dashboard/criativos"], ["Publicações", "/dashboard/redes-sociais/publicacoes"], ["Calendário", "/dashboard/redes-sociais/calendario"]] },
  { id: "ads", name: "Anúncios e resultados", roles: [["Meta Ads", "/dashboard/trafego/meta-ads"], ["Google Ads", "/dashboard/trafego/google-ads"], ["Análise do site", "/dashboard/analytics"], ["Busca orgânica", "/dashboard/seo"]] },
  { id: "automation", name: "Automações", roles: [["Fluxos da empresa", "/dashboard/automacoes"]] },
  { id: "tools", name: "Ferramentas de IA", roles: [["Consultas e pesquisa", "/dashboard/consultas"], ["Voz e áudio", "/dashboard/voz"]] },
] as const;

export type OfficeAvatar = "neutral" | "female" | "male";
export function officeAvatar(value: unknown): OfficeAvatar {
  return value === "male" || value === "female" ? value : "neutral";
}

type Scoped = { organization_id: string };
type Staff = Scoped & { id: string; name: string | null; persona_name: string | null; avatar_url: string | null; status: string; scope: string; metadata: { client_created?: boolean; agent_kind?: string; office_avatar?: unknown } | null };
type Channel = Scoped & { status: string; metadata: { agent_id?: string } | null };
type Run = Scoped & { agent_id: string; run_status: string; started_at: string; finished_at: string | null };

export function officeRoster(org: string, agents: Staff[], channels: Channel[] | null, runs: Run[] | null, now: number) {
  const linked = new Set<string>(), connected = new Set<string>(), running = new Set<string>();
  for (const c of channels ?? []) {
    const id = c.metadata?.agent_id;
    if (c.organization_id !== org || !id || c.status === "archived") continue;
    linked.add(id);
    if (c.status === "connected") connected.add(id);
  }
  for (const r of runs ?? []) {
    const age = now - Date.parse(r.started_at);
    if (r.organization_id === org && r.run_status === "running" && !r.finished_at && age >= 0 && age < 300_000) running.add(r.agent_id);
  }
  const seen = new Set<string>();
  return agents.flatMap(a => {
    if (!org || a.organization_id !== org || a.scope !== "organization" || a.metadata?.client_created !== true ||
        a.metadata.agent_kind !== "whatsapp" || a.status === "archived" || !a.id || seen.has(a.id)) return [];
    seen.add(a.id);
    const channel = !channels ? "unknown" : connected.has(a.id) ? "connected" : linked.has(a.id) ? "disconnected" : "unlinked";
    return [{ id: a.id, name: a.persona_name?.trim() || a.name?.trim() || "Atendente", avatar: a.avatar_url, officeAvatar: officeAvatar(a.metadata.office_avatar),
      status: a.status, channel, running: runs === null ? null : running.has(a.id) }];
  });
}
export type OfficeSnapshot = {
  floor?:number|null;
  plan?: { code: string | null; agentLimit: number } | null;
  organizationId: string;
  observedAt: string;
  attendants: ReturnType<typeof officeRoster>;
  partial: boolean;
};
