import { intelligenceRetention } from '@/lib/intelligence/retention';
import { intelligenceBatchFunction } from "@/lib/intelligence/batch-jobs";
import {coexistenceFunctions} from './coexistence';
import { loadBillingReliability, billingReliabilityIssues } from "@/lib/billing/reliability";
import { queueDueSocialFollowUps } from "@/lib/meta/social-follow-up";
import { pauseSuspendedWhatsappCampaigns } from "@/lib/whatsapp/contract-campaign-guard";
import { processStoreRenewals } from "@/lib/commerce/store-renewals";
import { inngest } from "./client";
import {
  getWhatsappAgentRunDelaySeconds,
  getWhatsappAgentRunRemainingDebounceSeconds,
  processQueuedWhatsappAgentRuns,
  processWhatsappAgentRun,
} from "@/lib/whatsapp/agent-runtime";
import {
  processMetaSocialAgentRun,
  processQueuedMetaSocialAgentRuns,
} from "@/lib/meta/social-agent-queue";
import {
  metaSocialDispatchRequestedEventName,
  processApprovedMetaSocialDispatch,
  processPendingApprovedMetaSocialDispatches,
} from "@/lib/meta/social-dispatcher";
import {
  metaSocialCommentReceivedEventName,
  metaSocialMessageReceivedEventName,
} from "@/lib/meta/social-agent-policy";
import { processScheduledMetaOrganicPosts } from "@/lib/meta/organic-publishing";
import { processSocialDeliveries } from "@/lib/social/publishing";
import { applyPostComments } from "@/lib/social/post-comments";
import { maintainSocialConnections } from "@/lib/social/maintenance";
import { syncSocialInsights } from "@/lib/social/insights-storage";
import { processScheduledWhatsappOutbounds } from "@/lib/whatsapp/channel-operations";
import {
  processWhatsappHandoffNotification,
  type WhatsappHandoffNotificationEventData,
  whatsappHandoffNotificationEventName,
} from "@/lib/whatsapp/handoff-notifications";
import {
  processWhatsappCloneProfileImport,
  type WhatsappCloneProfileImportEventData,
  whatsappCloneProfileImportEventName,
} from "@/lib/whatsapp/clone-profile-history";
import {
  processWhatsappReconnectCatchup,
} from "@/lib/whatsapp/reconnect-catchup";
import {
  type WhatsappReconnectCatchupEventData,
  whatsappReconnectCatchupEventName,
} from "@/lib/whatsapp/reconnect-catchup-event";
import {
  processWhatsappProactiveFollowUp,
  type WhatsappFollowUpEventData,
  whatsappFollowUpEventName,
} from "@/lib/whatsapp/proactive-followup";
import { processPendingPlatformBillingNotifications } from "@/lib/billing/platform-billing-webhook";
import { processPaidBillingLifecycleNotifications } from "@/lib/billing/paid-lifecycle-notifications";
import { processWalletAlerts } from "@/lib/billing/wallet-alerts";
import { reconcileAiRequests, releaseStaleAiReservations } from "@/lib/ai-api/reconciliation";
import { reconcileAiResources } from '@/lib/ai-api/resources';
import { reconcileAiLive } from '@/lib/ai-api/live';
import { reconcileUsageDebits } from "@/lib/billing/usage-reconciliation";
import { processAutomaticTopups } from "@/lib/billing/automatic-topups";
import {processCustomMeetingReminders} from "@/lib/whatsapp/custom-meeting-reminders";
import { processPendingTrialConversionMessages } from "@/lib/billing/trial-notifications";
import { syncConnectyhubApiAccessGuards } from "@/lib/connectyhub-api/access-sync";
import {
  dispatchGatewayWebhookDeliveries,
  gatewayWebhookDeliveryRequestedEventName,
  runConnectyHubGatewayHealthCheck,
} from "@/lib/connectyhub-api/gateway";
import {
  processQueuedSalesCatalogImportJobs,
  salesCatalogImportProcessRequestedEventName,
} from "@/lib/sales-catalog/importer";
import {
  processQueuedWhatsappCatalogImportReviews,
  type WhatsappCatalogImportProcessRequestedEventData,
  whatsappCatalogImportProcessRequestedEventName,
} from "@/lib/sales-catalog/whatsapp-sync";
import { createServiceClient } from "@/lib/supabase/service";
import { reconcilePendingTransparentCheckouts } from "@/lib/sales-catalog/transparent-checkout";
import { archiveLeadMediaBatch } from "@/lib/leads/message-archive";
import { retryLeadResetAssets } from "@/lib/leads/reset";
import { recoverPaymentReviewNotifications } from "@/lib/sales-catalog/payment-reviews";
import { sendResolvedPaymentReviewNotices } from "@/lib/sales-catalog/payment-review-resolution";
import { reconcilePendingNativeBilling } from "@/lib/billing/native-card-checkout";
import { reconcilePendingPixAutomatic } from "@/lib/billing/pix-automatic";
import { syncUazapiInstances } from "@/lib/whatsapp/uazapi-sync";
import { runScheduledUazapiCostGuard } from "@/lib/whatsapp/uazapi-cost-guard";
import {
  elianeEcosystemSyncEventName,
  elianeKnowsThisRelease,
  syncElianeEcosystemKnowledge,
} from "@/lib/whatsapp/eliane-ecosystem-sync";
import { runGrowthAgentMission, type GrowthAgentCode } from "@/lib/growth/growth-agent-runner";

export const connectyhubDailyAdminReport = inngest.createFunction(
  {
    id: "connectyhub-daily-admin-report",
    name: "ConnectyHub Daily Admin Report",
    triggers: [{ cron: "30 11 * * *" }],
  },
  async ({ step }) => {
    const checkedAt = await step.run("record-report-window", () =>
      new Date().toISOString(),
    );

    return {
      status: "ready",
      checkedAt,
      report: "admin-daily-operations",
    };
  },
);

export const connectyhubAdminPing = inngest.createFunction(
  {
    id: "connectyhub-admin-ping",
    name: "ConnectyHub Admin Ping",
    triggers: [{ event: "connectyhub/admin.ping" }],
  },
  async ({ event, step }) => {
    const checkedAt = await step.run("record-ping", () =>
      new Date().toISOString(),
    );

    return {
      status: "online",
      checkedAt,
      eventName: event.name,
    };
  },
);

export const connectyhubWhatsappSync = inngest.createFunction(
  {
    id: "connectyhub-whatsapp-sync",
    name: "ConnectyHub WhatsApp Instance Sync",
    triggers: [
      { event: "connectyhub/whatsapp.sync.requested" },
      { cron: "*/30 * * * *" },
    ],
  },
  async ({ event, step }) => {
    const data = event.data as { configureWebhooks?: boolean } | undefined;
    const summary = await step.run("sync-uazapi-instances", () =>
      syncUazapiInstances({
        actorId: null,
        configureWebhooks: data?.configureWebhooks !== false,
      }),
    );
    const costGuard = await step.run("run-uazapi-cost-guard-after-sync-if-due", () =>
      runScheduledUazapiCostGuard({
        client: createServiceClient(),
        triggerSource: "whatsapp_sync_cron",
      }),
    );

    return {
      status: "synced",
      summary,
      costGuard,
    };
  },
);

export const connectyhubUazapiCostGuard = inngest.createFunction(
  {
    id: "connectyhub-uazapi-cost-guard",
    name: "ConnectyHub Uazapi Cost Guard",
    retries: 1,
    triggers: [{ cron: "*/10 * * * *" }],
  },
  async ({ step }) => {
    const summary = await step.run("run-uazapi-cost-guard-if-due", () =>
      runScheduledUazapiCostGuard({
        client: createServiceClient(),
        triggerSource: "inngest_cron",
      }),
    );

    return {
      status: summary.status,
      reason: summary.reason,
      summary,
    };
  },
);

