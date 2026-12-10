"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { normalizeStorefrontProConfig } from "@/lib/storefront-pro/normalize";
import type { StorefrontProConfig, StorefrontProProduct } from "@/lib/storefront-pro/types";
import { StorefrontPro } from "../storefront-pro";

// Lado de dentro do iframe do editor: recebe a configuração por postMessage
// (mesma origem) e avisa o editor quando o usuário clica em "Editar".

export type EditorToPreviewMessage =
  | { type: "sp-config"; config: StorefrontProConfig }
  | { type: "sp-nav"; href: string };

export type PreviewToEditorMessage = { type: "sp-ready" } | { type: "sp-edit"; target: string };

const emptyTracking = { leadId: null, leadName: null, leadPhone: null, leadEmail: null, conversationId: null, agentId: null, trackingLinkId: null };

export function StorefrontPreviewClient({ initialConfig, products, live = null }: { initialConfig: StorefrontProConfig; products: StorefrontProProduct[]; live?: { organizationId: string; storeSlug: string } | null }) {
  // Na prévia o carrinho não é salvo e o pedido não é enviado.
  const liveOptions = useMemo(() => (live ? { ...live, preview: true, tracking: { organizationId: live.organizationId, ...emptyTracking } } : null), [live]);
  const [config, setConfig] = useState(initialConfig);
  const [navRequest, setNavRequest] = useState<{ href: string; key: number } | null>(null);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const data = event.data as EditorToPreviewMessage | null;
      if (!data || typeof data !== "object") return;
      if (data.type === "sp-config") setConfig(normalizeStorefrontProConfig(data.config, initialConfig));
      if (data.type === "sp-nav" && typeof data.href === "string") setNavRequest({ href: data.href, key: Date.now() });
    };
    window.addEventListener("message", onMessage);
    window.parent?.postMessage({ type: "sp-ready" } satisfies PreviewToEditorMessage, window.location.origin);
    return () => window.removeEventListener("message", onMessage);
  }, [initialConfig]);

  // Só no navegador dá para saber se está dentro do editor (evita diferença na hidratação).
  const inEditor = useSyncExternalStore(noopSubscribe, () => window.parent !== window, () => false);

  return (
    <StorefrontPro
      config={config}
      products={products}
      navRequest={navRequest}
      live={liveOptions}
      onEdit={inEditor ? (target) => window.parent.postMessage({ type: "sp-edit", target } satisfies PreviewToEditorMessage, window.location.origin) : null}
    />
  );
}

const noopSubscribe = () => () => {};
