"use client";

import { Copy, ExternalLink, Loader2, PencilLine, Store, Upload } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { ClientCompany } from "@/lib/client-os/companies";
import { NeonBadge, PageHeader, Panel } from "./panel-primitives";

const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50";

/** Página Loja do painel: liga a loja e leva ao editor ao vivo. Toda a aparência fica no editor. */
export function ClientStoreCenter({ company: initialCompany, initialEnabled, loadFailed, storePath, contractAvailable }: {
  company: ClientCompany;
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
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function setStore(next: boolean) {
    setSaving(true);
    setNotice(null);
    try {
      const response = await fetch("/api/dashboard/storefront-pro", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled: next }) });
      const data = (await response.json().catch(() => null)) as { storeEnabled?: boolean; error?: string } | null;
      if (!response.ok || typeof data?.storeEnabled !== "boolean") throw new Error(data?.error ?? "Não foi possível alterar a loja.");
      setEnabled(data.storeEnabled);
      setConfirmOff(false);
      setNotice({ tone: "ok", text: data.storeEnabled ? "Loja ativada. Ela já está aberta para os compradores." : "Loja desativada. Os links de produtos enviados pelo WhatsApp continuam funcionando." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Não foi possível alterar a loja." });
    } finally {
      setSaving(false);
    }
  }

  async function copyLink() {
    if (!storePath) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${storePath}`);
      setNotice({ tone: "ok", text: "Link da loja copiado." });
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
    <p role={notice.tone === "error" ? "alert" : "status"} className={`mt-4 rounded-xl px-4 py-3 text-sm ${notice.tone === "error" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>{notice.text}</p>
  ) : null;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <PageHeader eyebrow="Workspace / loja" title="Loja" description="Sua loja online com os produtos do catálogo, carrinho e checkout." actions={<span className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700">{company.name}</span>} />

      {loadFailed ? (
        <Panel title="Loja" tone="green">
          <p role="alert" className="py-8 text-center text-sm text-red-700">Não foi possível carregar a situação da loja. Recarregue a página.</p>
        </Panel>
      ) : !enabled ? (
        <Panel title="Loja" tone="green">
          <div className="mx-auto max-w-xl py-10 text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-700"><Store className="size-7" /></span>
            <h2 className="mt-4 text-xl font-semibold text-slate-800">Ative a loja da sua empresa</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">A loja mostra os produtos do seu catálogo com carrinho e checkout. Depois de ativar, você edita tudo ao vivo: banners, menus, cores, páginas e rodapé.</p>
            <button type="button" className="mt-6 rounded-xl bg-emerald-700 px-6 py-3 font-semibold text-white disabled:opacity-50" disabled={saving} onClick={() => setStore(true)}>{saving ? "Ativando…" : "Ativar loja"}</button>
            {noticeBox}
          </div>
        </Panel>
      ) : (
        <Panel title="Sua loja" tone="green" action={<NeonBadge tone={contractAvailable ? "green" : "amber"}>{contractAvailable ? "Ativa" : "Indisponível"}</NeonBadge>}>
          <div className="space-y-5">
            {!contractAvailable && (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">A loja está ativada, mas fica fora do ar enquanto o plano da empresa estiver pendente. Regularize em Minha Conta.</p>
            )}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {company.brandLogoUrl ? <img src={company.brandLogoUrl} alt={company.brandLogoAlt ?? company.name} className="size-full object-contain p-1.5" /> : <Store className="size-7 text-emerald-600" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-base font-semibold text-slate-800">{company.name}</p>
                {storePath ? <a href={storePath} target="_blank" rel="noreferrer" className="mt-1 block truncate text-sm text-blue-700 hover:underline">{storePath}</a> : <p className="mt-1 text-sm text-slate-500">O link aparece quando a empresa tiver o catálogo configurado.</p>}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Link href="/dashboard/loja-editor" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-semibold text-white transition hover:bg-blue-600"><PencilLine className="size-4" />Editar loja</Link>
              {storePath ? (
                <a href={storePath} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-sm font-semibold text-white transition hover:bg-emerald-600"><ExternalLink className="size-4" />Abrir loja ao vivo</a>
              ) : (
                <span className="inline-flex min-h-12 items-center justify-center rounded-xl bg-slate-100 px-5 text-sm font-semibold text-slate-500">Loja sem link ainda</span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {storePath && <button type="button" className={secondary} onClick={copyLink}><Copy className="size-4" />Copiar link</button>}
              <label className={`${secondary} cursor-pointer ${uploading ? "pointer-events-none opacity-60" : ""}`}>
                {uploading ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                {company.brandLogoUrl ? "Trocar logotipo" : "Enviar logotipo"}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(event) => { const file = event.currentTarget.files?.[0] ?? null; event.currentTarget.value = ""; void uploadLogo(file); }} />
              </label>
              {confirmOff ? (
                <span className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-sm text-red-800">
                  Tirar a loja do ar?
                  <button type="button" className="rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white disabled:opacity-50" disabled={saving} onClick={() => setStore(false)}>{saving ? "Desativando…" : "Sim, desativar"}</button>
                  <button type="button" className="rounded-lg px-2 py-1.5 font-semibold" onClick={() => setConfirmOff(false)}>Cancelar</button>
                </span>
              ) : (
                <button type="button" className={`${secondary} sm:ml-auto`} onClick={() => setConfirmOff(true)}>Desativar loja</button>
              )}
            </div>
            <p className="text-xs leading-5 text-slate-500">Produtos, preços, frete e pagamentos continuam em Catálogo e pedidos. Banners, menus, cores, páginas e rodapé ficam no editor.</p>
            {noticeBox}
          </div>
        </Panel>
      )}
    </div>
  );
}
