import {consultationMoney} from '@/lib/intelligence/money';
import { billingTermsLabel } from "@/lib/billing/commercial-terms";
import { readCheckoutCommercialTerms } from "@/lib/billing/plan-checkout";
import { PlatformOffers } from "@/components/commerce/platform-offers";
import { campaignPriceNotice, type CampaignPricing } from "@/lib/commerce/campaigns";
import { readCheckoutPlanAmounts } from "@/lib/billing/plan-discounts";
import { recordPlatformCustomerEvent } from "@/lib/billing/customer-journey";

import Script from "next/script";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BillingPlanCheckout } from "@/components/connectyhub-os/billing-plan-checkout";
import { ConnectyShell } from "@/components/connectyhub-os/connecty-shell";
import { AccountCompletionRequiredError, assertAccountComplete } from "@/lib/account/signup-completion";
import {
  loadBillingCheckoutBumps,
  loadBillingCheckoutIntent,
  readBillingCheckoutPixData,
  readSelectedBillingCheckoutBumpCodesForCatalog,
  resolveBillingCheckoutProvider,
} from "@/lib/billing/plan-checkout";
import { loadMercadoPagoPlatformBillingConfig, normalizeCurrencyAmount } from "@/lib/sales-catalog/mercado-pago";
import { ensureStarterOrganization, getCurrentWorkspace } from "@/lib/supabase/profile";
import { createServiceClient } from "@/lib/supabase/service";
import { buildBillingPaymentFailureCopy } from "@/lib/billing/payment-feedback";
import { ContractDevelopmentSummary } from "@/components/connectyhub-os/contract-development-summary";
import { readContractDevelopmentScope } from "@/lib/billing/contract-development";





const mercadoPagoSecurityScriptAttributes: Record<string, string> = {
  view: "checkout",
};
const pagBankCheckoutSdkUrl = "https://assets.pagseguro.com.br/checkout-sdk-js/rc/dist/browser/pagseguro.min.js";

