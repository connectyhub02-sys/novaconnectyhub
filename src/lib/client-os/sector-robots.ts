import type { Space, TeamMember } from "./coordination";
import { operationTools } from "@/lib/admin/operation-model";

type Counts = Record<string, number | boolean | undefined>;
/** Result of office_activity: only what the company's records show. */
export type OfficeActivity = {
  agents: Record<string, { today: number; busy: boolean }>;
  sales: Counts; social: Counts; ads: Counts; automation: Counts; tools: Counts;
};

export const sectorRooms = [
  { id: "support", room: "support", name: "Atendimento", about: "Seus agentes de WhatsApp conversam com os clientes, qualificam os contatos e avisam sobre vendas." },
  { id: "sales", room: "accounting", name: "Vendas", about: "Cuida do catálogo, da loja e dos pedidos que chegam." },
  { id: "social", room: "accounting", name: "Social Media", about: "Cria as artes e publica nas suas redes na hora marcada." },
  { id: "ads", room: "finance", name: "Anúncios", about: "Acompanha Meta Ads e Google Ads e avisa quando algo precisa de você." },
  { id: "automation", room: "insights", name: "Automações", about: "Faz o acompanhamento dos contatos e dispara as mensagens programadas." },
  { id: "tools", room: "insights", name: "IA e Voz", about: "Faz consultas, pesquisas e áudios quando você pede." },
] as const;
export type SectorId = (typeof sectorRooms)[number]["id"];

const tools: Record<SectorId, [client: string, admin: string]> = {
  support: ["/dashboard/whatsapp", "support"], sales: ["/dashboard/links", "orders"], social: ["/dashboard/redes-sociais/publicacoes", "publish"],
  ads: ["/dashboard/trafego/meta-ads", "meta"], automation: ["/dashboard/automacoes", "flows"], tools: ["/dashboard/consultas", "tools"],
};
export const sectorHref = (id: SectorId, shell: Space) => shell === "admin" ? operationTools[tools[id][1]]?.href ?? "/admin/operacao/inicio" : tools[id][0];

const n = (value: number | boolean | undefined) => typeof value === "number" && Number.isFinite(value) ? value : 0;
export const count = (value: number, one: string, many: string) => `${value.toLocaleString("pt-BR")} ${value === 1 ? one : many}`;
type Status = Pick<TeamMember, "state"> & { mode: NonNullable<TeamMember["mode"]>; today?: string };

function status(id: SectorId, activity: OfficeActivity): Status {
  const free = "Livre, pronto para trabalhar";
  if (id === "sales") {
    const s = activity.sales, today = `${count(n(s.today), "pedido hoje", "pedidos hoje")}, ${count(n(s.paid), "pago", "pagos")}`;
    if (!s.ready) return { mode: "setup", state: "Cadastre seu primeiro produto" };
    return s.busy ? { mode: "working", state: "Recebendo um pedido", today } : { mode: "idle", state: free, today };
  }
  if (id === "social") {
    const s = activity.social, today = `${count(n(s.today), "publicação hoje", "publicações hoje")}, ${count(n(s.scheduled), "agendada", "agendadas")}`;
    if (s.drawing) return { mode: "working", state: "Criando uma arte", today };
    if (!s.ready) return { mode: "setup", state: "Conecte suas redes sociais" };
    if (s.busy) return { mode: "working", state: "Publicando nas redes", today };
    if (n(s.reconnect)) return { mode: "attention", state: "Uma rede precisa ser reconectada", today };
    return { mode: "idle", state: free, today };
  }
  if (id === "ads") {
    const s = activity.ads, today = count(n(s.campaigns), "campanha publicada por aqui", "campanhas publicadas por aqui");
    if (s.busy) return { mode: "working", state: "Preparando uma campanha", today };
    if (!s.ready) return { mode: "setup", state: "Conecte sua conta de anúncios" };
    if (n(s.alerts)) return { mode: "attention", state: count(n(s.alerts), "aviso para conferir", "avisos para conferir"), today };
    return { mode: "idle", state: free, today };
  }
  if (id === "automation") {
    const s = activity.automation, today = `${count(n(s.today), "mensagem enviada hoje", "mensagens enviadas hoje")}, ${count(n(s.waiting), "na fila", "na fila")}`;
    if (s.busy) return { mode: "working", state: "Enviando um acompanhamento", today };
    if (!s.ready) return { mode: "setup", state: "Ative sua primeira automação" };
    return { mode: "idle", state: free, today };
  }
  const s = activity.tools, today = count(n(s.today), "consulta ou áudio hoje", "consultas e áudios hoje");
  return s.busy ? { mode: "working", state: "Preparando um pedido seu", today } : { mode: "idle", state: free, today };
}

/** One robot per sector of the panel. Without the server's reading they are shown free, never working. */
export function sectorRobots(activity: OfficeActivity | null, shell: Space, hasAttendants: boolean): TeamMember[] {
  return sectorRooms.flatMap((sector): TeamMember[] => {
    if (sector.id === "support") return hasAttendants ? [] : [{ id: "sector-support", name: "Atendimento", sector: "support", human: false, working: false,
      mode: "setup" as const, state: "Crie seu agente de WhatsApp", href: sectorHref("support", shell) }];
    const now: Status = activity ? status(sector.id, activity) : { mode: "idle", state: "Atividade indisponível agora" };
    return [{ id: "sector-" + sector.id, name: sector.name, sector: sector.id, human: false, working: now.mode === "working", ...now, href: sectorHref(sector.id, shell) }];
  });
}

/** An attendant sits at the desk only while answering; paused or without WhatsApp asks for attention. */
export function attendantMember(member: TeamMember, activity: OfficeActivity | null, ready: boolean, shell: Space): TeamMember {
  const own = activity?.agents[member.id], working = ready && (member.working || !!own?.busy);
  return { ...member, working, mode: working ? "working" : ready ? "idle" : "attention",
    state: working ? "Respondendo um cliente" : ready ? "Livre, pronto para atender" : member.state,
    today: activity ? count(own?.today ?? 0, "resposta hoje", "respostas hoje") : undefined, href: sectorHref("support", shell) };
}
