import { createHash } from "node:crypto";
import { expect, it, vi } from "vitest";
import * as freshness from "../src/lib/whatsapp/inbound-freshness";
import * as origins from "../src/lib/whatsapp/tracking-origin";
import * as status from "../src/lib/uazapi/status";
import * as contactMessages from "../src/lib/automations/lead-contact-message";
import * as posts from "../src/lib/social/whatsapp-posts";
import * as stories from "../src/lib/social/stories";
import { commerceDatabase } from "./helpers/commerce-database";
import { serverModuleHarness } from "./helpers/server-module-harness";

vi.mock("server-only", () => ({}));
/** The whole way of the receipt, from the webhook in: WhatsApp sends it with no message time. */
function fixture() {
  const db = commerceDatabase({ whatsapp_instances: [{ id: "instance", organization_id: "org", provider: "uazapi", provider_instance_id: "provider", status: "connected", connectyhub_api_client_id: "api" }] });
  const group = vi.fn(async () => {}), answer = vi.fn(async () => {}), story = vi.fn(async () => {});
  const service = serverModuleHarness<typeof import("../src/lib/whatsapp/webhook-ingest")>("src/lib/whatsapp/webhook-ingest.ts", {
    "node:crypto": { createHash }, "./tracking-origin": origins, "./inbound-freshness": freshness, "@/lib/uazapi/status": status, "@/lib/automations/lead-contact-message": contactMessages,
    "./lead-avatar-sync": { readLeadProfileImageUrl: () => null },
    "@/lib/social/whatsapp-posts": { ...posts, recordGroupReceipt: group, recordGroupAnswer: answer }, "@/lib/social/stories": { ...stories, recordStatusReceipt: story },
  });
  const send = (payload: unknown, eventType: string) => service.ingestUazapiWebhook({ client: { ...db.client, rpc: async () => ({ data: null, error: null }) } as never, payload, eventType,
    requestUrl: "https://fixture.invalid/webhook?instanceId=provider", headers: new Headers() }).catch(() => null);
  return { group, answer, story, send };
}
const receipts = (chat: string) => ({ type: "GroupReceipts", EventType: "messages_update", event: { Chat: chat, chatid: chat, Type: "GroupReceipts", IsGroup: true, IsFromMe: false, MessageIDs: ["3EB04ABEB4A763383A5C55"],
  Receipts: [{ state: "Delivered", participant_pn: "551100000001@s.whatsapp.net" }, { state: "Read", participant_pn: "551100000002@s.whatsapp.net" }] } });

it("counts who read a group post although the receipt has no message time", async () => {
  const f = fixture(); await f.send(receipts("120363000000000000@g.us"), "GroupReceipts");
  expect(f.group).toHaveBeenCalledExactlyOnceWith(expect.anything(), expect.objectContaining({ id: "instance" }), { ids: ["3EB04ABEB4A763383A5C55"], readers: ["551100000002@s.whatsapp.net"] });
});
it("counts who saw a Status in the same way", async () => {
  const f = fixture(); await f.send(receipts("status@broadcast"), "GroupReceipts");
  expect(f.story).toHaveBeenCalledExactlyOnceWith(expect.anything(), expect.objectContaining({ id: "instance" }), { ids: ["3EB04ABEB4A763383A5C55"], viewers: ["551100000002@s.whatsapp.net"] });
});
it("still ignores the receipts of a history import", async () => {
  const f = fixture(); await f.send(receipts("120363000000000000@g.us"), "history");
  expect(f.group).not.toHaveBeenCalled();
});
