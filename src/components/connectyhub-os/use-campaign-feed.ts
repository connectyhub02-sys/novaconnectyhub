"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Campaign } from "./meta-whatsapp-types";

/** Poll persisted campaign counts; never infer deliveries from elapsed time. */
export function useCampaignFeed(url: string, enabled: boolean, interval = 5000) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [updatedAt, setUpdatedAt] = useState(0);
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const invalidate = useCallback(() => { ++sequence.current; }, []);
  const confirmAction = useCallback((id: string, status: string) => {
    // Only call after the server confirms the mutation. Counts remain untouched.
    ++sequence.current;
    setCampaigns(previous => previous.map(c => c.id === id ? {...c, status, auto_resume:false} : c));
  }, []);
  const refresh = useCallback(async () => {
    const own = ++sequence.current;
    try {
      const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15000) });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || "Falha ao carregar campanhas.");
      if (own === sequence.current) {
        setCampaigns(value.campaigns); setUpdatedAt(Date.now()); setError("");
      }
    } catch (failure) {
      if (own === sequence.current) setError(failure instanceof Error ? failure.message : "Falha ao atualizar campanhas.");
      throw failure;
    }
  }, [url]);
  useEffect(() => {
    let stopped = false, polling = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      clearTimeout(timer);
      if (stopped || polling || !enabled) return;
      polling = true;
      if (document.visibilityState === "visible") await refresh().catch(() => {});
      polling = false;
      if (!stopped) timer = setTimeout(poll, interval);
    };
    const visible = () => { if (document.visibilityState === "visible") void poll(); };
    if (enabled) { timer = setTimeout(poll, 0); document.addEventListener("visibilitychange", visible); }
    return () => { stopped = true; invalidate(); clearTimeout(timer); document.removeEventListener("visibilitychange", visible); };
  }, [refresh, enabled, interval, invalidate]);
  return { campaigns, updatedAt, error, refresh, confirmAction };
}
