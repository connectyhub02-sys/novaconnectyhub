"use client";

import { useState } from "react";
import { Loader2, Megaphone } from "lucide-react";

export type PromotionSuggestionView = {
  id: string;
  productTitle: string;
  salePrice: string | null;
  status: "suggested" | "sent" | "dismissed";
  audience: { bought: number; viewed: number; everyone: number; whatsappOnly: number };
  sentCount: number;
  sentAt: string | null;
};

type Segment = "bought" | "viewed" | "everyone";
const segmentLabels: Record<Segment, string> = {
  bought: "Quem já comprou este produto",
  viewed: "Quem olhou e não comprou",
  everyone: "Demais clientes com avisos ligados",
};

/**
 * A product put on sale shows up here with its audience. The owner picks who hears about it; the
 * notice goes to the browsers that accepted this store's notices (at most one every 3 days per person).
 */
export function PromotionAnnouncementsCard({ companyId, promotions, onUpdated }: {
  companyId: string;
  promotions: PromotionSuggestionView[];
  onUpdated: (promotions: PromotionSuggestionView[]) => void;
}) {
  const [selected, setSelected] = useState<Record<string, Segment[]>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>("");
  const [error, setError] = useState<string>("");

  async function act(promotion: PromotionSuggestionView, action: "send_promotion" | "dismiss_promotion") {
    setBusy(promotion.id);
    setError("");
    setNotice("");
    try {
      const segments = selected[promotion.id] ?? defaultSegments(promotion);
      const response = await fetch("/api/dashboard/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyId, action, announcementId: promotion.id, segments }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Não foi possível concluir.");
      onUpdated(data.promotions ?? []);
      if (data.promotionResult) {
        const { sent, paced } = data.promotionResult as { sent: number; failed: number; paced: number };
        setNotice(`${sent} ${sent === 1 ? "cliente avisado" : "clientes avisados"}${paced ? ` · ${paced} já tinham recebido um aviso nos últimos 3 dias` : ""}.`);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Falha ao concluir.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Megaphone className="h-4 w-4" /></span>
        <div>
          <p className="text-sm font-semibold text-slate-800">Promoções para avisar</p>
          <p className="text-xs leading-5 text-slate-500">Quando você coloca um produto em promoção no catálogo, ele aparece aqui com quem tem mais chance de comprar. O aviso chega no navegador de quem aceitou os avisos da loja.</p>
        </div>
      </div>
      {!promotions.length ? (
        <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
          Nenhum produto em promoção agora. Coloque um preço promocional no catálogo e ele aparece aqui.
        </p>
      ) : promotions.map(promotion => {
        const chosen = selected[promotion.id] ?? defaultSegments(promotion);
        const reach = (["bought", "viewed", "everyone"] as Segment[]).filter(segment => chosen.includes(segment)).reduce((sum, segment) => sum + promotion.audience[segment], 0);
        return (
          <div key={promotion.id} className="grid gap-2 rounded-lg border border-slate-200 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">{promotion.productTitle}{promotion.salePrice ? <span className="font-normal text-slate-500"> · {promotion.salePrice}</span> : null}</p>
              {promotion.status === "sent" ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">Avisada · {promotion.sentCount} {promotion.sentCount === 1 ? "cliente" : "clientes"}</span> : null}
            </div>
            {promotion.status === "suggested" ? (
              <>
                <div className="grid gap-1.5">
                  {(["bought", "viewed", "everyone"] as Segment[]).map(segment => (
                    <label key={segment} className="flex items-center gap-2 text-sm text-slate-700">
                      <input type="checkbox" className="h-4 w-4 accent-blue-600" checked={chosen.includes(segment)} disabled={!promotion.audience[segment]}
                        onChange={event => setSelected(current => ({ ...current, [promotion.id]: event.target.checked ? [...chosen, segment] : chosen.filter(item => item !== segment) }))} />
                      {segmentLabels[segment]} <span className="text-slate-400">({promotion.audience[segment]})</span>
                    </label>
                  ))}
                </div>
                {promotion.audience.whatsappOnly ? (
                  <p className="text-xs text-slate-500">{promotion.audience.whatsappOnly} {promotion.audience.whatsappOnly === 1 ? "cliente interessado não ligou" : "clientes interessados não ligaram"} os avisos da loja. Para chegar neles, use uma campanha no Chat Meta (WhatsApp oficial).</p>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={Boolean(busy) || !reach} onClick={() => void act(promotion, "send_promotion")}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                    {busy === promotion.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Megaphone className="h-4 w-4" />}
                    Avisar {reach} {reach === 1 ? "cliente" : "clientes"}
                  </button>
                  <button type="button" disabled={Boolean(busy)} onClick={() => void act(promotion, "dismiss_promotion")} className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50">Não avisar</button>
                </div>
              </>
            ) : null}
          </div>
        );
      })}
      {notice ? <p className="text-sm text-emerald-700">{notice}</p> : null}
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
    </section>
  );
}

function defaultSegments(promotion: PromotionSuggestionView): Segment[] {
  return (["bought", "viewed"] as Segment[]).filter(segment => promotion.audience[segment] > 0);
}
