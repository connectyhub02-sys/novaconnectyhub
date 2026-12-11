"use client";

import { useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  BadgePercent,
  CheckCircle2,
  Copy,
  Loader2,
  PackagePlus,
  ShoppingBag,
  Tags,
  Truck,
  Upload,
} from "lucide-react";
import type { ClientCompany } from "@/lib/client-os/companies";
import type {
  PlatformProduct,
  PlatformProductCatalog,
  PlatformProductCommission,
  PlatformProductCommissionStatus,
  PlatformProductImport,
} from "@/lib/platform-products";
import { formatSalesCatalogFulfillmentMode, formatSalesCatalogWeight } from "@/lib/sales-catalog/shared";
import { cn } from "@/lib/utils";
import { NeonBadge, PageHeader, StatusBadge } from "./panel-primitives";
import { PanelTabs } from "./panel-tabs";
import { EmptyState, StatCard } from "./ui-kit";

type Notice = {
  tone: "success" | "error";
  message: string;
};

export function ClientProductsMarketplace({
  catalog,
  companies,
  initialCompanyId,
}: {
  catalog: PlatformProductCatalog;
  companies: ClientCompany[];
  initialCompanyId: string | null;
}) {
  const [imports, setImports] = useState(catalog.imports);
  const [selectedCompanyId, setSelectedCompanyId] = useState(initialCompanyId ?? companies[0]?.id ?? "");
  const [loadingProductId, setLoadingProductId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [view, setView] = useState<"vitrine" | "loja" | "comissoes">("vitrine");
  const selectedCompany = companies.find((company) => company.id === selectedCompanyId) ?? null;
  const importsForCompany = imports.filter((item) => item.organizationId === selectedCompanyId && item.status === "active");
  const commissionsForCompany = catalog.commissions.filter((item) => item.organizationId === selectedCompanyId);
  const importedProductIds = new Set(importsForCompany.map((item) => item.platformProductId));
  const featuredProducts = catalog.products.filter((product) => product.marketplaceStatus === "featured");
  const metrics = useMemo(() => {
    const commissionable = catalog.products.filter((product) => product.commissionPolicyType !== "none" && product.commissionPercentage > 0);

    return {
      available: catalog.products.length,
      featured: featuredProducts.length,
      imported: importsForCompany.length,
      commissionable: commissionable.length,
      payableCommission: commissionsForCompany
        .filter((commission) => commission.status === "pending" || commission.status === "available")
        .reduce((total, commission) => total + commission.commissionAmount, 0),
      pendingCommission: commissionsForCompany
        .filter((commission) => commission.status === "pending")
        .reduce((total, commission) => total + commission.commissionAmount, 0),
      availableCommission: commissionsForCompany
        .filter((commission) => commission.status === "available")
        .reduce((total, commission) => total + commission.commissionAmount, 0),
      paidCommission: commissionsForCompany
        .filter((commission) => commission.status === "paid")
        .reduce((total, commission) => total + commission.commissionAmount, 0),
      blockedCommission: commissionsForCompany
        .filter((commission) => commission.status === "blocked" || commission.status === "cancelled" || commission.status === "refunded")
        .reduce((total, commission) => total + commission.commissionAmount, 0),
      pendingCount: commissionsForCompany.filter((commission) => commission.status === "pending").length,
      availableCount: commissionsForCompany.filter((commission) => commission.status === "available").length,
      paidCount: commissionsForCompany.filter((commission) => commission.status === "paid").length,
      blockedCount: commissionsForCompany.filter((commission) => commission.status === "blocked" || commission.status === "cancelled" || commission.status === "refunded").length,
      averageCommission: commissionable.length > 0
        ? (commissionable.reduce((total, product) => total + product.commissionPercentage, 0) / commissionable.length).toFixed(1)
        : "0",
    };
  }, [catalog.products, featuredProducts.length, importsForCompany.length, commissionsForCompany]);

  async function importProduct(product: PlatformProduct) {
    if (!selectedCompanyId) {
      setNotice({ tone: "error", message: "Escolha a empresa onde este produto será vendido." });
      return;
    }

    setLoadingProductId(product.id);
    setNotice(null);

    try {
      const response = await fetch("/api/dashboard/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "import_platform_product",
          productId: product.id,
          companyId: selectedCompanyId,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        importRecord?: PlatformProductImport;
        catalogItemId?: string;
        agentTag?: string;
        error?: string;
      } | null;

      if (!response.ok || !data?.importRecord) {
        throw new Error(data?.error ?? "Não foi possível importar o produto.");
      }

      setImports((current) => [
        data.importRecord!,
        ...current.filter((item) => item.id !== data.importRecord!.id),
      ]);
      setNotice({
        tone: "success",
        message: `Produto importado para ${selectedCompany?.name ?? "a empresa"}. Tag liberada no Catálogo de vendas: ${data.agentTag ?? product.agentTag}`,
      });
    } catch (error) {
      setNotice({ tone: "error", message: error instanceof Error ? error.message : "Erro ao importar produto." });
    } finally {
      setLoadingProductId(null);
    }
  }

  return (
    <div className="@container mx-auto w-full min-w-0 max-w-6xl space-y-5 p-4 sm:p-6">
      <PageHeader
        eyebrow="Vendas"
        title="Afiliados ConnectyHub"
        description="Revenda produtos da ConnectyHub no seu WhatsApp e ganhe comissão."
        actions={companies.length > 1 ? (
          <select
            aria-label="Empresa"
            value={selectedCompanyId}
            onChange={(event) => setSelectedCompanyId(event.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm"
          >
            {companies.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
          </select>
        ) : undefined}
      />

      {!catalog.schemaReady ? (
        <EmptyState icon={ShoppingBag} tone="amber" title="Vitrine indisponível no momento" description="Tente novamente em instantes." />
      ) : (
        <>
          {notice ? (
            <div role={notice.tone === "success" ? "status" : "alert"} className={notice.tone === "success" ? "rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800" : "rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"}>
              {notice.message}
            </div>
          ) : null}
          {companies.length === 0 ? (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Crie uma empresa antes de importar produtos ConnectyHub.</p>
          ) : null}

          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <StatCard icon={ShoppingBag} tone="blue" label="Disponíveis" value={metrics.available} />
            <StatCard icon={CheckCircle2} tone="teal" label="Na minha loja" value={metrics.imported} />
            <StatCard icon={BadgePercent} tone="amber" label="Comissão média" value={`${metrics.averageCommission}%`} />
            <StatCard icon={BadgePercent} tone="indigo" label="A receber" value={formatMoney(metrics.payableCommission)} />
          </div>

          {metrics.imported === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="font-semibold text-slate-900">Como funciona</p>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {([["Escolha um produto", "Da vitrine abaixo, com a comissão de cada um."], ["Ele entra na sua loja", "O agente já sabe oferecer no WhatsApp."], ["Receba a comissão", "A ConnectyHub recebe e repassa sua parte."]] as const).map(([title, text], index) => (
                  <div key={title} className="flex gap-3">
                    <span className={index === 0 ? "grid size-8 shrink-0 place-items-center rounded-full bg-blue-700 text-sm font-semibold text-white" : "grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-semibold text-slate-500"}>{index + 1}</span>
                    <div><p className="font-semibold text-slate-900">{title}</p><p className="text-sm text-slate-500">{text}</p></div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          <PanelTabs
            label="Áreas de afiliados"
            value={view}
            onChange={setView}
            items={[
              { id: "vitrine", label: `Vitrine (${catalog.products.length})` },
              { id: "loja", label: `Na minha loja (${importsForCompany.length})` },
              { id: "comissoes", label: "Comissões" },
            ]}
          />

          {view === "vitrine" ? (
            catalog.products.length > 0 ? (
              <div className="grid gap-3 lg:grid-cols-2">
                {catalog.products.map((product) => (
                  <MarketplaceProductCard
                    key={product.id}
                    disabled={!selectedCompanyId}
                    imported={importedProductIds.has(product.id)}
                    loading={loadingProductId === product.id}
                    product={product}
                    onCopy={() => copyText(product.agentTag)}
                    onImport={() => importProduct(product)}
                  />
                ))}
              </div>
            ) : (
              <EmptyState icon={ShoppingBag} tone="blue" title="A vitrine está sendo preparada" description="Quando houver produtos ConnectyHub para revender, eles aparecem aqui com o valor da comissão." />
            )
          ) : null}

          {view === "loja" ? (
            importsForCompany.length > 0 ? (
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-sm">
                {importsForCompany.map((importRecord) => {
                  const product = catalog.products.find((item) => item.id === importRecord.platformProductId);
                  return (
                    <div key={importRecord.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-slate-900">{product?.name ?? importRecord.localTitle ?? "Produto ConnectyHub"}</p>
                        <p className="text-sm text-slate-500">{product ? `${product.commissionPercentage}% de comissão · tag ${product.agentTag}` : "Aguardando catálogo"}</p>
                      </div>
                      <Link href="/dashboard/links" className="text-sm font-semibold text-blue-700 hover:underline">Ver no catálogo</Link>
                    </div>
                  );
                })}
              </div>
            ) : <p className={"rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-500"}>Nenhum produto da vitrine na sua loja ainda.</p>
          ) : null}

          {view === "comissoes" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                <StatCard tone="amber" label="Pendente" value={formatMoney(metrics.pendingCommission)} hint={`${metrics.pendingCount} aguardando prazo`} />
                <StatCard tone="blue" label="Liberada" value={formatMoney(metrics.availableCommission)} hint={`${metrics.availableCount} pronta(s) para repasse`} />
                <StatCard tone="teal" label="Paga" value={formatMoney(metrics.paidCommission)} hint={`${metrics.paidCount} repasse(s)`} />
                <StatCard tone="slate" label="Bloqueada ou estornada" value={formatMoney(metrics.blockedCommission)} hint={`${metrics.blockedCount} ocorrência(s)`} />
              </div>
              {commissionsForCompany.length > 0 ? (
                <div className="grid gap-3">
                  {commissionsForCompany.map((commission) => (
                    <CommissionRow key={commission.id} commission={commission} product={catalog.products.find((item) => item.id === commission.platformProductId) ?? null} />
                  ))}
                </div>
              ) : <p className={"rounded-2xl border border-dashed border-slate-300 px-6 py-10 text-center text-sm text-slate-500"}>Nenhuma comissão registrada ainda.</p>}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

function MarketplaceProductCard({
  product,
  imported,
  loading,
  disabled,
  onImport,
  onCopy,
}: {
  product: PlatformProduct;
  imported: boolean;
  loading: boolean;
  disabled: boolean;
  onImport: () => void;
  onCopy: () => void;
}) {
  const cover = product.media.find((media) => media.kind === "image");

  return (
    <div className="grid grid-cols-[76px_minmax(0,1fr)] gap-3 rounded-xl border p-2.5 md:grid-cols-[104px_minmax(0,1fr)] md:p-3" style={{ background: "var(--ch-surface-2)", borderColor: product.marketplaceStatus === "featured" ? "rgba(251,191,36,0.42)" : "var(--ch-border)" }}>
      <div className="relative grid h-[76px] w-[76px] place-items-center overflow-hidden rounded-xl border md:aspect-square md:h-auto md:w-auto" style={{ borderColor: "var(--ch-border)", background: "var(--ch-panel)" }}>
        {cover ? <Image alt={product.name} className="object-cover" fill sizes="(max-width: 767px) 76px, 104px" src={cover.storageUrl} unoptimized /> : <PackagePlus className="h-8 w-8 text-slate-600 md:h-9 md:w-9" />}
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-base font-semibold text-slate-900">{product.name}</p>
            <p className="mt-1 flex flex-wrap gap-2 text-sm text-slate-500">
              {product.category ? <span>{product.category}</span> : null}
              {product.offer.salePrice ? <span>Oferta {product.offer.salePrice}</span> : product.price ? <span>{product.price}</span> : null}
              <span>{formatSalesCatalogFulfillmentMode(product.fulfillment.mode)}</span>
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
            {product.highlightLabel ? <NeonBadge tone="amber">{product.highlightLabel}</NeonBadge> : null}
            {product.marketplaceStatus === "featured" ? <NeonBadge tone="amber">destaque</NeonBadge> : null}
            {imported ? <StatusBadge status="online" label="importado" /> : null}
          </div>
        </div>

        <p className="mt-2 line-clamp-2 text-sm leading-5 text-slate-500">{product.shortDescription || product.commercialDescription}</p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <MiniTag icon={ShoppingBag}>{formatSalesChannel(product.salesChannelType)}</MiniTag>
          <MiniTag icon={BadgePercent}>{product.commissionPercentage}% comissão</MiniTag>
          <MiniTag icon={CheckCircle2}>repasse D+{product.commissionReleaseDays}</MiniTag>
          <MiniTag className="hidden sm:inline-flex" icon={Tags}>{product.skus.length || 1} SKU</MiniTag>
          {product.shipping.weightGrams ? <MiniTag className="hidden sm:inline-flex" icon={Truck}>{formatSalesCatalogWeight(product.shipping.weightGrams)}</MiniTag> : null}
          {product.media.length > 0 ? <MiniTag className="hidden sm:inline-flex" icon={Upload}>{product.media.length} arq.</MiniTag> : null}
        </div>

        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_72px] gap-2 sm:flex sm:flex-wrap">
          <button
            type="button"
            disabled={loading || disabled}
            onClick={onImport}
            className="inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-700 transition hover:bg-cyan-400/10 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            style={{ borderColor: "var(--ch-border)" }}
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PackagePlus className="h-3.5 w-3.5" />}
            {imported ? "Atualizar importação" : "Importar"}
          </button>
          <button type="button" onClick={onCopy} className="inline-flex min-h-9 w-full items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold text-slate-600 transition hover:bg-cyan-400/10 hover:text-cyan-100 sm:w-auto" style={{ borderColor: "var(--ch-border)" }}>
            <Copy className="h-3.5 w-3.5" />
            Tag
          </button>
        </div>
      </div>
    </div>
  );
}

function CommissionRow({ commission, product }: { commission: PlatformProductCommission; product: PlatformProduct | null }) {
  const title = readString(commission.metadata.product_name) ?? product?.name ?? "Produto ConnectyHub";
  const payoutReference = readString(commission.metadata.payout_reference)
    ?? readString(readMetadataRecord(commission.metadata.last_status_update).payout_reference);

  return (
    <div className="rounded-xl border p-3" style={{ borderColor: "var(--ch-border)", background: "var(--ch-surface-2)" }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
          <p className="mt-1 text-sm text-slate-500">
            Venda {formatMoney(commission.saleAmount)} - libera {formatDate(commission.releaseAt)}
          </p>
        </div>
        <NeonBadge tone={commissionStatusTone(commission.status)}>{formatCommissionStatus(commission.status)}</NeonBadge>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <MiniTag icon={BadgePercent}>{formatMoney(commission.commissionAmount)}</MiniTag>
        <MiniTag icon={CheckCircle2}>{commission.commissionPercentage}%</MiniTag>
        {commission.paidAt ? <MiniTag icon={CheckCircle2}>pago {formatDate(commission.paidAt)}</MiniTag> : null}
        {payoutReference ? <MiniTag icon={Tags}>{payoutReference}</MiniTag> : null}
      </div>
    </div>
  );
}



function MiniTag({ icon: Icon, children, className }: { icon: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1 rounded-lg border px-2 py-1 text-sm text-slate-500", className)} style={{ borderColor: "var(--ch-border)" }}>
      <Icon className="h-3 w-3 shrink-0" />
      <span className="truncate">{children}</span>
    </span>
  );
}

function copyText(value: string) {
  void navigator.clipboard.writeText(value);
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}


function formatDate(value: string | null) {
  if (!value) return "sem data";
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return "sem data";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" }).format(new Date(time));
}

function formatCommissionStatus(status: PlatformProductCommissionStatus) {
  const labels: Record<PlatformProductCommissionStatus, string> = {
    pending: "pendente",
    available: "liberada",
    paid: "paga",
    cancelled: "cancelada",
    blocked: "bloqueada",
    refunded: "estornada",
  };

  return labels[status];
}

function formatSalesChannel(value: PlatformProduct["salesChannelType"]) {
  if (value === "affiliate") return "afiliado";
  if (value === "marketplace") return "marketplace";
  return "revenda";
}

function commissionStatusTone(status: PlatformProductCommissionStatus): "cyan" | "green" | "amber" | "rose" | "zinc" {
  if (status === "available") return "green";
  if (status === "paid") return "cyan";
  if (status === "pending") return "amber";
  if (status === "cancelled" || status === "refunded") return "rose";
  return "zinc";
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readMetadataRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
