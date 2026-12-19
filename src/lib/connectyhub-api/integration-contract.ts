import type { IntegrationRoute } from "./integration-policy";

export const integrationBase = "https://www.connectyhub.com.br/api/v1/integrations";
const string = { type: "string" };
const uuid = { type: "string", format: "uuid" };
const boolean = { type: "boolean" };
const date = { type: "string", format: "date" };
type Schema = Record<string, unknown>;
type Fields = { properties: Record<string, Schema>; required: string[] };
const postQuery = { properties: { postId: uuid }, required: ["postId"] };
export const integrationFields: Partial<Record<IntegrationRoute, Fields>> = {
  "merchant-sync": { properties: { account: string, source: string, confirm: {type:"boolean", const:true} }, required:["account","source","confirm"] },
  "tagmanager-publish": { properties: { versionPath: string, fingerprint: string, confirm: {type:"boolean", const:true} }, required:["versionPath","fingerprint","confirm"] },
  search: { properties: {
    report: { type: "string", enum: ["query", "date", "page", "country", "device", "searchAppearance"] },
    type: { type: "string", enum: ["web", "image", "video", "news", "discover", "googleNews"] },
    start: date, end: date, query: string, page: string,
    offset: { type: "integer", minimum: 0, maximum: 100000, multipleOf: 100 },
  }, required: [] },
  bing: { properties: { days: { type: "string", enum: ["7","28","90"] } }, required: [] },
  youtube: { properties: { after: { type: "string", maxLength: 500 } }, required: [] },
  "youtube-insights": { properties: { id: { type: "string", pattern: "^[A-Za-z0-9_-]{11}$" } }, required: ["id"] },
  "youtube-review": postQuery, "youtube-status": postQuery,
  "youtube-draft": { properties: {
    mediaId: uuid, title: { type: "string", minLength: 1, maxLength: 100 }, caption: { type: "string", maxLength: 5000 },
    privacy: { type: "string", enum: ["private", "unlisted", "public"] }, madeForKids: boolean, synthetic: boolean,
    paidPromotion: boolean, categoryId: string, tags: { type: "array", items: string },
  }, required: ["mediaId","title","caption","privacy","madeForKids","synthetic"] },
  "youtube-approve": { properties: { postId: uuid, revision: { type: "integer" }, accountId: string, connectionId: uuid,
    confirm: { type: "boolean", const: true }, scheduledFor: { type: "string", format: "date-time" },
  }, required: ["postId","revision","accountId","connectionId","confirm"] },
};
