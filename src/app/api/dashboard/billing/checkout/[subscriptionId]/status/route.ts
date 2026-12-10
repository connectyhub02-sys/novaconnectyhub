import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import {
  isBillingCheckoutPayable,
  loadBillingCheckoutIntent,
  readBillingCheckoutPixData,
  resolveBillingCheckoutProvider,
  type BillingCheckoutIntent,
} from "@/lib/billing/plan-checkout";
import {
  processPlatformBillingAsaasWebhook,
  processPlatformBillingMercadoPagoWebhook,
  processPlatformBillingPagBankWebhook,
} from "@/lib/billing/platform-billing-webhook";
import { getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { loadNativeBillingSnapshot, processNativeBillingWebhook, reconcileNativeBillingAttempt } from "@/lib/billing/native-card-checkout";
import { loadAsaasPlatformBillingConfig } from "@/lib/sales-catalog/asaas";
import { buildBillingPaymentFailureCopy } from "@/lib/billing/payment-feedback";
import { billingUsesPix } from "@/lib/billing/pix-creation";
import type { RejectedPaymentCopy } from "@/components/checkout/mercado-pago-card-brick";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ subscriptionId: string }> },
) {
  const { subscriptionId } = await context.params;
  const workspace = await getCurrentWorkspace({ allowRestricted: true, account: true });

  if (!workspace?.organization) {
    return NextResponse.json({ error: "Sessao obrigatoria." }, { status: 401 });
  }

  const client = createServiceClient();

  try {
    let intent = await loadBillingCheckoutIntent(client, {
      organizationId: workspace.organization.id,
      subscriptionId,
    });

    if (!intent) {
      return NextResponse.json({ error: "Checkout de plano nao encontrado." }, { status: 404 });
    }

    let nativeAttempt = false;
    let rejection: RejectedPaymentCopy | null = null;
    if (resolveBillingCheckoutProvider(intent) === "asaas") {
      const snapshot = await loadNativeBillingSnapshot(client, workspace.organization.id, subscriptionId);
      const managedReference = intent.payment.payload?.managed_external_reference;
      if (managedReference && intent.payment.provider_payment_id) {
        nativeAttempt = true;
        const config = await loadAsaasPlatformBillingConfig({client});
        await processNativeBillingWebhook(client,{payment:{id:intent.payment.provider_payment_id,externalReference:managedReference}},config.webhookSecret);
        intent = (await loadNativeBillingSnapshot(client, workspace.organization.id, subscriptionId)).intent;
      } else if (snapshot.attempt && !billingUsesPix(intent.payment.payload)) {
        nativeAttempt = true;
        await reconcileNativeBillingAttempt(client, snapshot.attempt.id);
        const refreshed = await loadNativeBillingSnapshot(client, workspace.organization.id, subscriptionId);
        intent = refreshed.intent;
        if (intent.payment.status === "rejected" && refreshed.attempt) {
          rejection = buildBillingPaymentFailureCopy("asaas", refreshed.attempt.state, refreshed.attempt.diagnostic);
        }
      }
    }
    const providerPaymentId = readProviderPaymentId(intent);
    let reconciliation: {
      processingStatus: string;
      providerStatus: string | null;
      reason: string | null;
    } | null = null;

    if (!nativeAttempt && providerPaymentId && shouldReconcileProviderPayment(intent) && !shouldSkipHostedAsaasCheckoutPoll(intent, providerPaymentId)) {
      const provider = resolveBillingCheckoutProvider(intent);
      const processor = provider === "asaas"
        ? processPlatformBillingAsaasWebhook
        : provider === "pagbank"
        ? processPlatformBillingPagBankWebhook
        : processPlatformBillingMercadoPagoWebhook;
      const result = await processor(client, {
        dataId: providerPaymentId,
        eventType: "payment",
        action: "dashboard.status_poll",
        providerEventId: null,
        requestId: `dashboard-status-${Date.now()}`,
        payload: {
          source: "dashboard_billing_checkout_status",
          subscription_id: intent.subscription.id,
          invoice_id: intent.invoice.id,
          payment_id: intent.payment.id,
        },
      });

      reconciliation = {
        processingStatus: result.processingStatus,
        providerStatus: result.providerStatus,
        reason: result.reason,
      };

      intent = await loadBillingCheckoutIntent(client, {
        organizationId: workspace.organization.id,
        subscriptionId,
      });

      if (!intent) {
        return NextResponse.json({ error: "Checkout de plano nao encontrado apos conciliacao." }, { status: 404 });
      }
    }

    if (isCheckoutConfirmed(intent)) {
      revalidatePath(`/dashboard/planos/checkout/${subscriptionId}`);
      revalidatePath("/dashboard/planos");
    }

    return NextResponse.json({
      ok: true,
      subscriptionStatus: intent.subscription.status,
      invoiceStatus: intent.invoice.status,
      paymentStatus: intent.payment.status,
      providerStatus: intent.payment.provider_status,
      providerPaymentId: readProviderPaymentId(intent),
      provider: resolveBillingCheckoutProvider(intent),
      payable: isBillingCheckoutPayable(intent),
      confirmed: isCheckoutConfirmed(intent),
      rejection,
      reconciliation,
      ...readBillingCheckoutPixData(intent),
    });
  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : "Nao foi possivel consultar o status do checkout.",
    }, { status: 502 });
  }
}

