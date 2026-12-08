export type SupplierBillingModel =
  | "local_free"
  | "postpaid"
  | "subscription_quota"
  | "prepaid_official"
  | "manual_alert_only";

export interface SupplierReplenishmentPolicy {
  providerId: string;
  billingModel: SupplierBillingModel;
  autoReplenishEnabled: boolean;
  minQuotaThreshold: number;
  replenishBatchSize: number;
  maxPerPurchaseBrl: number;
  maxDailyBrl: number;
  maxMonthlyBrl: number;
}

export const DEFAULT_REPLENISHMENT_POLICIES: SupplierReplenishmentPolicy[] = [
  {
    providerId: "local",
    billingModel: "local_free",
    autoReplenishEnabled: false,
    minQuotaThreshold: 0,
    replenishBatchSize: 0,
    maxPerPurchaseBrl: 0,
    maxDailyBrl: 0,
    maxMonthlyBrl: 0,
  },
  {
    providerId: "bigdatacorp",
    billingModel: "postpaid",
    autoReplenishEnabled: false,
    minQuotaThreshold: 0,
    replenishBatchSize: 0,
    maxPerPurchaseBrl: 0,
    maxDailyBrl: 0,
    maxMonthlyBrl: 0,
  },
  {
    providerId: "serpapi",
    billingModel: "subscription_quota",
    autoReplenishEnabled: false,
    minQuotaThreshold: 100,
    replenishBatchSize: 1000,
    maxPerPurchaseBrl: 0,
    maxDailyBrl: 0,
    maxMonthlyBrl: 0,
  },
];