export const connectyhubWhatsappAgentResponse = inngest.createFunction(
  {
    id: "connectyhub-whatsapp-agent-response",
    name: "ConnectyHub WhatsApp Agent Response",
    retries: 4,
    triggers: [{ event: "connectyhub/whatsapp.message.received" }],
  },
  async ({ event, step }) => {
    const data = event.data as { runId?: string } | undefined;
    const runId = data?.runId;

    if (!runId) {
      return { status: "skipped", reason: "missing_run_id" };
    }

    const delaySeconds = await step.run("resolve-behavior-delay", () =>
      getWhatsappAgentRunDelaySeconds({ runId }),
    );

    if (delaySeconds > 0) {
      await step.sleep("behavior-delay", `${delaySeconds}s`);
    }

    const remainingDebounceSeconds = await step.run("check-debounce-remaining", () =>
      getWhatsappAgentRunRemainingDebounceSeconds({ runId }),
    );

    if (remainingDebounceSeconds > 0) {
      await step.sleep("debounce-extension", `${Math.min(remainingDebounceSeconds, 15)}s`);
    }

    return step.run("process-whatsapp-agent-run", () =>
      processWhatsappAgentRun({ runId }),
    );
  },
);

export const connectyhubWhatsappAgentSweep = inngest.createFunction(
  {
    id: "connectyhub-whatsapp-agent-sweep",
    name: "ConnectyHub WhatsApp Agent Queue Sweep",
    triggers: [{ cron: "* * * * *" }],
  },
  async ({ step }) => {
    const summary = await step.run("process-queued-whatsapp-agent-runs", () =>
      processQueuedWhatsappAgentRuns({ limit: 10 }),
    );

    return {
      status: "swept",
      summary,
    };
  },
);

export const connectyhubWhatsappReconnectCatchup = inngest.createFunction(
  {
    id: "connectyhub-whatsapp-reconnect-catchup",
    name: "ConnectyHub WhatsApp Reconnect Catch-up",
    retries: 2,
    triggers: [{ event: whatsappReconnectCatchupEventName }],
  },
  async ({ event, step }) => {
    const data = event.data as WhatsappReconnectCatchupEventData | undefined;

    if (!data?.whatsappInstanceId) {
      return { status: "skipped", reason: "missing_whatsapp_instance_id" };
    }

    await step.sleep("wait-for-uazapi-history-sync", "15s");

    return step.run("process-whatsapp-reconnect-catchup", () =>
      processWhatsappReconnectCatchup({
        data,
        client: createServiceClient(),
      }),
    );
  },
);

export const connectyhubMetaSocialMessageQueue = inngest.createFunction(
  {
    id: "connectyhub-meta-social-message-queue",
    name: "ConnectyHub Meta Social Message Queue",
    retries: 3,
    triggers: [{ event: metaSocialMessageReceivedEventName }],
  },
  async ({ event, step }) => {
    const data = event.data as { runId?: string; messageId?: string; waitSeconds?:number } | undefined;
    const runId = data?.runId;

    if (!runId) {
      return { status: "skipped", reason: "missing_run_id" };
    }

    const seconds=Math.max(0,Math.min(55,Math.round(data?.waitSeconds??5)));
    if (data?.messageId && seconds) await step.sleep("wait-for-consecutive-private-messages", seconds*1000);
    return step.run("prepare-meta-social-agent-run", () =>
      processMetaSocialAgentRun({ runId, expectedMessageId: data?.messageId }),
    );
  },
);

export const connectyhubMetaSocialCommentQueue = inngest.createFunction(
  {
    id: "connectyhub-meta-social-comment-queue",
    name: "ConnectyHub Meta Social Comment Queue",
    retries: 3,
    triggers: [{ event: metaSocialCommentReceivedEventName }],
  },
  async ({ event, step }) => {
    const data = event.data as { runId?: string } | undefined;
    const runId = data?.runId;

    if (!runId) {
      return { status: "skipped", reason: "missing_run_id" };
    }

    return step.run("prepare-meta-social-agent-run", () =>
      processMetaSocialAgentRun({ runId }),
    );
  },
);

export const connectyhubMetaSocialAgentSweep = inngest.createFunction(
  {
    id: "connectyhub-meta-social-agent-sweep",
    name: "ConnectyHub Meta Social Agent Queue Sweep",
    retries: 1,
    triggers: [{ cron: "*/5 * * * *" }],
  },
  async ({ step }) => {
    await step.run("queue-due-social-follow-ups", () => queueDueSocialFollowUps(createServiceClient()));
    const summary = await step.run("process-queued-meta-social-agent-runs", () =>
      processQueuedMetaSocialAgentRuns({ limit: 10 }),
    );

    const receipts = await step.run("queue-confirmed-private-payments", async () => {
      const {sweepPrivateReceipts}=await import("@/lib/meta/private-receipts");
      return sweepPrivateReceipts(createServiceClient());
    });
    return {
      status: "swept",
      summary,
      receipts,
    };
  },
);

export const connectyhubMetaSocialApprovedDispatch = inngest.createFunction(
  {
    id: "connectyhub-meta-social-approved-dispatch",
    name: "ConnectyHub Meta Social Approved Dispatch",
    retries: 3,
    triggers: [{ event: metaSocialDispatchRequestedEventName }],
  },
  async ({ event, step }) => {
    const data = event.data as { runId?: string } | undefined;
    const runId = data?.runId;

    if (!runId) {
      return { status: "skipped", reason: "missing_run_id" };
    }

    return step.run("send-approved-meta-social-reply", () =>
      processApprovedMetaSocialDispatch({ runId }),
    );
  },
);

export const connectyhubMetaSocialDispatchSweep = inngest.createFunction(
  {
    id: "connectyhub-meta-social-dispatch-sweep",
    name: "ConnectyHub Meta Social Dispatch Sweep",
    retries: 1,
    triggers: [{ cron: "*/5 * * * *" }],
  },
  async ({ step }) => {
    const summary = await step.run("process-pending-meta-social-dispatches", () =>
      processPendingApprovedMetaSocialDispatches({ limit: 10 }),
    );

    return {
      status: "swept",
      summary,
    };
  },
);

export const connectyhubMetaOrganicPublishSweep = inngest.createFunction(
  {
    id: "connectyhub-meta-organic-publish-sweep",
    name: "ConnectyHub Meta Organic Publish Sweep",
    retries: 1,
    triggers: [{ cron: "*/5 * * * *" }],
  },
  async ({ step }) => {
    // Independent steps: an unrelated provider/queue failure must not skip retention.
    const [summary, socialMaintenance, socialInsights] = await Promise.all([
      step.run("process-scheduled-meta-organic-posts", () => processScheduledMetaOrganicPosts({ limit: 10 })),
      step.run("maintain-social-authorizations", () => maintainSocialConnections(createServiceClient())),
      step.run("refresh-social-insights", () => syncSocialInsights(createServiceClient())),
    ]);

    return {
      status: "swept",
      summary,
      socialMaintenance,
      socialInsights,
    };
  },
);

// Keep delivery/status checks responsive without increasing analytics or token maintenance traffic.
export const connectyhubSocialDeliverySweep = inngest.createFunction(
  {
    id: "connectyhub-social-delivery-sweep",
    name: "ConnectyHub Social Delivery Sweep",
    retries: 1,
    concurrency: { limit: 1 },
    triggers: [{ cron: "* * * * *" }, { event: "connectyhub/social.delivery.requested" }],
  },
  async ({ step }) => {
    let results = await step.run("process-multiplatform-video-deliveries", processSocialDeliveries);
    // Short, durable follow-up checks; database leases prevent duplicate sends.
    for (let attempt = 0; attempt < 3 && results.some(d => d.status === 'processing'); attempt++) {
      await step.sleep(`wait-for-provider-${attempt}`, '15s');
      results = await step.run(`confirm-provider-${attempt}`, processSocialDeliveries);
    }
    await step.run("apply-post-comment-choices", () => applyPostComments(createServiceClient()));
    return results;
  },
);

