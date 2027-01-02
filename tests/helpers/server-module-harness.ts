import * as campaignPausePolicy from "../../src/lib/meta/campaign-pause-policy";
import * as linkedinReviewAccess from '../../src/lib/auth/linkedin-review-access';
import * as providerError from "../../src/lib/meta/provider-error";
import * as campaignPersonalization from "../../src/lib/meta/campaign-personalization";
import * as templateReviewPolicy from "../../src/lib/meta/template-review-policy";
import * as campaignContacts from "../../src/lib/meta/campaign-contacts";
import * as campaignSchedule from "../../src/lib/meta/campaign-schedule";
import * as authenticationPolicy from "../../src/lib/meta/authentication-policy";
import * as socialPolicy from "../../src/lib/social/policy";
import * as nodeCrypto from "node:crypto";
import * as resourceExclusions from "../../src/lib/client-os/resource-exclusions";
import * as adAccountChoice from "../../src/lib/meta/ad-account-choice";
import * as metaPlacements from "../../src/lib/meta/placements";
import * as inboundFreshness from "../../src/lib/whatsapp/inbound-freshness";
import * as executionGuard from "../../src/lib/whatsapp/agent-execution-guard";
import * as contactMessage from "../../src/lib/automations/lead-contact-message";
import * as speechOptions from '../../src/lib/voice-api/speech-options';
import * as messageText from '../../src/lib/whatsapp/message-text';
import * as speechPerformance from '../../src/lib/voice-api/performance';
import * as fixedSchedule from "../../src/lib/whatsapp/fixed-schedule";
import * as responsibleAttendance from "../../src/lib/whatsapp/responsible-attendance";
import * as foodComposition from "../../src/lib/sales-catalog/food-composition";
import * as foodOrder from "../../src/lib/sales-catalog/food-order";
import * as foodConversation from "../../src/lib/sales-catalog/food-conversation";
import * as operationHours from "../../src/lib/sales-catalog/operation-hours";
import * as localDelivery from "../../src/lib/sales-catalog/local-delivery";
import * as cepPlace from "../../src/lib/sales-catalog/cep-place";
import * as geminiModels from "../../src/lib/gemini/models";
import * as costOptimizations from "../../src/lib/billing/cost-optimizations";
import * as meetingLink from "../../src/lib/automations/meeting-link";
import * as agendaSeriesView from "../../src/lib/automations/agenda-series-view";
import * as agendaChargeView from "../../src/lib/automations/agenda-charge-view";
import * as commentPrompt from '../../src/lib/social/comment-prompt';
import * as holidays from "../../src/lib/automations/holidays";
import * as contactWindow from "../../src/lib/automations/contact-window";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { JsxEmit, ModuleKind, transpileModule } from "typescript";

