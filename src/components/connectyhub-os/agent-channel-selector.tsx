"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ChannelName, SocialSendAuthorization } from "./social-send-authorization";
import {
  normalizeAgentChannelConfig,
  type AgentChannelConfig,
  type AgentChannelConfigItem,
  type AgentChannelId,
} from "@/lib/agents/multichannel";
import type { AgentChannelAvailability } from "@/lib/agents/channel-availability";

export function AgentChannelSelector({
  companyId,
  companyName,
  config,
  onChange,
  whatsappConnected = false,
  disabled = false,
  internal = false,
  reviewOnly = false,
}: {
  companyId: string;
  companyName?: string;
  config: AgentChannelConfig;
  onChange: (config: AgentChannelConfig) => void;
  whatsappConnected?: boolean;
  disabled?: boolean;
  internal?: boolean;
  reviewOnly?: boolean;
}) {
  const [result, setResult] = useState<{
    companyId: string;
    channels: AgentChannelAvailability | null;
    error?: string;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!internal && !companyId) return;
    const controller = new AbortController();
    fetch(
      `/api/dashboard/agents/channels?companyId=${internal ? "" : encodeURIComponent(companyId)}`,
      { cache: "no-store", signal: controller.signal },
    )
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        return data;
      })
      .then((data) => setResult({ companyId, channels: data.channels }))
      .catch((error) => {
        if (!controller.signal.aborted)
          setResult({ companyId, channels: null, error: error.message });
      });
    return () => controller.abort();
  }, [companyId, internal, revision]);
  const availability = result?.companyId === companyId ? result.channels : null;
  const current = normalizeAgentChannelConfig(config);
  const update = (
    channel: AgentChannelId,
    patch: Partial<AgentChannelConfigItem>,
  ) =>
    onChange({
      ...current,
      channels: {
        ...current.channels,
        [channel]: { ...current.channels[channel], ...patch },
      },
    });
  const reasonFor = (id: keyof AgentChannelAvailability) =>

    availability?.[id]?.reason ||
    (result?.companyId === companyId ? result.error : null) || "Verificando conexão…";
  const choice = (id: "instagram_direct" | "facebook_messenger") => (
    <label key={id} title={reasonFor(id)} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs has-[:disabled]:text-slate-400 has-[:checked]:border-blue-300 has-[:checked]:bg-blue-50">
      <input type="checkbox" checked={current.channels[id].enabled}
        disabled={disabled || (!availability?.[id]?.available && !current.channels[id].enabled)}
        onChange={(event) => update(id, { enabled: event.target.checked, requiresHumanApproval: true, privateReplyConsent:false })} />
      <ChannelName channel={id} />
    </label>
  );
  const [activating, setActivating] = useState(false);
  const [notice,setNotice] = useState("");
  async function verifyAccess() {
    setActivating(true);
    try {
      const response=await fetch("/api/dashboard/integrations/meta/review-test",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body: JSON.stringify({companyId:internal ? undefined : companyId}),
      });
      const result=await response.json();
      if(!response.ok) throw new Error(result.error || "Falha ao verificar a conexão.");
      setNotice("Diagnóstico concluído. Confira os canais e as permissões em Contas conectadas.");
      setRevision(value=>value+1);
    } catch(error){setNotice(error instanceof Error ? error.message : "Não foi possível conferir as permissões.");}
    finally {setActivating(false);}
  }
  const [authorizing,setAuthorizing] = useState(false);
  const needsSending = (["instagram_direct","facebook_messenger"] as const).filter(id =>
    availability?.[id]?.available && availability[id].dispatchReady === false && current.channels[id].enabled);
  async function enableSending() {
    const channels = Object.fromEntries(needsSending.map(id=>[id,true]));
    setAuthorizing(true);
    setNotice("");
    try {
      const response = await fetch("/api/dashboard/integrations/meta/live-dispatch",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({companyId:internal ? undefined : companyId,appLiveModeConfirmed:true,channels}),
      });
      const data = await response.json();
      if(!response.ok) throw new Error(data.error || "Não foi possível confirmar o envio.");
      const blocked=needsSending.find(id => data.activation?.channels?.[id]?.status !== "ready");
      setNotice(blocked ? data.activation?.channels?.[blocked]?.detail || "Verifique as permissões em Contas conectadas." : "Envio liberado. Salve as escolhas do agente.");
      setRevision(value=>value+1);
    } catch(error) {setNotice(error instanceof Error ? error.message : "Falha na ativação.");}
    finally {setAuthorizing(false);}
  }
  async function activateEvents() {
    setActivating(true);
    setNotice("");
    try {
      const response = await fetch("/api/dashboard/integrations/meta/webhooks", {
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"subscribe_page", companyId: internal ? undefined : companyId, fields:["messages","messaging_postbacks","feed"]}),
      });
      const data=await response.json();
      if (!response.ok || !data.activation?.ok) throw new Error(data.error || data.activation?.detail || "Confira as permissões em Contas conectadas.");
      setNotice("Eventos confirmados. Selecione os canais e salve o agente.");
      setRevision(value=>value+1);
    } catch(error) {
      setNotice(error instanceof Error ? error.message : "Falha ao ativar eventos.");
    } finally {setActivating(false);}
  }
  const destinations = ["instagram_direct","facebook_messenger"] as const;
  const reasons = Array.from(new Set(destinations.map(id => reasonFor(id))));
  return (
    <section aria-label="Canais de atendimento" className="rounded-xl border px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="text-xs font-semibold">Canais de atendimento</h3>
        <fieldset disabled={disabled} className="flex min-w-0 flex-wrap items-center gap-2">
          <span title="Conexão por QR Code. Atendimento configurado em Comportamento."
            className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <ChannelName channel="whatsapp" /> · {whatsappConnected ? "conectado" : "conectar por QR"}
          </span>
          {choice("instagram_direct")}
          {choice("facebook_messenger")}
        </fieldset>
      </div>
      <div className="mt-3 space-y-2 text-xs">
        {destinations.map(id => {
          const item = current.channels[id];
          if (!item.enabled) return null;
          const automatic = item.autoReply && !item.requiresHumanApproval && item.privateReplyConsent === true;
          return <label className="flex flex-wrap items-center justify-between gap-2" key={id}>
            <ChannelName channel={id} />
            <select aria-label={id === "instagram_direct" ? "Respostas no Instagram" : "Respostas no Messenger"}
              className="w-full min-w-0 rounded-lg border bg-white px-2 py-2 sm:w-auto" value={automatic ? "auto" : "review"}
              disabled={disabled || !availability?.[id]?.available || reviewOnly}
              onChange={event => {
                const auto = event.target.value === "auto";
                update(id,{autoReply:auto,requiresHumanApproval:!auto,privateReplyConsent:auto});
              }}>
              <option value="review">Revisar antes de enviar</option>
              <option value="auto">Responder automaticamente</option>
            </select>
          </label>;
        })}
        {!reviewOnly && <p className="text-xs leading-relaxed text-slate-600">Nas respostas automáticas, Direct e Messenger seguem o modo de texto, áudio ou espelho e a voz do agente. Os canais confirmados no Arquivo do lead podem compartilhar contexto.</p>}
        {reasons.map(reason => <p className="text-slate-600" key={reason}>
          {reasons.length > 1 ? (reason === reasonFor("instagram_direct") ? "Instagram Direct · " : "Messenger · ") : ""}{reason}
        </p>)}
        {!reviewOnly && needsSending.length > 0 &&
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50 p-3">
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-sm font-semibold text-slate-900">Autorização pendente</p>
              <p className="mt-0.5 leading-relaxed text-slate-600">
                Libere o envio de respostas {needsSending.map(id => id === "instagram_direct" ? "no Instagram Direct" : "no Messenger").join(" e ")}.
              </p>
            </div>
            <SocialSendAuthorization key={companyId + ":" + needsSending.join(",")}
              channels={needsSending} companyName={companyName} busy={authorizing}
              disabled={disabled || activating} onConfirm={enableSending} />
          </div>}
        {notice && <p role="status">{notice}</p>}
        <div className="flex flex-wrap items-center gap-3 text-blue-700">
          {!reviewOnly && reasons.some(reason => reason.includes("ativação dos eventos")) &&
            <button className="rounded-lg bg-blue-700 px-3 py-2 font-medium text-white" type="button" disabled={disabled || activating} onClick={() => void activateEvents()}>{activating ? "Ativando…" : "Ativar recebimento de eventos"}</button>}
          {!reviewOnly && <button type="button" disabled={disabled || activating || authorizing} onClick={()=>void verifyAccess()}>Verificar permissões</button>}
          {!reviewOnly && <Link href={internal ? "/admin/meta/social" : "/dashboard/integracoes#meta-ads-guiado"}>Contas conectadas</Link>}
          <button type="button" onClick={() => setRevision(value=>value+1)}>Atualizar conexão</button>
          {!reviewOnly && <Link href={internal ? "/admin/automacoes#comentarios" : "/dashboard/automacoes#redes-sociais"}>Configurar comentários em Automações</Link>}
        </div>
      </div>
    </section>
  );
}
