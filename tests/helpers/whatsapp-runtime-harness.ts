import * as foodComposition from "@/lib/sales-catalog/food-composition";
import * as geminiModels from "@/lib/gemini/models";
import * as costOptimizations from "@/lib/billing/cost-optimizations";
import * as foodConversation from "@/lib/sales-catalog/food-conversation";
import * as operationHours from "@/lib/sales-catalog/operation-hours";
import * as orderStatusStages from "@/lib/sales-catalog/order-status-stages";
import * as postSaleShared from "@/lib/sales-catalog/post-sale-shared";
import * as activityProfile from "@/lib/whatsapp/activity-profile";
import * as productCompliance from "@/lib/compliance/product-compliance";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import { ModuleKind, transpileModule } from "typescript";
import * as leadNames from "@/lib/whatsapp/lead-names";
import * as metadataUpdate from "@/lib/leads/metadata-update";
import * as returnRules from "@/lib/automations/return-rules";
import * as catalogShared from "@/lib/sales-catalog/shared";
import * as shipping from "@/lib/sales-catalog/shipping-calculator";
import * as localDelivery from "@/lib/sales-catalog/local-delivery";
import * as cepPlace from "@/lib/sales-catalog/cep-place";
import * as menuText from "@/lib/sales-catalog/menu-text";
import * as language from "@/lib/whatsapp/outbound-language";
import * as templates from "@/lib/whatsapp/agent-prompt-templates";
import * as activitySetup from "@/lib/whatsapp/activity-setup";
import * as conversationStyle from "@/lib/whatsapp/conversation-style";
import * as conversationEnding from "@/lib/whatsapp/conversation-ending";
import * as groupRules from "@/lib/whatsapp/group-rules";
import * as shippingClaims from "@/lib/whatsapp/shipping-claims";
import * as commerceConversation from "@/lib/whatsapp/commerce-conversation";
import * as agentBehavior from "@/lib/whatsapp/agent-behavior";
import * as humanHandoff from "@/lib/whatsapp/human-handoff";
import * as humanization from "@/lib/whatsapp/clone-humanization";
import * as cloneLessons from "@/lib/whatsapp/clone-lessons";
import * as customer from "@/lib/sales-catalog/checkout-customer";
import * as paymentEvidence from "@/lib/sales-catalog/payment-evidence";
import * as orderRevisionIntent from "@/lib/whatsapp/order-revision-intent";
import * as orderLifecycle from "@/lib/whatsapp/order-lifecycle";
import { serverModuleHarness } from "./server-module-harness";