export default async function DashboardBillingCheckoutPage({
  params, videoServiceCheckout = false,
}: {
  videoServiceCheckout?: boolean;
  params: Promise<{ subscriptionId: string }>;
}) {
  await connection();
  const { subscriptionId } = await params;
  const checkoutPath = `${videoServiceCheckout ? "/contratar/videos/pagamento" : "/dashboard/planos/checkout"}/${subscriptionId}`;
  const workspace = await getCurrentWorkspace({ allowRestricted: true });

  if (!workspace) {
    redirect(`/login?next=${encodeURIComponent(checkoutPath)}`);
  }

  const organization = workspace.organization ?? await ensureStarterOrganization();

  if (!organization) {
    redirect("/dashboard/planos");
  }

  const client = createServiceClient();

  try {
    await assertAccountComplete({ userId: workspace.user.id, client });
  } catch (error) {
    if (error instanceof AccountCompletionRequiredError) {
      redirect(`/dashboard/minha-conta?complete=1&next=${encodeURIComponent(checkoutPath)}`);
    }

    throw error;
  }

  const intent = await loadBillingCheckoutIntent(client, {
    organizationId: organization.id,
    subscriptionId,
  });
  if (intent) await recordPlatformCustomerEvent(client, { userId: workspace.user.id, eventType: "checkout_viewed", sourceId: intent.payment.id, payload: { subscription_id: intent.subscription.id, product_id: intent.payment.payload?.purchase_product_id ?? null } });
  const videoTerms=(intent?.payment.payload?.commercial_terms??{}) as Record<string,unknown>;
  const nextVideoCycle=Number(videoTerms.video_paid_cycle??1)+1;
  const videoRenewal=(cycle:number)=>(Math.round(Number(videoTerms.video_base_brl)*(videoTerms.video_progressive?100-Math.min(cycle*5,15):100))/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
  const isPublishing = intent?.plan.plan_code === "social_publishing";
  const isVideo = intent?.plan.plan_code.startsWith("video_") === true;
  const isIntelligence = videoTerms.intelligence_service === true;
  const availableBumps = (isVideo||isPublishing||isIntelligence) ? [] : await loadBillingCheckoutBumps(client, intent ?? undefined);
  const billingProvider = resolveBillingCheckoutProvider(intent);
  const failedAttempt = intent?.payment.status === "rejected" && billingProvider === "asaas"
    ? await client.from("billing_card_attempts").select("state,diagnostic")
        .eq("organization_id", organization.id).eq("payment_id", intent.payment.id)
        .order("created_at", { ascending: false }).limit(1).maybeSingle()
    : null;
  const initialPaymentFailure = failedAttempt?.data
    ? buildBillingPaymentFailureCopy("asaas", failedAttempt.data.state, failedAttempt.data.diagnostic)
    : null;
  const publicKey = billingProvider === "mercado_pago"
    ? await loadMercadoPagoPlatformBillingConfig({ client })
        .then((config) => config.publicKey)
        .catch(() => null)
    : null;
  const developmentScope = intent ? readContractDevelopmentScope(intent.payment.payload?.commercial_terms) : null;

  const Shell = videoServiceCheckout ? VideoCheckoutShell : ConnectyShell;
  return (
    <Shell
      activeHref={intent?.payment.payload?.purchase_kind === "product" ? "/dashboard/meus-produtos" : "/dashboard/planos"}
      isPlatformAdmin={workspace.profile.isPlatformAdmin}
      mode="client"
      userAvatarUrl={workspace.profile.avatarUrl}
      userLabel={workspace.profile.email ?? undefined}
      workspaceName={organization.name ?? workspace.profile.companyName ?? "Workspace"}
    >
      {billingProvider === "mercado_pago" ? (
        <Script
          id="mercado-pago-security"
          src="https://www.mercadopago.com/v2/security.js"
          strategy="afterInteractive"
          {...mercadoPagoSecurityScriptAttributes}
        />
      ) : null}
      {billingProvider === "pagbank" ? (
        <Script
          id="pagbank-checkout-sdk"
          src={pagBankCheckoutSdkUrl}
          strategy="afterInteractive"
        />
      ) : null}

      {!intent ? (
        <section className="rounded-[8px] border border-rose-300/25 bg-rose-950/20 p-6">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-rose-200">
            Checkout indisponivel
          </div>
          <h1 className="mt-3 text-2xl font-black text-white">Nao encontramos este checkout</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
            Volte para a tela de planos e gere uma nova tentativa de pagamento.
          </p>
          <Link
            href={isIntelligence ? "/dashboard/consultas?tab=creditos" : isVideo ? "/dashboard/meus-produtos" : "/dashboard/planos"}
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-[8px] bg-cyan-300 px-4 text-sm font-bold text-slate-950"
          >
            {isVideo ? "Minhas compras" : "Ver planos"}
          </Link>
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Finalize sua compra</h1>
            </div>
            <Link
              href={isIntelligence ? "/dashboard/consultas?tab=creditos" : isVideo ? "/dashboard/meus-produtos" : "/dashboard/planos"}
              className="inline-flex min-h-10 items-center justify-center rounded-[8px] border border-white/10 px-4 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
            >
              {isVideo ? "Minhas compras" : "Ver planos"}
            </Link>
          </div>

          {!isIntelligence && !isVideo && !isPublishing && (intent.payment.payload?.campaign_pricing ? <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">{campaignPriceNotice(intent.payment.payload.campaign_pricing as CampaignPricing)}</p> : ["pending", "rejected"].includes(intent.payment.status) ? <PlatformOffers planCode={String(intent.payment.payload?.purchase_product_id ?? intent.targetPlanCode)} subscriptionId={subscriptionId}/> : null) }
          <BillingPlanCheckout
            serviceSummary={isIntelligence ? `Saldo de ${consultationMoney(Number(videoTerms.intelligence_credits))} para consultas, separado de IA e voz. O saldo pago permanece disponível ao cancelar a renovação.` : isVideo ? `${videoTerms.video_edit_quantity} edições + ${videoTerms.video_clone_quantity} clones. Produção contratada separadamente do plano do agente.` : isPublishing ? "Publicação e agendamento nas redes desta empresa. Sem agente, gestão humana ou créditos de IA incluídos." : undefined}
            renewalScheduleLabel={isVideo && videoTerms.billing_cycle === "recurring" ? `Próximo ciclo: ${videoRenewal(nextVideoCycle)}. ${nextVideoCycle<3?`A partir do 3º ciclo pago: ${videoRenewal(3)} por mês.`:"Por mês, conforme as condições aceitas."}` : undefined}
            successPath={(intent?.payment.payload?.commercial_terms as Record<string, unknown> | undefined)?.intelligence_service === true ? "/dashboard/consultas?payment=confirmed" : isVideo ? "/dashboard/meus-videos" : isPublishing ? "/dashboard/meus-produtos/assinatura-publicacao" : undefined}
            contractScope={isIntelligence ? <div className="rounded-lg bg-blue-50 p-4 text-sm">Pacote de Consultas e Pesquisa. {videoTerms.billing_cycle === "recurring" ? "Renovação mensal até cancelamento." : "Compra avulsa, sem renovação."} Desconto de {Number(videoTerms.intelligence_discount_percent ?? 0)}% em serviços elegíveis durante o período pago. Nenhum plano de agentes é incluído. Cada consulta informa seu custo antes da execução.</div> : isVideo ? <div className="space-y-3 rounded-lg bg-blue-50 p-4 text-sm"><p>{String(videoTerms.video_edit_quantity)} edições + {String(videoTerms.video_clone_quantity)} clones. Após a confirmação do pagamento, acesse seu pedido em Minhas compras.</p><div><div>Condições da produção aceitas nesta compra</div><p className="mt-2 whitespace-pre-wrap">{String(videoTerms.video_terms??"")}</p></div></div> : isPublishing ? <div className="rounded-lg bg-blue-50 p-4 text-sm"><div>Condições da publicação aceitas</div><p className="mt-3 whitespace-pre-wrap">{String(videoTerms.publishing_terms??"")}</p></div> : developmentScope ? <ContractDevelopmentSummary scope={developmentScope} title="Desenvolvimento incluído nesta cobrança" /> : null}
            purchaseKind={intent.payment.payload?.purchase_kind === "product" ? "product" : "plan"}
            renewal={intent.checkoutKind === "renewal"}
            commercialLabel={billingTermsLabel(readCheckoutCommercialTerms(intent))}
            subscriptionId={intent.subscription.id}
            planCode={intent.plan.plan_code}
            planName={intent.plan.name}
            planAmountBrl={readCheckoutPlanAmounts(intent).amount}
            planListAmountBrl={readCheckoutPlanAmounts(intent).listAmount}
            renewalPlanAmountBrl={readCheckoutCommercialTerms(intent).billingCycle === "recurring" ? readCheckoutPlanAmounts(intent).renewalAmount : null}
            firstPurchaseDiscountPercent={readCheckoutPlanAmounts(intent).firstPurchaseDiscountPercent}
            includedCredits={normalizeCurrencyAmount(intent.plan.included_credits) ?? 0}
            storageLimitBytes={normalizePlanNumber(intent.plan.storage_limit_bytes)}
            storageFileLimit={normalizePlanNumber(intent.plan.storage_file_limit)}
            storageImageMaxBytes={normalizePlanNumber(intent.plan.storage_image_max_bytes)}
            storageVideoMaxBytes={normalizePlanNumber(intent.plan.storage_video_max_bytes)}
            storageFileMaxBytes={normalizePlanNumber(intent.plan.storage_file_max_bytes)}
            payerEmail={intent.subscription.payer_email}
            payerPhone={workspace.profile.phone}
            subscriptionStatus={intent.subscription.status}
            paymentStatus={intent.payment.status}
            initialPaymentFailure={initialPaymentFailure}
            initialProviderPaymentId={intent.payment.provider_payment_id}
            billingProvider={billingProvider}
            cardPublicKey={publicKey}
            availableBumps={availableBumps}
            initialSelectedBumpCodes={readSelectedBillingCheckoutBumpCodesForCatalog(intent, availableBumps)}
            initialPixQrCode={readBillingCheckoutPixData(intent).pixQrCode}
            initialPixQrCodeBase64={readBillingCheckoutPixData(intent).pixQrCodeBase64}
            initialPixTicketUrl={readBillingCheckoutPixData(intent).pixTicketUrl}
          />
        </section>
      )}
    </Shell>
  );
}

function normalizePlanNumber(value: number | string | null | undefined) {
  const normalized = typeof value === "number" ? value : Number(String(value ?? "").replace(",", "."));
  return Number.isFinite(normalized) ? normalized : 0;
}

function VideoCheckoutShell({children}: {children: import("react").ReactNode}) { return <main className="min-h-screen bg-slate-50 p-4 text-slate-900"><div className="mx-auto max-w-3xl"><p className="py-5 font-semibold">ConnectyHub · Pagamento da produção</p>{children}</div></main>; }
