import { expect, it } from "vitest";
import { parseMediaTemplate, mediaTemplatePayload, templateDefinition } from "../src/lib/meta/template-media-policy";
import { templateParameters, type OfficialTemplate } from "../src/lib/meta/whatsapp-workspace-policy";
const one = "11111111-1111-4111-8111-111111111111", two = "22222222-2222-4222-8222-222222222222";
const base = {name: "ofertas_imagens", text: "Olá, {{1}}! Conheça nossas opções.", examples: ["Ana"], language: "pt_BR", category: "MARKETING"};
const carousel = {...base, format: "carousel", cards: [{assetId: one, text: "Primeira opção"}, {assetId: two, text: "Segunda opção"}], cardButton: "Quero conhecer"};
function approved(body: Record<string, unknown>): OfficialTemplate { return {...mediaTemplatePayload(parseMediaTemplate(body), {[one]: "4:sample-one", [two]: "4:sample-two"}), id: "123456", status: "APPROVED"}; }
it("creates and sends two buttons on every carousel card while preserving legacy retries", () => {
  const template = approved({...carousel, cardButtons: ["Quero conhecer", "Sair da lista"]});
  const cards = template.components.find(c => c.type === "CAROUSEL")!.cards!;
  for (const card of cards) expect(card.components.find(c => c.type === "BUTTONS")!.buttons).toEqual([{type:"QUICK_REPLY",text:"Quero conhecer"},{type:"QUICK_REPLY",text:"Sair da lista"}]);
  const sent = templateParameters(template, ["Ana"], ["987654", "876543"]);
  expect(sent.components[1]).toMatchObject({cards: [0,1].map(i => ({card_index:i,components:[{type:"header"},{type:"button",index:"0"},{type:"button",index:"1",parameters:[{type:"payload",payload:`cartao_${i+1}:Sair da lista`}]}]}))});
  expect(parseMediaTemplate(carousel)).not.toHaveProperty("cardButtons");
  expect(templateDefinition(template.components)).not.toBe(templateDefinition(approved(carousel).components));
});
it("enforces the two-button carousel limit without silently dropping buttons", () => {
  for (const cardButtons of [[], ["a","b","c"], ["a","A"], [""], ["{{1}}"], ["a\nb"], ["a".repeat(21)], [123], "button"]) expect(() => parseMediaTemplate({...carousel,cardButtons})).toThrow();
});
it("keeps approval handles distinct from delivery media IDs", () => {
  const template = approved({...base, format: "image", assetId: one});
  expect(template.components[0]).toEqual({type: "HEADER", format: "IMAGE", example: {header_handle: ["4:sample-one"]}});
  const rendered = templateParameters(template, ["Ana"], ["987654"]);
  expect(rendered.components[0]).toEqual({type: "header", parameters: [{type: "image", image: {id: "987654"}}]});
  expect(JSON.stringify(rendered)).not.toContain("sample-one");
  expect(() => templateParameters(template, ["Ana"])).toThrow(/imagem/);
});
it("preserves carousel card count, order, headers and quick replies in delivery", () => {
  const rendered = templateParameters(approved(carousel), ["Ana"], ["987654", "876543"]);
  expect(rendered.components[1]).toMatchObject({type: "carousel", cards: [{card_index: 0, components: [{type: "header", parameters: [{type: "image", image: {id: "987654"}}]}, {type: "button", parameters: [{type: "payload", payload: "cartao_1:Quero conhecer"}]}]}, {card_index: 1, components: [{type: "header", parameters: [{type: "image", image: {id: "876543"}}]}, {type: "button"}]}]});
  expect(() => templateParameters(approved(carousel), ["Ana"], ["987654"])).toThrow();
  expect(() => templateParameters(approved(carousel), ["Ana"], ["987654", "876543", "333333"])).toThrow();
});
it("rejects invalid carousel shapes, external image URLs and unsupported variable text", () => {
  for (const overrides of [{category: "UTILITY"}, {cards: carousel.cards.slice(0, 1)}, {cards: Array(11).fill(carousel.cards[0])}, {cards: [{assetId: "https://evil.test/file", text: "One"}, carousel.cards[1]]}, {cards: [{assetId: one, text: "{{1}}"}, carousel.cards[1]]}, {cardButton: ""}]) expect(() => parseMediaTemplate({...carousel, ...overrides})).toThrow();
  expect(() => mediaTemplatePayload(parseMediaTemplate({...base, format: "image", assetId: one}), {[one]: "123456"})).toThrow();
});
it("ignores expiring sample URLs but detects changed approved text or card order", () => {
  const template = approved(carousel), changed = structuredClone(template);
  changed.components[1].cards![0].components[0].example = {header_handle: ["https://lookaside.fbsbx.com/rotating-sample"]};
  expect(templateDefinition(changed.components)).toBe(templateDefinition(template.components));
  changed.components[1].cards!.reverse();
  expect(templateDefinition(changed.components)).not.toBe(templateDefinition(template.components));
});