// Execute the real runtime functions with I/O substituted, without making private helpers a public API.
const exposed = [
  "enrichLeadQualificationAnalysisWithRuntimeSignals",
  "isGreetingOnlyMessage", "greetingBurstText", "dropSettledCalls", "buildGreetingOnlyInstruction", "acceptsOfferedHumanHandoff",
  "readQuotedStatus", "normalizeMediaAcknowledgementText", "withGroupMentionPrefix", "readGroupSender", "sliceGroupThread", "resolveGroupAuthorMention", "isWithinSchedule", "captureLeadReturnAndBirthday", "withThinkingPresence", "readLeadTypingState", "nextAiWindowOpening", "deferRunUntilAiWindow", "wasHandledAfterInbound", "resolveWhatsappAgentRunDelaySeconds", "selectRecentVisualMediaBatch",
  "buildProactiveMediaInstruction", "buildSmallTalkContext", "resolveOutboundReplyTargets",
  "shouldSendAudioResponse", "leadExplicitlyRequestsTextReply", "leadExplicitlyRequestsAudioReply", "pickContextualStickerUrl", "isAlwaysPresenceMode", "isNaturalPresenceMode",
  "buildGeminiContents", "priceRuntimeSalesCatalogSelections", "buildRuntimeSalesCatalogOrderRows",
  "recoverRuntimePendingRevisionIntent",
  "guardUnexecutedOrderRevisionClaim",
  "buildRuntimeSalesCatalogShippingQuoteContext", "buildRuntimeShippingCartItem", "buildSalesCatalogShippingPolicyLines", "isRuntimeCheckoutDraftChange",
  "agendaClaimNote", "identityNote", "offersRestrictedItem", "complianceNote", "buildAwaitingHumanInstruction", "settleToolPayment", "applyLeadHumanHandoff",
  "extractCompleteGeminiAgentText", "buildAgentResponseGenerationConfig", "buildUnexecutedCheckoutReply",
  "loadOrganizationSalesCatalogOrders", "handleLeadFinancialEvidence",
  "extractRuntimeCustomerNameFromStructuredReply",
  "resolveSalesCatalogOrderSelections", "resolveSalesCatalogMentionQuantity",
  "hasRecentSalesCatalogCheckoutConfirmation", "buildSalesCatalogOrderConfirmationPrompt",
  "persistLeadBillingDetailsSnapshot", "persistLeadCustomerNameSnapshot", "extractLeadMemory", "buildLeadNameContext", "buildLeadMemoryLines",
  "maybePersistSalesCatalogLeadContactDetailsFromMessage", "maybeAttachSalesCatalogCustomerNameToOrder",
  "maybeAttachSalesCatalogCustomerBillingDetailsToOrder", "sendSalesCatalogPaymentDeferredWhatsapp",
  "buildSalesCatalogCheckoutStateLines", "resolveSalesCatalogConfirmedPaymentPreference",
  "recordSalesCatalogOrderIntent", "sendSalesCatalogPaymentLink", "isSalesCatalogPaymentLinkFollowUp", "extractRuntimeCustomerDocument", "findNewerInboundOwnRun", "generateAgentResponse", "readCachedRunResponse", "describeRuntimeOrderEstimate", "buildSalesCatalogOrderLines",
  "maybeSendExistingSalesCatalogCheckoutLink", "maybeHandleRuntimePaymentDataRecovery", "buildConfiguredNicheCareLines",
  "prepareSalesCatalogDeliveryText", "hasSalesCatalogOrderIntent", "hasSalesCatalogCheckoutConfirmationIntent",
  "sendAgentResponse", "resolveOutboundDelivery", "buildCloneProfileLines", "buildSystemInstruction", "buildHumanHandbackInstruction",
  "resolveRuntimeAgentPrompt", "sendEmojiReaction",
  "buildSalesCatalogOrderIntentText",
  "persistCloneRealTestTurn", "extractCloneMemory", "detectSalesCatalogPreferredPaymentMethod",
  "needsSalesCatalogCheckoutTotalConfirmation", "resolveInitialSalesCatalogOrderShipping", "buildSalesCatalogDeliveryDetailsBeforeCheckoutPrompt",
  "sendSalesCatalogPixDirectWhatsapp",
  "maybeCreateSalesCatalogPaymentLink", "guardUnexecutedCheckoutClaim", "persistRuntimeSavedDeliveryConsent", "maybeAttachSavedSalesCatalogDeliveryToOrder",
  "scheduleProactiveFollowUp",
  "handleConversationEnding", "selectCompanyLocationToSend", "markRunReplyAsConversationEnding",
  "findRecentPendingSalesCatalogCheckoutOrder", "findRecentSalesCatalogOrderForSelections",
  "resolveSalesCatalogCartBoundaryMs", "buildSalesCatalogShippingIntentText",
  "maybeAttachSalesCatalogShippingQuoteToOrder", "maybeAttachSalesCatalogDeliveryAddressToOrder",
  "maybeAttachSalesCatalogLocalDeliveryToOrder", "maybeAttachSalesCatalogPickupToOrder",
  "buildSalesCatalogLines", "stripRuntimeNotes", "resolveOrderToolScope", "resolveCartToolScope", "normalizeRuntimeCustomerDocument", "extractRuntimeAddress", "extractRuntimeCoordinates", "maybeSendSalesCatalogMenu", "hasRuntimeCompleteDeliveryAddress", "extractRuntimeCustomerName", "selectCartComplements", "buildCartComplementSuggestionLines", "missingCheckoutBillingLabels", "dropRepeatedCatalogMentionLines", "buildCustomerCheckoutDataLines", "executeOrderTool", "runOrderToolTurn", "sendOrderToolTurn", "claimsUnexecutedOrderAction", "formatSalesCatalogCustomerMention", "runtimeAllowsCheckout", "effectiveRuntimeDestination", "resolveCatalogAgendaFocus", "resolveStoreAgendaReference",
  "isOptOutRequest", "isBotLoopRisk", "isBusinessLocationRequest", "normalizeAssistantText", "repairIncompleteAssistantEnding", "splitMessage", "resolveAudioOutboundChunks", "hasConfiguredAudioVoice", "sanitizeTextForTts",
];
const source = readFileSync("src/lib/whatsapp/agent-runtime.ts", "utf8");
const compiled = transpileModule(`${source}\nexports.audit = {${exposed.join(",")}, maybeHandleSalesCatalogOrderRevision: typeof maybeHandleSalesCatalogOrderRevision === "function" ? maybeHandleSalesCatalogOrderRevision : undefined};`, {
  compilerOptions: { module: ModuleKind.CommonJS, target: 9 },
}).outputText;
const require = createRequire(import.meta.url);