export function serverModuleHarness<T>(path: string, imports: Record<string, unknown> = {}, exposed: string[] = [], globals: Record<string, unknown> = {}): T {
  const source = readFileSync(path, "utf8");
  const compiled = transpileModule(`${source}\nObject.assign(exports, {${exposed.join(",")}});`, {
    fileName: path,
    compilerOptions: { module: ModuleKind.CommonJS, target: 9, jsx: JsxEmit.ReactJSX },
  }).outputText;
  const loadedModule = { exports: {} };
  runInNewContext(compiled, {
    module: loadedModule, exports: loadedModule.exports, require: (name: string) => {
      if (name === "./authentication-policy") return authenticationPolicy;
      if (name === "server-only") return {};
      if (name.endsWith('/comment-prompt') && !(name in imports)) return commentPrompt;
      if (name === "@/lib/client-os/resource-exclusions") return resourceExclusions;
      if (name === "@/lib/meta/ad-account-choice" && !(name in imports)) return adAccountChoice;
      if ((name === "./placements" || name === "@/lib/meta/placements") && !(name in imports)) return metaPlacements;
      if (name === './message-text' || name === '@/lib/whatsapp/message-text') return messageText;
      if (name === "./speech-options") return speechOptions;
      if (name === "./speech-effects" && !(name in imports)) return {validateSpeechEffects:async (_auth:unknown,effects:unknown)=>{if(effects)throw new Error("Explicit effects catalog mock required");}};
      if (name === "./performance") return speechPerformance;
      if (name === "@/lib/whatsapp/fixed-schedule") return fixedSchedule;
      // Pure helpers: a partial mock of this module keeps the real thinking config.
      if (name === "@/lib/gemini/models") return { ...geminiModels, ...(imports[name] as object | undefined) };
      if (name === "@/lib/billing/cost-optimizations" && !(name in imports)) return costOptimizations;
      // Agente escolhido no editor da loja: nenhum, salvo quando o teste simular um.
      if (name === "@/lib/storefront-pro/server" && !(name in imports)) return { loadStorefrontAgentId: async () => null };
      // Push follow-up needs the store's notice consents; tests without one simulate no consent.
      if (name === "@/lib/automations/push-follow-up" && !(name in imports)) return { pushFirstJourney: () => false, pushFallbackReasons: new Set<string>(), trySendPushFollowUp: async () => null };
      // Ad-click capture of the official webhook: a no-op unless a test simulates it.
      if (name === "./whatsapp-conversions" && !(name in imports)) return { recordWhatsAppAdClick: async () => undefined };
      if (name in imports) return imports[name];
      if (name === "./meeting-link" || name === "@/lib/automations/meeting-link") return meetingLink;
      if (name === "./agenda-series-view") return agendaSeriesView;
      if (name === "./agenda-charge-view") return agendaChargeView;
      // Paid bookings have their own tests against the real SQL; everywhere else reserving is free.
      if (name === "./agenda-charges" || name === "@/lib/automations/agenda-charges") return { chargeFor: async () => null, bookingCharge: async () => null, leadCharges: async () => [], chargesReady: async () => false, processChargeWebhook: async () => null };
      if (name === "./agenda-charge-tools") return serverModuleHarness("src/lib/automations/agenda-charge-tools.ts", { ...imports, "@/lib/sales-catalog/checkout-customer": { resolveCheckoutCustomer: () => ({}) } }, [], globals);
      if (name === "@/lib/automations/agenda-charge-notices") return { deliverAfterCharge: async () => undefined };
      if (name === "./holidays") return holidays;
      if (name === "./contact-window") return contactWindow;
      if (name === "@/lib/admin/operation-workspace") {
        return serverModuleHarness("src/lib/admin/operation-workspace.ts", {
          ...imports, react: { cache: (fn: unknown) => fn },
        });
      }
      if (name === '@/lib/auth/linkedin-review-access') return linkedinReviewAccess;
      if (name === "./campaign-pause-policy") return campaignPausePolicy;
      if (name === "./provider-error") return providerError;
      // Existing transport tests isolate cache I/O; dedicated cache tests exercise real SQL and leases.
      if (name === "./template-cache") return {cachedOfficialTemplates:async (_client:unknown,_connection:unknown,load:()=>Promise<unknown>)=>load(),invalidateOfficialTemplates:async()=>{}};
      if(name === "./campaign-personalization") return campaignPersonalization;
      if(name === "./campaign-contacts") return campaignContacts;
      if(name === "./campaign-schedule") return campaignSchedule;
      if (name === "./policy" || name === "@/lib/social/policy") return socialPolicy;
      if (name === './extended-providers' || name === './provider-availability') return serverModuleHarness('src/lib/social/'+name.slice(2)+'.ts', {...imports, './policy': socialPolicy, 'node:crypto': nodeCrypto}, [], globals);
      if (name === './extended-publishing') return serverModuleHarness('src/lib/social/extended-publishing.ts', imports, [], globals);
      if (name === "./inbound-freshness") return inboundFreshness;
      if (name === "./agent-execution-guard") return executionGuard;
      if (name === "@/lib/automations/lead-contact-message") return contactMessage;
      if (name === "./responsible-attendance" || name === "@/lib/whatsapp/responsible-attendance") return responsibleAttendance;
      if (name === "./food-composition" || name === "@/lib/sales-catalog/food-composition") return foodComposition;
      if (name === "./food-payment-guard" || name === "@/lib/sales-catalog/food-payment-guard") return serverModuleHarness("src/lib/sales-catalog/food-payment-guard.ts", imports, [], globals);
      if (name === "./food-order" || name === "@/lib/sales-catalog/food-order") return foodOrder;
      if (name === "./food-conversation" || name === "@/lib/sales-catalog/food-conversation") return foodConversation;
      if (name === "./operation-hours" || name === "@/lib/sales-catalog/operation-hours") return operationHours;
      if (name === "./local-delivery" || name === "@/lib/sales-catalog/local-delivery") return localDelivery;
      // Tests never reach the postal directory; a test that needs a district seeds cep-place directly.
      if (name === "./cep-lookup" || name === "@/lib/sales-catalog/cep-lookup") return { prefetchCepPlaces: async () => undefined };
      if (name === "./cep-place" || name === "@/lib/sales-catalog/cep-place") return cepPlace;
      if (name.endsWith("/template-review-policy")) return templateReviewPolicy;
      if (name.endsWith("/outbound-delivery")) return { fetchWhatsappOutbound: (url: unknown, init: unknown) => {
        if (typeof globals.fetch !== "function") throw new Error("HTTP mock required for outbound transport");
        return globals.fetch(url, init);
      } };
      return {};
    }, URL, Date, Buffer, process, console, AbortSignal, Response, ...globals,
  });
  return loadedModule.exports as T;
}
