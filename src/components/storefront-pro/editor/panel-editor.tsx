"use client";

import { useRef } from "react";
import type { StorefrontProConfig, StorefrontProProduct } from "@/lib/storefront-pro/types";
import { StorefrontEditor, type SaveResult } from "./storefront-editor";

// Editor no painel do cliente: grava a configuração da empresa pela API e
// ativa (ou desativa) o novo visual na loja pública.

export function PanelStorefrontEditor({
  initialConfig,
  defaultConfig,
  initialRevision,
  initialPublished,
  products,
  storeUrl,
}: {
  initialConfig: StorefrontProConfig;
  defaultConfig: StorefrontProConfig;
  initialRevision: string | null;
  initialPublished: boolean;
  products: StorefrontProProduct[];
  storeUrl: string | null;
}) {
  const revision = useRef(initialRevision);

  const put = async (config: StorefrontProConfig, published?: boolean): Promise<SaveResult> => {
    const response = await fetch("/api/dashboard/storefront-pro", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config, revision: revision.current, ...(published === undefined ? {} : { published }) }),
    });
    const data = (await response.json().catch(() => null)) as { revision?: string; error?: string } | null;
    if (!response.ok || !data?.revision) return { ok: false, error: data?.error ?? "Não foi possível salvar. Tente de novo." };
    revision.current = data.revision;
    return { ok: true, savedAt: data.revision };
  };

  return (
    <StorefrontEditor
      initialConfig={initialConfig}
      defaultConfig={defaultConfig}
      products={products}
      previewSrc="/editor-loja/preview?fonte=empresa"
      backHref="/dashboard/links"
      backLabel="Voltar ao painel"
      notice={products.length === 0 ? <>Nenhum produto à venda no catálogo ainda. Cadastre produtos em <strong>Catálogo de Vendas</strong> para vê-los na prévia.</> : null}
      publish={{ published: initialPublished, storeUrl, onSave: (config, published) => put(config, published) }}
      onSave={(config) => put(config)}
    />
  );
}