export function runtimeHarness(dependencies: Record<string, unknown> = {}, globals: Record<string, unknown> = {}) {
  const runtimeModule = { exports: {} as Record<string, unknown> };
  const currency = transpileModule(readFileSync("src/lib/sales-catalog/mercado-pago.ts", "utf8"), {
    compilerOptions: { module: ModuleKind.CommonJS, target: 9 },
  }).outputText;
  const money = { exports: {} };
  runInNewContext(currency, { module: money, exports: money.exports, require: () => ({}), process, URL });
  const imports: Record<string, unknown> = {
    "@/lib/compliance/product-compliance": productCompliance,
    "@/lib/sales-catalog/food-composition": foodComposition,
    "@/lib/sales-catalog/food-conversation": foodConversation,
    "@/lib/whatsapp/outbound-delivery": { fetchWhatsappOutbound: (url: unknown, init: unknown) => {
      if (typeof globals.fetch !== "function") throw new Error("HTTP mock required for outbound transport");
      return globals.fetch(url, init);
    } },
    "@/lib/sales-catalog/payment-evidence": paymentEvidence,
    "@/lib/sales-catalog/asaas": serverModuleHarness("src/lib/sales-catalog/asaas.ts"),
    "@/lib/account/signup-completion": serverModuleHarness("src/lib/account/signup-completion.ts"),
    "@/lib/sales-catalog/payment-reviews": serverModuleHarness("src/lib/sales-catalog/payment-reviews.ts"),
    "@/lib/sales-catalog/checkout-customer": customer,
    "node:crypto": require("node:crypto"),
    "node:async_hooks": require("node:async_hooks"),
    "./lead-names": leadNames,
    "@/lib/leads/metadata-update": metadataUpdate,
    "@/lib/automations/return-rules": returnRules,
    "@/lib/sales-catalog/shared": catalogShared,
    "@/lib/sales-catalog/shipping-calculator": shipping,
    "@/lib/sales-catalog/local-delivery": localDelivery,
    "@/lib/sales-catalog/cep-place": cepPlace,
    "@/lib/sales-catalog/menu-text": menuText,
    // No postal directory in tests: a scenario that needs a district seeds cep-place directly.
    "@/lib/sales-catalog/cep-lookup": { prefetchCepPlaces: async () => undefined },
    "@/lib/sales-catalog/operation-hours": operationHours,
    "@/lib/sales-catalog/order-status-stages": orderStatusStages,
    "@/lib/sales-catalog/post-sale-shared": postSaleShared,
    "@/lib/sales-catalog/mercado-pago": money.exports,
    "@/lib/sales-catalog/order-shipping": serverModuleHarness("src/lib/sales-catalog/order-shipping.ts", {
      "./shipping-calculator": shipping, "./mercado-pago": money.exports,
    }),
    "./order-revision-intent": orderRevisionIntent,
    "./order-lifecycle": orderLifecycle,
    "./outbound-language": language,
    "./agent-prompt-templates": templates,
    "./activity-setup": activitySetup,
    "./activity-profile": activityProfile,
    "./conversation-style": conversationStyle,
    "./conversation-ending": conversationEnding,
    "./group-rules": groupRules,
    "./shipping-claims": shippingClaims,
    "./commerce-conversation": commerceConversation,
    "./agent-behavior": agentBehavior,
    "./human-handoff": humanHandoff,
    "./clone-humanization": humanization,
    "./clone-lessons": cloneLessons,
    "@/lib/sales-catalog/store-intelligence": { loadStoreInsights: async () => null, buildStoreInsightLines: () => [] },
    "@/lib/billing/cost-optimizations": costOptimizations,
    ...dependencies,
    "@/lib/gemini/models": { ...geminiModels, ...(dependencies["@/lib/gemini/models"] as object | undefined) },
  };
  runInNewContext(compiled, {
    module: runtimeModule, exports: runtimeModule.exports, require: (name: string) => imports[name] ?? {},
    URL, Date, Buffer, process, setTimeout, clearTimeout, setInterval, clearInterval, AbortController, AbortSignal,
    fetch: () => { throw new Error("Unexpected external request in runtime test"); },
    ...globals,
  });
  const api = runtimeModule.exports.audit as Record<string, (...args: unknown[]) => unknown>;
  return <T>(name: string, ...args: unknown[]) => api[name](...args) as T;
}
