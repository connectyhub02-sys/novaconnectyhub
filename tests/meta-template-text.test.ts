import { expect, it } from "vitest";
import { formatTemplateText, templateBodyWithSignature, templateSignature } from "../src/lib/meta/template-text-policy";
import { templateInput } from "../src/lib/meta/whatsapp-policy";
import { mediaTemplatePayload, parseMediaTemplate, templateDefinition } from "../src/lib/meta/template-media-policy";
import { templateParameters, templateVisibleText, type OfficialTemplate } from "../src/lib/meta/whatsapp-workspace-policy";

const signature = "Ivan · Corretor de imóveis · CRECI 36681/SC";
const base = {name: "teste_assinatura", text: "Olá, {{1}}! Conheça esta oportunidade.", examples: ["Ana"], signature};
const asset = "11111111-1111-4111-8111-111111111111";
const carousel = {...base, format: "carousel", cardButton: "Quero conhecer", cards: [{assetId: asset, text: "Sala"}, {assetId: asset, text: "Vista"}]};

it("creates a native footer after BODY and before buttons for text and image templates", () => {
  const text = templateInput({...base, buttons: ["Conhecer"]});
  expect(text.components.map(c => c.type)).toEqual(["BODY", "FOOTER", "BUTTONS"]);
  expect(text.components[1]).toEqual({type: "FOOTER", text: signature});
  const image = mediaTemplatePayload(parseMediaTemplate({...base, format: "image", assetId: asset}), {[asset]: "4:sample"});
  expect(image.components.map(c => c.type)).toEqual(["HEADER", "BODY", "FOOTER"]);
});
it("sends a carousel signature once in the approved body without an unsupported FOOTER component", () => {
  const template = mediaTemplatePayload(parseMediaTemplate(carousel), {[asset]: "4:sample"});
  expect(template.components.map(c => c.type)).toEqual(["BODY", "CAROUSEL"]);
  expect(template.components[0]).toMatchObject({text: `${base.text}\n\n_${signature}_`, example: {body_text: [["Ana"]]}});
  const approved: OfficialTemplate = {...template, id: "123456", status: "APPROVED"};
  const rendered = templateParameters(approved, ["Ana"], ["222222", "333333"]);
  expect(rendered.text).toBe(`Olá, Ana! Conheça esta oportunidade.\n\n_${signature}_`);
  expect(templateVisibleText(approved, rendered.text).match(/CRECI/g)).toHaveLength(1);
});
it("includes the native footer in campaign text and detects a change in the approved definition", () => {
  const approved: OfficialTemplate = {...templateInput(base), id:"123456", status:"APPROVED"};
  const rendered = templateParameters(approved, ["Ana"]);
  expect(rendered.components).toHaveLength(1);
  expect(templateVisibleText(approved, rendered.text)).toContain(signature);
  expect(templateDefinition(approved.components)).not.toBe(templateDefinition(templateInput({...base, signature:"Outra assinatura"}).components));
});
it("counts the carousel signature against the body limit and still requires a real body", () => {
  const available = 1024 - signature.length - 4;
  const fullCarousel = templateInput({...base, text: "a".repeat(available), format: "carousel"}).components[0];
  expect("text" in fullCarousel && fullCarousel.text).toHaveLength(1024);
  expect(() => templateInput({...base, text: "a".repeat(available + 1), format: "carousel"})).toThrow(/1.024/);
  expect(() => templateInput({...base, text: "", format: "carousel"})).toThrow();
  const fullText = templateInput({...base, text: "a".repeat(1024)}).components[0];
  expect("text" in fullText && fullText.text).toHaveLength(1024);
});
it("keeps unsigned templates unchanged and rejects invalid signatures on the server", () => {
  expect(templateInput({...base, signature: "  "}).components).toHaveLength(1);
  expect(templateBodyWithSignature("Olá", "", "carousel")).toBe("Olá");
  expect(templateSignature(" Nome · Registro ")).toBe("Nome · Registro");
  for (const value of ["a".repeat(61), "{{1}}", "*Ivan*", "Ivan\nCorretor", {name:"Ivan"}]) expect(() => templateInput({...base, signature: value})).toThrow(/assinatura/);
});
it("wraps the selected text and toggles that formatting without changing the surrounding message", () => {
  const first = formatTemplateText("Olá Ana!", {start:4,end:7}, "bold");
  expect(first).toEqual({text:"Olá *Ana*!",start:5,end:8});
  expect(formatTemplateText(first.text, first, "bold")).toEqual({text:"Olá Ana!",start:4,end:7});
  expect(formatTemplateText("Olá", {start:3,end:3}, "mono")).toEqual({text:"Olá```texto```",start:6,end:11});
});
it("formats whole selected lines and excludes a next line at the selection boundary", () => {
  expect(formatTemplateText("Sala\nVista\nFinal", {start:1,end:12}, "bullets").text).toBe("- Sala\n- Vista\n- Final");
  expect(formatTemplateText("Sala\nVista\nFinal", {start:1,end:11}, "bullets").text).toBe("- Sala\n- Vista\nFinal");
  const numbered = formatTemplateText("Sala\nVista", {start:0,end:10}, "numbers");
  expect(numbered.text).toBe("1. Sala\n2. Vista");
  expect(formatTemplateText(numbered.text, numbered, "numbers").text).toBe("Sala\nVista");
});
it("converts list styles, adds a quote at the cursor and handles the first empty line", () => {
  expect(formatTemplateText("- Sala\n- Vista", {start:0,end:14}, "numbers").text).toBe("1. Sala\n2. Vista");
  expect(formatTemplateText("Sala\nVista", {start:7,end:7}, "quote").text).toBe("Sala\n> Vista");
  expect(formatTemplateText("\nVista", {start:0,end:0}, "quote").text).toBe("> texto\nVista");
});
