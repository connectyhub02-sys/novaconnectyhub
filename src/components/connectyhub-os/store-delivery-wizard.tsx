"use client";

import { ArrowLeft, ArrowRight, Check, Globe2, Loader2, MapPin, Store, Truck, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { brazilianStates } from "@/lib/sales-catalog/shared";
import type { describeStoreDelivery, StoreDeliveryInput, StoreDeliveryMode } from "@/lib/storefront-pro/delivery-wizard";

export type StoreDeliveryInfo = ReturnType<typeof describeStoreDelivery>;

const MODES: Array<{ id: StoreDeliveryMode; title: string; hint: string; icon: typeof Store }> = [
  { id: "regiao", title: "Só na minha região", hint: "Entrega local com taxa: cidade, bairros ou raio em km.", icon: MapPin },
  { id: "brasil", title: "Para todo o Brasil", hint: "Frete para o país inteiro ou só para os estados que você escolher.", icon: Truck },
  { id: "ambos", title: "Os dois", hint: "Entrega local na sua região e frete para o resto do Brasil.", icon: Globe2 },
  { id: "nenhum", title: "Não entrego", hint: "Retirada no local, serviço ou atendimento. A loja não cobra frete.", icon: Store },
];

const input = "h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10";
const list = (value: string) => value.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);

/** Resumo curto da entrega para o cartão da página Loja. */
export function summarizeStoreDelivery(info: StoreDeliveryInfo) {
  if (!info.configured) return "Ainda não configurada";
  const parts: string[] = [];
  if (info.mode === "regiao" || info.mode === "ambos") {
    const zone = info.wizardZone;
    parts.push(zone ? `Local: ${zone.name}${zone.price ? ` · taxa R$ ${zone.price}` : ""}` : `Local: ${info.otherZones.length} área(s)`);
  }
  if (info.mode === "brasil" || info.mode === "ambos") parts.push(info.allStates ? "Brasil inteiro" : `${info.activeUfs.length} estado(s)`);
  if (info.mode === "nenhum") parts.push("Sem entrega");
  if (info.pickup) parts.push("retirada no local");
  return parts.join(" · ");
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-slate-800">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

function Choice({ active, onClick, title, hint, disabled = false }: { active: boolean; onClick: () => void; title: string; hint?: string; disabled?: boolean }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} aria-pressed={active} className={`rounded-xl border-2 px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-45 ${active ? "border-blue-600 bg-blue-50" : "border-slate-200 hover:border-slate-300"}`}>
      <span className="block text-sm font-semibold text-slate-900">{title}</span>
      {hint ? <span className="mt-0.5 block text-xs leading-4 text-slate-500">{hint}</span> : null}
    </button>
  );
}

