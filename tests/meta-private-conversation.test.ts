import { describe, expect, it } from "vitest";
import { defaultWhatsappBehaviorConfig } from "../src/lib/whatsapp/agent-behavior";
import { privateConversationInstructions, privateReplyParts, typingDelayMs } from "../src/lib/meta/private-conversation";

const inbound = (text_content:string) => ({direction:"inbound",text_content});
describe("Private social replies", () => {
  it("recognizes a burst of greetings separately from the last turn", () => {
    const chat = privateConversationInstructions([inbound("tudo bem?"),inbound("oi"),{direction:"outbound"},inbound("preço?")], "tudo bem?", defaultWhatsappBehaviorConfig);
    expect(chat.greetingOnly).toBe(true);
    expect(chat.instruction).toContain("sem se apresentar de novo");
    expect(chat.instruction).toContain("Não qualifique");
    expect(chat.instruction).toContain("dois balões");
  });
  it("keeps a question that was followed by a greeting", () => {
    expect(privateConversationInstructions([inbound("oi"),inbound("Tem em estoque?")],"oi",defaultWhatsappBehaviorConfig).greetingOnly).toBe(false);
  });
  it("sends distinct parts without truncating the end or cutting links", () => {
    const parts = privateReplyParts("Oi! Tudo bem?\n\nComo posso ajudar?",true);
    expect(parts).toEqual(["Oi! Tudo bem?", "Como posso ajudar?"]);
    expect(privateReplyParts("Olá! Como posso ajudar?",true)).toEqual(["Olá!", "Como posso ajudar?"]);
    const long = "1\n\n2\n\n3\n\n4\n\nhttps://example.org/b?c=1";
    expect(privateReplyParts(long,true).join("\n\n")).toBe(long);
    expect(privateReplyParts(long,false)).toEqual([long]);
    expect(typingDelayMs("Oi")).toBeLessThan(typingDelayMs(long));
    expect(typingDelayMs(long.repeat(100))).toBeLessThanOrEqual(4500);
  });
});
