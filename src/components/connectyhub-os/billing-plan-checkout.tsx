"use client";
import { isPilotCode, publishingBenefit } from "@/lib/billing/commercial-pilot";
import { billingBumpLabel } from "@/lib/billing/plan-checkout-catalog";
import { buildBillingPaymentFailureCopy } from "@/lib/billing/payment-feedback";

import { billingCheckoutPresentation } from "@/lib/billing/checkout-presentation";
import { DialogFrame } from "@/components/ui/dialog-frame";
import Image from "next/image";
import { BillingAddressEditor } from "./billing-address-editor";
import { CheckCircle2, Copy, CreditCard, FileImage, FileVideo, Files, HardDrive, Loader2, QrCode, RefreshCw, Rocket, ShieldAlert, Sparkles, Trophy, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  buildRejectedPaymentCopy,
  MercadoPagoCardBrick,
  type CardPaymentStatusChange,
  type RejectedPaymentCopy,
} from "@/components/checkout/mercado-pago-card-brick";
import { BillingAsaasCardForm } from "./billing-asaas-card-form";
import { BillingPixAutomaticCheckout, type PixAutomaticSnapshot } from "./billing-pix-automatic-checkout";
import { PagBankCardForm } from "@/components/checkout/pagbank-card-form";
import {
  type BillingCheckoutBump,
  type BillingCheckoutBumpCode,
} from "@/lib/billing/plan-checkout-catalog";
import { InfinityMark } from "./infinity-loader";
import { cn } from "@/lib/utils";

type BillingPlanCheckoutProps = {
  successPath?: string;
  serviceSummary?: string;
  renewalScheduleLabel?: string;
  contractScope?: ReactNode;
  purchaseKind?: "plan" | "product";
  renewal?: boolean;
  commercialLabel?: string;
  subscriptionId: string;
  planCode: string;
  planName: string;
  planAmountBrl: number;
  planListAmountBrl?: number;
  renewalPlanAmountBrl?: number | null;
  firstPurchaseDiscountPercent?: number;
  includedCredits: number;
  storageLimitBytes: number;
  storageFileLimit: number;
  storageImageMaxBytes: number;
  storageVideoMaxBytes: number;
  storageFileMaxBytes: number;
  payerEmail: string | null;
  payerPhone: string | null;
  subscriptionStatus: string;
  paymentStatus: string;
  initialPaymentFailure?: RejectedPaymentCopy | null;
  initialProviderPaymentId: string | null;
  billingProvider: "mercado_pago" | "pagbank" | "asaas";
  cardPublicKey: string | null;
  availableBumps: BillingCheckoutBump[];
  initialSelectedBumpCodes: BillingCheckoutBumpCode[];
  initialPixQrCode: string | null;
  initialPixQrCodeBase64: string | null;
  initialPixTicketUrl: string | null;
};

type PaymentMethod = "pix" | "card" | "pix_automatic";

type PixState = {
  qrCode: string | null;
  qrCodeBase64: string | null;
  ticketUrl: string | null;
};

type NoticeState = {
  tone: "success" | "warning" | "error";
  message: string;
} | null;

type PaymentFeedbackModalState =
  | {
      kind: "success";
      title: string;
      description: string;
      planName: string;
      credits: number;
      amountBrl: number;
    }
  | {
      kind: "rejected";
      rejection: RejectedPaymentCopy;
    }
  | {
      kind: "processing";
      title: string;
      description: string;
    };

type CheckoutStatusResponse = {
  ok?: boolean;
  error?: string;
  subscriptionStatus?: string;
  invoiceStatus?: string;
  paymentStatus?: string;
  providerStatus?: string | null;
  providerPaymentId?: string | null;
  confirmed?: boolean;
  rejection?: RejectedPaymentCopy | null;
  pixQrCode?: string | null;
  pixQrCodeBase64?: string | null;
  pixTicketUrl?: string | null;
};

