"use client";

import { ArrowRight, ArrowUpRight, Check, Copy, ExternalLink, LayoutTemplate, Loader2, MessageCircle, PencilLine, Power, ShoppingCart, Smartphone, Store, Truck, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ClientCompany } from "@/lib/client-os/companies";
import { PageHeader } from "./panel-primitives";
import { StoreDeliveryWizard, summarizeStoreDelivery, type StoreDeliveryInfo } from "./store-delivery-wizard";

const EDITOR_HREF = "/dashboard/loja-editor";
const PREVIEW_SRC = "/editor-loja/preview?fonte=empresa";

/** Página Loja do painel: liga a loja e leva ao editor ao vivo. Toda a aparência fica no editor. */
export function ClientStoreCenter({ company: initialCompany, initialEnabled, loadFailed, storePath, contractAvailable, delivery }: {
  company: ClientCompany;
  delivery: StoreDeliveryInfo;
  initialEnabled: boolean;
  loadFailed: boolean;
  storePath: string | null;
  contractAvailable: boolean;
}) {
  const [company, setCompany] = useState(initialCompany);
  const [enabled, setEnabled] = useState(initialEnabled);
  const [saving, setSaving] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [wizard, setWizard] = useState<null | "activate" | "edit">(null);

  async function setStore(next: boolean): Promise<boolean> {
    setSaving(true);
    setNotice(null);
    try {
      const response = await fetch("/api/dashboard/storefront-pro", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: next }) });
      const data = (await response.json().catch(() => null)) as { storeEnabled?: boolean; error?: string } | null;
      if (!response.ok || typeof data?.storeEnabled !== "boolean") throw new Error(data?.error ?? "Não foi possível alterar a loja.");
      setEnabled(data.storeEnabled);
      setConfirmOff(false);
      setNotice({ tone: "ok", text: data.storeEnabled ? "Loja ativada. Ela já está aberta para os compradores." : "Loja desativada. Os links de produtos enviados pelo WhatsApp continuam funcionando." });
      return true;
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Não foi possível alterar a loja." });
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    if (!storePath) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${storePath}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice({ tone: "error", text: "Não foi possível copiar. Abra a loja e copie o endereço do navegador." });
    }
  }

  async function uploadLogo(file: File | null) {
    if (!file || uploading) return;
    setUploading(true);
    setNotice(null);
    try {
      const form = new FormData();
      form.set("companyId", company.id);
      form.set("logo", file);
      const response = await fetch("/api/dashboard/companies/logo", { method: "POST", body: form });
      const data = (await response.json().catch(() => null)) as { company?: ClientCompany; error?: string } | null;
      if (!response.ok || !data?.company) throw new Error(data?.error ?? "Não foi possível salvar o logotipo.");
      setCompany(data.company);
      setNotice({ tone: "ok", text: "Logotipo atualizado." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Não foi possível salvar o logotipo." });
    } finally {
      setUploading(false);
    }
  }

  const noticeBox = notice ? (
    <p role={notice.tone === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ${notice.tone === "error" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>{notice.text}</p>
  ) : null;
  const fullUrl = storePath ? `connectyhub.com.br${storePath}` : null;

  return (
    <div className="@container mx-auto w-full min-w-0 max-w-6xl space-y-5 p-4 sm:p-6">
      <PageHeader eyebrow="Vendas" title="Loja" description="Sua loja online com os produtos do catálogo, carrinho e checkout." />

      {loadFailed ? (
        <section className="rounded-2xl border border-red-200 bg-white p-8 text-center text-sm text-red-700" role="alert">Não foi possível carregar a situação da loja. Recarregue a página.</section>
      ) : !enabled ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="grid items-center gap-8 p-6 sm:p-10 @4xl:grid-cols-[1.1fr_1fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600"><span className="size-2 rounded-full bg-slate-400" />Loja desligada</span>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">Ative a loja da {company.name}</h2>
              <p className="mt-3 max-w-lg text-[15px] leading-7 text-slate-600">Uma loja completa com os produtos do seu catálogo, pronta para vender. Depois de ativar, você personaliza tudo ao vivo.</p>
              <ul className="mt-6 space-y-3 text-sm text-slate-700">
                {[
                  [LayoutTemplate, "Banners, menus, cores e páginas editados ao vivo"],
                  [ShoppingCart, "Carrinho e checkout ligados aos seus pedidos"],
                  [MessageCircle, "Seu agente atende os clientes dentro da loja"],
                  [Smartphone, "Pronta para celular, tablet e computador"],
                ].map(([Icon, text]) => {
                  const I = Icon as typeof Store;
                  return <li key={text as string} className="flex items-center gap-3"><span className="grid size-8 place-items-center rounded-lg bg-emerald-50 text-emerald-700"><I className="size-4" /></span>{text as string}</li>;
                })}
              </ul>
              <button type="button" className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-emerald-700 px-6 text-[15px] font-semibold text-white shadow-lg shadow-emerald-700/20 transition hover:bg-emerald-600 disabled:opacity-50" disabled={saving} onClick={() => setWizard("activate")}>
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Power className="size-4" />}{saving ? "Ativando…" : "Ativar loja"}
              </button>
              {noticeBox && <div className="mt-4">{noticeBox}</div>}
            </div>
            <StorePreview className="hidden @4xl:block" url={fullUrl} dimmed />
          </div>
        </section>
      ) : (
        <>
          {!contractAvailable && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">A loja está ativada, mas fica fora do ar enquanto o plano da empresa estiver pendente. Regularize em Minha Conta.</p>
          )}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <header className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
              <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {company.brandLogoUrl ? <img src={company.brandLogoUrl} alt={company.brandLogoAlt ?? company.name} className="size-full object-contain p-1" /> : <Store className="size-6 text-emerald-600" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-semibold text-slate-900">{company.name}</h2>
                  {contractAvailable ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700"><span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-emerald-500" /></span>No ar</span>
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">Indisponível</span>
                  )}
                </div>
                {storePath ? (
                  <a href={storePath} target="_blank" rel="noreferrer" className="mt-0.5 block truncate text-sm text-slate-500 hover:text-blue-700">{fullUrl}</a>
                ) : (
                  <p className="mt-0.5 text-sm text-slate-500">O link aparece quando a empresa tiver o catálogo configurado.</p>
                )}
              </div>
              {storePath && (
                <button type="button" onClick={copyLink} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
                  {copied ? <Check className="size-4 text-emerald-600" /> : <Copy className="size-4" />}{copied ? "Link copiado" : "Copiar link"}
                </button>
              )}
            </header>

            <div className="grid gap-6 p-5 sm:p-6 @4xl:grid-cols-[1.35fr_1fr]">
              <Link href={EDITOR_HREF} className="group relative block min-w-0 rounded-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30" aria-label="Editar loja">
                <StorePreview url={fullUrl} />
                <span className="pointer-events-none absolute inset-0 grid place-items-center rounded-2xl bg-slate-900/0 opacity-0 transition group-hover:bg-slate-900/35 group-hover:opacity-100">
                  <span className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-xl"><PencilLine className="size-4" />Editar loja</span>
                </span>
              </Link>

              <div className="flex min-w-0 flex-col gap-3">
                <Link href={EDITOR_HREF} className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-5 text-white shadow-lg shadow-blue-700/20 transition hover:-translate-y-0.5 hover:shadow-xl">
                  <span className="absolute -right-8 -top-10 size-32 rounded-full bg-white/10" />
                  <span className="relative flex items-start gap-4">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15 ring-1 ring-white/20"><PencilLine className="size-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold">Editar loja</span>
                      <span className="mt-1 block text-sm leading-5 text-blue-100">Banners, menus, cores, páginas, rodapé e atendimento, com prévia ao vivo.</span>
                    </span>
                    <ArrowRight className="mt-1 size-5 shrink-0 transition group-hover:translate-x-1" />
                  </span>
                </Link>

                {storePath ? (
                  <a href={storePath} target="_blank" rel="noreferrer" className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-lg">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100"><ExternalLink className="size-5" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-slate-900">Ver loja ao vivo</span>
                      <span className="mt-1 block text-sm leading-5 text-slate-500">Abra a loja como seus clientes veem, em uma nova aba.</span>
                    </span>
                    <ArrowUpRight className="mt-1 size-5 shrink-0 text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-emerald-600" />
                  </a>
                ) : null}

                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                  <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {company.brandLogoUrl ? <img src={company.brandLogoUrl} alt="" className="size-full object-contain p-1" /> : <Store className="size-5 text-slate-400" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900">Logotipo</span>
                    <span className="block text-xs text-slate-500">Aparece na loja, no checkout e nas confirmações.</span>
                  </span>
                  <label className={`inline-flex min-h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 ${uploading ? "pointer-events-none opacity-60" : ""}`}>
                    {uploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                    {company.brandLogoUrl ? "Trocar" : "Enviar"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(event) => { const file = event.currentTarget.files?.[0] ?? null; event.currentTarget.value = ""; void uploadLogo(file); }} />
                  </label>
                </div>
                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600"><Truck className="size-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900">Entrega</span>
                    <span className="block truncate text-xs text-slate-500">{summarizeStoreDelivery(delivery)}</span>
                  </span>
                  <button type="button" onClick={() => setWizard("edit")} className="inline-flex min-h-9 shrink-0 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">{delivery.configured ? "Alterar" : "Configurar"}</button>
                </div>
                {noticeBox}
              </div>
            </div>

            <footer className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-slate-500">Produtos, preços, frete e pagamentos ficam em <Link href="/dashboard/links" className="font-medium text-slate-700 underline-offset-2 hover:underline">Catálogo e pedidos</Link>.</p>
              {confirmOff ? (
                <span className="inline-flex flex-wrap items-center gap-2 text-red-800">
                  Tirar a loja do ar?
                  <button type="button" className="rounded-lg bg-red-600 px-3 py-1.5 font-semibold text-white disabled:opacity-50" disabled={saving} onClick={() => setStore(false)}>{saving ? "Desativando…" : "Sim, desativar"}</button>
                  <button type="button" className="rounded-lg px-2 py-1.5 font-semibold text-slate-600 hover:bg-slate-100" onClick={() => setConfirmOff(false)}>Cancelar</button>
                </span>
              ) : (
                <button type="button" className="inline-flex items-center gap-1.5 self-start rounded-lg px-2 py-1.5 font-medium text-slate-500 transition hover:bg-red-50 hover:text-red-700 sm:self-auto" onClick={() => setConfirmOff(true)}><Power className="size-4" />Desativar loja</button>
              )}
            </footer>
          </section>
        </>
      )}
      {wizard ? (
        <StoreDeliveryWizard
          info={delivery}
          companyId={company.id}
          activating={wizard === "activate"}
          onClose={() => setWizard(null)}
          onSaved={async () => {
            // A entrega já foi gravada; se ligar a loja falhar, o aviso fica na tela.
            if (wizard === "activate" && !(await setStore(true))) { setWizard(null); return; }
            window.location.reload();
          }}
        />
      ) : null}
    </div>
  );
}

/** Miniatura da loja (layout salvo) dentro de uma moldura de navegador. Só leitura: não registra visitas nem pedidos. */
function StorePreview({ url, dimmed = false, className = "" }: { url: string | null; dimmed?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / 1280);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div className={`overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.35)] ${className}`}>
      <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
        <span className="flex gap-1.5"><span className="size-2.5 rounded-full bg-rose-300" /><span className="size-2.5 rounded-full bg-amber-300" /><span className="size-2.5 rounded-full bg-emerald-300" /></span>
        <span className="min-w-0 flex-1 truncate rounded-md bg-slate-100 px-2.5 py-1 text-[11px] text-slate-500">{url ?? "sua-loja"}</span>
      </div>
      <div ref={box} className={`relative aspect-[16/10] w-full overflow-hidden bg-white ${dimmed ? "opacity-60 grayscale" : ""}`}>
        {scale > 0 && (
          <iframe
            src={PREVIEW_SRC}
            title="Miniatura da loja"
            loading="lazy"
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 origin-top-left border-0"
            style={{ width: 1280, height: 800, transform: `scale(${scale})` }}
          />
        )}
      </div>
    </div>
  );
}
