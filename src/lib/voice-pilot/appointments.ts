import type { AgendaToolSession } from "@/lib/automations/agenda-agent";

export type RemoteTool = {
  tool_call_id: string;
  tool_name: string;
  parameters: Record<string, unknown>;
};
type ToolResult = Record<string, unknown>;
const writes = ["agendar_horario", "remarcar_agendamento", "cancelar_agendamento"];
/** O agente pode devolver o mesmo instante em outro fuso. */
const instant = (v: unknown) => { const t = Date.parse(String(v)); return Number.isFinite(t) ? t : String(v); };
const hourField = { hora: { type: "string", description: "Hora que a pessoa pediu, no formato HH:MM, junto com a data. Diz se esse horário está livre." } };
/** Ferramentas da agenda para o serviço de voz. A declaração é fixa: se a empresa usa agenda, quem diz é o roteiro da ligação. */
export function appointmentDeclarations(declarations: AgendaToolSession["declarations"], canWrite: boolean) {
  return declarations.filter((d) => d.name === "ver_horarios" || (canWrite && writes.includes(d.name))).map((d) => {
    const write = writes.includes(d.name), given = d.parameters.required;
    return {
      type: "client",
      name: d.name,
      description: d.description + (write ? " Exija confirmação explícita, por voz, do dia e da hora. Para um horário novo, use o início exato que ver_horarios devolveu." : ""),
      expects_response: true,
      response_timeout_secs: 15,
      parameters: {
        ...d.parameters,
        ...(write ? { required: [...(Array.isArray(given) ? given : d.name === "agendar_horario" ? ["inicio"] : []), "confirmado"] } : {}),
        properties: {
          ...(d.parameters.properties as object),
          ...(write ? { confirmado: { type: "boolean", description: "A pessoa disse que sim, nesta ligação, a exatamente isto." } } : hourField),
        },
      },
    };
  });
}
export function appointmentTools(
  session: AgendaToolSession,
  canWrite: boolean,
  alive: () => boolean,
  receipt: () => Promise<ToolResult>,
) {
  const tools = appointmentDeclarations(session.declarations, canWrite);
  const outcomes = new Map<string, Promise<ToolResult>>();
  const available = new Set<string>();
  let committing = false,
    revision = 0;
  async function execute(t: RemoteTool) {
    if (
      !alive() ||
      !session.enabled ||
      !tools.some((d) => d.name === t.tool_name)
    )
      return { ok: false, motivo: "Ferramenta indisponível." };
    const args = t.parameters;
    if (!args || committing)
      return { ok: false, motivo: "Operação indisponível." };
    const ref = JSON.stringify([args.servico, args.item, args.pessoas ?? 1, args.profissional]);
    if (t.tool_name === "ver_horarios") {
      const current = ++revision;
      available.clear();
      const answer = await session.execute(t.tool_name, args);
      if (!alive() || current !== revision) return { ok: false };
      if (answer.ok === true && Array.isArray(answer.horarios))
        for (const h of answer.horarios) {
          available.add("livre|" + instant(h.inicio));
          if (!args.reserva) available.add(ref + "|" + instant(h.inicio));
        }
      return answer;
    }
    const seen =
      t.tool_name === "cancelar_agendamento" ||
      available.has(t.tool_name === "remarcar_agendamento" ? "livre|" + instant(args.novo_inicio) : ref + "|" + instant(args.inicio)) ||
      // A consulta pode ter sido feita sem dizer o serviço, quando só existe um.
      (t.tool_name === "agendar_horario" && available.has(JSON.stringify([undefined, args.item, args.pessoas ?? 1, args.profissional]) + "|" + instant(args.inicio)));
    if (!canWrite || args.confirmado !== true || !seen)
      return {
        ok: false,
        motivo:
          "Nada foi gravado. Consulte a disponibilidade e confirme dia e hora com a pessoa antes, com o mesmo serviço da consulta.",
      };
    committing = true;
    const answer = await session.execute(t.tool_name, args);
    committing = false;
    // Outra mudança na mesma ligação precisa de nova consulta e nova confirmação.
    available.clear();
    if (answer.ok !== true) return answer;
    return {
      ...answer,
      ...(await receipt().catch(() => ({ envio: "aguardando confirmação" }))),
    };
  }
  return {
    tools,
    invoke(t: RemoteTool) {
      const existing = outcomes.get(t.tool_call_id);
      if (existing) return existing;
      if (!t.tool_call_id || outcomes.size >= 32)
        return Promise.resolve({ ok: false });
      const result = execute(t).catch(() => ({
        ok: false,
        motivo: "Não deu para confirmar agora. Não repita e não diga que marcou: combine de confirmar por mensagem no WhatsApp.",
      }));
      outcomes.set(t.tool_call_id, result);
      return result;
    },
  };
}
