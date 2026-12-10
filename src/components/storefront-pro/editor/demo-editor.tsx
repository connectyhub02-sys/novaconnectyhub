"use client";

import { useMemo, useSyncExternalStore } from "react";
import { normalizeStorefrontProConfig } from "@/lib/storefront-pro/normalize";
import type { StorefrontProConfig, StorefrontProProduct } from "@/lib/storefront-pro/types";
import { StorefrontPro } from "../storefront-pro";
import { StorefrontEditor } from "./storefront-editor";

// Demonstração local: o editor grava no próprio navegador (localStorage),
// sem banco e sem login. Só existe em desenvolvimento.

const KEY = "storefront-pro-demo-config";
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};
const read = () => window.localStorage.getItem(KEY);

function useStoredConfig(fallback: StorefrontProConfig) {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return useMemo(() => {
    if (!raw) return fallback;
    try {
      return normalizeStorefrontProConfig(JSON.parse(raw), fallback);
    } catch {
      return fallback;
    }
  }, [raw, fallback]);
}

export function DemoStorefront({ config, products }: { config: StorefrontProConfig; products: StorefrontProProduct[] }) {
  const stored = useStoredConfig(config);
  return <StorefrontPro config={stored} products={products} editorHref="/demo/loja-pro/editor" />;
}

export function DemoEditor({ config, products }: { config: StorefrontProConfig; products: StorefrontProProduct[] }) {
  const stored = useStoredConfig(config);
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  if (!hydrated) return null;
  return (
    <StorefrontEditor
      initialConfig={stored}
      defaultConfig={config}
      products={products}
      previewSrc="/editor-loja/preview"
      backHref="/demo/loja-pro"
      backLabel="Ver a loja"
      notice={<>Demonstração local: as alterações ficam salvas só neste navegador. No painel, o mesmo editor grava na conta da empresa.</>}
      onSave={async (next) => {
        window.localStorage.setItem(KEY, JSON.stringify(next));
        listeners.forEach((fn) => fn());
        return { ok: true };
      }}
    />
  );
}
