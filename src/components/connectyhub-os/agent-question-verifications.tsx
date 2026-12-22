"use client";

import {consultationMoney} from '@/lib/intelligence/money';
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SearchCheck, X } from "lucide-react";
import { iconTones } from "@/lib/ui/icon-tones";
import type { CustomerConsultationService } from "@/lib/intelligence/catalog-presentation";
import { DEFAULT_AGENT_VERIFICATION_CONFIG, type AgentVerificationConfig, type AgentVerificationRule } from "@/lib/intelligence/agent-config";

/**
 * Verificações ligadas às perguntas do CRM. A configuração continua salva em intelligence_agent_configs;
 * cada regra guarda a pergunta (questionId) que coleta o dado consultado.
 */
export type AgentVerificationsState = {
  ready: boolean;
  error: string | null;
  config: AgentVerificationConfig;
  catalog: CustomerConsultationService[];
  balance: number;
  hasAccess: boolean;
  allowed: string[];
  changed: boolean;
  setConfig: (next: AgentVerificationConfig) => void;
  reset: () => void;
  save: () => Promise<void>;
};

const buyCreditsHref = "/dashboard/consultas?tab=creditos";

export function useAgentVerifications(agentId: string | null): AgentVerificationsState {
  const [saved, setSaved] = useState<AgentVerificationConfig>(DEFAULT_AGENT_VERIFICATION_CONFIG);
  const [config, setConfigState] = useState<AgentVerificationConfig>(DEFAULT_AGENT_VERIFICATION_CONFIG);
  const [catalog, setCatalog] = useState<CustomerConsultationService[]>([]);
  const [balance, setBalance] = useState(0);
  const [hasAccess, setHasAccess] = useState(false);
  const [allowed, setAllowed] = useState<string[]>([]);
  // Guarda para qual agente os dados foram carregados; ao trocar de agente, volta a "carregando" sozinho.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ agentId: string; message: string } | null>(null);
  const ready = Boolean(agentId) && loadedFor === agentId;
  const error = failure && failure.agentId === agentId ? failure.message : null;

  useEffect(() => {
    if (!agentId) return;
    let active = true;
    Promise.all([
      fetch(`/api/dashboard/intelligence/agents?agentId=${encodeURIComponent(agentId)}`).then(async (response) => {
        if (!response.ok) throw new Error("Não foi possível carregar as verificações.");
        return response.json() as Promise<AgentVerificationConfig>;
      }),
      fetch("/api/dashboard/intelligence").then((response) => response.ok ? response.json() : null),
    ]).then(([loaded, wallet]) => {
      if (!active) return;
      const normalized = { enabled: Boolean(loaded?.enabled), rules: Array.isArray(loaded?.rules) ? loaded.rules : [] };
      setSaved(normalized);
      setConfigState(normalized);
      setCatalog((wallet?.catalog ?? []).map((item: CustomerConsultationService) => {
        const discount = item.discountEligible ? Math.max(0, Math.min(100, wallet.wallet?.serviceDiscounts?.[item.code] ?? 0)) : 0;
        return { ...item, baseCredits: Number((item.baseCredits * ((100 - discount) / 100)).toFixed(6)) };
      }));
      setHasAccess(wallet?.wallet?.hasAccess === true);
      setAllowed(wallet?.wallet?.allowedServiceCodes ?? []);
      setBalance(wallet?.wallet?.availableCredits ?? 0);
      setLoadedFor(agentId);
    }).catch((reason) => {
      if (active) setFailure({ agentId, message: reason instanceof Error ? reason.message : "Não foi possível carregar as verificações." });
    });
    return () => { active = false; };
  }, [agentId]);

  const changed = ready && JSON.stringify(config) !== JSON.stringify(saved);
  const setConfig = useCallback((next: AgentVerificationConfig) => {
    // Sem regras, não há o que habilitar; com regras, as verificações ficam ativas.
    setConfigState({ enabled: next.rules.length > 0, rules: next.rules });
  }, []);
  const reset = useCallback(() => setConfigState(saved), [saved]);
  const save = useCallback(async () => {
    if (!agentId || !changed) return;
    const response = await fetch("/api/dashboard/intelligence/agents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agentId, config }),
    });
    if (!response.ok) throw new Error("As perguntas foram salvas, mas as verificações não. Confira os limites e tente de novo.");
    setSaved(config);
  }, [agentId, changed, config]);

  return { ready, error, config, catalog, balance, hasAccess, allowed, changed, setConfig, reset, save };
}

export function ruleForQuestion(rules: AgentVerificationRule[], question: { id: string; crmField: string }) {
  return rules.find((rule) => rule.questionId === question.id)
    ?? rules.find((rule) => !rule.questionId && rule.requiredFields.includes(question.crmField));
}

