import { expect, it } from "vitest";
import { imageFilenameCaption, planCarouselImages, replacementImageCaption } from "../src/lib/meta/template-carousel-editor-policy";
import type { ImageCardDraft } from "../src/lib/meta/template-media-policy";
const file = (name: string) => ({name, type: "image/jpeg", size: 1500});
const image = {id: "saved", filename: "Vista_do_mar.jpg", previewUrl: "/private"};
it("turns filenames into editable captions without extensions or template variables", () => {
  expect(imageFilenameCaption("02-Bombinhas-Ivan-V2.jpg")).toBe("02 Bombinhas Ivan V2");
  expect(imageFilenameCaption("Área_privativa.PNG")).toBe("Área privativa");
  expect(imageFilenameCaption("oferta_{{1}}.jpeg")).toBe("oferta 1");
  expect(imageFilenameCaption("a".repeat(170) + ".jpg")).toHaveLength(160);
  expect(imageFilenameCaption(".jpg")).toBe("Imagem");
});
it("fills blank cards in file order and appends the remaining photos without overwriting an existing image", () => {
  const cards: ImageCardDraft[] = [{id: "old", text: "Vista personalizada", image}, {id: "blank", text: "Minha legenda"}];
  let id = 0;
  const result = planCarouselImages(cards, [file("Sala.jpg"), file("Cozinha.jpg"), file("Quarto.jpg")], () => `new-${++id}`);
  expect(result.targets).toEqual(["blank", "new-1", "new-2"]);
  expect(result.cards.map(c => c.text)).toEqual(["Vista personalizada", "Minha legenda", "Cozinha", "Quarto"]);
  expect(result.cards[0].image).toBe(image);
  expect(cards).toHaveLength(2); expect(cards[1].image).toBeUndefined();
});
it("rejects an oversized selection or invalid image before reserving any card", () => {
  const createId = () => {throw new Error("must not reserve a slot");};
  expect(() => planCarouselImages([{id: "old", text: "", image}], Array.from({length:10}, () => file("x.jpg")), createId)).toThrow(/mais 9/);
  expect(() => planCarouselImages([], [file("ok.jpg"), {...file("bad.jpg"), size: 5242881}], createId)).toThrow(/bad.jpg/);
  expect(() => planCarouselImages([], [{...file("bad.pdf"), type: "application/pdf"}], createId)).toThrow(/JPG ou PNG/);
});
it("accepts ten files while reusing the initial blank slots", () => {
  let id = 0;
  const result = planCarouselImages([{id:"one",text:""},{id:"two",text:""}], Array.from({length:10}, (_, n) => file(`Foto_${n+1}.jpg`)), () => String(++id));
  expect(result.cards).toHaveLength(10); expect(result.targets).toHaveLength(10);
  expect(result.cards[9].text).toBe("Foto 10"); expect(id).toBe(8);
});
it("updates an automatic caption on replacement and preserves a user's edited text", () => {
  expect(replacementImageCaption({id:"one",text:"Vista do mar",image}, "Cozinha.jpg")).toBe("Cozinha");
  expect(replacementImageCaption({id:"one",text:"Vista panorâmica exclusiva",image}, "Cozinha.jpg")).toBe("Vista panorâmica exclusiva");
});
