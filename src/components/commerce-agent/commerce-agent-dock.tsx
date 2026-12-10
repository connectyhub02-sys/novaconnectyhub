"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { ChevronDown, ExternalLink, Loader2, Send, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { canRunWebActions, matchesWebActionPermit, readWebAction, type WebAction } from "@/lib/commerce-agent/web-actions";
import { executeWebAction } from "@/lib/commerce-agent/web-actions-client";
import { publishCommerceAgentEvent } from "@/lib/commerce-agent/client-events";
import { getTrackingSnapshot, isTrackingDisabled } from "@/lib/tracking/client";
import {
  buildPublicTrackingApiBody,
  publicTrackingContextUpdatedEventName,
  readPublicTrackingContext,
} from "@/lib/tracking/public-context";
import { cn } from "@/lib/utils";
import { getCommerceAgentTrackingSignature } from "@/lib/commerce-agent/tracking-context";

type CommerceAgentMessage = {
  id: string;
  role: "lead" | "assistant" | "system";
  content: string;
};

type CommerceAgentSession = {
  enabled: boolean;
  commerceSessionId: string | null;
  mode: "observer" | "assistant" | "active_seller";
  surface: "store" | "product" | "cart" | "checkout" | "unknown";
  checkoutQuietMode: boolean;
  dockLabel: string;
  agentId: string | null;
  agentName: string;
  agentAvatarUrl: string | null;
  agentAvatarAlt: string | null;
  leadName: string | null;
  currentProductId: string | null;
  currentProductTitle: string | null;
  recentProductViewCount: number;
  welcomeMessage: string | null;
  whisperMessage: string | null;
  contextualIntentMessage: string | null;
  contextualAssistantOpener: string | null;
  whatsappHref: string | null;
  quickActions: Array<{
    id: string;
    label: string;
    message: string;
  }>;
  messages: CommerceAgentMessage[];
};

type CommerceAgentMessageResponse = {
  action?: unknown;
  message?: CommerceAgentMessage;
  commerceSessionId?: string | null;
  error?: string;
};

const whatsappConversationBackgroundUrl = "https://pub-eaf679ed02634f958b68991d910a997b.r2.dev/8c98994518b575bfd8c949e91d20548b.jpg";
const assistantBubbleDelayMs = 520;