export const connectyhubWhatsappOutboundDispatcher = inngest.createFunction(
  {
    id: "connectyhub-whatsapp-outbound-dispatcher",
    name: "ConnectyHub WhatsApp Outbound Dispatcher",
    retries: 3,
    triggers: [{ event: "connectyhub/whatsapp.outbound.requested" }],
  },
  async ({ event, step }) => {
    const data = event.data as { itemId?: string } | undefined;
    const itemId = data?.itemId;

    if (!itemId) {
      return { status: "skipped", reason: "missing_item_id" };
    }

    const summary = await step.run("process-whatsapp-outbound-item", () =>
      processScheduledWhatsappOutbounds({ itemId, limit: 1 }),
    );

    return {
      status: "processed",
      summary,
    };
  },
);

export const connectyhubWhatsappOutboundSweep = inngest.createFunction(
  {
    id: "connectyhub-whatsapp-outbound-sweep",
    name: "ConnectyHub WhatsApp Outbound Sweep",
    retries: 1,
    triggers: [{ cron: "*/5 * * * *" }],
  },
  async ({ step }) => {
    const summary = await step.run("process-scheduled-whatsapp-outbounds", () =>
      processScheduledWhatsappOutbounds({ limit: 10 }),
    );

    return {
      status: "swept",
      summary,
    };
  },
);

export const connectyhubApiHealthMonitor = inngest.createFunction(
  {
    id: "connectyhub-api-health-monitor",
    name: "ConnectyHub API Health Monitor",
    retries: 1,
    triggers: [
      { event: "connectyhub/api.health.requested" },
      { cron: "*/10 * * * *" },
    ],
  },
  async ({ step }) => {
    const summary = await step.run("run-connectyhub-api-health-check", () =>
      runConnectyHubGatewayHealthCheck({
        instanceLimit: 60,
        webhookLimit: 60,
      }),
    );

    return {
      status: "checked",
      summary,
    };
  },
);

export const connectyhubGatewayWebhookDelivery = inngest.createFunction(
  {
    id: "connectyhub-gateway-webhook-delivery",
    name: "ConnectyHub Gateway Webhook Delivery",
    retries: 3,
    triggers: [{ event: gatewayWebhookDeliveryRequestedEventName }],
  },
  async ({ event, step }) => {
    const data = event.data as {
      whatsappInstanceId?: string | null;
      webhookEventId?: string | null;
      eventType?: string;
      payload?: unknown;
      ingest?: unknown;
    } | undefined;
    const whatsappInstanceId = data?.whatsappInstanceId ?? null;
    const webhookEventId = data?.webhookEventId ?? null;
    const eventType = data?.eventType ?? null;
    const payload = data?.payload;
    const ingest = data?.ingest;

    if (!whatsappInstanceId || !eventType) {
      return {
        status: "skipped",
        reason: "missing_gateway_webhook_delivery_data",
      };
    }

    return step.run("dispatch-gateway-webhook-deliveries", () =>
      dispatchGatewayWebhookDeliveries({
        whatsappInstanceId,
        webhookEventId,
        eventType,
        payload,
        ingest,
      }),
    );
  },
);

export const connectyhubApiAccessGuardSync = inngest.createFunction(
  {
    id: "connectyhub-api-access-guard-sync",
    name: "ConnectyHub API Access Guard Sync",
    retries: 1,
    triggers: [
      { event: "connectyhub/api.access_guard.sync.requested" },
      { cron: "*/15 * * * *" },
    ],
  },
  async ({ step }) => {
    const summary = await step.run("sync-connectyhub-api-access-guards", () =>
      syncConnectyhubApiAccessGuards({
        client: createServiceClient(),
        limit: 250,
      }),
    );

    return {
      status: "synced",
      summary,
    };
  },
);

export const connectyhubWhatsappHandoffNotifier = inngest.createFunction(
  {
    id: "connectyhub-whatsapp-handoff-notifier",
    name: "ConnectyHub WhatsApp Human Handoff Notifier",
    retries: 3,
    triggers: [{ event: whatsappHandoffNotificationEventName }],
  },
  async ({ event, step }) =>
    step.run("send-whatsapp-handoff-notification", () =>
      processWhatsappHandoffNotification({
        data: event.data as WhatsappHandoffNotificationEventData,
      }),
    ),
);

export const connectyhubWhatsappCloneProfileImport = inngest.createFunction(
  {
    id: "connectyhub-whatsapp-clone-profile-import",
    name: "ConnectyHub WhatsApp Clone Profile Import",
    retries: 1,
    triggers: [{ event: whatsappCloneProfileImportEventName }],
  },
  async ({ event, step }) =>
    step.run("generate-whatsapp-clone-profile-from-history", () =>
      processWhatsappCloneProfileImport({
        data: event.data as WhatsappCloneProfileImportEventData,
      }),
    ),
);

export const connectyhubWhatsappFollowUp = inngest.createFunction(
  {
    id: "connectyhub-whatsapp-follow-up",
    name: "ConnectyHub WhatsApp Proactive Follow-Up",
    retries: 2,
    triggers: [{ event: whatsappFollowUpEventName }],
  },
  async ({ event, step }) =>
    step.run("process-whatsapp-proactive-follow-up", () =>
      processWhatsappProactiveFollowUp({
        data: event.data as WhatsappFollowUpEventData,
      }),
    ),
);

export const connectyhubPlatformAutomationSweep = inngest.createFunction(
  {
    id: "connectyhub-platform-automation-sweep",
    name: "ConnectyHub Platform Automation Sweep",
    retries: 1,
    triggers: [{ cron: "*/5 * * * *" }],
  },
  async ({ step }) => {
    const summary = await step.run("process-pending-platform-automations", async () => {
      const client = createServiceClient();
      const trial = await processPendingTrialConversionMessages(client, { limit: 25 });
      const paidLifecycle = await processPaidBillingLifecycleNotifications(client, { limit: 100 });
      const billing = await processPendingPlatformBillingNotifications(client, { limit: 25 });

      const { data: archived, error: archiveError } = await client.rpc("archive_platform_customer_journey", { p_limit: 500 });
      if (archiveError) throw new Error("A jornada financeira será retomada: " + archiveError.message);
        return { trial, paidLifecycle, billing, archived };
      });
      const walletAlerts = await step.run("process-wallet-alerts", () => processWalletAlerts(createServiceClient()));
      const ai = await step.run("reconcile-external-ai", () => reconcileAiRequests(createServiceClient()));
      await step.run('reconcile-ai-resources',()=>reconcileAiResources(createServiceClient()));
      await step.run('reconcile-ai-live',()=>reconcileAiLive(createServiceClient()));
      await step.run("reconcile-platform-usage", () => reconcileUsageDebits(createServiceClient()));

      const meetings = await step.run("send-meeting-reminders", () => processCustomMeetingReminders(createServiceClient()));

      return {
        status: "swept",
        summary,
        walletAlerts, ai, meetings,
    };
  },
);

// Financial work is independent of unrelated AI/media reconciliation failures.
export const connectyhubBillingReliability = inngest.createFunction(
  { id: "connectyhub-billing-reliability", name: "ConnectyHub Cobranças e pendências financeiras", retries: 0, concurrency: { limit: 1 }, triggers: [{ cron: "*/5 * * * *" }] },
  async ({ step }) => {
    const topups = await step.run("process-authorized-topups", () => processAutomaticTopups(createServiceClient()));
    const health = await step.run("check-billing-health", () => loadBillingReliability(createServiceClient()));
    const issues = billingReliabilityIssues(health);
    // A failed business result must not be presented as a successful empty sweep.
    // No automatic retry of the debit step: durable attempts reconcile separately.
    if (topups.failed || issues.length) throw new Error("Cobranças requerem atenção: " + issues.map(issue => issue.label + ": " + issue.count).join("; ") + (topups.failed ? "; falhas na recarga: " + topups.failed : ""));
    return { topups, health };
  },
);