/** Escolha da consulta que confere a resposta de uma pergunta. */
export function QuestionVerificationPicker({
  verifications,
  question,
  questionIndex,
  questions,
}: {
  verifications: AgentVerificationsState;
  question: { id: string; label: string; crmField: string };
  questionIndex: number;
  questions: Array<{ id: string; label: string; crmField: string }>;
}) {
  const { config, catalog, balance, hasAccess, allowed, ready, setConfig } = verifications;
  const rule = ruleForQuestion(config.rules, question);
  const service = rule ? catalog.find((item) => item.code === rule.serviceCode) : undefined;
  const usedBy = useMemo(() => new Map(config.rules.map((item) => {
    const owner = questions.findIndex((candidate) => ruleForQuestion([item], candidate) === item);
    return [item.serviceCode, owner] as const;
  })), [config.rules, questions]);

  if (!ready) return null;

  const choose = (code: string) => {
    const others = config.rules.filter((item) => item !== rule);
    const next = catalog.find((item) => item.code === code);
    if (!next) { setConfig({ ...config, rules: others }); return; }
    const label = question.label.trim() || `pergunta ${questionIndex + 1}`;
    setConfig({ ...config, rules: [...others, {
      serviceCode: next.code,
      enabled: true,
      requiredFields: next.requiredFields,
      triggerMoment: "on_collect",
      purpose: `Verificar ${label} informado pelo lead`.slice(0, 300),
      requireAuthorization: next.requiresAuthorization,
      maxCreditsPerLead: Math.max(100, next.baseCredits),
      maxCreditsPerDay: Math.max(1000, next.baseCredits * 10),
      validityHours: 24,
      questionId: question.id,
    }] });
  };
  const updateLimit = (field: "maxCreditsPerLead" | "maxCreditsPerDay", value: number) => {
    if (!rule || !Number.isFinite(value) || value < 1) return;
    setConfig({ ...config, rules: config.rules.map((item) => item === rule ? { ...item, [field]: Math.round(value) } : item) });
  };
  const noCredits = !hasAccess || balance <= 0;

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 border-t pt-2 text-sm" style={{ borderColor: "var(--ch-border)" }}>
      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700"><span className="grid h-6 w-6 place-items-center rounded-md" style={{ background: iconTones.identidade.soft, color: iconTones.identidade.color }}><SearchCheck className="h-3.5 w-3.5" /></span>Verificar a resposta</span>
      <select
        aria-label={`Verificação da pergunta ${questionIndex + 1}`}
        className="h-9 max-w-full rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-blue-500"
        value={rule?.serviceCode ?? ""}
        onChange={(event) => choose(event.target.value)}
      >
        <option value="">Não verificar</option>
        {catalog.map((item) => {
          const owner = usedBy.get(item.code);
          const takenElsewhere = owner !== undefined && owner !== questionIndex && item.code !== rule?.serviceCode;
          const blocked = !item.executable || !allowed.includes(item.code) || balance < item.baseCredits;
          return (
            <option key={item.code} value={item.code} disabled={item.code !== rule?.serviceCode && (blocked || takenElsewhere)}>
              {item.name} · {consultationMoney(item.baseCredits)}
              {!item.executable ? " — indisponível" : !allowed.includes(item.code) ? " — requer outro pacote" : balance < item.baseCredits ? " — sem saldo" : takenElsewhere ? ` — já usada na pergunta ${(owner ?? 0) + 1}` : ""}
            </option>
          );
        })}
      </select>
      {rule ? (
        <>
          {rule.serviceCode === "local.phone.companies" && <p className="w-full text-sm text-slate-600">Confere o telefone do contato e salva possíveis vínculos com CNPJs no resumo do lead. Uma consulta por número e agente a cada {rule.validityHours} h. Sem resultado, não há cobrança.</p>}
          <span className="text-slate-500">Custa {consultationMoney(service?.baseCredits ?? 0)} · limite</span>
          <label className="inline-flex items-center gap-1 text-slate-600">
            R$ <input type="number" min="0.01" step="0.01" aria-label="Limite em reais por lead" className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900" value={rule.maxCreditsPerLead/100} onChange={(event) => updateLimit("maxCreditsPerLead", Number(event.target.value)*100)} />
            por lead
          </label>
          <label className="inline-flex items-center gap-1 text-slate-600">
            R$ <input type="number" min="0.01" step="0.01" aria-label="Limite em reais por dia" className="h-8 w-24 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900" value={rule.maxCreditsPerDay/100} onChange={(event) => updateLimit("maxCreditsPerDay", Number(event.target.value)*100)} />
            por dia
          </label>
          {rule.requireAuthorization ? <span className="text-xs text-slate-500">O agente pede autorização do lead antes de consultar.</span> : null}
        </>
      ) : noCredits ? (
        <span className="text-xs text-slate-500">
          Saldo de consultas insuficiente. <Link href={buyCreditsHref} className="font-semibold text-blue-700 hover:underline">Adicionar saldo</Link>
        </span>
      ) : null}
    </div>
  );
}

/** Regras antigas que não apontam para nenhuma pergunta continuam valendo e podem ser removidas aqui. */
export function UnlinkedVerifications({ verifications, questions }: {
  verifications: AgentVerificationsState;
  questions: Array<{ id: string; crmField: string }>;
}) {
  const { config, catalog, setConfig, error } = verifications;
  const linked = new Set(questions.map((question) => ruleForQuestion(config.rules, question)).filter(Boolean));
  const loose = config.rules.filter((rule) => !linked.has(rule));
  if (error) return <p role="status" className="text-sm text-rose-700">{error}</p>;
  if (!loose.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
      <p className="font-semibold text-slate-800">Outras verificações</p>
      <p className="text-xs text-slate-500">Consultas configuradas antes e que não estão ligadas a uma pergunta. Continuam valendo.</p>
      <ul className="mt-2 grid gap-1">
        {loose.map((rule) => (
          <li key={rule.serviceCode} className="flex items-center justify-between gap-2">
            <span>{catalog.find((item) => item.code === rule.serviceCode)?.name ?? rule.serviceCode}</span>
            <button type="button" aria-label="Remover verificação" className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-700"
              onClick={() => setConfig({ ...config, rules: config.rules.filter((item) => item !== rule) })}>
              <X className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
