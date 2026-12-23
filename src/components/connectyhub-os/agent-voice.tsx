"use client";
import { useCallback } from "react";
import { VoiceReceiver } from "./voice-receiver";
export function AgentVoice({
  org,
  line,
  internal = false,
}: {
  org?: string;
  line?: string;
  internal?: boolean;
}) {
  const post = useCallback(
    async <T,>(body: object) => {
      const res = await fetch("/api/dashboard/voice-pilot", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-company": org ?? "" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error ?? "Voz indisponível.");
      return data as T;
    },
    [org],
  );
  return org && line ? (
    <VoiceReceiver key={line} post={post} line={line} />
  ) : (
    <p>
      {internal
        ? "Conecte o WhatsApp da linha de teste."
        : "Voz em teste na ConnectyHub. Ligações automáticas indisponíveis para esta empresa."}{" "}
      <a
        className="text-blue-700 underline"
        href={internal ? "/admin/whatsapp/ligacoes" : "/dashboard/ligacoes"}
      >
        Ver histórico e simulador
      </a>
    </p>
  );
}