export const connectyhubSalesCatalogImportSweep = inngest.createFunction(
  {
    id: "connectyhub-sales-catalog-import-sweep",
    name: "ConnectyHub Sales Catalog Import Sweep",
    retries: 1,
    triggers: [
      { event: salesCatalogImportProcessRequestedEventName },
      { cron: "* * * * *" },
    ],
  },
  async ({ event, step }) => {
    const data = event.data as {
      jobId?: string;
      companyId?: string;
      whatsappInstanceId?: string;
      sourcePlatform?: string;
    } | undefined;
    const summary = await step.run("process-sales-catalog-import-jobs", () =>
      processQueuedSalesCatalogImportJobs({
        client: createServiceClient(),
        jobId: data?.jobId,
        limit: data?.jobId ? 1 : 3,
      }),
    );
    const shouldSweepWhatsappCatalog = !data?.jobId || data.sourcePlatform === "whatsapp_catalog";
    const whatsappCatalogSummary = await step.run("process-whatsapp-catalog-import-jobs", () =>
      shouldSweepWhatsappCatalog
        ? processQueuedWhatsappCatalogImportReviews({
          client: createServiceClient(),
          jobId: data?.sourcePlatform === "whatsapp_catalog" ? data.jobId : undefined,
          companyId: data?.companyId,
          whatsappInstanceId: data?.whatsappInstanceId,
          limit: data?.jobId ? 1 : 3,
        })
        : Promise.resolve({ processed: 0, skipped: 0, results: [] }),
    );

    return {
      status: "swept",
      summary: {
        salesCatalog: summary,
        whatsappCatalog: whatsappCatalogSummary,
      },
    };
  },
);

export const connectyhubWhatsappCatalogImportSweep = inngest.createFunction(
  {
    id: "connectyhub-whatsapp-catalog-import-sweep",
    name: "ConnectyHub WhatsApp Catalog Import Sweep",
    retries: 2,
    triggers: [
      { event: whatsappCatalogImportProcessRequestedEventName },
      { cron: "*/5 * * * *" },
    ],
  },
  async ({ event, step }) => {
    const data = event.data as WhatsappCatalogImportProcessRequestedEventData | undefined;
    const summary = await step.run("process-whatsapp-catalog-import-jobs", () =>
      processQueuedWhatsappCatalogImportReviews({
        client: createServiceClient(),
        jobId: data?.jobId,
        companyId: data?.companyId,
        whatsappInstanceId: data?.whatsappInstanceId,
        limit: data?.jobId ? 1 : 3,
      }),
    );

    return {
      status: "swept",
      summary,
    };
  },
);

export const connectyhubElianeEcosystemSync = inngest.createFunction(
  {
    id: "connectyhub-eliane-ecosystem-sync",
    name: "ConnectyHub Eliane Ecosystem Sync",
    retries: 1,
    triggers: [
      { event: elianeEcosystemSyncEventName },
      { cron: "0 9 * * *" },
      { cron: "20 * * * *" },
    ],
  },
  async ({ event, step }) =>
    step.run("sync-eliane-ecosystem-knowledge", async () => {
      // The hourly run only works when a new release is live.
      const hourly = (event.data as { cron?: string } | undefined)?.cron === "20 * * * *";
      if (hourly && await elianeKnowsThisRelease()) return { status: "current" as const };
      return syncElianeEcosystemKnowledge({ triggerSource: event.name });
    }),
);

const growthAgentSchedules: Array<{
  id: string;
  name: string;
  eventName: string;
  cron: string;
  agentCode: GrowthAgentCode;
}> = [
  {
    id: "connectyhub-growth-research-agent",
    name: "ConnectyHub Growth Research Agent",
    eventName: "connectyhub/growth.research.scheduled",
    cron: "30 8 * * *",
    agentCode: "agente-pesquisa-web",
  },
  {
    id: "connectyhub-growth-market-radar-agent",
    name: "ConnectyHub Market Radar Agent",
    eventName: "connectyhub/growth.market-radar.scheduled",
    cron: "15 9 * * *",
    agentCode: "agente-radar-mercado",
  },
  {
    id: "connectyhub-growth-news-agent",
    name: "ConnectyHub News Agent",
    eventName: "connectyhub/growth.news.scheduled",
    cron: "0 7,13,18 * * *",
    agentCode: "agente-noticias",
  },
  {
    id: "connectyhub-growth-blog-agent",
    name: "ConnectyHub Blog Agent",
    eventName: "connectyhub/growth.blog.scheduled",
    cron: "0 10 * * 1,3,5",
    agentCode: "agente-blog",
  },
  {
    id: "connectyhub-growth-competitive-intel-agent",
    name: "ConnectyHub Competitive Intelligence Agent",
    eventName: "connectyhub/growth.competitive-intel.scheduled",
    cron: "30 11 * * 1,3,5",
    agentCode: "agente-inteligencia-competitiva",
  },
  {
    id: "connectyhub-growth-seo-agent",
    name: "ConnectyHub SEO Agent",
    eventName: "connectyhub/growth.seo.scheduled",
    cron: "45 9 * * 2,4",
    agentCode: "agente-seo-organico",
  },
  {
    id: "connectyhub-growth-aeo-agent",
    name: "ConnectyHub AEO Agent",
    eventName: "connectyhub/growth.aeo.scheduled",
    cron: "15 12 * * 2,4",
    agentCode: "agente-aeo-respostas",
  },
  {
    id: "connectyhub-growth-geo-ago-agent",
    name: "ConnectyHub GEO AGO Agent",
    eventName: "connectyhub/growth.geo-ago.scheduled",
    cron: "0 14 * * 5",
    agentCode: "agente-geo-ago",
  },
];

export const connectyhubGrowthAgentFunctions = growthAgentSchedules.map((config) =>
  inngest.createFunction(
    {
      id: config.id,
      name: config.name,
      retries: 1,
      triggers: [
        { event: config.eventName },
        { cron: config.cron },
      ],
    },
    async ({ event, step }) =>
      step.run("run-growth-agent-mission", () =>
        runGrowthAgentMission({
          agentCode: config.agentCode,
          triggerSource: event.name,
        }),
      ),
  ),
);

export const connectyhubTransparentCheckoutReconciliation = inngest.createFunction(
  { id: "connectyhub-transparent-checkout-reconciliation", name: "ConnectyHub Checkout Payment Reconciliation", retries: 2, concurrency: { limit: 1 }, triggers: [{ cron: "*/5 * * * *" }] },
  async ({ step }) => ({
    stores: await step.run("reconcile-payment-results", () => reconcilePendingTransparentCheckouts(createServiceClient())),
    reviews: await step.run("recover-payment-review-notifications", () => recoverPaymentReviewNotifications(createServiceClient())),
    reviewResults: await step.run("deliver-payment-review-results", () => sendResolvedPaymentReviewNotices(createServiceClient())),
    platform: await step.run("reconcile-panel-payments", () => reconcilePendingNativeBilling(createServiceClient())),
    pixAutomatic: await step.run("reconcile-pix-authorizations", () => reconcilePendingPixAutomatic(createServiceClient())),
  }),
);

export const connectyhubLeadMediaArchive = inngest.createFunction(
  { id: "connectyhub-lead-media-archive", name: "ConnectyHub Lead Message Archive", retries: 2, concurrency: { limit: 1 }, triggers: [{ cron: "* * * * *" }] },
  async ({ step }) => {
    const resets = await step.run("finish-lead-resets", () => retryLeadResetAssets(createServiceClient()));
    const archives = await step.run("preserve-message-media", () => archiveLeadMediaBatch(createServiceClient()));
    return { resets, archives };
  },
);

export const connectyhubWhatsappContractGuard = inngest.createFunction(
  { id: "connectyhub-whatsapp-contract-guard", name: "ConnectyHub WhatsApp Contract Guard", retries: 2, concurrency: { limit: 1 }, triggers: [{ cron: "* * * * *" }] },
  async ({ step }) => step.run("pause-suspended-provider-campaigns", () => pauseSuspendedWhatsappCampaigns(createServiceClient())),
);