function shouldReconcileProviderPayment(intent: BillingCheckoutIntent) {
  if (isCheckoutConfirmed(intent)) return false;
  const providerStatus = intent.payment.provider_status?.trim() ?? "";
  const upperProviderStatus = providerStatus.toUpperCase();

  return isBillingCheckoutPayable(intent)
    || ["pending", "in_process", "rejected"].includes(intent.payment.status)
    || ["pending", "in_process", "approved", "authorized"].includes(providerStatus)
    || ["PENDING", "RECEIVED", "CONFIRMED", "CHECKOUT_PAID", "CHECKOUT_CREATED"].includes(upperProviderStatus);
}

function shouldSkipHostedAsaasCheckoutPoll(intent: BillingCheckoutIntent, providerPaymentId: string) {
  if (resolveBillingCheckoutProvider(intent) !== "asaas") return false;
  const asaasPaymentId = readString(intent.payment.payload?.asaas_payment_id)
    ?? readString(intent.invoice.metadata?.asaas_payment_id)
    ?? readString(intent.subscription.metadata?.asaas_payment_id);
  if (asaasPaymentId) return false;

  const checkoutId = readString(intent.payment.payload?.asaas_checkout_id)
    ?? readString(intent.invoice.metadata?.asaas_checkout_id)
    ?? readString(intent.subscription.metadata?.asaas_checkout_id);

  return Boolean(checkoutId && checkoutId === providerPaymentId);
}

function isCheckoutConfirmed(intent: BillingCheckoutIntent) {
  return intent.invoice.status === "paid"
    || intent.payment.status === "approved";
}

function readProviderPaymentId(intent: BillingCheckoutIntent) {
  if (resolveBillingCheckoutProvider(intent) === "asaas") {
    return readString(intent.payment.payload?.asaas_payment_id)
      ?? readString(intent.invoice.metadata?.asaas_payment_id)
      ?? readString(intent.subscription.metadata?.asaas_payment_id)
      ?? intent.payment.provider_payment_id
      ?? readString(intent.payment.payload?.provider_payment_id)
      ?? readString(intent.payment.payload?.asaas_checkout_id)
      ?? readString(intent.invoice.metadata?.asaas_checkout_id)
      ?? readString(intent.subscription.metadata?.asaas_checkout_id);
  }

  if (resolveBillingCheckoutProvider(intent) === "pagbank") {
    return readString(intent.payment.payload?.pagbank_order_id)
      ?? readString(intent.payment.payload?.provider_order_id)
      ?? intent.payment.provider_payment_id
      ?? readString(intent.payment.payload?.provider_payment_id)
      ?? readString(intent.invoice.metadata?.pagbank_order_id)
      ?? readString(intent.subscription.metadata?.pagbank_order_id);
  }

  return intent.payment.provider_payment_id
    ?? readString(intent.payment.payload?.provider_payment_id)
    ?? readString(intent.invoice.metadata?.provider_payment_id)
    ?? readString(intent.subscription.metadata?.provider_payment_id);
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
