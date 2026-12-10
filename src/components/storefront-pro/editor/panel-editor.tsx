"use client";

import { useRef } from "react";
import type { StorefrontProConfig, StorefrontProProduct } from "@/lib/storefront-pro/types";
import type { StoreAgentOption } from "./panels";
import { StorefrontEditor, type SaveResult } from "./storefront-editor";

// Editor no painel do cliente: grava a configuração da empresa pela API e
// ativa (ou desativa) o novo visual na loja pública.

async function uploadImage(file: File) {
  const form = new FormData();
  form.set("file", file);
  const response = await fetch("/api/dashboard/storefront-pro/upload", { method: "POST", body: form });
  const data = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (!response.ok || !data?.url) throw new Error(data?.error ?? "Não foi possível enviar a imagem.");
  return data.url;
}

export function PanelStorefrontEditor({
  initialConfig,
  defaultConfig,
  initialRevision,
  initialPublished,
  products,
  storeUrl,
  agents,
}: {
  initialConfig: StorefrontProConfig;
  defaultConfig: StorefrontProConfig;
  initialRevision: string | null;
  initialPublished: boolean;
  products: StorefrontProProduct[];
  storeUrl: string | null;
  agents: StoreAgentOption[];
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
      backHref="/dashboard/loja"
      backLabel="Voltar à Loja"
      notice={products.length === 0 ? <>Nenhum produto à venda no catálogo ainda. Cadastre produtos em <strong>Catálogo de Vendas</strong> para vê-los na prévia.</> : null}
      publish={{ published: initialPublished, storeUrl, onSave: (config, published) => put(config, published) }}
      onSave={(config) => put(config)}
      agents={agents}
      uploadImage={uploadImage}
    />
  );
}
