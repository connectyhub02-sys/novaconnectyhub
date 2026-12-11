"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Campaign } from "./meta-whatsapp-types";
import type {AccountCapacity} from '@/lib/meta/account-capacity-policy';
import {campaignPollDelay} from '@/lib/meta/campaign-polling';

/** Poll persisted campaign counts; never infer deliveries from elapsed time. */
export function useCampaignFeed(url: string, enabled: boolean) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [updatedAt, setUpdatedAt] = useState(0);
  const [pageInfo,setPageInfo]=useState({total:0,page:1,pageSize:12});
  const [error, setError] = useState("");
  const [capacity,setCapacity]=useState<AccountCapacity[]>([]),[capacityError,setCapacityError]=useState('');
  const sequence = useRef(0);
  const controller=useRef<AbortController|null>(null);
  const latest=useRef<Campaign[]>([]);
  const wake=useRef<()=>void>(()=>{});
  const [pollDelay,setPollDelay]=useState<number|null>(null);
  const invalidate = useCallback(() => { ++sequence.current; controller.current?.abort(); }, []);
  const confirmAction = useCallback((id: string, status: string) => {
    // Only call after the server confirms the mutation. Counts remain untouched.
    ++sequence.current;
    const update=(c:Campaign):Campaign=>({...c,...(c.id===id?{status,auto_resume:false,updated_at:new Date().toISOString()}:{}),recoveries:c.recoveries?.map(update)});
    latest.current=latest.current.map(update);
    setCampaigns(latest.current);
    wake.current();
  }, []);
  const refresh = useCallback(async () => {
    const own = ++sequence.current;
    controller.current?.abort();
    const active=new AbortController(); controller.current=active;
    try {
      const response = await fetch(url, { cache: "no-store", signal: AbortSignal.any([active.signal,AbortSignal.timeout(15000)]) });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || "Falha ao carregar campanhas.");
      if (own === sequence.current) {
        latest.current=value.campaigns;
        setPageInfo({total:value.total??value.campaigns.length,page:value.page??1,pageSize:value.pageSize??12});
        setCampaigns(value.campaigns); setUpdatedAt(Date.now()); setError("");
        setCapacity(value.capacity??[]);setCapacityError(value.capacityError??'');
      }
    } catch (failure) {
      if (own === sequence.current && !active.signal.aborted) {setError(failure instanceof Error ? failure.message : "Falha ao atualizar campanhas.");setCapacityError('Dados de capacidade podem estar desatualizados. Atualize para confirmar.');}
      throw failure;
    }
  }, [url]);
  useEffect(() => {
    let stopped = false, polling = false, failures=0;
    latest.current=[];
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      clearTimeout(timer);
      if (stopped || polling || !enabled || document.visibilityState !== 'visible') return;
      polling = true;
      try { await refresh(); failures=0; } catch { failures++; }
      polling = false;
      if(stopped)return;
      const delay=failures?Math.min(300000,15000*2**Math.min(failures-1,5)):campaignPollDelay(latest.current);
      setPollDelay(delay);
      if (delay!==null && document.visibilityState === 'visible') timer = setTimeout(poll, delay);
    };
    const visible = () => { clearTimeout(timer); if (document.visibilityState === "visible") void poll(); };
    wake.current=()=>{
      clearTimeout(timer);
      const delay=campaignPollDelay(latest.current); setPollDelay(delay);
      if(delay!==null && enabled && document.visibilityState==='visible')timer=setTimeout(poll,delay);
    };
    if (enabled) { timer = setTimeout(poll, 0); document.addEventListener("visibilitychange", visible); }
    return () => { stopped = true; wake.current=()=>{}; invalidate(); clearTimeout(timer); document.removeEventListener("visibilitychange", visible); };
  }, [refresh, enabled, invalidate]);
  const manualRefresh=useCallback(async()=>{await refresh();wake.current();},[refresh]);
  return { campaigns, updatedAt, error, refresh:manualRefresh, confirmAction, pollDelay, pageInfo,capacity,capacityError };
}