export const connectyhubIntelligentAutomationSweep = inngest.createFunction(
  { id: "connectyhub-intelligent-automation-sweep", name: "ConnectyHub Intelligent Automation Dispatch", retries: 1, concurrency: { limit: 1 }, triggers: [{ cron: "*/2 * * * *" }] },
  async ({ step }) => step.run("dispatch-due-follow-ups", async () => {
    const { sweepFollowUpDispatches } = await import("@/lib/automations/dispatch");
    return sweepFollowUpDispatches(createServiceClient());
  }),
);

export const connectyhubCustomerAgendaSweep = inngest.createFunction(
  { id: "connectyhub-customer-agenda", name: "ConnectyHub Agenda Notifications", retries: 1, concurrency: { limit: 1 }, triggers: [{ cron: "*/2 * * * *" }] },
  async ({ step }) => {
    await step.run("deliver-agenda-handoffs", async () => { const { dispatchAgendaHandoffs } = await import("@/lib/automations/agenda-handoff"); return dispatchAgendaHandoffs(createServiceClient()); });
    // Unpaid times are freed before the waiting list looks for openings.
    await step.run("check-agenda-charges", async () => { const { sweepCharges } = await import("@/lib/automations/agenda-charges"); const { deliverChargeMessages } = await import("@/lib/automations/agenda-charge-notices"); const client = createServiceClient();
      try { return { ...await sweepCharges(client), ...await deliverChargeMessages(client) }; } catch (error) { console.error("agenda_charges_failed", error instanceof Error ? error.message : "unknown"); return null; } });
    // First the fixed times take their days, so a waiting customer is never offered one of them.
    await step.run("extend-agenda-series", async () => { const { sweepSeries } = await import("@/lib/automations/agenda-series"); return sweepSeries(createServiceClient()).catch((error: unknown) => { console.error("agenda_series_failed", error instanceof Error ? error.message : "unknown"); return null; }); });
    // The waiting list never holds back the notices of who is already booked.
    await step.run("serve-agenda-waitlist", async () => { const { sweepWaitlist } = await import("@/lib/automations/agenda-waitlist"); return sweepWaitlist(createServiceClient()).catch((error: unknown) => { console.error("agenda_waitlist_failed", error instanceof Error ? error.message : "unknown"); return null; }); });
    await step.run("prepare-agenda-notices", async () => { const { prepareAgendaNotifications } = await import("@/lib/automations/agenda-notifications"); return prepareAgendaNotifications(createServiceClient()); });
    const queued=await step.run("queue-agenda-notices", async () => { const { queueAgendaNotifications } = await import("@/lib/automations/agenda-notifications"); return queueAgendaNotifications(createServiceClient()); });
    const calendar=await step.run("sync-agenda-google",async()=>{
      const {syncDueCalendars}=await import("@/lib/automations/agenda-google");
      return syncDueCalendars(createServiceClient());
    });
    if(calendar.synced) await step.run("send-ready-meet-links",async()=>{
      const {prepareAgendaNotifications,queueAgendaNotifications}=await import("@/lib/automations/agenda-notifications");
      const client=createServiceClient();
      await prepareAgendaNotifications(client);
      return queueAgendaNotifications(client);
    });
    return { ...queued,calendar };
  },
);

