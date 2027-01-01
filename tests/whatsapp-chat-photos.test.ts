import { describe, expect, it } from "vitest";
import { channelPhotoUrl, managesGroup } from "../src/lib/whatsapp/chat-photo-model";
import { wizardGaps } from "../src/components/connectyhub-os/group-automation-wizard";
import { newCampaign } from "../src/components/connectyhub-os/whatsapp-traffic-routine-card";

describe("groups and channels of one WhatsApp number", () => {
  it("reads the channel photo only from WhatsApp's own path", () => {
    const channel = (direct_path: unknown) => ({ provider_payload: { thread_metadata: { picture: null, preview: { direct_path } } } });
    expect(channelPhotoUrl(channel("/v/t61.24694-24/3_n.jpg?stp=dst&oh=1"))).toBe("https://pps.whatsapp.net/v/t61.24694-24/3_n.jpg?stp=dst&oh=1");
    for (const path of ["@evil.com/a?b", "//evil.com/a?b", "", null]) { const url = channelPhotoUrl(channel(path)); expect(url === null || new URL(url).host === "pps.whatsapp.net").toBe(true); }
  });
  it("knows who manages the group, with or without the ninth digit", () => {
    const people = [{ PhoneNumber: "554799990001@s.whatsapp.net", IsAdmin: true }, { JID: "11@lid", PhoneNumber: "554788880002@s.whatsapp.net", IsAdmin: false, IsSuperAdmin: false }];
    expect(managesGroup(people, "5547999990001")).toBe(true); expect(managesGroup(people, "554788880002")).toBe(false);
    expect(managesGroup(people, "554711110000")).toBeNull(); expect(managesGroup(null, "554788880002")).toBeNull();
  });
  it("asks only for what is missing in each step", () => {
    const draft = { ...newCampaign, postStatus: false, destination: "groups" as const }, product = (id: string, photo = true) => ({ id, title: id, status: "active", media: photo ? [{ kind: "image", storageUrl: "https://x/y.jpg" }] : [] });
    const products = [product("a"), product("b"), product("c", false)] as never;
    expect(wizardGaps(draft, products)).toEqual(["Escolha pelo menos um grupo.", "", ""]);
    const ready = { ...draft, targetIds: ["t"] };
    expect(wizardGaps(ready, products)).toEqual(["", "", ""]);
    expect(wizardGaps({ ...ready, postFormat: "carousel", carouselSize: 3 }, products)[1]).toContain("3 produtos com foto");
    expect(wizardGaps({ ...ready, productMode: "selected" }, products)[1]).toContain("pelo menos um produto");
    expect(wizardGaps({ ...ready, productMode: "selected", postFormat: "carousel", carouselSize: 2, catalogItemIds: ["a", "b"] }, products)[1]).toBe("");
  });
});
