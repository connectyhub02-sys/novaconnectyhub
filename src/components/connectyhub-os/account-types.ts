import type { AccountPaymentNotice } from "@/lib/billing/account-payment-notice";

export type BillingAccessClientStatus = {
  state: "trial_active" | "trial_low_credits" | "trial_no_credits" | "trial_expired" | "paid_active" | "paid_no_credits" | "paid_expired" | "inactive";
  canUseBillableFeatures: boolean;
  balanceCredits: number;
  trialDaysRemaining: number | null;
  includedCredits: number;
  usedCredits: number;
  bannerTone: "green" | "amber" | "rose" | "cyan";
  bannerTitle: string;
  bannerDescription: string;
  ctaLabel: string;
  ctaHref: string;
  trialStartsAt: string | null;
  trialEndsAt: string | null;
  planCode: string | null;
  organizationStatus: string | null;
};

type AccountCompletionStatus = {
  isComplete: boolean;
  missingFields: string[];
  fullName: string | null;
  email: string | null;
  phone: string | null;
  phoneNormalized: string | null;
  phoneVerified: boolean;
  phoneWhatsappExists: boolean | null;
  cpfPreview: string | null;
  signupCompletedAt: string | null;
  isPlatformAdmin: boolean;
};

export type AccountData = {
  profile: {
    id: string;
    email: string | null;
    fullName: string | null;
    phone: string | null;
    phoneNormalized: string | null;
    phoneVerified: boolean;
    phoneWhatsappExists: boolean | null;
    cpfPreview: string | null;
    signupCompletedAt: string | null;
    companyName: string | null;
    avatarUrl: string | null;
    /** The person sent this picture; otherwise it follows their WhatsApp. */
    avatarChosen?: boolean;
    completion: AccountCompletionStatus;
  };
  organization: {
    id: string;
    name: string;
    slug: string | null;
    role: string;
    planCode: string;
    status: string;
  } | null;
  billingAccess: BillingAccessClientStatus;
  wallet: {
    balanceCredits: number;
    reservedCredits: number;
    lifetimePurchasedCredits: number;
    lifetimeUsedCredits: number;
    status: string;
    updatedAt: string | null;
  };
  subscriptions: Array<{
    id: string;
    planCode: string;
    planName: string;
    autoChargeDisabled?: boolean;
    status: string;
    billingProvider: string | null;
    payerEmail: string | null;
    monthlyPriceBrl: number;
    includedCredits: number;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    nextBillingAt: string | null;
    canceledAt: string | null;
    createdAt: string | null;
    updatedAt: string | null;
    checkoutHref: string | null;
  }>;
  payments: Array<{
    id: string;
    invoiceId: string | null;
    subscriptionId: string | null;
    provider: string | null;
    providerPaymentId: string | null;
    providerStatus: string | null;
    attemptNotice?: AccountPaymentNotice | null;
    status: string;
    amountBrl: number;
    paidAt: string | null;
    createdAt: string | null;
    updatedAt: string | null;
    invoiceStatus: string | null;
    invoiceDueAt: string | null;
    invoiceTotalBrl: number;
    providerInvoiceId: string | null;
    planCode: string | null;
    planName?: string | null;
    invoiceHref: string | null;
    receiptUrl: string | null;
    checkoutHref: string | null;
  }>;
  creditTransactions: Array<{
    id: string;
    type: string;
    amountCredits: number;
    balanceAfterCredits: number;
    provider: string | null;
    description: string | null;
    createdAt: string | null;
  }>;
  usageEvents: Array<{
    id: string;
    featureCode: string | null;
    publicCategory: string;
    chargeCredits: number;
    createdAt: string | null;
  }>;
  usageSummary: {
    balanceCredits: number;
    referenceCredits?: number;
    /** Replies the balance covers at the recent average; absent when unknown. */
    estimatedReplies?: number | null;
    includedCredits: number;
    usedCredits: number;
    remainingCredits: number;
    totalChargeCredits30d: number;
    todayChargeCredits: number;
    eventCount30d: number;
    lastEventAt: string | null;
    byCategory: Array<{
      category: string;
      chargeCredits: number;
      events: number;
    }>;
  };
  cycles: Array<{
    id: string;
    planCode: string | null;
    planName: string | null;
    cycleStart: string | null;
    cycleEnd: string | null;
    includedCredits: number;
    usedCredits: number;
    overageCredits: number;
    status: string;
    createdAt: string | null;
  }>;
  actions: {
    plansHref: string;
    pendingCheckoutHref: string | null;
  };
};

export type AccountApiResponse = {
  account?: AccountData;
  error?: string;
};
