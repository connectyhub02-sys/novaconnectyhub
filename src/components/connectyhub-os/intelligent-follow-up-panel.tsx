"use client";
import { useEffect, useState } from "react";
import { AutomationSetting as SettingCard } from "./automation-setting";
import { PromotionAnnouncementsCard, type PromotionSuggestionView } from "./promotion-announcements-card";
import { PanelTabs } from "./panel-tabs";
import { CalendarClock, Clock, Gift, Percent, RefreshCw } from "lucide-react";
import { StatusChip } from "./ui-kit";
import { cn } from "@/lib/utils";

const inputClass = "h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20";
const secondaryButton = "inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50";

type Policy = {
  follow_up_enabled: boolean;
  window_start: string;
  window_end: string;
  timezone: string;
  returns_enabled?: boolean;
};
export function IntelligentFollowUpPanel({ companyId, promotionsOnly=false }: { companyId: string; promotionsOnly?: boolean }) {
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [loading, setLoading] = useState(true),
    [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [followUpSub, setFollowUpSub] = useState<"configuracao" | "horarios" | "beneficios">("configuracao");
  const [start, setStart] = useState("09:00"),
    [end, setEnd] = useState("20:00"),
    [timezone, setTimezone] = useState("America/Sao_Paulo");
  const [discount, setDiscount] = useState("");
  const [discountOpen, setDiscountOpen] = useState(false);
  const discountOn = discountOpen || Boolean(discount.trim());
  const [promotions, setPromotions] = useState<PromotionSuggestionView[]>([]);
  const [giftKind, setGiftKind] = useState("none"),
    [giftPercent, setGiftPercent] = useState("10"),
    [giftProductId, setGiftProductId] = useState(""),
    [giftProducts, setGiftProducts] = useState<Array<{ id: string; title: string }>>([]),
    [giftNotice, setGiftNotice] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch(
      `/api/dashboard/automations?companyId=${encodeURIComponent(companyId)}&settingsOnly=1`,
      { signal: controller.signal, cache: "no-store" },
    )
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error ?? "Não foi possível carregar.");
        if (!controller.signal.aborted) {
          setPolicy(data.policy);
          if (data.policy) {
            setStart(data.policy.window_start.slice(0, 5));
            setEnd(data.policy.window_end.slice(0, 5));
            setTimezone(data.policy.timezone);
          }
          setPromotions(Array.isArray(data.promotions) ? data.promotions : []);
          setDiscount(data.recoveryDiscountPercent == null ? "" : String(data.recoveryDiscountPercent));
          setGiftProducts(data.giftProducts ?? []);
          setGiftKind(data.birthdayGift?.kind ?? "none");
          if (data.birthdayGift?.percent) setGiftPercent(String(data.birthdayGift.percent));
          setGiftProductId(data.birthdayGift?.productId ?? "");
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [companyId, revision]);
  function refresh() {
    setLoading(true);
    setError("");
    setRevision((value) => value + 1);
  }
  async function saveDiscount(value: string) {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, action: "set_recovery_discount", percent: value.trim() ? Number(value.replace(",", ".")) : null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível salvar.");
      setDiscount(data.recoveryDiscountPercent == null ? "" : String(data.recoveryDiscountPercent));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }
  async function saveGift() {
    setSaving(true);
    setError("");
    setGiftNotice("");
    try {
      const response = await fetch("/api/dashboard/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, action: "set_birthday_gift", kind: giftKind, percent: giftPercent ? Number(giftPercent.replace(",", ".")) : null, productId: giftProductId || null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível salvar.");
      setGiftNotice("Presente salvo.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }
  async function saveWindow() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, action: "set_window", start, end, timezone }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível salvar.");
      setPolicy(data.policy);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }
  async function toggleReturns() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, action: "set_returns", enabled: policy?.returns_enabled === false }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível salvar.");
      setPolicy(data.policy);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }
  async function toggle() {
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/dashboard/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          action: "set_follow_up",
          enabled: !policy?.follow_up_enabled,
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error ?? "Não foi possível salvar.");
      setPolicy(data.policy);
      refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      {promotionsOnly && <PromotionAnnouncementsCard companyId={companyId} promotions={promotions} onUpdated={setPromotions} />}
      <div hidden={promotionsOnly} className="space-y-3">
      <PanelTabs label="Retomar conversas" value={followUpSub} onChange={setFollowUpSub}
        items={[{id:"configuracao",label:"Retomadas"},{id:"horarios",label:"Horários"},{id:"beneficios",label:"Desconto e aniversário",shortLabel:"Benefícios"}]}/>
      <div className="rounded-xl border border-slate-200 bg-white">
      <div hidden={followUpSub !== "configuracao"}>
        <SettingCard
          icon={RefreshCw}
          tone="blue"
          title="Follow-up inteligente"
          description={`Retoma conversas e compras pendentes pelo WhatsApp. Quem autorizou também pode receber avisos no navegador. O limite é de dois contatos por semana somando os canais. Respostas, pagamentos e pausas interrompem a retomada.${policy ? "" : " Ao ativar, o controle da empresa substitui as configurações individuais dos agentes."}`}
          badge={loading ? <StatusChip tone="idle">Carregando</StatusChip> : error ? <StatusChip tone="warn">Verificar</StatusChip> : policy === null ? <StatusChip tone="idle">Configuração por agente</StatusChip> : null}
          checked={Boolean(policy?.follow_up_enabled)}
          onChange={() => void toggle()}
          disabled={loading || saving || Boolean(error)}
        />

          <SettingCard
            icon={CalendarClock}
            tone="indigo"
            title="Retornos programados"
            description="Chama o cliente na data certa: prazo do produto, retorno registrado na ficha ou quando ele pede (“me chama mês que vem”). Funciona mesmo com o follow-up desligado."
            checked={policy?.returns_enabled !== false}
            onChange={() => void toggleReturns()}
            disabled={loading || saving || Boolean(error)}
          />
      </div>
      <div hidden={followUpSub !== "horarios"}>
          {policy ? (
            <SettingCard icon={Clock} tone="slate" title="Horário para enviar" description="A IA escolhe o melhor momento dentro desta janela e respeita a preferência do cliente.">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <input aria-label="Início da janela de follow-up" type="time" value={start} onChange={(e) => setStart(e.target.value)} className={inputClass} />
                até
                <input aria-label="Fim da janela de follow-up" type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
                <select aria-label="Fuso do follow-up" value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputClass}>
                  <option value="America/Sao_Paulo">Brasília</option>
                  <option value="America/Manaus">Manaus</option>
                  <option value="America/Rio_Branco">Rio Branco</option>
                  <option value="America/Noronha">Fernando de Noronha</option>
                </select>
                <button type="button" disabled={saving || loading} className={cn(secondaryButton, "ml-auto")} onClick={() => void saveWindow()}>Salvar horários</button>
              </div>
            </SettingCard>
          ) : null}
      </div>
      <div hidden={followUpSub !== "beneficios"}>
          {policy ? (
            <SettingCard
              icon={Percent}
              tone="teal"
              title="Desconto para fechar a compra"
              description="Oferecido só na 3ª retomada de um pagamento pendente, uma vez a cada 30 dias por cliente."
              checked={discountOn}
              onChange={(next) => { setDiscountOpen(next); if (!next && discount) void saveDiscount(""); }}
              disabled={saving || loading}
            >
              {discountOn && <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <input aria-label="Desconto na última tentativa de pagamento" type="number" min={1} max={50} step={0.5} placeholder="Ex.: 5" value={discount} onChange={(e) => setDiscount(e.target.value)} className={cn(inputClass, "w-24")} />
                %
                <button type="button" disabled={saving || loading || !discount.trim()} className={cn(secondaryButton, "ml-auto")} onClick={() => void saveDiscount(discount)}>Salvar desconto</button>
              </div>}
            </SettingCard>
          ) : null}
          {policy ? (
            <SettingCard icon={Gift} tone="amber" title="Presente de aniversário" description="O agente pergunta o aniversário uma vez e manda parabéns no dia. O presente vale por 7 dias e entra sozinho no pedido.">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <select aria-label="Presente de aniversário" value={giftKind} onChange={(e) => setGiftKind(e.target.value)} className={cn(inputClass, "min-w-0 flex-1")}>
                  <option value="none">Só parabéns</option>
                  <option value="favorites_discount">Desconto nos favoritos do cliente</option>
                  <option value="order_discount">Desconto no pedido</option>
                  <option value="gift_product">Brinde (produto grátis na compra)</option>
                </select>
                {giftKind === "favorites_discount" || giftKind === "order_discount" ? (
                  <span className="flex items-center gap-1"><input aria-label="Desconto de aniversário" type="number" min={1} max={30} step={0.5} value={giftPercent} onChange={(e) => setGiftPercent(e.target.value)} className={cn(inputClass, "w-20")} />%</span>
                ) : null}
                {giftKind === "gift_product" ? (
                  <select aria-label="Produto do brinde" value={giftProductId} onChange={(e) => setGiftProductId(e.target.value)} className={cn(inputClass, "min-w-0 max-w-xs")}>
                    <option value="">Escolha o brinde</option>
                    {giftProducts.map((product) => <option key={product.id} value={product.id}>{product.title}</option>)}
                  </select>
                ) : null}
                <button type="button" disabled={saving || loading} className={secondaryButton} onClick={saveGift}>Salvar presente</button>
              </div>
              {giftNotice ? <p className="mt-2 text-sm text-emerald-700">{giftNotice}</p> : null}
            </SettingCard>
          ) : null}
        </div>
        {!loading && !policy && !error && followUpSub!=="configuracao" && <p className="p-4 text-sm text-slate-600">Configure o controle da empresa em Retomadas para liberar estes ajustes.</p>}
      </div>
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}{" "}
            <button type="button" onClick={refresh} className="underline">
              Tentar novamente
            </button>
          </p>
        )}
      </div>
    </>
  );
}
