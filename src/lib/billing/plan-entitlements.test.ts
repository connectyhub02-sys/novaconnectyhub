import { describe, expect, it } from "vitest";
import {
  planFeatureDefinitions,
  resolveMetaSocialChannelsEntitlement,
  resolvePlanFeatureEntitlement,
  resolveTrafficManagerEntitlement,
} from "./plan-entitlements";

const allFeatureCodes = Object.keys(planFeatureDefinitions) as Array<keyof typeof planFeatureDefinitions>;

describe("resolvePlanFeatureEntitlement", () => {
  it("allows every feature during active trial", () => {
    for (const featureCode of allFeatureCodes) {
      const entitlement = resolvePlanFeatureEntitlement(featureCode, {
        planCode: "trial",
        organizationStatus: "trial",
        billingState: "trial_active",
      });

      expect(entitlement.allowed).toBe(true);
      expect(entitlement.reason).toBe("trial_active");
    }
  });

  it("allows every feature on every active commercial plan with and without billing context", () => {
    for (const planCode of ["start", "starter", "pro", "scale"]) {
      for (const featureCode of allFeatureCodes) {
        for (const billingState of [undefined, "paid_active"] as const) {
          const access = resolvePlanFeatureEntitlement(featureCode, {planCode, organizationStatus: "active", billingState});
          expect(access.allowed, `${planCode}/${featureCode}`).toBe(true);
          expect(access.requiredPlanCodes).toEqual(["starter", "pro", "scale"]);
        }
      }
    }
  });
  it("preserves inactive accounts and exhausted AI credits", () => {
    for (const planCode of ["starter", "pro", "scale"]) {
      expect(resolvePlanFeatureEntitlement("ai_traffic_manager", {planCode, billingState: "paid_no_credits"}).allowed).toBe(false);
      expect(resolvePlanFeatureEntitlement("meta_ads_analytics", {planCode, organizationStatus: "suspended"}).allowed).toBe(false);
    }
    expect(resolvePlanFeatureEntitlement("ai_traffic_manager", {planCode: "trial", organizationStatus: "trial_expired"}).allowed).toBe(false);
  });

  it("blocks paid plans when billing access is inactive", () => {
    const entitlement = resolvePlanFeatureEntitlement("meta_ads_analytics", {
      planCode: "scale",
      organizationStatus: "active",
      billingState: "paid_expired",
    });

    expect(entitlement.allowed).toBe(false);
    expect(entitlement.reason).toBe("billing_blocked");
  });

  it("makes Google available in all active plans despite legacy custom exclusions", () => {
    for (const planCode of ["start", "starter", "pro", "scale"]) {
      for (const billingState of [undefined, "paid_active", "paid_no_credits"] as const) {
        expect(resolvePlanFeatureEntitlement("google_ads_analytics", {
          planCode, organizationStatus: "active", billingState,
          featureOverrides: { google_ads_analytics: false },
        }).allowed).toBe(true);
      }
    }
  });

  it("keeps account restrictions while granting plan features to custom contracts", () => {
    for (const billingState of ["paid_expired", "trial_expired", "inactive"] as const) {
      expect(resolvePlanFeatureEntitlement("google_ads_analytics", {
        planCode: "scale", organizationStatus: "active", billingState,
        featureOverrides: { google_ads_analytics: true },
      }).allowed).toBe(false);
    }
    expect(resolvePlanFeatureEntitlement("google_ads_analytics", {
      planCode: "scale", organizationStatus: "suspended",
      featureOverrides: { google_ads_analytics: false },
    }).allowed).toBe(false);
    expect(resolvePlanFeatureEntitlement("google_ads_analytics", {
      planCode: "unknown", organizationStatus: "active",
      featureOverrides: { google_ads_analytics: false },
    }).allowed).toBe(false);
    expect(resolvePlanFeatureEntitlement("meta_ads_analytics", {
      planCode: "scale", organizationStatus: "active",
      featureOverrides: { meta_ads_analytics: false },
    }).allowed).toBe(true);
  });

  it("includes every plan feature even when a legacy custom contract excludes all of them", () => {
    const featureOverrides = Object.fromEntries(allFeatureCodes.map(code => [code, false]));
    for (const planCode of ["start", "starter", "pro", "scale"]) {
      for (const featureCode of allFeatureCodes) {
        for (const billingState of [undefined, "paid_active"] as const) {
          expect(resolvePlanFeatureEntitlement(featureCode, { planCode, organizationStatus: "active", billingState, featureOverrides }).allowed, `${planCode}/${featureCode}`).toBe(true);
        }
        expect(resolvePlanFeatureEntitlement(featureCode, { planCode, billingState: "paid_expired", featureOverrides }).allowed).toBe(false);
      }
    }
  });
});

describe("Google traffic assistant access", () => {
  const input = { planCode: "scale", organizationStatus: "active", featureOverrides: { google_ads_analytics: false, ai_traffic_manager: false } };
  it("includes both traffic assistants in the active custom plan", () => {
    expect(resolveTrafficManagerEntitlement("google", input).allowed).toBe(true);
    expect(resolveTrafficManagerEntitlement("meta", input).allowed).toBe(true);
  });
  it("still requires credits and an active account for AI", () => {
    for (const billingState of ["paid_no_credits", "paid_expired", "inactive"] as const) {
      expect(resolveTrafficManagerEntitlement("google", { ...input, billingState }).allowed).toBe(false);
    }
    expect(resolveTrafficManagerEntitlement("google", { ...input, organizationStatus: "suspended" }).allowed).toBe(false);
  });
});

describe("resolveMetaSocialChannelsEntitlement", () => {
  it("allows Meta social channels during active trial", () => {
    const entitlement = resolveMetaSocialChannelsEntitlement({
      planCode: "trial",
      organizationStatus: "trial",
      billingState: "trial_active",
    });

    expect(entitlement.allowed).toBe(true);
    expect(entitlement.reason).toBe("trial_active");
  });

  it("allows Meta social channels on starter after trial", () => {
    const entitlement = resolveMetaSocialChannelsEntitlement({
      planCode: "starter",
      organizationStatus: "active",
      billingState: "paid_active",
    });

    expect(entitlement.allowed).toBe(true);
    expect(entitlement.reason).toBe("allowed");
  });

  it("allows Meta social channels on pro and scale", () => {
    expect(resolveMetaSocialChannelsEntitlement({
      planCode: "pro",
      organizationStatus: "active",
      billingState: "paid_active",
    }).allowed).toBe(true);

    expect(resolveMetaSocialChannelsEntitlement({
      planCode: "scale",
      organizationStatus: "active",
      billingState: "paid_active",
    }).allowed).toBe(true);
  });
});