export function BillingPlanCheckout({
  successPath,
  serviceSummary,
  renewalScheduleLabel,
  contractScope,
  purchaseKind = "plan",
  renewal = false,
  commercialLabel,
  subscriptionId,
  planCode,
  planName,
  planAmountBrl,
  planListAmountBrl = planAmountBrl,
  renewalPlanAmountBrl = null,
  firstPurchaseDiscountPercent = 0,
  includedCredits,
  storageLimitBytes,
  storageFileLimit,
  storageImageMaxBytes,
  storageVideoMaxBytes,
  storageFileMaxBytes,
  payerEmail,
  payerPhone,
  subscriptionStatus,
  paymentStatus,
  initialPaymentFailure = null,
  initialProviderPaymentId,
  billingProvider,
  cardPublicKey,
  availableBumps,
  initialSelectedBumpCodes,
  initialPixQrCode,
  initialPixQrCodeBase64,
  initialPixTicketUrl,
}: BillingPlanCheckoutProps) {
  const router = useRouter();
  const approvalRefreshQueuedRef = useRef(false);
  const shownFeedbackKeysRef = useRef(new Set<string>());
  const lastRejectionRef = useRef<RejectedPaymentCopy | null>(initialPaymentFailure);
  const [paymentFailure, setPaymentFailure] = useState<RejectedPaymentCopy | null>(initialPaymentFailure);
  const [subscriptionStatusOverride, setSubscriptionStatusOverride] = useState<string | null>(null);
  const [paymentStatusOverride, setPaymentStatusOverride] = useState<string | null>(null);
  const [providerPaymentId, setProviderPaymentId] = useState<string | null>(initialProviderPaymentId);
  const [cardStatusPolling, setCardStatusPolling] = useState(
    Boolean(initialProviderPaymentId) && ["pending", "in_process"].includes(paymentStatus) && !initialPixQrCode,
  );
  const [selectedBumpCodes, setSelectedBumpCodes] = useState<BillingCheckoutBumpCode[]>(initialSelectedBumpCodes);
  const cardEnabled = billingProvider === "asaas" || (billingProvider === "mercado_pago" && Boolean(cardPublicKey));
  const providerLabel = billingProvider === "asaas" ? "Asaas" : billingProvider === "pagbank" ? "PagBank" : "Mercado Pago";
  const [method, setMethod] = useState<PaymentMethod>(initialPixQrCode ? "pix" : cardEnabled ? "card" : "pix");
  const [pixAutomatic, setPixAutomatic] = useState<PixAutomaticSnapshot | null>(null);
  const [billingAddressReady, setBillingAddressReady] = useState(false);
  const [pixAutomaticError, setPixAutomaticError] = useState("");
  const pixAutomaticLocked = Boolean(pixAutomatic?.authorization && !pixAutomatic.authorization.canRetry);
  const automaticPlanMethods = purchaseKind === "plan" && billingProvider === "asaas" && renewalPlanAmountBrl !== null && renewalPlanAmountBrl > 0;
  const [pix, setPix] = useState<PixState>({
    qrCode: initialPixQrCode,
    qrCodeBase64: initialPixQrCodeBase64,
    ticketUrl: initialPixTicketUrl,
  });
  const [pixLoading, setPixLoading] = useState(false);
  const [cardCheckoutLoading, setCardCheckoutLoading] = useState(false);
  const [statusChecking, setStatusChecking] = useState(false);
  const [cartSyncing, setCartSyncing] = useState(false);
  const cartSyncLock = useRef(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<NoticeState>(null);
  const [feedbackModal, setFeedbackModal] = useState<PaymentFeedbackModalState | null>(null);
  const currentSubscriptionStatus = subscriptionStatusOverride ?? subscriptionStatus;
  const currentPaymentStatus = paymentStatusOverride ?? paymentStatus;
  const canPay = ["pending", "incomplete", "past_due", "active"].includes(currentSubscriptionStatus)
    && ["pending", "rejected", "in_process"].includes(currentPaymentStatus);
  const paymentRejected = currentPaymentStatus === "rejected";
  const checkoutConfirmed = currentPaymentStatus === "approved";
  const checkoutPresentation = billingCheckoutPresentation(currentPaymentStatus, canPay, paymentFailure);
  const shouldPollExistingProviderPayment = Boolean(providerPaymentId)
    && ["pending", "in_process"].includes(currentPaymentStatus)
    && !checkoutConfirmed
    && !paymentRejected;
  const selectedBumps = useMemo(
    () => availableBumps.filter((bump) => selectedBumpCodes.includes(bump.code)),
    [availableBumps, selectedBumpCodes],
  );
  const paymentStatusNotice = useMemo(() => buildPaymentStatusNotice(currentPaymentStatus, providerLabel), [currentPaymentStatus, providerLabel]);
  const bumpsAmount = selectedBumps.reduce((total, bump) => total + bump.priceBrl, 0);
  const totalAmount = Math.round((planAmountBrl + bumpsAmount) * 100) / 100;
  const cardExtraPayload = useMemo(
    () => ({ selectedBumpCodes }),
    [selectedBumpCodes],
  );
  const activeNotice = notice ?? paymentStatusNotice;

  const updatePixAutomatic = useCallback((next: PixAutomaticSnapshot) => {
    setPixAutomatic(next);
    if (next.authorization && !next.authorization.canRetry) setMethod("pix_automatic");
    if (next.authorization?.active) router.refresh();
  }, [router]);
  useEffect(() => {
    if (billingProvider !== "asaas" || purchaseKind !== "plan" || cartSyncing) return;
    let disposed = false;
    void fetch(`/api/dashboard/billing/checkout/${subscriptionId}/pix-automatic`, { cache: "no-store" }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Pix Automático indisponível.");
      if (!disposed) { updatePixAutomatic(data); setPixAutomaticError(""); }
    }).catch(error => { if (!disposed) setPixAutomaticError(error.message); });
    return () => { disposed = true; };
  }, [billingProvider, purchaseKind, subscriptionId, cartSyncing, totalAmount, updatePixAutomatic]);

  const queueCheckoutRefresh = useCallback(() => {
    if (approvalRefreshQueuedRef.current) return;

    approvalRefreshQueuedRef.current = true;
    window.setTimeout(() => router.refresh(), 1800);
  }, [router]);

  const openApprovedFeedback = useCallback(() => {
    const resume=sessionStorage.getItem('connectyhub:after-plan-purchase');
    if ((purchaseKind === 'plan' || successPath === '/dashboard/meus-produtos/assinatura-publicacao') && resume && /^\/dashboard\/meus-videos\/publicar\?asset=[0-9a-f-]{36}$/i.test(resume)) { sessionStorage.removeItem('connectyhub:after-plan-purchase');router.replace(resume);return; }
    if (successPath) { router.replace(successPath); return; }
    const feedbackKey = `approved:${providerPaymentId ?? subscriptionId}`;
    if (shownFeedbackKeysRef.current.has(feedbackKey)) return;

    shownFeedbackKeysRef.current.add(feedbackKey);
    setFeedbackModal({
      kind: "success",
      title: "Pagamento aprovado. Agora e hora de vender.",
      description: "Parabens pela ativacao. Seus creditos foram liberados e sua operacao ja pode seguir para atender mais leads, responder mais rapido e transformar conversas em vendas.",
      planName,
      credits: includedCredits,
      amountBrl: totalAmount,
    });
  }, [includedCredits, planName, providerPaymentId, subscriptionId, totalAmount, successPath, router, purchaseKind]);

  const openRejectedFeedback = useCallback((rejection?: RejectedPaymentCopy | null) => {
    if (rejection) {
      lastRejectionRef.current = rejection;
      setPaymentFailure(rejection);
    }
    const resolved = lastRejectionRef.current ?? (billingProvider === "mercado_pago"
      ? buildRejectedPaymentCopy(null, "Pagamento não concluído.")
      : buildBillingPaymentFailureCopy(billingProvider));
    const feedbackKey = `rejected:${providerPaymentId ?? subscriptionId}:${resolved.statusDetail ?? resolved.description}`;
    if (shownFeedbackKeysRef.current.has(feedbackKey)) return;

    shownFeedbackKeysRef.current.add(feedbackKey);
    setFeedbackModal({
      kind: "rejected",
      rejection: resolved,
    });
  }, [billingProvider, providerPaymentId, subscriptionId]);

  const checkPaymentStatus = useCallback(async ({ manual = false }: { manual?: boolean } = {}) => {
    if (manual) {
      setStatusChecking(true);
      setNotice(null);
    }

    try {
      const response = await fetch(`/api/dashboard/billing/checkout/${subscriptionId}/status`, {
        cache: "no-store",
      });
      const data = await response.json().catch(() => null) as CheckoutStatusResponse | null;

      if (!response.ok) {
        throw new Error(data?.error ?? "Nao foi possivel consultar o pagamento.");
      }

      if (data?.subscriptionStatus) {
        setSubscriptionStatusOverride(data.subscriptionStatus);
      }

      if (data?.paymentStatus) {
        setPaymentStatusOverride(data.paymentStatus);
      }

      if (data?.providerPaymentId) {
        setProviderPaymentId(data.providerPaymentId);
      }

      setPix((current) => ({
        qrCode: data?.pixQrCode ?? current.qrCode,
        qrCodeBase64: data?.pixQrCodeBase64 ?? current.qrCodeBase64,
        ticketUrl: data?.pixTicketUrl ?? current.ticketUrl,
      }));

      if (data?.confirmed || data?.paymentStatus === "approved") {
        setNotice({
          tone: "success",
          message: "Pagamento confirmado. Confira a liberação da compra no painel.",
        });
        openApprovedFeedback();
        setCardStatusPolling(false);
        queueCheckoutRefresh();
        return;
      }

      if (data?.paymentStatus === "rejected") {
        setCardStatusPolling(false);
        openRejectedFeedback(data.rejection);
        return;
      }

      if (manual) {
        setNotice({
          tone: "warning",
          message: data?.providerStatus
            ? `${providerLabel} retornou ${data.providerStatus}. Ainda estamos aguardando a confirmacao.`
            : "Pagamento ainda aguardando confirmacao.",
        });
      }
    } catch (error) {
      if (manual) {
        setNotice({
          tone: "error",
          message: error instanceof Error ? error.message : "Nao foi possivel consultar o pagamento.",
        });
      }
    } finally {
      if (manual) {
        setStatusChecking(false);
      }
    }
  }, [openApprovedFeedback, openRejectedFeedback, providerLabel, queueCheckoutRefresh, subscriptionId]);

  useEffect(() => {
    // Present feedback after the updated checkout has painted; cancel stale transitions.
    const timer = window.setTimeout(() => {
      if (checkoutConfirmed) openApprovedFeedback();
      else if (paymentRejected) openRejectedFeedback();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [checkoutConfirmed, openApprovedFeedback, openRejectedFeedback, paymentRejected]);

  useEffect(() => {
    const shouldPollPixStatus = method === "pix" && Boolean(pix.qrCode);
    const shouldPollCardStatus = cardStatusPolling || shouldPollExistingProviderPayment;

    if (!canPay || (!shouldPollPixStatus && !shouldPollCardStatus)) return;

    const firstCheck = window.setTimeout(() => {
      void checkPaymentStatus();
    }, shouldPollCardStatus ? 2500 : 3000);
    const interval = window.setInterval(() => {
      void checkPaymentStatus();
    }, shouldPollCardStatus ? 6000 : 8000);

    return () => {
      window.clearTimeout(firstCheck);
      window.clearInterval(interval);
    };
  }, [canPay, cardStatusPolling, checkPaymentStatus, method, pix.qrCode, shouldPollExistingProviderPayment]);

  const handleCardPaymentStatusChange = useCallback((result: CardPaymentStatusChange) => {
    if (result.providerPaymentId) {
      setProviderPaymentId(result.providerPaymentId);
    }

    if (result.status) {
      // Native preparation errors share the payable rejected state in billing.
      setPaymentStatusOverride(result.status === "error" ? "rejected" : result.status);
    }

    if (result.approved) {
      setCardStatusPolling(false);
      setNotice({
        tone: "success",
        message: "Pagamento confirmado. Confira a liberação da compra no painel.",
      });
      openApprovedFeedback();
      queueCheckoutRefresh();
      return;
    }

    if (result.rejected) {
      setCardStatusPolling(false);
      setNotice({
        tone: "error",
        message: result.rejection?.inlineMessage ?? "Pagamento não concluído. Confira a orientação antes de tentar novamente.",
      });
      openRejectedFeedback(result.rejection);
      return;
    }

    setCardStatusPolling(true);
    setNotice({
      tone: "warning",
      message: result.hasThreeDSChallenge
        ? "Confirme sua identidade no banco. Depois disso, vamos atualizar o checkout automaticamente."
        : `Pagamento enviado. Estamos consultando a confirmacao do ${providerLabel} automaticamente.`,
    });

    window.setTimeout(() => {
      void checkPaymentStatus();
    }, 2500);
  }, [checkPaymentStatus, openApprovedFeedback, openRejectedFeedback, providerLabel, queueCheckoutRefresh]);

  const handleCardThreeDSComplete = useCallback(() => {
    setCardStatusPolling(true);
    setNotice({
      tone: "warning",
      message: "Autenticacao concluida. Estamos verificando o status do pagamento.",
    });
    void checkPaymentStatus();
  }, [checkPaymentStatus]);

  function chooseMethod(next: PaymentMethod) {
    setMethod(next);
    void fetch(`/api/dashboard/billing/checkout/${subscriptionId}/context`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ method: next }) }).catch(() => null);
  }

  function toggleBump(code: BillingCheckoutBumpCode) {
    if (cardCheckoutLoading || cartSyncLock.current || pixAutomaticLocked || pixLoading || providerPaymentId || !canPay || renewal) return;
    const next = selectedBumpCodes.includes(code)
      ? selectedBumpCodes.filter((item) => item !== code)
      : [...selectedBumpCodes, code];

    setNotice(null);
    void syncCartSelection(next);
  }

  async function syncCartSelection(nextSelectedBumpCodes: BillingCheckoutBumpCode[]) {
    if (!canPay) return;

    cartSyncLock.current = true;
    setCartSyncing(true);

    try {
      const response = await fetch(`/api/dashboard/billing/checkout/${subscriptionId}/cart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedBumpCodes: nextSelectedBumpCodes }),
      });
      const data = await response.json().catch(() => null) as { error?: string; selectedBumpCodes?: string[] } | null;

      if (!response.ok) {
        throw new Error(data?.error ?? "Nao foi possivel salvar o carrinho.");
      }
      setSelectedBumpCodes(data?.selectedBumpCodes ?? nextSelectedBumpCodes);
      setPix({ qrCode: null, qrCodeBase64: null, ticketUrl: null });
      setProviderPaymentId(null);
      setCardStatusPolling(false);
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Nao foi possivel salvar o carrinho.",
      });
    } finally {
      cartSyncLock.current = false;
      setCartSyncing(false);
    }
  }

  async function generatePix() {
    if (!canPay || cardCheckoutLoading || cartSyncLock.current) return;

    setPixLoading(true);
    setNotice(null);

    try {
      const response = await fetch(`/api/dashboard/billing/checkout/${subscriptionId}/pix`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selectedBumpCodes }),
      });
      const data = await response.json().catch(() => null) as {
        error?: string;
        pixQrCode?: string | null;
        pixQrCodeBase64?: string | null;
        pixTicketUrl?: string | null;
        status?: string;
        providerPaymentId?: string | null;
      } | null;

      if (!response.ok) {
        throw new Error(data?.error ?? "Nao foi possivel gerar o Pix.");
      }

      setPix({
        qrCode: data?.pixQrCode ?? null,
        qrCodeBase64: data?.pixQrCodeBase64 ?? null,
        ticketUrl: data?.pixTicketUrl ?? null,
      });
      setPaymentFailure(null);
      lastRejectionRef.current = null;
      setFeedbackModal(null);
      if (data?.status) {
        setPaymentStatusOverride(data.status);
      }
      if (data?.providerPaymentId) {
        setProviderPaymentId(data.providerPaymentId);
      }
      setNotice({
        tone: data?.status === "approved" ? "success" : "warning",
        message: data?.status === "approved"
          ? "Pagamento aprovado. Sua compra está sendo liberada."
          : "Pix gerado. Assim que o pagamento cair, os creditos serao liberados.",
      });
      if (data?.status === "approved") {
        openApprovedFeedback();
        queueCheckoutRefresh();
      }
    } catch (error) {
      setNotice({
        tone: "error",
        message: error instanceof Error ? error.message : "Nao foi possivel gerar o Pix.",
      });
    } finally {
      setPixLoading(false);
    }
  }

  async function copyPixCode() {
    if (!pix.qrCode) return;

    try {
      await navigator.clipboard.writeText(pix.qrCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  function switchToPixAndGenerate() {
    setMethod("pix");
    setNotice({
      tone: "warning",
      message: pix.qrCode
        ? "Pix ja esta pronto. Use o QR Code ou copia e cola para concluir."
        : "Vamos gerar o Pix para concluir sem nova tentativa de cartao.",
    });

    if (!pix.qrCode && !pixLoading) {
      void generatePix();
    }
  }

  return (
    <>
    <div className="ch-compact-checkout grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
      <section aria-label="Pagamento" className="order-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:order-1">
        <div className="flex items-center gap-2"><span className="ch-checkout-step">1</span><h2 className="text-lg font-bold text-slate-900">Escolha como pagar</h2></div>
        {canPay ? (
          <>
            <div className="mt-3 grid grid-cols-3 gap-2" role="group" aria-label="Forma de pagamento">
              <PaymentMethodButton active={method === "card"} disabled={!cardEnabled || pixAutomaticLocked} icon={<CreditCard className="h-5 w-5" />} label="Cartão" badge={automaticPlanMethods ? "Automático" : "Crédito"} description={automaticPlanMethods ? "Renova a cada vencimento" : "Pague com cartão de crédito"} onClick={() => chooseMethod("card")} />
              {purchaseKind === "plan" && billingProvider === "asaas" ? <PaymentMethodButton active={method === "pix_automatic"} disabled={!pixAutomatic?.enabled && !pixAutomatic?.authorization} icon={<RefreshCw className="h-5 w-5" />} label="Pix Automático" badge={pixAutomatic?.authorization ? "Autorização" : pixAutomatic?.enabled ? "Automático" : pixAutomatic || pixAutomaticError ? "Indisponível" : "Conferindo"} description={pixAutomatic?.enabled || pixAutomatic?.authorization ? "Autorize no app do banco" : renewal ? "Não disponível nesta renovação" : pixAutomaticError ? "Não foi possível consultar" : pixAutomatic?.reason ? "Confira a condição abaixo" : "Conferindo disponibilidade…"} onClick={() => chooseMethod("pix_automatic")} /> : null}
              <PaymentMethodButton active={method === "pix"} disabled={pixAutomaticLocked} icon={<QrCode className="h-5 w-5" />} label="Pix comum" badge="Manual" description={automaticPlanMethods ? "Paga apenas este ciclo" : "Pagamento único"} onClick={() => chooseMethod("pix")} />
            </div>
            {purchaseKind === "plan" && billingProvider === "asaas" && !pixAutomatic?.enabled && !pixAutomatic?.authorization && (pixAutomatic?.reason || pixAutomaticError) ? <p role="status" className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-600">{pixAutomaticError || pixAutomatic?.reason}</p> : null}
            {method === "pix" ? <p className="mt-2 text-xs leading-5 text-slate-500">Sem renovação automática.{automaticPlanMethods ? " Lembretes conforme os avisos da conta." : " Pague no app do seu banco."}</p> : null}

            {availableBumps.length > 0 && !renewal ? <section aria-label="Adicione mais créditos" className="ch-checkout-extras mt-4 rounded-xl border p-3">
              <div className="flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 text-sm font-bold"><Sparkles className="h-4 w-4" />Adicione mais créditos</h3><span className="text-xs">Opcional</span></div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {availableBumps.map(bump => <button key={bump.code} type="button" aria-pressed={selectedBumpCodes.includes(bump.code)} disabled={!canPay || cardCheckoutLoading || cartSyncing || pixAutomaticLocked || pixLoading || Boolean(providerPaymentId)} onClick={() => toggleBump(bump.code)} className="ch-checkout-bump flex min-h-20 items-center gap-2 rounded-lg border p-3 text-left">
                  <span className="min-w-0 flex-1"><span className="block text-xs font-semibold">{bump.title}</span><span className="mt-1 block text-sm font-bold">{bump.creditAmount ? "+" + formatCredits(bump.creditAmount) + " créditos" : bump.badge}</span><span className="mt-1 block text-xs">{formatMoney(bump.priceBrl)} · {bump.recurrence === "one_time" ? "pagamento único" : billingBumpLabel(bump.recurrence)}</span></span>
                  <span aria-hidden="true" className="ch-checkout-bump-check flex h-5 w-5 shrink-0 items-center justify-center rounded border">{selectedBumpCodes.includes(bump.code) ? <CheckCircle2 className="h-4 w-4" /> : "+"}</span>
                </button>)}
              </div>
              <p role="status" className="mt-2 text-xs leading-5">{cartSyncing ? "Atualizando o total…" : pixAutomaticLocked || providerPaymentId ? "Esta autorização ou cobrança mantém os adicionais escolhidos." : "O total é atualizado ao adicionar. A compra só acontece ao confirmar o pagamento."}</p>
            </section> : null}

            {billingProvider === "asaas" && !pixAutomaticLocked && !providerPaymentId ? <BillingAddressEditor subscriptionId={subscriptionId} onReadyChange={setBillingAddressReady} /> : null}
            {billingProvider === "asaas" && billingAddressReady && !pixAutomaticLocked && !providerPaymentId ? <h3 className="mt-4 flex items-center gap-2 text-sm font-semibold text-slate-900"><span className="ch-checkout-step">3</span>Confirme o pagamento</h3> : null}
            {billingProvider === "asaas" && !billingAddressReady && !pixAutomaticLocked && !providerPaymentId ? <p className="mt-2 text-xs text-slate-500">Preencha o endereço para liberar a confirmação do pagamento.</p> : method === "pix_automatic" && pixAutomatic ? <BillingPixAutomaticCheckout key={`${subscriptionId}-${totalAmount}-${pixAutomatic.revision}`} subscriptionId={subscriptionId} initial={pixAutomatic} onChange={updatePixAutomatic} cartSyncing={cartSyncing} /> : method === "card" && billingProvider === "mercado_pago" && cardEnabled && cardPublicKey ? (
              <MercadoPagoCardBrick
                key={`${subscriptionId}-${totalAmount}-${selectedBumpCodes.join(".")}`}
                publicKey={cardPublicKey}
                sessionId={subscriptionId}
                amount={totalAmount}
                payerEmail={payerEmail}
                submitPath={`/api/dashboard/billing/checkout/${subscriptionId}/card`}
                extraPayload={cardExtraPayload}
                successMessage="Pagamento aprovado. Sua compra está sendo liberada."
                pendingMessage="Pagamento enviado. Assim que confirmar, os creditos serao liberados."
                rejectedMessage="Pagamento recusado. Nenhuma cobranca foi concluida. Confira os dados do cartao, tente outro cartao ou use Pix."
                showRejectionModal={false}
                onPaymentStatusChange={handleCardPaymentStatusChange}
                onAlternativePaymentRequest={switchToPixAndGenerate}
                onThreeDSComplete={handleCardThreeDSComplete}
              />
            ) : method === "card" && billingProvider === "pagbank" && cardEnabled ? (
              <PagBankCardForm
                key={`${subscriptionId}-pagbank-${totalAmount}-${selectedBumpCodes.join(".")}`}
                sessionId={subscriptionId}
                amount={totalAmount}
                payerEmail={payerEmail}
                payerPhone={payerPhone}
                submitPath={`/api/dashboard/billing/checkout/${subscriptionId}/card`}
                extraPayload={cardExtraPayload}
                successMessage="Pagamento aprovado. Sua compra está sendo liberada."
                pendingMessage="Pagamento enviado ao PagBank. Assim que confirmar, os creditos serao liberados."
                rejectedMessage="Pagamento recusado pelo PagBank. Nenhuma cobranca foi concluida. Confira os dados do cartao ou use Pix."
                onPaymentStatusChange={handleCardPaymentStatusChange}
                onAlternativePaymentRequest={switchToPixAndGenerate}
              />
            ) : method === "card" && billingProvider === "asaas" && cardEnabled ? (
              <BillingAsaasCardForm subscriptionId={subscriptionId} cartSyncing={cartSyncing} onBusyChange={setCardCheckoutLoading} onStatusChange={handleCardPaymentStatusChange} />
            ) : (
              <PixPanel
                pix={pix}
                copied={copied}
                checking={statusChecking}
                loading={pixLoading || cartSyncing}
                onCopy={copyPixCode}
                onGenerate={generatePix}
                onRefresh={() => void checkPaymentStatus({ manual: true })}
              />
            )}
          </>
        ) : (
          <div role="status" className={cn("mt-5 rounded-xl border p-4", checkoutPresentation.tone === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : checkoutPresentation.tone === "error" ? "border-rose-200 bg-rose-50 text-rose-800" : "border-slate-200 bg-slate-50 text-slate-700")}>
            <p className="font-semibold">{checkoutPresentation.title}</p>
            <p className="mt-2 text-sm leading-6">{checkoutPresentation.description}</p>
            {!checkoutConfirmed && currentPaymentStatus !== "in_process" ? <a href="/dashboard/planos" className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-blue-700 px-4 font-semibold text-white">Ver planos</a> : null}
          </div>
        )}

        {activeNotice && (canPay || notice) ? (
          <div className={cn(
            "mt-4 rounded-[8px] border px-3 py-2 text-sm leading-5",
            activeNotice.tone === "success"
              ? "border-emerald-300/40 bg-emerald-400/12 text-emerald-800"
              : activeNotice.tone === "warning"
                ? "border-amber-300/40 bg-amber-400/12 text-amber-800"
                : "border-rose-300/40 bg-rose-50 text-rose-800",
          )}>
            {activeNotice.message}
          </div>
        ) : null}

      </section>
      <aside aria-label="Resumo do pedido" className="order-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:order-2 lg:sticky lg:top-4">
        <div data-connecty-contrast="dark" className="ch-checkout-plan-banner flex items-center justify-between gap-3 px-4 py-3">
          <div><p className="text-xs opacity-80">{renewal ? "Renovação do plano" : "Seu pedido"}</p><h2 className="mt-0.5 text-xl font-bold">{planName}</h2></div><span className="rounded-full border border-white/30 px-2 py-1 text-xs">{commercialLabel ?? planCode}</span>
        </div>
        <div className="p-4">
          <div className="space-y-1">
            <CartRow label={planName} value={formatMoney(planListAmountBrl)} />
            {purchaseKind === "plan" && isPilotCode(planCode) && (
              <p className="text-xs leading-5 text-slate-600">{publishingBenefit} incluídos na assinatura.</p>
            )}
            {planListAmountBrl > planAmountBrl ? <CartRow label={firstPurchaseDiscountPercent > 0 ? "Desconto (" + firstPurchaseDiscountPercent + "%)" : "Desconto nesta compra"} value={"− " + formatMoney(planListAmountBrl - planAmountBrl)} /> : null}
            {selectedBumps.map(bump => <CartRow key={bump.code} label={bump.title} value={formatMoney(bump.priceBrl)} />)}
          </div>
          <div className="mt-2 border-t border-slate-200 pt-3">
            <div className="flex items-center justify-between gap-3"><span className="text-sm font-semibold text-slate-900">Total hoje</span><strong aria-live="polite" className="ch-checkout-total text-2xl font-extrabold">{formatMoney(totalAmount)}</strong></div>
            {renewalScheduleLabel ? <p className="mt-1 text-xs leading-5 text-slate-500">{renewalScheduleLabel}</p> : renewalPlanAmountBrl !== null ? <p className="mt-1 text-xs leading-5 text-slate-500">Próximos ciclos: {formatMoney(renewalPlanAmountBrl + selectedBumps.filter(bump => bump.recurrence !== "one_time").reduce((sum, bump) => sum + bump.priceBrl, 0))}{commercialLabel ? " · " + commercialLabel.toLowerCase() : ""}.{firstPurchaseDiscountPercent > 0 ? " Sem o desconto inicial." : ""}</p> : null}
            {selectedBumps.some(bump => bump.recurrence === "one_time") ? <p className="mt-1 text-xs leading-5 text-slate-500">Adicionais avulsos são cobrados só hoje.</p> : null}
          </div>
          <div className="mt-3 border-t border-slate-200 pt-2 text-xs text-slate-600">
            <div className="py-1 font-medium">O que está incluído</div>
            <p className="mt-2 leading-5">{serviceSummary ?? <>{formatCredits(includedCredits)} créditos{storageLimitBytes > 0 ? " · " + formatStorageBytes(storageLimitBytes) + " de armazenamento" : ""}. {purchaseKind === "product" ? "Não altera seu plano." : "Válidos no período contratado."}</>}</p>
            {storageLimitBytes > 0 ? <CheckoutStorageSummary storageLimitBytes={storageLimitBytes} storageFileLimit={storageFileLimit} storageImageMaxBytes={storageImageMaxBytes} storageVideoMaxBytes={storageVideoMaxBytes} storageFileMaxBytes={storageFileMaxBytes} /> : null}
          </div>
          {contractScope ? <div className="mt-3 border-t border-slate-200 pt-2 text-sm text-slate-700">
            <div className="py-2 font-semibold">Projeto e serviços incluídos</div>
            <div className="mt-2">{contractScope}</div>
          </div> : null}
        </div>
      </aside>
    </div>
    {feedbackModal ? (
      <CheckoutPaymentFeedbackModal
        feedback={feedbackModal}
        onClose={() => setFeedbackModal(null)}
        onRetryCard={() => {
          setMethod("card");
          setFeedbackModal(null);
        }}
        onUsePix={switchToPixAndGenerate}
        onGoDashboard={() => router.push(purchaseKind === "product" ? "/dashboard/meus-produtos" : "/dashboard/planos")}
      />
    ) : null}
    </>
  );
}

function CheckoutStorageSummary({
  storageLimitBytes,
  storageFileLimit,
  storageImageMaxBytes,
  storageVideoMaxBytes,
  storageFileMaxBytes,
}: {
  storageLimitBytes: number;
  storageFileLimit: number;
  storageImageMaxBytes: number;
  storageVideoMaxBytes: number;
  storageFileMaxBytes: number;
}) {
  const details = [
    storageFileLimit > 0 ? { icon: Files, label: `${formatCredits(storageFileLimit)} arquivos armazenados` } : null,
    storageImageMaxBytes > 0 ? { icon: FileImage, label: `Imagem ate ${formatStorageBytes(storageImageMaxBytes)}` } : null,
    storageVideoMaxBytes > 0 ? { icon: FileVideo, label: `Video ate ${formatStorageBytes(storageVideoMaxBytes)}` } : null,
    storageFileMaxBytes > 0 ? { icon: HardDrive, label: `Arquivo ate ${formatStorageBytes(storageFileMaxBytes)}` } : null,
  ].filter((item): item is { icon: LucideIcon; label: string } => Boolean(item));

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-mono text-[11px] font-black uppercase tracking-[0.2em] text-slate-600">
          <HardDrive className="h-4 w-4 text-blue-600" />
          Armazenamento incluso
        </span>
        <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 font-mono text-[11px] font-black uppercase tracking-wide text-blue-700">
          {formatStorageBytes(storageLimitBytes)}
        </span>
      </div>
      {details.length > 0 ? (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {details.map((detail) => {
            const Icon = detail.icon;

            return (
              <span
                key={detail.label}
                className="inline-flex min-h-8 items-center gap-2 rounded-[6px] border border-white/10 bg-slate-950/45 px-2.5 font-mono text-[11px] font-semibold leading-4 text-slate-300"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-cyan-200/80" />
                <span className="min-w-0 truncate">{detail.label}</span>
              </span>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function CheckoutPaymentFeedbackModal({
  feedback,
  onClose,
  onGoDashboard,
  onRetryCard,
  onUsePix,
}: {
  feedback: PaymentFeedbackModalState;
  onClose: () => void;
  onGoDashboard: () => void;
  onRetryCard: () => void;
  onUsePix: () => void;
}) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (feedback.kind === "success") {
    return (
      <DialogFrame onClose={onClose}
        className="fixed inset-0 z-[10000] grid place-items-center overflow-hidden bg-black/75 px-4 py-6 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="billing-success-title"
      >
        <SuccessCelebration />
        <div className="relative w-full max-w-[680px] overflow-hidden rounded-[8px] border border-emerald-200/30 bg-slate-950 shadow-2xl shadow-black/50">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-300 via-cyan-300 to-amber-200" />
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-[8px] border border-slate-600 text-slate-300 transition hover:border-slate-400 hover:text-white"
            aria-label="Fechar aviso"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="px-5 pb-5 pt-8 text-center sm:px-8">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-[8px] border border-emerald-300/40 bg-emerald-400/15 text-emerald-100 shadow-lg shadow-emerald-950/30">
              <Trophy className="h-8 w-8" />
            </div>
            <p className="mt-5 font-mono text-[11px] font-black uppercase tracking-[0.24em] text-emerald-200">
              Pagamento aprovado
            </p>
            <h2 id="billing-success-title" className="mx-auto mt-2 max-w-xl text-[28px] font-black leading-tight text-white sm:text-[34px]">
              {feedback.title}
            </h2>
            <p className="mx-auto mt-3 max-w-[560px] text-sm leading-6 text-slate-300">
              {feedback.description}
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <SuccessMetric label="Compra" value={feedback.planName} />
              <SuccessMetric label="Creditos liberados" value={formatCredits(feedback.credits)} />
              <SuccessMetric label="Total pago" value={formatMoney(feedback.amountBrl)} />
            </div>

            <div className="mt-6 rounded-[8px] border border-cyan-300/25 bg-cyan-400/10 p-4 text-left">
              <div className="flex items-start gap-3">
                <Rocket className="mt-0.5 h-5 w-5 shrink-0 text-cyan-200" />
                <div>
                  <p className="text-sm font-bold text-white">Boas vendas a partir de agora</p>
                  <p className="mt-1 text-sm leading-6 text-blue-800">
                    Sua estrutura esta ativa. Use os creditos para atender melhor, responder com velocidade e transformar cada conversa em uma oportunidade real de crescimento.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="grid gap-2 border-t border-slate-700/80 p-5 sm:grid-cols-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 items-center justify-center rounded-[7px] border border-slate-600 px-4 text-sm font-bold text-slate-100 transition hover:border-cyan-300/60 hover:bg-cyan-300/10"
            >
              Continuar no checkout
            </button>
            <button
              type="button"
              onClick={onGoDashboard}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[7px] bg-emerald-300 px-4 text-sm font-black text-slate-950 transition hover:bg-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4" />
              Ir para o painel
            </button>
          </div>
        </div>
      </DialogFrame>
    );
  }

  if (feedback.kind === "rejected") {
    const rejection = feedback.rejection;

    return (
      <DialogFrame onClose={onClose}
        className="fixed inset-0 z-[10000] grid place-items-center bg-black/75 px-4 py-6 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        aria-labelledby="billing-rejection-title"
      >
        <div className="w-full max-w-[640px] overflow-hidden rounded-[8px] border border-rose-200/25 bg-slate-950 shadow-2xl shadow-black/50">
          <div className="flex items-start justify-between gap-4 border-b border-slate-700/80 p-5">
            <div className="flex items-start gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[8px] border border-rose-300/35 bg-rose-400/12 text-rose-100">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-rose-200">
                  {rejection.label ?? "Pagamento não concluído"}
                </p>
                <h2 id="billing-rejection-title" className="mt-1 text-[22px] font-black leading-tight text-white">
                  {rejection.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  {rejection.description}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] border border-slate-600 text-slate-300 transition hover:border-slate-400 hover:text-white"
              aria-label="Fechar aviso"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4 p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <FeedbackFact
                label="Cobranca"
                tone="success"
                value="Pagamento não confirmado"
              />
              <FeedbackFact
                label="Informação disponível"
                tone="error"
                value={rejection.reason}
              />
            </div>

            <div className="rounded-[8px] border border-amber-300/35 bg-amber-300/10 p-4">
              <p className="text-sm font-bold text-amber-100">O que fazer agora</p>
              <p className="mt-2 text-sm leading-6 text-amber-50/85">
                {rejection.recommendation}
              </p>
            </div>

            <div className="rounded-[8px] border border-slate-700 bg-slate-100 p-4">
              <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-200">
                Proximos passos
              </p>
              <div className="mt-3 space-y-2">
                {rejection.nextSteps.map((step) => (
                  <div key={step} className="flex gap-2 text-sm leading-5 text-slate-300">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300" />
                    <span>{step}</span>
                  </div>
                ))}
              </div>
              {rejection.statusDetail ? (
                <p className="mt-3 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Codigo do provedor: {rejection.statusDetail}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-2 border-t border-slate-700/80 p-5 sm:grid-cols-2">
            <button
              type="button"
              onClick={rejection.retryCardAllowed === false ? onClose : onRetryCard}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[7px] border border-slate-600 px-4 text-sm font-bold text-slate-100 transition hover:border-cyan-300/60 hover:bg-cyan-300/10"
            >
              <RefreshCw className="h-4 w-4" />
              {rejection.retryCardAllowed === false ? "Entendi" : "Tentar outro cartão"}
            </button>
            <button
              type="button"
              onClick={() => {
                onUsePix();
                onClose();
              }}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[7px] bg-cyan-300 px-4 text-sm font-black text-slate-950 transition hover:bg-cyan-200"
            >
              <QrCode className="h-4 w-4" />
              Usar Pix agora
            </button>
          </div>
        </div>
      </DialogFrame>
    );
  }

  return (
    <DialogFrame onClose={onClose}
      className="fixed inset-0 z-[10000] grid place-items-center bg-black/75 px-4 py-6 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="billing-processing-title"
    >
      <div className="w-full max-w-[520px] rounded-[8px] border border-amber-200/25 bg-slate-950 p-5 shadow-2xl shadow-black/50">
        <div className="flex items-start gap-3">
          <InfinityMark size="sm" className="mt-1 text-amber-200" />
          <div>
            <h2 id="billing-processing-title" className="text-lg font-black text-white">{feedback.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">{feedback.description}</p>
          </div>
        </div>
      </div>
    </DialogFrame>
  );
}

function SuccessCelebration() {
  const pieces = [
    "left-[12%] top-[12%] h-3 w-1.5 bg-emerald-300",
    "left-[20%] top-[28%] h-2 w-6 bg-cyan-300",
    "left-[32%] top-[10%] h-4 w-1.5 bg-amber-200",
    "left-[68%] top-[14%] h-2 w-6 bg-emerald-200",
    "left-[82%] top-[26%] h-4 w-1.5 bg-cyan-200",
    "left-[90%] top-[11%] h-3 w-3 bg-amber-300",
    "left-[15%] bottom-[18%] h-4 w-1.5 bg-cyan-300",
    "left-[74%] bottom-[14%] h-3 w-3 bg-emerald-300",
  ];

  return (
    <div className="pointer-events-none absolute inset-0">
      <div className="absolute left-1/2 top-20 h-28 w-28 -translate-x-1/2 animate-ping rounded-full border border-emerald-300/35" />
      <div className="absolute left-[22%] top-[18%] h-20 w-20 animate-ping rounded-full border border-cyan-300/25" />
      <div className="absolute right-[18%] top-[20%] h-24 w-24 animate-ping rounded-full border border-amber-200/25" />
      {pieces.map((className) => (
        <span
          key={className}
          className={cn("absolute animate-bounce rounded-sm shadow-lg shadow-black/25", className)}
        />
      ))}
    </div>
  );
}

function SuccessMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[8px] border border-emerald-300/25 bg-emerald-400/10 p-3 text-left">
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-200">{label}</p>
      <p className="mt-2 truncate text-sm font-black text-white">{value}</p>
    </div>
  );
}

function FeedbackFact({
  label,
  tone,
  value,
}: {
  label: string;
  tone: "success" | "error";
  value: string;
}) {
  return (
    <div className={cn(
      "rounded-[8px] border p-3",
      tone === "success"
        ? "border-emerald-300/30 bg-emerald-400/10"
        : "border-rose-300/30 bg-rose-400/10",
    )}>
      <p className={cn(
        "font-mono text-[11px] font-bold uppercase tracking-[0.18em]",
        tone === "success" ? "text-emerald-200" : "text-rose-200",
      )}>
        {label}
      </p>
      <p className="mt-2 text-sm font-semibold leading-5 text-white">{value}</p>
    </div>
  );
}

function PaymentMethodButton({
  active,
  disabled,
  icon,
  label,
  badge,
  description,
  onClick,
}: {
  active: boolean;
  disabled: boolean;
  icon: ReactNode;
  label: string;
  badge: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={active}
      onClick={onClick}
      className="ch-checkout-method flex w-full flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition-colors sm:p-3"
    >
      <span aria-hidden="true" className="ch-checkout-method-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg">{icon}</span>
      <span className="min-w-0 flex-1"><span className="ch-checkout-method-badge mb-1 block text-[10px] font-bold uppercase tracking-wide">{badge}</span><span className="block text-sm font-semibold">{label}</span><span className="ch-checkout-method-description mt-1 hidden text-xs leading-4 sm:block">{description}</span></span>
      <span aria-hidden="true" className="ch-checkout-method-indicator hidden h-5 w-5 shrink-0 items-center justify-center rounded-full border">{active ? <span className="h-2 w-2 rounded-full bg-current" /> : null}</span>
    </button>
  );
}

function CartRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1">
      <span className="text-xs text-slate-600">{label}</span>
      <span className="shrink-0 text-xs font-semibold text-slate-900">{value}</span>
    </div>
  );
}

function buildPaymentStatusNotice(paymentStatus: string, providerLabel: string): NoticeState {
  if (paymentStatus === "approved") {
    return {
      tone: "success",
      message: "Pagamento confirmado. Confira a liberação da compra no painel.",
    };
  }

  if (paymentStatus === "rejected") {
    return {
      tone: "error",
      message: "Pagamento não concluído. Confira a orientação antes de tentar novamente.",
    };
  }

  if (paymentStatus === "in_process") {
    return {
      tone: "warning",
      message: `Pagamento em analise. Assim que o ${providerLabel} confirmar, os creditos serao liberados.`,
    };
  }

  return null;
}

function PixPanel({
  checking,
  copied,
  loading,
  onCopy,
  onGenerate,
  onRefresh,
  pix,
}: {
  checking: boolean;
  copied: boolean;
  loading: boolean;
  onCopy: () => void;
  onGenerate: () => void;
  onRefresh: () => void;
  pix: PixState;
}) {
  const busy = loading || checking;

  return (
    <div className="mt-5">
      <button
        type="button"
        onClick={pix.qrCode ? onRefresh : onGenerate}
        disabled={busy}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-[8px] bg-cyan-300 px-4 text-sm font-black text-slate-950 transition hover:bg-cyan-200 disabled:cursor-wait disabled:opacity-70"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}
        {loading ? "Gerando Pix" : checking ? "Consultando Pix" : pix.qrCode ? "Atualizar Pix" : "Gerar Pix"}
      </button>

      {pix.qrCodeBase64 ? (
        <div className="mt-5 flex justify-center rounded-[8px] border border-slate-700 bg-white p-4">
          <Image
            src={`data:image/png;base64,${pix.qrCodeBase64}`}
            alt="QR Code Pix"
            width={220}
            height={220}
            unoptimized
            className="h-[220px] w-[220px]"
          />
        </div>
      ) : null}

      {pix.qrCode ? (
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-slate-300" htmlFor="billing-pix-code">
              Pix copia e cola
            </label>
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex min-h-8 items-center gap-2 rounded-[8px] border border-cyan-300/35 px-3 text-xs font-semibold text-cyan-100 transition hover:bg-cyan-400/10"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
          <textarea
            id="billing-pix-code"
            readOnly
            value={pix.qrCode}
            className="mt-2 h-28 w-full resize-none rounded-[8px] border border-slate-700 bg-slate-900 p-3 text-xs leading-5 text-cyan-50 outline-none"
          />
        </div>
      ) : null}

      {pix.ticketUrl ? (
        <a
          href={pix.ticketUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-[8px] border border-cyan-300/35 px-4 text-xs font-bold text-cyan-100 transition hover:bg-cyan-400/10"
        >
          Abrir comprovante Pix
        </a>
      ) : null}
    </div>
  );
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function formatCredits(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatStorageBytes(value: number) {
  const bytes = Math.max(0, Number.isFinite(value) ? value : 0);
  const units = ["B", "KB", "MB", "GB", "TB"];
  let nextValue = bytes;
  let unitIndex = 0;

  while (nextValue >= 1024 && unitIndex < units.length - 1) {
    nextValue /= 1024;
    unitIndex += 1;
  }

  const maximumFractionDigits = nextValue >= 10 || unitIndex === 0 ? 0 : 1;
  return `${new Intl.NumberFormat("pt-BR", { maximumFractionDigits }).format(nextValue)} ${units[unitIndex]}`;
}