export function StoreDeliveryWizard({ info, companyId, activating, onClose, onSaved }: {
  info: StoreDeliveryInfo;
  companyId: string;
  /** true: o último botão grava a entrega e liga a loja. */
  activating: boolean;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}) {
  const zone = info.wizardZone;
  const [mode, setMode] = useState<StoreDeliveryMode | null>(info.configured ? info.mode : null);
  const [pickup, setPickup] = useState(info.pickup);
  const [area, setArea] = useState<"cidade" | "bairros" | "raio" | "manter">(zone ? (zone.shape === "radius" ? "raio" : zone.neighborhoods.length ? "bairros" : "cidade") : info.otherZones.length ? "manter" : "cidade");
  const [cities, setCities] = useState(zone?.cities.join(", ") || info.locationCity);
  const [neighborhoods, setNeighborhoods] = useState(zone?.neighborhoods.join(", ") ?? "");
  const [radius, setRadius] = useState(zone?.radiusKm ? String(zone.radiusKm) : "5");
  const [localPrice, setLocalPrice] = useState(zone?.price ?? "");
  const [orderMinimum, setOrderMinimum] = useState(zone?.orderMinimum ?? "");
  const [freeLocal, setFreeLocal] = useState(zone?.freeDeliveryThreshold ?? "");
  const [localDays, setLocalDays] = useState(`${zone?.minDays ?? 0}-${zone?.maxDays ?? 1}`);
  const [scope, setScope] = useState<"todo" | "estados" | "manter">(info.customNational ? "manter" : info.activeUfs.length && !info.allStates ? "estados" : "todo");
  const [ufs, setUfs] = useState<string[]>(info.activeUfs);
  const [nationalPrice, setNationalPrice] = useState(info.customNational ? "" : info.nationalPrice ?? "");
  const [nationalMin, setNationalMin] = useState(String(info.nationalMinDays ?? 3));
  const [nationalMax, setNationalMax] = useState(String(info.nationalMaxDays ?? 10));
  const [freeNational, setFreeNational] = useState("");
  const [noAddress, setNoAddress] = useState(false);
  const [address, setAddress] = useState({ address: "", city: info.locationCity, uf: "", cep: "" });
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const esc = (event: KeyboardEvent) => { if (event.key === "Escape" && !saving) onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose, saving]);

  const local = mode === "regiao" || mode === "ambos";
  const national = mode === "brasil" || mode === "ambos";
  const steps = useMemo(() => ["onde", ...(local ? ["local"] : []), ...(national ? ["brasil"] : []), ...(!info.hasLocation ? ["endereco"] : []), "revisao"] as const, [local, national, info.hasLocation]);
  const current = steps[Math.min(step, steps.length - 1)];
  const [minLocal, maxLocal] = localDays.split("-").map(Number);

  const payload = (): StoreDeliveryInput => ({
    mode: mode ?? "nenhum",
    pickup,
    local: local ? { area, cities: list(cities), neighborhoods: list(neighborhoods), radiusKm: Number(radius.replace(",", ".")) || null, price: localPrice, orderMinimum: orderMinimum || null, freeDeliveryThreshold: freeLocal || null, minDays: minLocal, maxDays: maxLocal } : null,
    national: national ? { scope, ufs, price: nationalPrice, minDays: Number(nationalMin), maxDays: Number(nationalMax), freeShippingThreshold: freeNational || null } : null,
    location: info.hasLocation ? null : noAddress ? { none: true } : address,
  });

  const stepError = (): string | null => {
    if (current === "onde" && !mode) return "Escolha onde você vende.";
    if (current === "local" && area !== "manter") {
      if (area === "cidade" && !list(cities).length) return "Informe a cidade.";
      if (area === "bairros" && !list(neighborhoods).length) return "Informe ao menos um bairro.";
      if (area === "raio" && !(Number(radius.replace(",", ".")) > 0)) return "Informe o raio em km.";
      if (!localPrice.trim()) return "Informe a taxa de entrega (pode ser 0).";
    }
    if (current === "brasil" && scope !== "manter") {
      if (scope === "estados" && !ufs.length) return "Escolha ao menos um estado.";
      if (!nationalPrice.trim()) return "Informe o valor do frete (pode ser 0 para frete grátis).";
      if (!(Number(nationalMin) >= 0) || !(Number(nationalMax) >= Number(nationalMin))) return "Confira o prazo.";
    }
    if (current === "endereco" && !noAddress && (!address.address.trim() || !address.city.trim())) return "Informe endereço e cidade, ou marque que não tem endereço fixo.";
    return null;
  };

  const next = () => {
    const problem = stepError();
    setError(problem);
    if (!problem) setStep((value) => Math.min(value + 1, steps.length - 1));
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/dashboard/sales-catalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "save_store_delivery", companyId, ...payload() }) });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(data?.error ?? "Não foi possível salvar a entrega.");
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar a entrega.");
      setSaving(false);
    }
  };

  const reviewLines = [
    MODES.find((row) => row.id === mode)?.title ?? "",
    local ? (area === "manter" ? `Região: mantém ${info.otherZones.length} área(s) do Catálogo` : `Região: ${area === "cidade" ? `cidade inteira (${list(cities).join(", ")})` : area === "bairros" ? `${list(neighborhoods).length} bairro(s)` : `até ${radius} km da empresa`} · taxa R$ ${localPrice}${orderMinimum ? ` · mínimo R$ ${orderMinimum}` : ""}${freeLocal ? ` · grátis acima de R$ ${freeLocal}` : ""}`) : "",
    national ? (scope === "manter" ? "Brasil: mantém os estados e valores do Catálogo" : `Brasil: ${scope === "todo" ? "todos os estados" : ufs.join(", ")} · frete R$ ${nationalPrice} · ${nationalMin} a ${nationalMax} dias${freeNational ? ` · grátis acima de R$ ${freeNational}` : ""}`) : "",
    pickup ? "O cliente também pode retirar no local" : "",
  ].filter(Boolean);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-6" onClick={() => !saving && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Configurar entrega da loja" onClick={(event) => event.stopPropagation()} className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <header className="flex items-start gap-3 border-b border-slate-100 px-6 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">Passo {Math.min(step, steps.length - 1) + 1} de {steps.length}</p>
            <h2 className="mt-0.5 text-lg font-semibold text-slate-900">{current === "onde" ? "Onde você vende?" : current === "local" ? "Entrega na sua região" : current === "brasil" ? "Frete para o Brasil" : current === "endereco" ? "Endereço da empresa" : activating ? "Tudo pronto para ativar" : "Confira e salve"}</h2>
          </div>
          <button type="button" aria-label="Fechar" disabled={saving} onClick={onClose} className="grid size-9 place-items-center rounded-full text-slate-500 hover:bg-slate-100"><X className="size-5" /></button>
        </header>
        <div className="h-1 bg-slate-100"><div className="h-full bg-blue-600 transition-all" style={{ width: `${((Math.min(step, steps.length - 1) + 1) / steps.length) * 100}%` }} /></div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {current === "onde" ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {MODES.map((row) => {
                  const Icon = row.icon;
                  const active = mode === row.id;
                  return (
                    <button key={row.id} type="button" onClick={() => setMode(row.id)} aria-pressed={active} className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${active ? "border-blue-600 bg-blue-50/60" : "border-slate-200 hover:border-slate-300"}`}>
                      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${active ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"}`}><Icon className="size-5" /></span>
                      <span className="min-w-0"><span className="block font-semibold text-slate-900">{row.title}</span><span className="mt-1 block text-xs leading-5 text-slate-500">{row.hint}</span></span>
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700">
                <input type="checkbox" checked={pickup} onChange={(event) => setPickup(event.target.checked)} className="size-4 accent-blue-600" />
                O cliente também pode retirar no local
              </label>
            </>
          ) : null}

          {current === "local" ? (
            <>
              <div className="grid gap-2 sm:grid-cols-3">
                <Choice active={area === "cidade"} onClick={() => setArea("cidade")} title="Cidade inteira" hint="Qualquer bairro da cidade" />
                <Choice active={area === "bairros"} onClick={() => setArea("bairros")} title="Alguns bairros" hint="Só os bairros que você listar" />
                <Choice active={area === "raio"} onClick={() => setArea("raio")} disabled={!info.hasCoordinates} title="Raio em km" hint={info.hasCoordinates ? "A partir do endereço da empresa" : "Marque a empresa no mapa no Catálogo"} />
              </div>
              {info.otherZones.length ? <Choice active={area === "manter"} onClick={() => setArea("manter")} title={`Manter as áreas do Catálogo (${info.otherZones.join(", ")})`} hint="Não muda nenhuma área que você já configurou." /> : null}
              {area !== "manter" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {area !== "raio" ? <Field label={area === "cidade" ? "Cidade(s)" : "Cidade"} hint="Separe por vírgula para mais de uma."><input className={input} value={cities} onChange={(event) => setCities(event.target.value)} placeholder="Ex.: Blumenau" /></Field> : <Field label="Raio de entrega (km)"><input className={input} inputMode="decimal" value={radius} onChange={(event) => setRadius(event.target.value)} /></Field>}
                  {area === "bairros" ? <div className="sm:col-span-2"><Field label="Bairros" hint="Separe por vírgula ou um por linha."><textarea className={`${input} h-24 py-2`} value={neighborhoods} onChange={(event) => setNeighborhoods(event.target.value)} placeholder="Centro, Velha, Garcia" /></Field></div> : null}
                  <Field label="Taxa de entrega (R$)" hint="Use 0 para entrega grátis."><input className={input} inputMode="decimal" value={localPrice} onChange={(event) => setLocalPrice(event.target.value)} placeholder="8,00" /></Field>
                  <Field label="Prazo"><select className={input} value={localDays} onChange={(event) => setLocalDays(event.target.value)}><option value="0-0">No mesmo dia</option><option value="0-1">Hoje ou amanhã</option><option value="1-2">1 a 2 dias</option><option value="2-5">2 a 5 dias</option></select></Field>
                  <Field label="Pedido mínimo (R$)" hint="Opcional"><input className={input} inputMode="decimal" value={orderMinimum} onChange={(event) => setOrderMinimum(event.target.value)} /></Field>
                  <Field label="Entrega grátis acima de (R$)" hint="Opcional"><input className={input} inputMode="decimal" value={freeLocal} onChange={(event) => setFreeLocal(event.target.value)} /></Field>
                </div>
              ) : null}
              <p className="text-xs text-slate-500">Mapa desenhado, faixas de CEP e várias áreas com taxas diferentes ficam em <Link href="/dashboard/links" className="font-medium text-blue-700 hover:underline">Catálogo e pedidos → Entrega e Frete</Link>.</p>
            </>
          ) : null}

          {current === "brasil" ? (
            <>
              <div className="grid gap-2 sm:grid-cols-3">
                <Choice active={scope === "todo"} onClick={() => setScope("todo")} title="Brasil inteiro" hint="Todos os 27 estados" />
                <Choice active={scope === "estados"} onClick={() => setScope("estados")} title="Só alguns estados" hint="Escolha abaixo" />
                {info.customNational ? <Choice active={scope === "manter"} onClick={() => setScope("manter")} title="Manter o do Catálogo" hint="Valores por estado e transportadoras" /> : null}
              </div>
              {scope === "estados" ? (
                <div className="flex flex-wrap gap-1.5">
                  {brazilianStates.map((state) => {
                    const on = ufs.includes(state.uf);
                    return <button key={state.uf} type="button" title={state.state} aria-pressed={on} onClick={() => setUfs((rows) => (on ? rows.filter((uf) => uf !== state.uf) : [...rows, state.uf]))} className={`h-9 w-12 rounded-lg border text-xs font-semibold transition ${on ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>{state.uf}</button>;
                  })}
                </div>
              ) : null}
              {scope !== "manter" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Valor do frete (R$)" hint="Mesmo valor para os estados escolhidos. Use 0 para frete grátis."><input className={input} inputMode="decimal" value={nationalPrice} onChange={(event) => setNationalPrice(event.target.value)} placeholder="25,00" /></Field>
                  <Field label="Frete grátis acima de (R$)" hint="Opcional"><input className={input} inputMode="decimal" value={freeNational} onChange={(event) => setFreeNational(event.target.value)} /></Field>
                  <Field label="Prazo mínimo (dias)"><input className={input} inputMode="numeric" value={nationalMin} onChange={(event) => setNationalMin(event.target.value.replace(/\D/g, "").slice(0, 2))} /></Field>
                  <Field label="Prazo máximo (dias)"><input className={input} inputMode="numeric" value={nationalMax} onChange={(event) => setNationalMax(event.target.value.replace(/\D/g, "").slice(0, 2))} /></Field>
                </div>
              ) : null}
              <p className="text-xs text-slate-500">Valor diferente por estado, faixas de CEP e transportadoras ficam em <Link href="/dashboard/links" className="font-medium text-blue-700 hover:underline">Catálogo e pedidos → Entrega e Frete</Link>.</p>
            </>
          ) : null}

          {current === "endereco" ? (
            <>
              <p className="text-sm text-slate-600">O endereço é usado para retirada, para calcular a entrega e para o agente responder onde fica a empresa.</p>
              {!noAddress ? (
                <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
                  <div className="sm:col-span-2"><Field label="Endereço"><input className={input} value={address.address} onChange={(event) => setAddress((row) => ({ ...row, address: event.target.value }))} placeholder="Rua, número, bairro" /></Field></div>
                  <Field label="Cidade"><input className={input} value={address.city} onChange={(event) => setAddress((row) => ({ ...row, city: event.target.value }))} /></Field>
                  <Field label="UF"><select className={input} value={address.uf} onChange={(event) => setAddress((row) => ({ ...row, uf: event.target.value }))}><option value="">—</option>{brazilianStates.map((state) => <option key={state.uf} value={state.uf}>{state.uf}</option>)}</select></Field>
                  <Field label="CEP" hint="Opcional"><input className={input} inputMode="numeric" value={address.cep} onChange={(event) => setAddress((row) => ({ ...row, cep: event.target.value.replace(/\D/g, "").slice(0, 8) }))} /></Field>
                </div>
              ) : null}
              <label className="flex items-center gap-3 text-sm text-slate-700"><input type="checkbox" checked={noAddress} onChange={(event) => setNoAddress(event.target.checked)} className="size-4 accent-blue-600" />Não tenho endereço fixo</label>
            </>
          ) : null}

          {current === "revisao" ? (
            <ul className="space-y-2">
              {reviewLines.map((line) => <li key={line} className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-700"><Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />{line}</li>)}
              <li className="px-1 pt-1 text-xs text-slate-500">Grava em Catálogo e pedidos → Entrega e Frete, o mesmo lugar que o agente e o checkout usam. Vale só para esta empresa.</li>
            </ul>
          ) : null}

          {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-slate-100 px-6 py-4">
          <button type="button" disabled={step === 0 || saving} onClick={() => { setError(null); setStep((value) => Math.max(0, value - 1)); }} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100 disabled:invisible"><ArrowLeft className="size-4" />Voltar</button>
          {current === "revisao" ? (
            <button type="button" disabled={saving} onClick={save} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white shadow-lg shadow-emerald-700/20 hover:bg-emerald-600 disabled:opacity-60">{saving ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}{activating ? "Salvar e ativar loja" : "Salvar entrega"}</button>
          ) : (
            <button type="button" onClick={next} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white hover:bg-blue-500">Continuar<ArrowRight className="size-4" /></button>
          )}
        </footer>
      </div>
    </div>
  );
}
