import type { AgendaToolSession } from "@/lib/automations/agenda-agent";

export type RemoteTool = {
  tool_call_id: string;
  tool_name: string;
  parameters: Record<string, unknown>;
};
type ToolResult = Record<string, unknown>;
export function appointmentTools(
  session: AgendaToolSession,
  canWrite: boolean,
  alive: () => boolean,
  receipt: () => Promise<ToolResult>,
) {
  const tools = session.declarations
    .filter(
      (d) =>
        d.name === "ver_horarios" || (canWrite && d.name === "agendar_horario"),
    )
    .map((d) => ({
      type: "client",
      name: d.name,
      description:
        d.description +
        (d.name === "agendar_horario"
          ? " Exija confirmação explícita do cliente do dia e hora, depois use o início exato oferecido."
          : ""),
      expects_response: true,
      response_timeout_secs: 15,
      parameters: {
        ...d.parameters,
        ...(d.name === "agendar_horario"
          ? { required: ["inicio", "confirmado"] }
          : {}),
        properties: {
          ...(d.parameters.properties as object),
          ...(d.name === "agendar_horario"
            ? {
                confirmado: {
                  type: "boolean",
                  description:
                    "O cliente confirmou verbalmente este horário nesta ligação.",
                },
              }
            : {}),
        },
      },
    }));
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
    if (!args || args.reserva || committing)
      return { ok: false, motivo: "Operação indisponível." };
    const ref = JSON.stringify([args.servico, args.item, args.pessoas ?? 1]);
    if (t.tool_name === "ver_horarios") {
      const current = ++revision;
      available.clear();
      const answer = await session.execute(t.tool_name, args);
      if (!alive() || current !== revision) return { ok: false };
      if (answer.ok === true && Array.isArray(answer.horarios))
        for (const h of answer.horarios) available.add(ref + "|" + h.inicio);
      return answer;
    }
    if (
      !canWrite ||
      args.confirmado !== true ||
      committing ||
      !available.has(ref + "|" + args.inicio)
    )
      return {
        ok: false,
        motivo:
          "Consulte a disponibilidade e confirme o horário antes de reservar.",
      };
    committing = true;
    const answer = await session.execute(t.tool_name, args);
    if (answer.ok !== true) {
      committing = false;
      available.clear();
      return answer;
    }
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
        motivo: "Resultado incerto. Confira no painel antes de repetir.",
      }));
      outcomes.set(t.tool_call_id, result);
      return result;
    },
  };
}
