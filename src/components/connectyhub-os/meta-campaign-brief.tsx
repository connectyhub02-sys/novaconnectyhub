"use client";
import { useState } from "react";

type Brief = { goal: string; audience: string; destination: string; budget: string; strategy: string };
const fields = "mt-2 block w-full rounded-xl border border-slate-200 bg-white p-3 text-sm";
const goals = {
  "Imobiliária": "Agendar visitas a imóveis",
  "Pizzaria": "Receber pedidos na área de entrega",
  "Serviços": "Receber pedidos de orçamento",
  "Outro": "",
};
export function MetaCampaignBrief({ apply, currency }: { apply: (brief: Brief) => void; currency: string }) {
  const [step, go] = useState(0);
  const [niche, choose] = useState("");
  const [goal, setGoal] = useState("");
  const [audience, setAudience] = useState("");
  const [site, setSite] = useState("");
  const [useSite, setUseSite] = useState(false);
  const [budget, setBudget] = useState("");
  const [strategy, setStrategy] = useState("auto");
  const questions = ["Qual é o seu negócio?", "O que você quer conseguir?", "Para onde o anúncio deve levar?", "Quanto quer investir por dia?"];
  function next() {
    if (step < 3) { go(step + 1); return; }
    apply({ goal: goal.trim() + (useSite ? " pelo site" : " pelo WhatsApp"),
      audience: niche + " · " + audience.trim(), destination: useSite ? site.trim() : "", budget, strategy });
    go(0);
  }
  if (!step && !niche) return <div className="space-y-2">
    <h3 className="text-sm font-semibold">{questions[0]}</h3>
    <div className="flex flex-wrap gap-2">{Object.entries(goals).map(([name, value]) =>
      <button type="button" key={name} onClick={() => {choose(name);setGoal(value);go(1);}}
        className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800 hover:bg-blue-100">{name}</button>)}</div>
    <p className="text-xs text-slate-500">Responda às perguntas para preparar uma proposta ou use o estúdio abaixo.</p>
  </div>;
  if (step === 0) return <button type="button" className="text-sm font-semibold text-blue-700" onClick={() => go(1)}>Rever respostas · {niche}</button>;
  return <form className="rounded-xl bg-blue-50 p-4" onSubmit={e => {e.preventDefault();next();}}>
    <p className="mb-2 text-xs font-semibold text-blue-700">{niche} · Etapa {step + 1} de 4</p>
    <h3 className="mb-2 font-semibold">{questions[step]}</h3>
    {step === 1 && <><input required maxLength={460} pattern=".*\S.*" aria-label="Objetivo" value={goal} onChange={e => setGoal(e.target.value)} className={fields}/>
      <label className="mt-4 block text-sm">Qual é a oferta, quem você quer alcançar e em qual região?
        <textarea required maxLength={940} className={fields} value={audience} onChange={e => setAudience(e.target.value)}/></label></>}
    {step === 2 && <><select className={fields} aria-label="Destino da proposta" value={useSite ? "site" : "whatsapp"} onChange={e => setUseSite(e.target.value === "site")}>
      <option value="whatsapp">WhatsApp</option><option value="site">Site</option></select>
      {useSite ? <input required type="url" aria-label="Endereço do site" pattern="https://.+" placeholder="https://" value={site} onChange={e => setSite(e.target.value)} className={fields}/> :
        <p className="mt-2 text-sm">A IA prepara a estratégia. Para criar o anúncio com destino ao WhatsApp, use a criação manual com um número autorizado.</p>}</>}
    {step === 3 && <><input type="number" required min="0.01" step="0.01" max="100000" aria-label="Investimento diário" value={budget} onChange={e => setBudget(e.target.value)} className={fields}/>
      <p className="mt-2 text-xs">Moeda da proposta · {currency || "selecione na revisão"}. Nenhum anúncio será ativado nesta etapa.</p>
      <label className="mt-4 block text-sm">Como distribuir a verba?
        <select className={fields} value={strategy} onChange={e => setStrategy(e.target.value)}>
          <option value="auto">Pedir uma sugestão à IA</option><option value="CBO">Compartilhar entre conjuntos (CBO)</option>
          <option value="ABO">Definir por conjunto (ABO)</option>
        </select></label></>}
    <div className="mt-4 flex flex-wrap gap-3">
      <button type="button" className="rounded-lg border bg-white px-4 py-2 text-sm" onClick={() => {if(step===1)choose("");go(step-1);}}>Voltar</button>
      <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={step===1 && !audience.trim()}>{step===3?"Revisar e escolher criativo":"Continuar"}</button>
    </div>
  </form>;
}