export function CommerceAgentDock() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = useMemo(() => searchParams?.toString() ?? "", [searchParams]);
  const [session, setSession] = useState<CommerceAgentSession | null>(null);
  const [messages, setMessages] = useState<CommerceAgentMessage[]>([]);
  const [open, setOpen] = useState(false);
  const [paymentFocused, setPaymentFocused] = useState(false);
  const [whisperVisible, setWhisperVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState("");
  const [trackingContextProbe, setTrackingContextProbe] = useState({ pageKey: "", attempts: 0 });
  const [trackingContextSignature, setTrackingContextSignature] = useState("");
  const lastSessionKey = useRef<string | null>(null);
  const lastWhisperKey = useRef<string | null>(null);
  const lastShownWhisperKey = useRef<string | null>(null);
  const lastContextualOpenerKey = useRef<string | null>(null);
  const assistantBubbleTimersRef = useRef<number[]>([]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [pendingAction, setPendingAction] = useState<{ action: WebAction; body: Record<string, unknown>; key: string } | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const actionBusy = useRef(false);

  // Avisa a loja que o assistente está na tela, para ela esconder o próprio botão de WhatsApp.
  useEffect(() => {
    const root = document.documentElement;
    if (session) root.dataset.commerceAgent = "on";
    else delete root.dataset.commerceAgent;
    return () => { delete root.dataset.commerceAgent; };
  }, [session]);
  const contextKey = `${pathname}?${search}:${trackingContextSignature}:${session?.agentId}:${session?.commerceSessionId}`;
  const currentContextKey = useRef(contextKey);
  useEffect(() => { currentContextKey.current = contextKey; }, [contextKey]);
  const openRef = useRef(open);
  useEffect(() => { openRef.current = open; }, [open]);

  useEffect(() => {
    function syncPublicTrackingSignature() {
      setTrackingContextSignature(getCommerceAgentTrackingSignature(readPublicTrackingContext()));
    }

    syncPublicTrackingSignature();
    window.addEventListener(publicTrackingContextUpdatedEventName, syncPublicTrackingSignature);

    return () => {
      window.removeEventListener(publicTrackingContextUpdatedEventName, syncPublicTrackingSignature);
    };
  }, [pathname, search]);

  useEffect(() => {
    const focus = () => {
      const focused = Boolean(document.activeElement?.closest('[data-sensitive="payment"]'));
      setPaymentFocused(focused);
      if (focused) setWhisperVisible(false);
    };
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", focus);
    return () => { document.removeEventListener("focusin", focus); document.removeEventListener("focusout", focus); };
  }, []);

  useEffect(() => () => {
    for (const timer of assistantBubbleTimersRef.current) {
      window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    const surface = resolveCommerceSurface(pathname);
    const publicTracking = readPublicTrackingContext();
    const pageKey = `${pathname ?? ""}?${search}`;
    const probeAttempts = trackingContextProbe.pageKey === pageKey ? trackingContextProbe.attempts : 0;

    if (isTrackingDisabled() || !surface || document.querySelector('[data-commerce-unavailable="true"]')) {
      window.setTimeout(() => {
        setSession(null);
        setMessages([]);
        setOpen(false);
        setWhisperVisible(false);
      }, 0);
      return;
    }

    if (!publicTracking?.organization_id) {
      if (probeAttempts < 10) {
        const retryTimer = window.setTimeout(() => {
          setTrackingContextProbe({ pageKey, attempts: probeAttempts + 1 });
        }, 250);

        return () => window.clearTimeout(retryTimer);
      }

      window.setTimeout(() => {
        setSession(null);
        setMessages([]);
        setOpen(false);
        setWhisperVisible(false);
      }, 0);
      return;
    }

    const publicTrackingSignature = getCommerceAgentTrackingSignature(publicTracking);
    const sessionKey = `${surface}:${pathname ?? ""}?${search}:${publicTrackingSignature}`;
    if (lastSessionKey.current === sessionKey) {
      return;
    }

    lastSessionKey.current = sessionKey;
    setWhisperVisible(false);

    const controller = new AbortController();
    const snapshot = getTrackingSnapshot();
    let sessionRequestSettled = false;
    let retryTimer: number | undefined;
    const retrySession = () => {
      if (controller.signal.aborted || probeAttempts >= 3) return;
      lastSessionKey.current = null;
      retryTimer = window.setTimeout(() => setTrackingContextProbe({ pageKey, attempts: probeAttempts + 1 }), 1000 * (probeAttempts + 1));
    };

    fetch("/api/public/commerce-agent/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        ...buildPublicTrackingApiBody(publicTracking),
        visitor_cookie_id: snapshot.visitorId,
        session_cookie_id: snapshot.sessionId,
        surface,
        page_path: window.location.pathname,
        page_url: window.location.href,
        page_title: document.title,
        referrer: document.referrer,
      }),
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as CommerceAgentSession | null;
        if (!response.ok || !payload?.enabled) {
          setSession(null);
          setMessages([]);
          if (response.status >= 500 || (response.ok && !payload)) retrySession();
          return;
        }

        setSession(payload);
        const nextMessages = expandMessagesForChat(payload.messages.length > 0 ? payload.messages : createInitialMessages(payload));
        if (openRef.current && payload.contextualAssistantOpener) {
          const openerKey = [
            payload.commerceSessionId ?? payload.agentId ?? payload.agentName,
            payload.surface,
            payload.currentProductId ?? "",
            payload.contextualAssistantOpener,
          ].join(":");
          const openerParts = splitAssistantText(payload.contextualAssistantOpener);
          const alreadyVisible = openerParts.every((part) => nextMessages.some((m) => m.role === "assistant" && m.content === part));
          if (!alreadyVisible && lastContextualOpenerKey.current !== openerKey) {
            lastContextualOpenerKey.current = openerKey;
            setMessages([...nextMessages, ...splitAssistantMessageForChat({ id: createClientId("assistant"), role: "assistant", content: payload.contextualAssistantOpener })]);
            void fetch("/api/public/commerce-agent/action", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...buildPublicTrackingApiBody(publicTracking),
                product_id: payload.currentProductId ?? publicTracking?.product_id ?? null,
                catalog_item_id: payload.currentProductId ?? publicTracking?.catalog_item_id ?? null,
                visitor_cookie_id: snapshot.visitorId,
                session_cookie_id: snapshot.sessionId,
                commerce_session_id: payload.commerceSessionId,
                surface: payload.surface,
                action_type: "contextual_opener",
                status: "applied",
                page_path: window.location.pathname,
                page_url: window.location.href,
                request_payload: {
                  opener: payload.contextualAssistantOpener,
                  product_id: payload.currentProductId,
                  product_title: payload.currentProductTitle,
                },
              }),
            }).catch(() => null);
            return;
          }
        }
        setMessages(nextMessages);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSession(null);
          setMessages([]);
          retrySession();
        }
      })
      .finally(() => {
        sessionRequestSettled = true;
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      if (!sessionRequestSettled && lastSessionKey.current === sessionKey) {
        lastSessionKey.current = null;
      }

      controller.abort();
    };
  }, [pathname, search, trackingContextProbe, trackingContextSignature]);

  useEffect(() => {
    if (!session || open || session.mode === "observer" || !session.whisperMessage) {
      return;
    }

    const whisperKey = [
      session.commerceSessionId ?? session.agentId ?? session.agentName,
      session.surface,
      session.leadName ?? "",
      session.currentProductId ?? "",
      session.currentProductTitle ?? "",
      session.whisperMessage,
      pathname ?? "",
      search,
    ].join(":");

    if (lastWhisperKey.current === whisperKey) {
      return;
    }

    lastWhisperKey.current = whisperKey;

    const showTimer = window.setTimeout(() => {
      if (!document.activeElement?.closest('[data-sensitive="payment"]')) setWhisperVisible(true);
    }, session.surface === "checkout" ? 700 : 1_000);
    const hideTimer = window.setTimeout(() => setWhisperVisible(false), session.surface === "checkout" ? 7_200 : 9_500);

    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [open, pathname, search, session]);

  useEffect(() => {
    if (!whisperVisible || paymentFocused || loading || open || !session?.whisperMessage) return;
    const key = `${session.commerceSessionId}:${pathname}:${search}:${session.whisperMessage}`;
    if (lastShownWhisperKey.current === key) return;
    lastShownWhisperKey.current = key;
    publishCommerceAgentEvent("agent_whisper_shown", {
      commerce_session_id: session.commerceSessionId,
      agent_id: session.agentId,
      surface: session.surface,
      message: session.whisperMessage,
    });
  }, [whisperVisible, paymentFocused, loading, open, session, pathname, search]);

  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ block: "end" });
  }, [messages, open]);

  if (!session || paymentFocused) {
    return null;
  }

  const isCheckout = session.surface === "checkout";
  const dockText = session.leadName
    ? `${firstName(session.leadName)}, ${session.agentName} está com você`
    : session.dockLabel;

  function openDock() {
    const contextualAssistantOpener = !open ? session?.contextualAssistantOpener : null;
    const contextualOpenerKey = contextualAssistantOpener
      ? [
          session?.commerceSessionId ?? session?.agentId ?? session?.agentName,
          session?.surface ?? "",
          session?.currentProductId ?? "",
          contextualAssistantOpener,
        ].join(":")
      : null;

    setOpen(true);
    setWhisperVisible(false);
    publishCommerceAgentEvent("agent_dock_opened", {
      commerce_session_id: session?.commerceSessionId ?? null,
      surface: session?.surface ?? null,
      mode: session?.mode ?? null,
      product_id: session?.currentProductId ?? null,
      product_title: session?.currentProductTitle ?? null,
      contextual_intent: Boolean(contextualAssistantOpener),
    });

    const openerAlreadyVisible = contextualAssistantOpener
      ? splitAssistantText(contextualAssistantOpener).every((part) => (
          messages.some((message) => message.role === "assistant" && message.content === part)
        ))
      : false;

    if (contextualAssistantOpener && contextualOpenerKey && !openerAlreadyVisible && lastContextualOpenerKey.current !== contextualOpenerKey) {
      lastContextualOpenerKey.current = contextualOpenerKey;
      appendAssistantMessageWithCadence({
        id: createClientId("assistant"),
        role: "assistant",
        content: contextualAssistantOpener,
      });
      void recordContextualOpener(contextualAssistantOpener);
    }
  }

  function closeDock() {
    setOpen(false);
    publishCommerceAgentEvent("agent_dock_minimized", {
      commerce_session_id: session?.commerceSessionId ?? null,
      surface: session?.surface ?? null,
    });
  }

  async function submitMessage(event?: FormEvent<HTMLFormElement>, forcedMessage?: string) {
    event?.preventDefault();
    const content = (forcedMessage ?? input).trim();

    if (!content || sending || actionBusy.current || !session) {
      return;
    }

    const publicTracking = readPublicTrackingContext();
    const snapshot = getTrackingSnapshot();
    const leadMessage: CommerceAgentMessage = {
      id: createClientId("lead"),
      role: "lead",
      content,
    };

    setMessages((current) => [...current, leadMessage]);
    setInput("");
    setOpen(true);
    setSending(true);
    if (pendingAction?.key === contextKey) void postAssistedAction(pendingAction, { phase: "reject" }).catch(() => null);
    setPendingAction(null);
    setActionNotice(null);
    publishCommerceAgentEvent("agent_message_sent", {
      commerce_session_id: session.commerceSessionId,
      surface: session.surface,
    });

    const requestKey = contextKey;
    const requestBody = {
      ...buildPublicTrackingApiBody(publicTracking),
      product_id: session.currentProductId ?? publicTracking?.product_id ?? null,
      catalog_item_id: session.currentProductId ?? publicTracking?.catalog_item_id ?? null,
      visitor_cookie_id: snapshot.visitorId, session_cookie_id: snapshot.sessionId,
      commerce_session_id: session.commerceSessionId, surface: session.surface,
      message: content, page_path: window.location.pathname, page_url: window.location.href,
    };
    try {
      const response = await fetch("/api/public/commerce-agent/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      const payload = await response.json().catch(() => null) as CommerceAgentMessageResponse | null;

      if (!response.ok || !payload?.message) {
        throw new Error(payload?.error ?? "Nao foi possivel responder agora.");
      }
      if (currentContextKey.current !== requestKey) return;

      setSession((current) => current ? {
        ...current,
        commerceSessionId: payload.commerceSessionId ?? current.commerceSessionId,
      } : current);
      appendAssistantMessageWithCadence(payload.message);
      const action = readWebAction(payload.action);
      if (action && canRunWebActions(session.mode, session.surface)) {
        const pending = { action, body: { ...requestBody, commerce_session_id: payload.commerceSessionId ?? session.commerceSessionId }, key: requestKey };
        if (action.kind === "request_add_to_cart_confirmation") setPendingAction(pending);
        else if (action.kind !== "add_to_cart_after_confirmation") await runAssistedAction(pending, false);
      }
    } catch {
      appendAssistantMessageWithCadence({
        id: createClientId("assistant"),
        role: "assistant",
        content: "Nao consegui responder agora por aqui. Voce pode continuar no WhatsApp ou tentar de novo em instantes.",
      });
    } finally {
      setSending(false);
    }
  }

  async function postAssistedAction(pending: NonNullable<typeof pendingAction>, fields: Record<string, unknown>) {
    const response = await fetch("/api/public/commerce-agent/action", {
      method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
      body: JSON.stringify({ ...pending.body, web_action_id: pending.action.id, ...fields }),
    });
    const payload = await response.json().catch(() => null) as { action?: unknown; error?: string } | null;
    if (!response.ok) throw new Error(payload?.error ?? "Não foi possível registrar a ação.");
    return payload;
  }

  async function runAssistedAction(pending: NonNullable<typeof pendingAction>, confirmed: boolean) {
    const isCurrent = () => pending.key === currentContextKey.current
      && pending.body.page_path === window.location.pathname
      && getCommerceAgentTrackingSignature(readPublicTrackingContext()) === trackingContextSignature
      && !isTrackingDisabled();
    if (actionBusy.current || !isCurrent()) return;
    actionBusy.current = true;
    setPendingAction(null);
    let permitted = false;
    let applied = false;
    try {
      const payload = await postAssistedAction(pending, { phase: "execute", confirmation: confirmed ? {
        accepted: true, actionId: pending.action.id, productId: pending.action.productId, quantity: pending.action.quantity,
      } : undefined });
      permitted = true;
      if (!isCurrent()) throw new Error("A página mudou; peça a ação novamente.");
      const action = readWebAction(payload?.action);
      if (!action || !matchesWebActionPermit(pending.action, action, confirmed)) throw new Error("Ação não autorizada.");
      const query = new URLSearchParams();
      for (const key of ["organization_id", "lead_id", "conversation_id", "agent_id", "tracking_link_id", "tracking_token"]) {
        const value = pending.body[key];
        if (typeof value === "string" && value) query.set(key, value);
      }
      executeWebAction(action, { organizationId: String(pending.body.organization_id), query, navigate: path => router.push(path) });
      applied = true;
      await postAssistedAction(pending, { phase: "complete", outcome: "applied" });
      if (action.kind === "add_to_cart_after_confirmation") setActionNotice(`${action.quantity} unidade(s) de ${action.productTitle} adicionada(s) ao carrinho.`);
      else setOpen(false);
    } catch (error) {
      if (permitted && !applied) await postAssistedAction(pending, { phase: "complete", outcome: "failed" }).catch(() => null);
      setActionNotice(applied ? "A ação foi executada, mas não consegui confirmar o registro do resultado. Confira o carrinho antes de repetir."
        : error instanceof Error ? error.message : "Não consegui executar essa ação.");
    } finally {
      actionBusy.current = false;
    }
  }

  async function rejectAssistedAction(pending: NonNullable<typeof pendingAction>) {
    if (actionBusy.current) return;
    actionBusy.current = true;
    setPendingAction(null);
    try {
      await postAssistedAction(pending, { phase: "reject" });
      setActionNotice("Tudo bem, o item não foi adicionado.");
    } catch { setActionNotice("O item não foi adicionado. Não consegui registrar sua recusa agora."); }
    finally { actionBusy.current = false; }
  }

  function appendAssistantMessageWithCadence(message: CommerceAgentMessage | undefined) {
    if (!message) {
      return;
    }

    const parts = splitAssistantMessageForChat(message);

    if (parts.length <= 1) {
      setMessages((current) => [...current, ...parts]);
      return;
    }

    parts.forEach((part, index) => {
      if (index === 0) {
        setMessages((current) => [...current, part]);
        return;
      }

      const timer = window.setTimeout(() => {
        setMessages((current) => [...current, part]);
      }, index * assistantBubbleDelayMs);
      assistantBubbleTimersRef.current.push(timer);
    });
  }

  async function recordContextualOpener(opener: string) {
    if (!session) {
      return;
    }

    const publicTracking = readPublicTrackingContext();
    const snapshot = getTrackingSnapshot();

    await fetch("/api/public/commerce-agent/action", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...buildPublicTrackingApiBody(publicTracking),
        product_id: session.currentProductId ?? publicTracking?.product_id ?? null,
        catalog_item_id: session.currentProductId ?? publicTracking?.catalog_item_id ?? null,
        visitor_cookie_id: snapshot.visitorId,
        session_cookie_id: snapshot.sessionId,
        commerce_session_id: session.commerceSessionId,
        surface: session.surface,
        action_type: "contextual_opener",
        status: "applied",
        page_path: window.location.pathname,
        page_url: window.location.href,
        request_payload: {
          opener,
          product_id: session.currentProductId,
          product_title: session.currentProductTitle,
        },
      }),
    }).catch(() => null);
  }

  const trigger = (
    <button
      type="button"
      className={cn(
        "group relative ml-auto grid shrink-0 place-items-center rounded-full border border-[#9de7c2] bg-white p-1 text-slate-950 transition hover:shadow-md",
        "h-16 w-16 shadow-2xl shadow-[#075E54]/20",
      )}
      onClick={openDock}
      aria-label={`Abrir agente da loja ${session.agentName}`}
      title={`Conversar com ${session.agentName}`}
    >
      <AgentAvatar session={session} size="coin" />
      <span className="sr-only">{dockText}. {surfaceLabel(session.surface)}</span>
    </button>
  );

  return (
    <div
      className={cn(
        "fixed z-[45] font-sans text-slate-950",
        isCheckout
          ? "bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-3 sm:bottom-5 sm:right-5"
          : "bottom-20 right-3 sm:bottom-5 sm:right-5",
      )}
    >
      {whisperVisible && session.whisperMessage ? (
        <div
          aria-live="polite"
          className={cn(
            "rounded-xl border border-[#9de7c2] bg-[#f6fff9] py-3 pl-3.5 pr-11 text-left shadow-2xl shadow-[#075E54]/15 backdrop-blur animate-in fade-in slide-in-from-bottom-2",
            isCheckout ? "absolute bottom-0 right-20 w-[min(21rem,calc(100vw-6.5rem))]" : "relative mb-3 ml-auto mr-1 max-w-[min(21rem,calc(100vw-3rem))]",
          )}
        >
          <p className="text-xs font-semibold leading-5 text-[#111b21]">{session.whisperMessage}</p>
          <button type="button" aria-label="Dispensar mensagem do agente" className="absolute right-0 top-0 grid h-11 w-11 place-items-center rounded-xl text-emerald-800 hover:bg-emerald-100/60" onClick={() => {
            setWhisperVisible(false);
            publishCommerceAgentEvent("agent_whisper_dismissed", { commerce_session_id: session.commerceSessionId, agent_id: session.agentId, surface: session.surface });
          }}><X className="h-4 w-4" /></button>
          <span className={cn("absolute h-3 w-3 rotate-45 border-r border-[#9de7c2] bg-[#f6fff9]", isCheckout ? "-right-1.5 bottom-6 border-t" : "-bottom-1.5 right-6 border-b")} />
        </div>
      ) : null}

      {open ? (
        <section className="mb-3 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-[8px] border border-[#c7efe0] bg-white shadow-2xl shadow-slate-950/20">
          <div className="flex items-center justify-between gap-3 border-b border-[#064c44] bg-[#075E54] px-3 py-3 text-white">
            <div className="flex min-w-0 items-center gap-2">
              <AgentAvatar session={session} />
              <div className="min-w-0">
                <h2 className="truncate text-sm font-black">{session.agentName}</h2>
                <p className="truncate text-[11px] font-semibold text-[#d9fdd3]">{surfaceLabel(session.surface)}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                aria-label="Minimizar agente"
                className="grid h-8 w-8 place-items-center rounded-[8px] text-[#d9fdd3] transition hover:bg-white/10"
                type="button"
                onClick={closeDock}
              >
                <ChevronDown className="h-4 w-4" />
              </button>
              <button
                aria-label="Fechar agente"
                className="grid h-8 w-8 place-items-center rounded-[8px] text-[#d9fdd3] transition hover:bg-white/10"
                type="button"
                onClick={() => {
                  setOpen(false);
                  setWhisperVisible(false);
                }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            className="max-h-[min(26rem,52dvh)] space-y-2 overflow-y-auto px-3 py-3"
            style={{
              backgroundColor: "#efeae2",
              backgroundImage: `linear-gradient(rgba(239,234,226,0.22), rgba(239,234,226,0.22)), url("${whatsappConversationBackgroundUrl}")`,
              backgroundPosition: "center",
              backgroundRepeat: "repeat",
              backgroundSize: "420px auto",
            }}
          >
            {messages.filter((message) => message.role !== "system").map((message) => (
              <div
                key={message.id}
                className={cn(
                  "max-w-[86%] whitespace-pre-line rounded-[8px] px-3 py-2 text-xs font-medium leading-5 shadow-sm",
                  message.role === "lead"
                    ? "ml-auto bg-[#d9fdd3] text-[#111b21]"
                    : "mr-auto bg-white text-[#111b21]",
                )}
              >
                {message.content}
              </div>
            ))}
            {sending ? (
              <div className="mr-auto inline-flex items-center gap-2 rounded-[8px] bg-white px-3 py-2 text-xs font-semibold text-[#667781] shadow-sm">
                <span className="flex items-center gap-1" aria-live="polite">
                  <span>{firstName(session.agentName)} digitando</span>
                  <span className="inline-flex gap-0.5" aria-hidden="true">
                    <span className="h-1 w-1 animate-bounce rounded-full bg-[#00a884] [animation-delay:-0.2s]" />
                    <span className="h-1 w-1 animate-bounce rounded-full bg-[#00a884] [animation-delay:-0.1s]" />
                    <span className="h-1 w-1 animate-bounce rounded-full bg-[#00a884]" />
                  </span>
                </span>
              </div>
            ) : null}
            {pendingAction?.key === contextKey ? (
              <div className="rounded-lg bg-white p-3 text-sm shadow-sm">
                <p>Adicionar {pendingAction.action.quantity} unidade(s) de <strong>{pendingAction.action.productTitle}</strong> ao carrinho?</p>
                <div className="mt-2 flex gap-2">
                  <button type="button" className="rounded-lg bg-[#075E54] px-3 py-2 text-white" onClick={() => void runAssistedAction(pendingAction, true)}>Sim, adicionar ao carrinho</button>
                  <button type="button" className="rounded-lg border px-3 py-2" onClick={() => void rejectAssistedAction(pendingAction)}>Agora não</button>
                </div>
              </div>
            ) : null}
            {actionNotice ? <p role="status" className="rounded-lg bg-white p-3 text-sm">{actionNotice}</p> : null}
            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-[#d1d7db] bg-[#f0f2f5] p-3">
            {session.quickActions.length > 0 ? (
              <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
                {session.quickActions.map((action) => (
                  <button
                    key={action.id}
                    className="shrink-0 rounded-[8px] border border-[#9de7c2] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#075E54] transition hover:bg-[#e7fce3]"
                    type="button"
                    onClick={() => void submitMessage(undefined, action.message)}
                  >
                    {action.label}
                  </button>
                ))}
                {session.whatsappHref ? (
                  <a
                    className="inline-flex shrink-0 items-center gap-1 rounded-[8px] border border-[#d1d7db] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#54656f] transition hover:bg-white/80"
                    href={session.whatsappHref}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => publishCommerceAgentEvent("whatsapp_return_clicked", {
                      commerce_session_id: session.commerceSessionId,
                      surface: session.surface,
                    })}
                  >
                    WhatsApp
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            ) : null}
            <form className="grid grid-cols-[minmax(0,1fr)_40px] gap-2" onSubmit={(event) => void submitMessage(event)}>
              <input
                className="h-10 min-w-0 rounded-[8px] border border-white bg-white px-3 text-xs font-semibold text-[#111b21] outline-none transition placeholder:text-[#8696a0] focus:border-[#00a884]"
                value={input}
                onChange={(event) => setInput(event.target.value.slice(0, 700))}
                placeholder="Pergunte aqui"
              />
              <button
                aria-label="Enviar mensagem"
                className="grid h-10 w-10 place-items-center rounded-full bg-[#00a884] text-white transition hover:bg-[#008f72] disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!input.trim() || sending}
                type="submit"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </form>
          </div>
        </section>
      ) : null}

      {trigger}
    </div>
  );
}

function AgentAvatar({
  session,
  size = "md",
}: {
  session: Pick<CommerceAgentSession, "agentName" | "agentAvatarUrl" | "agentAvatarAlt">;
  size?: "sm" | "md" | "coin";
}) {
  const boxClass = size === "coin" ? "h-14 w-14" : size === "sm" ? "h-8 w-8" : "h-9 w-9";
  const imageSize = size === "coin" ? "56px" : size === "sm" ? "32px" : "36px";
  const statusClass = size === "coin"
    ? "-right-0.5 top-1 h-3.5 w-3.5 border-[3px]"
    : "-right-0.5 -top-0.5 h-2.5 w-2.5 border-2";

  return (
    <span className={cn(
      "relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-slate-950 text-white ring-2 ring-[#25D366]/70",
      size === "coin" ? "shadow-lg shadow-[#075E54]/20 ring-4 ring-white" : "",
      boxClass,
    )}>
      {session.agentAvatarUrl ? (
        <Image
          alt={session.agentAvatarAlt ?? session.agentName}
          className="object-cover"
          fill
          sizes={imageSize}
          src={session.agentAvatarUrl}
          unoptimized
        />
      ) : (
        <span className={cn(
          "font-black uppercase tracking-normal text-cyan-100",
          size === "coin" ? "text-base" : "text-[11px]",
        )}>
          {agentInitials(session.agentName)}
        </span>
      )}
      <span className={cn("absolute rounded-full border-white bg-emerald-400", statusClass)} />
    </span>
  );
}

function createInitialMessages(session: CommerceAgentSession): CommerceAgentMessage[] {
  const content = session.contextualAssistantOpener
    ?? session.welcomeMessage
    ?? "Continuo por aqui para te ajudar nesta compra.";

  return [{
    id: createClientId("assistant"),
    role: "assistant",
    content,
  }];
}

function expandMessagesForChat(messages: CommerceAgentMessage[]) {
  return messages.flatMap(splitAssistantMessageForChat);
}

function splitAssistantMessageForChat(message: CommerceAgentMessage): CommerceAgentMessage[] {
  if (message.role !== "assistant") {
    return [message];
  }

  const parts = splitAssistantText(message.content);

  if (parts.length <= 1) {
    return [message];
  }

  return parts.map((content, index) => ({
    ...message,
    id: `${message.id}_part_${index + 1}`,
    content,
  }));
}

function splitAssistantText(content: string) {
  const normalized = content
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!normalized) {
    return [];
  }

  const paragraphParts = normalized
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
  const baseParts = paragraphParts.length > 1
    ? paragraphParts
    : normalized.split(/\n+/).map((part) => part.trim()).filter(Boolean);

  return baseParts.flatMap((part) => splitLongAssistantBubble(part, 230));
}

function splitLongAssistantBubble(content: string, maxLength: number) {
  if (content.length <= maxLength) {
    return [content];
  }

  const sentences = content.match(/[^.!?]+[.!?]+|[^.!?]+$/g)
    ?.map((sentence) => sentence.trim())
    .filter(Boolean) ?? [content];
  const parts: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (!current) {
      current = sentence;
      continue;
    }

    if (`${current} ${sentence}`.length > maxLength) {
      parts.push(current);
      current = sentence;
      continue;
    }

    current = `${current} ${sentence}`;
  }

  if (current) {
    parts.push(current);
  }

  return parts.flatMap((part) => splitOversizedText(part, maxLength));
}