export const functions = [
  inngest.createFunction({id:"connectyhub-google-balance",name:"Saldo do Google (IA): conferir e avisar",retries:0,concurrency:{limit:1},triggers:[{cron:"*/30 * * * *"}]},async({step})=>step.run("check-google-balance",async()=>{const {runGoogleBalanceCheck}=await import("@/lib/billing/google-balance");return runGoogleBalanceCheck(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-meta-ad-alerts",name:"Meta Ads: avisos automáticos da conta e dos anúncios",retries:1,concurrency:{limit:1},triggers:[{cron:"*/30 * * * *"}]},async({step})=>step.run("check-alerts",async()=>{const {runAdAlerts}=await import("@/lib/meta/ads-alerts");return runAdAlerts(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-meta-ad-reports",name:"Meta Ads: relatórios agendados por WhatsApp",retries:1,concurrency:{limit:1},triggers:[{cron:"5 * * * *"}]},async({step})=>step.run("queue-due-reports",async()=>{const {sendDueReports}=await import("@/lib/meta/ads-reports");return sendDueReports(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-google-ads-alerts",name:"Google Ads: avisos automáticos",retries:0,concurrency:{limit:1},triggers:[{cron:"20 11,15,19,23 * * *"}]},async({step})=>step.run("check-google-ads-alerts",async()=>{const {runGoogleAlerts}=await import("@/lib/google-ads/automation");return runGoogleAlerts(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-google-ads-rules",name:"Google Ads: regras e relatórios agendados",retries:0,concurrency:{limit:1},triggers:[{cron:"12 * * * *"}]},async({step})=>({
    reports:await step.run("queue-google-ads-reports",async()=>{const {sendGoogleReports}=await import("@/lib/google-ads/automation");return sendGoogleReports(createServiceClient());}),
    rules:await step.run("run-google-ads-rules",async()=>{const {runGoogleRules}=await import("@/lib/google-ads/automation");return runGoogleRules(createServiceClient());}),
  })),
  inngest.createFunction({id:"connectyhub-google-ads-leads",name:"Google Ads: leads no CRM e vendas da loja",retries:0,concurrency:{limit:1},triggers:[{cron:"37 * * * *"}]},async({step})=>({
    leads:await step.run("import-google-leads",async()=>{const {importAllGoogleLeads}=await import("@/lib/google-ads/leads");return importAllGoogleLeads(createServiceClient());}),
    sales:await step.run("match-google-sales",async()=>{const {runGoogleSales}=await import("@/lib/google-ads/conversions");return runGoogleSales(createServiceClient());}),
  })),
  inngest.createFunction({id:"connectyhub-tiktok-ads-alerts",name:"TikTok Ads: avisos automáticos",retries:0,concurrency:{limit:1},triggers:[{cron:"25 11,15,19,23 * * *"}]},async({step})=>step.run("check-tiktok-ads-alerts",async()=>{const {runTikTokAlerts}=await import("@/lib/tiktok-ads/automation");return runTikTokAlerts(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-tiktok-ads-rules",name:"TikTok Ads: regras, relatórios e leads",retries:0,concurrency:{limit:1},triggers:[{cron:"47 * * * *"}]},async({step})=>({
    reports:await step.run("queue-tiktok-ads-reports",async()=>{const {sendTikTokReports}=await import("@/lib/tiktok-ads/automation");return sendTikTokReports(createServiceClient());}),
    rules:await step.run("run-tiktok-ads-rules",async()=>{const {runTikTokRules}=await import("@/lib/tiktok-ads/automation");return runTikTokRules(createServiceClient());}),
    leads:await step.run("import-tiktok-leads",async()=>{const {runTikTokLeads}=await import("@/lib/tiktok-ads/automation");return runTikTokLeads(createServiceClient());}),
  })),
  intelligenceBatchFunction,
  intelligenceRetention,
  inngest.createFunction({id:"connectyhub-orkesio-webhooks",name:"Orkesio: webhook assinado em cada número",retries:0,concurrency:{limit:1},triggers:[{cron:"*/30 * * * *"},{event:"connectyhub/orkesio.webhooks.ensure"}]},async({step})=>step.run("ensure-orkesio-webhooks",async()=>{const {ensureOrkesioWebhooks}=await import("@/lib/orkesio/webhook-provisioning");return ensureOrkesioWebhooks(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-whatsapp-catalog-review",name:"Catálogo do WhatsApp: status da revisão",retries:0,concurrency:{limit:1},triggers:[{cron:"15 */6 * * *"}]},async({step})=>step.run("sync-catalog-review",async()=>{const {syncWhatsappCatalogReviewStatus}=await import("@/lib/sales-catalog/whatsapp-sync");return syncWhatsappCatalogReviewStatus(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-orkesio-message-check",name:"Orkesio: conferir mensagem recebida",retries:1,concurrency:{limit:5},triggers:[{event:"connectyhub/orkesio.message.check"}]},async({event,step})=>{
    await step.sleep("wait-legacy-webhook","90s");
    return step.run("check-and-recover",async()=>{const {runOrkesioMessageCheck}=await import("@/lib/orkesio/webhook-handler");return runOrkesioMessageCheck(createServiceClient(),event.data as import("@/lib/orkesio/webhook-handler").OrkesioMessageCheckData);});
  }),
  inngest.createFunction({id:"connectyhub-edge-traffic-guard",name:"Segurança do tráfego: coletar e bloquear",retries:0,concurrency:{limit:1},triggers:[{cron:"* * * * *"}]},async({step})=>step.run("collect-edge-traffic",async()=>{const {collectEdgeTraffic}=await import("@/lib/security/edge-traffic");return collectEdgeTraffic(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-official-api-webhooks",name:"Recibos da API oficial",retries:1,concurrency:{limit:1},triggers:[{cron:"* * * * *"}]},async({step})=>step.run("deliver-official-receipts",async()=>{const {sweepOfficialApiWebhooks}=await import("@/lib/connectyhub-api/official-webhooks");return sweepOfficialApiWebhooks(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-meta-api-webhooks",name:"Eventos Meta da API",retries:1,concurrency:{limit:1},triggers:[{cron:"* * * * *"}]},async({step})=>step.run("deliver-meta-events",async()=>{const {sweepMetaApiWebhooks}=await import("@/lib/connectyhub-api/meta-webhooks");return sweepMetaApiWebhooks(createServiceClient());})),
  inngest.createFunction({id:'connectyhub-ai-reservation-recovery',name:'Conciliação de reservas de IA',retries:2,concurrency:{limit:1},triggers:[{cron:'*/5 * * * *'}]},async({step})=>({
    stale:await step.run('release-unmetered-stale-reservations',()=>releaseStaleAiReservations(createServiceClient())),
    settlement:await step.run('settle-known-results',()=>reconcileAiRequests(createServiceClient())),
  })),
  ...coexistenceFunctions,
  inngest.createFunction({id:"connectyhub-meta-conversions",name:"Pixel e API de Conversões",retries:2,concurrency:{limit:1},triggers:[{cron:"* * * * *"}]},async({step})=>step.run("deliver-consented-conversions",async()=>{const {collectPaidConversions,processConversions}=await import("@/lib/meta/pixel-conversions");const client=createServiceClient();await collectPaidConversions(client);return processConversions(client);})),
  // Dormant until a company turns WhatsApp measurement on (requires whatsapp_business_manage_events).
  inngest.createFunction({id:"connectyhub-meta-whatsapp-conversions",name:"Conversões do WhatsApp oficial",retries:0,concurrency:{limit:1},triggers:[{cron:"* * * * *"}]},async({step})=>step.run("deliver-whatsapp-conversions",async()=>{const {processWhatsAppConversions}=await import("@/lib/meta/whatsapp-conversions");return processWhatsAppConversions(createServiceClient());})),
  // Lead file: origins, qualification and sales per lead; quality of instant-form leads goes back to Meta.
  inngest.createFunction({id:"connectyhub-lead-journey",name:"Arquivo do lead: origem, qualificação e vendas",retries:0,concurrency:{limit:1},triggers:[{cron:"*/30 * * * *"}]},
    async({step})=>step.run("sync-lead-journeys",async()=>{const {syncAllLeadJourneys}=await import("@/lib/meta/lead-journey");return syncAllLeadJourneys(createServiceClient());})),
  // The account that creates campaigns must stay active and in reais; the panel warns and offers the working accounts.
  inngest.createFunction({id:"connectyhub-meta-ad-account-guard",name:"Meta Ads: conta de anúncios utilizável",retries:0,concurrency:{limit:1},triggers:[{cron:"7 * * * *"}]},
    async({step})=>step.run("check-ad-accounts",async()=>{const {checkAllAdAccounts}=await import("@/lib/meta/ad-account-guard");return checkAllAdAccounts(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-meta-lead-ads",name:"Meta Lead Ads: importar no CRM",retries:0,concurrency:{limit:1},triggers:[{cron:"* * * * *"}]},
    async({step})=>step.run("import-lead-ads",async()=>{const {processLeadAdsBatch}=await import("@/lib/meta/lead-ads");return processLeadAdsBatch(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-meta-whatsapp-campaigns",name:"Campanhas WhatsApp oficial",retries:0,concurrency:{limit:1},triggers:[{cron:"* * * * *"}]},async({step})=>step.run("dispatch-official-campaigns",async()=>{const {dispatchOfficialCampaignBatch}=await import("@/lib/meta/whatsapp-campaigns");return dispatchOfficialCampaignBatch(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-meta-template-reviews",name:"Aprovação de modelos WhatsApp",retries:0,concurrency:{limit:1},triggers:[{cron:"*/5 * * * *"}]},async({step})=>step.run("check-template-reviews",async()=>{const {processTemplateReviews}=await import("@/lib/meta/template-review");return processTemplateReviews(createServiceClient());})),
  // Official WhatsApp BRL balance: undelivered reservations expire; delivered without pricing settle.
  inngest.createFunction({id:"connectyhub-meta-message-charges",name:"Saldo WhatsApp oficial: conferir reservas",retries:0,concurrency:{limit:1},triggers:[{cron:"17 * * * *"}]},async({step})=>step.run("expire-message-charges",async()=>{const {expireOfficialMessageCharges}=await import("@/lib/meta/message-billing");return expireOfficialMessageCharges(createServiceClient());})),
  // Voice agents: finished conversations are charged once (idempotent by provider conversation id).
  inngest.createFunction({ id: "connectyhub-voice-agent-metering", name: "Voz: cobrança de conversas de agentes", retries: 0, concurrency: { limit: 1 }, triggers: [{ cron: "*/2 * * * *" }] },
    async ({ step }) => step.run("meter-voice-agent-conversations", async () => {
      const [{ meterVoiceAgentConversations }, { meterVoiceCalls }, { processRecordings }, { createServiceClient }] = await Promise.all([import("@/lib/voice-agents/service"), import("@/lib/voice-pilot/billing"), import("@/lib/voice-pilot/recordings"), import("@/lib/supabase/service")]);
      const client = createServiceClient();
      // The WhatsApp calls first: a failure listing the browser agents never holds them back.
      const calls = await meterVoiceCalls(client).catch(() => ({ processed: 0, error: "voice_calls_unavailable" }));
      const recordings = await processRecordings(client).catch(() => ({ processed: 0, error: "voice_recordings_unavailable" }));
      return { ...await meterVoiceAgentConversations(client), calls, recordings };
    })),
  // Voice webhooks: finished asynchronous operations are delivered once, signed, with retries.
  inngest.createFunction({ id: "connectyhub-voice-webhooks", name: "Voz: webhooks de operações", retries: 0, concurrency: { limit: 1 }, triggers: [{ cron: "*/2 * * * *" }] },
    async ({ step }) => step.run("deliver-voice-webhooks", async () => {
      const [{ dispatchVoiceWebhooks }, { createServiceClient }] = await Promise.all([import("@/lib/voice-api/webhooks"), import("@/lib/supabase/service")]);
      return dispatchVoiceWebhooks(createServiceClient());
    })),
  // Long texts (e-books): one memoized step per part, so a restart resumes instead of regenerating.
  inngest.createFunction({ id: "connectyhub-studio-long-tts", name: "Estúdio: texto longo (e-book)", retries: 0,
    concurrency: { key: "event.data.operationId", limit: 1 }, triggers: [{ event: "connectyhub/studio.long_tts" }] },
    async ({ event, step }) => {
      const id = String(event.data.operationId);
      const load = () => Promise.all([import("@/lib/voice-api/studio-long-tts"), import("@/lib/supabase/service")]);
      const prepared = await step.run("prepare", async () => { const [m, db] = await load(); return m.prepareLongText(db.createServiceClient(), id); });
      if (prepared.status !== "processing" || !prepared.parts) return prepared;
      const parts: Array<{ path: string; bytes: number; sha256: string }> = [];
      for (let index = 0; index < prepared.parts; index++) {
        const part = await step.run(`part-${index}`, async () => { const [m, db] = await load(); return m.generateLongTextPart(db.createServiceClient(), id, index); });
        if ("error" in part) return part;
        parts.push(part);
      }
      return step.run("assemble", async () => { const [m, db] = await load(); return m.assembleLongText(db.createServiceClient(), id, parts); });
    }),
  // 04:40 BRT: every account keeps its current WhatsApp picture.
  inngest.createFunction({ id: "connectyhub-whatsapp-avatars", name: "Fotos de perfil: conferir no WhatsApp", retries: 2, concurrency: { limit: 1 }, triggers: [{ cron: "40 7 * * *" }] },
    async ({ step }) => {
      type Round = Awaited<ReturnType<typeof import("@/lib/account/whatsapp-avatar-refresh").refreshWhatsappAvatars>>;
      const rounds: Round[] = [];
      for (let after: string | null = null, index = 0; index < 200; index += 1) {
        const from: string | null = after;
        const round: Round = await step.run(`refresh-${index}`, async () => {
          const { refreshWhatsappAvatars } = await import("@/lib/account/whatsapp-avatar-refresh");
          return refreshWhatsappAvatars(createServiceClient(), from);
        });
        rounds.push(round);
        after = round.next;
        if (!after) break;
      }
      return rounds;
    }),
  // 09:00 BRT: margin, missing tariffs, voice quota and invoice deviations become admin alerts.
  inngest.createFunction({ id: "connectyhub-cost-center-daily-check", name: "Conferência diária do centro de custo", retries: 1, triggers: [{ cron: "0 12 * * *" }] },
    async ({ step }) => step.run("check-cost-center", async () => {
      const [{ runCostCenterDailyCheck }, { createServiceClient }] = await Promise.all([import("@/lib/billing/cost-center-month"), import("@/lib/supabase/service")]);
      return runCostCenterDailyCheck(createServiceClient());
    })),
  inngest.createFunction({id:'connectyhub-studio-operation',name:'Operações do Estúdio de Voz e Áudio',retries:0,concurrency:{limit:8},triggers:[{event:'connectyhub/studio.operation'}]},async({event,step})=>{
    const result=await step.run('process-studio-receipt',async()=>{const {runStudioOperation}=await import('@/lib/voice-api/studio-operations');return runStudioOperation(createServiceClient(),String(event.data.operationId??''));});
    if(['failed','uncertain','reconciliation_pending'].includes(result.status))throw new Error(`Studio operation ${result.status}`);
    return result;
  }),
  inngest.createFunction({id:'connectyhub-studio-recovery',name:'Recuperação de operações do Estúdio',retries:0,concurrency:{limit:1},triggers:[{cron:'*/5 * * * *'}]},async({step})=>step.run('reconcile-studio-receipts',async()=>{const {sweepStudioOperations}=await import('@/lib/voice-api/studio-operations');return sweepStudioOperations(createServiceClient());})),
  inngest.createFunction({id:'connectyhub-google-merchant-sync',name:'Google Merchant: sincronização de catálogo',retries:0,concurrency:{limit:1},triggers:[{cron:'*/5 * * * *'}]},async({step})=>step.run('sync-authorized-catalogs',async()=>{const {runGoogleMerchantSync}=await import('@/lib/google/services-jobs');return runGoogleMerchantSync(createServiceClient());})),
  inngest.createFunction({id:'connectyhub-ai-triggers',name:'Agendamentos da API de IA',retries:2,concurrency:{limit:1},triggers:[{cron:'* * * * *'}]},async({step})=>step.run('execute-billed-ai-schedules',async()=>{const {processAiTriggers}=await import('@/lib/ai-api/automation');return processAiTriggers(createServiceClient());})),
  inngest.createFunction({id:'connectyhub-ai-webhooks',name:'Notificações da API de IA',retries:2,concurrency:{limit:1},triggers:[{cron:'* * * * *'}]},async({step})=>step.run('deliver-ai-results',async()=>{const {processAiWebhooks}=await import('@/lib/ai-api/automation');return processAiWebhooks(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-agenda-notice",name:"ConnectyHub Agenda Notice",retries:1,concurrency:{limit:1,key:"event.data.organizationId"},triggers:[{event:"connectyhub/agenda.notice"}]},async({event,step})=>{
    if(event.data.dueAt) await step.sleepUntil("wait-for-agenda-notice",new Date(event.data.dueAt));
    return step.run("deliver-agenda-notice",async()=>{
      const {dispatchAgendaNotifications}=await import("@/lib/automations/agenda-notifications");
      return dispatchAgendaNotifications(createServiceClient(),event.data.noticeId);
    });
  }),
  inngest.createFunction({id:"connectyhub-lead-relationships",name:"ConnectyHub Lead Relationships",retries:1,concurrency:{limit:1},triggers:[{cron:"*/10 * * * *"}]},async({step})=>{
    // Paid orders first become returns, so post-sale planning sees them and yields to the owner's return.
    const returns=await step.run("plan-order-returns",async()=>{const {planOrderReturns}=await import("@/lib/automations/post-sale-planner");return planOrderReturns(createServiceClient());});
    const relationships=await step.run("plan-relationships",async()=>{const {planLeadRelationships}=await import("@/lib/automations/relationship-profile");return planLeadRelationships(createServiceClient());});
    const postSale=await step.run("plan-post-sale",async()=>{const {planPostSale}=await import("@/lib/automations/post-sale-planner");return planPostSale(createServiceClient());});
    const birthdays=await step.run("plan-birthdays",async()=>{const {planBirthdays}=await import("@/lib/automations/post-sale-planner");return planBirthdays(createServiceClient());});
    const browse=await step.run("plan-browse",async()=>{const {planBrowseFollowUps}=await import("@/lib/automations/engagement-planner");return planBrowseFollowUps(createServiceClient());});
    const reactivations=await step.run("plan-reactivations",async()=>{const {planReactivations}=await import("@/lib/automations/engagement-planner");return planReactivations(createServiceClient());});
    return {returns,relationships,postSale,birthdays,browse,reactivations};
  }),
  inngest.createFunction({id:"connectyhub-store-market-insights",name:"Inteligência de vendas das lojas",retries:1,concurrency:{limit:1},triggers:[{cron:"20 */6 * * *"}]},async({step})=>step.run("refresh-store-insights",async()=>{const {refreshAllStoreInsights}=await import("@/lib/sales-catalog/store-intelligence");return refreshAllStoreInsights(createServiceClient());})),
  connectyhubIntelligentAutomationSweep,
  connectyhubCustomerAgendaSweep,
  inngest.createFunction({id:"connectyhub-store-subscription-renewals",name:"Renovações das assinaturas das lojas",retries:2,concurrency:{limit:1},triggers:[{cron:"*/5 * * * *"}]},async({step})=>step.run("prepare-store-renewals",()=>processStoreRenewals(createServiceClient()))),
  connectyhubWhatsappContractGuard,
  connectyhubLeadMediaArchive,
  connectyhubTransparentCheckoutReconciliation,
  connectyhubBillingReliability,
  connectyhubDailyAdminReport,
  connectyhubAdminPing,
  connectyhubWhatsappSync,
  inngest.createFunction({id:"connectyhub-whatsapp-stage-labels",name:"Etiquetas de etapa no WhatsApp Business",retries:1,concurrency:{limit:1},triggers:[{cron:"*/5 * * * *"}]},async({step})=>step.run("sync-stage-labels",async()=>{const {syncWhatsappStageLabels}=await import("@/lib/whatsapp/stage-labels");return syncWhatsappStageLabels(createServiceClient());})),
  connectyhubUazapiCostGuard,
  connectyhubWhatsappAgentResponse,
  connectyhubWhatsappAgentSweep,
  inngest.createFunction({id:"connectyhub-whatsapp-always-online",name:"Números sempre online no WhatsApp",retries:0,concurrency:{limit:1},triggers:[{cron:"* * * * *"}]},async({step})=>step.run("renew-online-presence",async()=>{const {renewAlwaysOnlinePresence}=await import("@/lib/whatsapp/always-online");return renewAlwaysOnlinePresence(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-whatsapp-traffic-routines",name:"Rotinas de tráfego no WhatsApp",retries:1,concurrency:{limit:1},triggers:[{cron:"15 * * * *"}]},async({step})=>step.run("plan-next-traffic-day",async()=>{const {runDueTrafficRoutines}=await import("@/lib/whatsapp/traffic-routine");return runDueTrafficRoutines(createServiceClient());})),
  inngest.createFunction({id:"connectyhub-whatsapp-traffic-routine-run",name:"Rotina de tráfego ligada agora",retries:1,concurrency:{limit:2},triggers:[{event:"connectyhub/traffic-routine.run"}]},async({event,step})=>step.run("plan-first-traffic-day",async()=>{const client=createServiceClient();const {data}=await client.from("whatsapp_traffic_routines").select("*").eq("id",String(event.data.routineId??"")).maybeSingle();if(!data)return {skipped:"missing"};const {runTrafficRoom}=await import("@/lib/whatsapp/traffic-routine");return runTrafficRoom(client,data);})),
  inngest.createFunction({id:"connectyhub-whatsapp-traffic-campaign-run",name:"Campanha de tráfego ligada agora",retries:1,concurrency:{limit:2},triggers:[{event:"connectyhub/traffic-campaign.run"}]},async({event,step})=>step.run("plan-campaign",async()=>{const client=createServiceClient();const {data}=await client.from("whatsapp_traffic_campaigns").select("*").eq("id",String(event.data.campaignId??"")).maybeSingle();if(!data)return {skipped:"missing"};const {runTrafficCampaign}=await import("@/lib/whatsapp/traffic-routine");return runTrafficCampaign(client,data);})),
  inngest.createFunction({id:"connectyhub-whatsapp-lead-status-interaction",name:"Interação com o status dos leads",retries:0,concurrency:{limit:1},triggers:[{cron:"*/5 * * * *"}]},async({step})=>{const polled=await step.run("find-lead-statuses",async()=>{const {pollLeadStatuses}=await import("@/lib/whatsapp/lead-status-watch");return pollLeadStatuses(createServiceClient());});const acted=await step.run("view-react-comment",async()=>{const {actOnLeadStatuses}=await import("@/lib/whatsapp/lead-status-watch");return actOnLeadStatuses(createServiceClient());});const invited=await step.run("call-group-participants-in-private",async()=>{const {sendPendingGroupInvites}=await import("@/lib/whatsapp/group-private-invite");return sendPendingGroupInvites(createServiceClient());});return {polled,acted,invited};}),
  inngest.createFunction({id:"connectyhub-whatsapp-delivery-reconciliation",name:"Conferência de envios incertos do WhatsApp",retries:1,concurrency:{limit:1},triggers:[{cron:"*/2 * * * *"}]},async({step})=>step.run("reconcile-uncertain-deliveries",async()=>{const {reconcileUncertainDeliveries}=await import("@/lib/whatsapp/outbound-reconciliation");return reconcileUncertainDeliveries(createServiceClient());})),
  connectyhubWhatsappReconnectCatchup,
  connectyhubMetaSocialMessageQueue,
  connectyhubMetaSocialCommentQueue,
  connectyhubMetaSocialAgentSweep,
  connectyhubMetaSocialApprovedDispatch,
  connectyhubMetaSocialDispatchSweep,
  connectyhubMetaOrganicPublishSweep,
  connectyhubSocialDeliverySweep,
  inngest.createFunction({id:'connectyhub-social-uploads',name:'Vídeos sociais: validar uploads retomáveis',retries:0,concurrency:{limit:1},triggers:[{cron:'* * * * *'}]},async({step})=>{
    const cleanup=await step.run('cleanup-social-uploads',async()=>{const {cleanupSocialUploads}=await import('@/lib/social/uploads');return cleanupSocialUploads(createServiceClient());});
    const validation=await step.run('validate-social-upload',async()=>{const {processSocialUploads}=await import('@/lib/social/uploads');return processSocialUploads(createServiceClient());});
    return {cleanup,validation};
  }),
  inngest.createFunction({id:'connectyhub-social-content-sync',name:'Conteúdos das redes: buscar publicações novas',retries:1,concurrency:{limit:1},triggers:[{cron:'*/5 * * * *'},{event:'connectyhub/social.sync.requested'}]},async({step})=>step.run('read-due-profiles',async()=>{const {runDueSync}=await import('@/lib/social/content-sync');return runDueSync(createServiceClient());})),
  // Stories and Status: the networks forget their numbers in 24 hours. Each profile has its own hour; this only looks who is due.
  inngest.createFunction({id:'connectyhub-social-stories',name:'Stories e Status: guardar quem viu',retries:1,concurrency:{limit:1},triggers:[{cron:'4-59/5 * * * *'}]},async({step})=>step.run('read-due-stories',async()=>{const {runDueStories}=await import('@/lib/social/stories');return runDueStories(createServiceClient());})),
  inngest.createFunction({id:'connectyhub-whatsapp-posts',name:'Grupos e canais: guardar leituras, cliques e respostas',retries:1,concurrency:{limit:1},triggers:[{cron:'3-59/5 * * * *'}]},async({step})=>step.run('refresh',async()=>{const {runDueWhatsappPosts}=await import('@/lib/social/whatsapp-posts');return runDueWhatsappPosts(createServiceClient());})),
  // Offset from the content reading, so new posts are already there when their numbers are asked.
  inngest.createFunction({id:'connectyhub-social-comments',name:'Comentários do YouTube e do Threads: ler e responder',retries:0,concurrency:{limit:1},triggers:[{cron:'3-59/5 * * * *'}]},async({step})=>step.run('answer-due-comments',async()=>{const {runDueComments}=await import('@/lib/social/comments');return runDueComments(createServiceClient());}).then(async result=>({...result,promises:await step.run('warn-about-promises',async()=>{const {sendPromiseNotices}=await import('@/lib/social/comment-care');return sendPromiseNotices(createServiceClient());})}))),
  inngest.createFunction({id:'connectyhub-social-stats',name:'Desempenho das redes: guardar os números diários',retries:1,concurrency:{limit:1},triggers:[{cron:'2-59/5 * * * *'}]},async({step})=>step.run('read-due-numbers',async()=>{const {runDueStats}=await import('@/lib/social/performance-sync');return runDueStats(createServiceClient());})),
  inngest.createFunction({id:'connectyhub-social-media-retention',name:'Liberar arquivos sociais após publicação',retries:1,concurrency:{limit:1},triggers:[{cron:'*/5 * * * *'}]},async({step})=>step.run('remove-published-files',async()=>{const {cleanupPublishedMedia}=await import('@/lib/social/media-retention');return cleanupPublishedMedia(createServiceClient());})),
  connectyhubWhatsappOutboundDispatcher,
  connectyhubWhatsappOutboundSweep,
  connectyhubApiAccessGuardSync,
  connectyhubApiHealthMonitor,
  connectyhubGatewayWebhookDelivery,
  connectyhubWhatsappHandoffNotifier,
  connectyhubWhatsappCloneProfileImport,
  connectyhubWhatsappFollowUp,
  connectyhubPlatformAutomationSweep,
  connectyhubSalesCatalogImportSweep,
  connectyhubWhatsappCatalogImportSweep,
  connectyhubElianeEcosystemSync,
  ...connectyhubGrowthAgentFunctions,
];
