"use client";
import { useCallback } from "react";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { VoiceEmpty, VoiceReceiver } from "./voice-receiver";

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
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Error(data.error ?? "Voz indisponível.");
      return data as T;
    },
    [org],
  );
  const history = internal ? "/admin/whatsapp/ligacoes" : "/dashboard/ligacoes";
  return (
    <div className="grid min-w-0 gap-3">
      {org && line ? (
        <VoiceReceiver key={line} post={post} line={line} />
      ) : internal ? (
        <VoiceEmpty icon="connect" title="WhatsApp desconectado" text="Conecte o WhatsApp do agente para ligar o atendimento por voz." />
      ) : (
        <VoiceEmpty icon="test" title="Ligações por voz em teste" text="Estamos testando na ConnectyHub antes de liberar para as empresas. Enquanto isso, quem ligar recebe uma resposta por mensagem." />
      )}
      <Link href={history} className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline">
        <BarChart3 className="h-4 w-4" /> Ver histórico de ligações
      </Link>
    </div>
  );
}
