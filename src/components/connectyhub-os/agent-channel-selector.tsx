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
    const refresh=()=>setRevision(value=>value+1);
    window.addEventListener("focus",refresh);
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
    return () => {controller.abort();window.removeEventListener("focus",refresh);};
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
  const choice = (id: "instagram_direct" | "facebook_messenger") => {
    const item=current.channels[id];
    const available=availability?.[id]?.available;
    const legacy=item.enabled && (item.requiresHumanApproval || !item.autoReply);
    const hint=legacy&&!reviewOnly?"Modo anterior em revisão. Desmarque e marque de novo para ativar as respostas automáticas.":
      reviewOnly?"Revisão manual": "Marque e salve para atender automaticamente.";
    return <label key={id} title={available?hint:reasonFor(id)}
      className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-500 has-[:disabled]:cursor-default has-[:disabled]:text-slate-400 has-[:checked]:border-blue-300 has-[:checked]:bg-blue-50">
      <input type="checkbox" className="size-4 accent-blue-600" checked={item.enabled}
        disabled={disabled || authorizing || (!available && !item.enabled)}
        onChange={event=>{
          const enabled=event.target.checked;
          const automatic=enabled && !reviewOnly;
          update(id,{enabled, autoReply:automatic, allowPrivateReplies:enabled,
            requiresHumanApproval:!automatic, privateReplyConsent:automatic});
          setNotice("");
        }} />
      <ChannelName channel={id} />
      {legacy&&!reviewOnly&&<span className="text-amber-800">Em revisão</span>}
    </label>;
  };
  const [activating, setActivating] = useState(false);
  const [notice,setNotice] = useState("");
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
  const unavailable = destinations.filter(id=>availability && !availability[id].available);
  const needsEvents = unavailable.some(id=>reasonFor(id).includes("ativação dos eventos"));
  const error=result?.companyId===companyId?result.error:null;
  return (
    <section aria-label="Canais de atendimento" className="rounded-xl border px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="text-xs font-semibold">{reviewOnly?"Canais em revisão":"Atendimento automático"}</h3>
        <fieldset disabled={disabled} className="flex min-w-0 flex-wrap items-center gap-2">
          <span title="Conexão por QR Code. Atendimento configurado em Comportamento."
            className="inline-flex min-h-10 items-center gap-1 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <ChannelName channel="whatsapp" /> · {whatsappConnected ? "conectado" : "conectar por QR"}
          </span>
          {choice("instagram_direct")}
          {choice("facebook_messenger")}
        </fieldset>
      </div>
      <div className="space-y-2 text-xs empty:hidden [&:not(:empty)]:mt-2">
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
        {error ? <button type="button" className="font-medium text-blue-700" onClick={()=>setRevision(value=>value+1)}>Conexão indisponível · Tentar novamente</button>
          : !reviewOnly && needsEvents ?
            <button className="ch-btn ch-btn-secondary" type="button" disabled={disabled || activating} onClick={()=>void activateEvents()}>{activating?"Ativando…":"Ativar recebimento"}</button>
          : !reviewOnly && unavailable.length>0 ?
            <Link className="font-medium text-blue-700" title={reasonFor(unavailable[0])} href={internal?"/admin/meta/social":"/dashboard/integracoes#meta-ads-guiado"}>Conferir conexão {unavailable.length===2?"da Meta":unavailable[0]==="instagram_direct"?"do Instagram":"do Messenger"}</Link>
          : null}
      </div>
    </section>
  );
}