function splitOversizedText(content: string, maxLength: number) {
  if (content.length <= maxLength) {
    return [content];
  }

  const words = content.split(/\s+/).filter(Boolean);
  const parts: string[] = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }

    if (`${current} ${word}`.length > maxLength) {
      parts.push(current);
      current = word;
      continue;
    }

    current = `${current} ${word}`;
  }

  if (current) {
    parts.push(current);
  }

  return parts;
}

function resolveCommerceSurface(pathname: string | null): CommerceAgentSession["surface"] | null {
  const path = pathname?.toLowerCase() ?? "";

  if (path.startsWith("/checkout/")) return "checkout";
  if (path.startsWith("/produto/") || path.includes("/produto/")) return "product";
  if (path.startsWith("/loja/") && path.includes("/carrinho")) return "cart";
  if (path.startsWith("/loja/")) return "store";
  return null;
}

function surfaceLabel(surface: CommerceAgentSession["surface"]) {
  if (surface === "checkout") return "copiloto de checkout";
  if (surface === "product") return "copiloto do produto";
  if (surface === "cart") return "copiloto do carrinho";
  if (surface === "store") return "copiloto da loja";
  return "copiloto ConnectyHub";
}

function firstName(value: string) {
  return value.trim().split(/\s+/)[0] ?? value;
}

function agentInitials(value: string) {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const initials = words.slice(0, 2).map((word) => word[0]).join("");

  return initials || "AI";
}

function createClientId(prefix: string) {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

  return `${prefix}_${id}`;
}
