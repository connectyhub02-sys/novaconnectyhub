import { beforeEach, expect, it, vi } from "vitest";
import sharp from "sharp";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({cloud: vi.fn(), sample: vi.fn(), message: vi.fn(), quota: vi.fn(), usage: vi.fn()}));
vi.mock("@/lib/security/credentials-crypto", () => ({decryptCredentialValue: () => "test-token"}));
vi.mock("@/lib/meta/whatsapp-cloud", () => ({officialSettings: async () => ({}), cloudRequest: mock.cloud}));
vi.mock("@/lib/meta/template-media-provider", () => ({templateMediaProvider: async () => ({sample: mock.sample, message: mock.message})}));
vi.mock("@/lib/storage/quotas", () => ({assertStorageUploadAllowed: mock.quota, recordOrganizationStorageUsage: mock.usage}));
import { storeTemplateImage, createMediaTemplate, attachTemplateImages, templateImagesForSend, readTemplateImage } from "../src/lib/meta/template-media";
import type { OfficialConnection } from "../src/lib/meta/whatsapp-cloud";
import type { OfficialTemplate } from "../src/lib/meta/whatsapp-workspace-policy";
const connection = {organization_id: "org-a", waba_id: "123456", phone_number_id: "456789", encrypted_token: "encrypted"} as OfficialConnection;
const requestKey = "11111111-1111-4111-8111-111111111111";
function database() {
  const tables: Record<string, Record<string, unknown>[]> = {}, objects = new Map<string, Blob>();
  const client = {
    from(table: string) {
      tables[table] ??= [];
      const filters: ((row: Record<string, unknown>) => boolean)[] = [];
      let operation = "select", payload: Record<string, unknown> = {};
      const execute = (single = false) => {
        let rows = tables[table].filter(row => filters.every(f => f(row)));
        if (operation === "insert") { tables[table].push(payload); rows = [payload]; }
        if (operation === "update") rows.forEach(row => Object.assign(row, payload));
        if (operation === "delete") tables[table] = tables[table].filter(row => !rows.includes(row));
        return {data: single ? rows[0] || null : rows, error: null};
      };
      const builder = {
        select: () => builder,
        eq: (key: string, value: unknown) => {filters.push(row => row[key] === value); return builder;},
        is: (key: string, value: unknown) => {filters.push(row => (row[key] ?? null) === value); return builder;},
        in: (key: string, values: unknown[]) => {filters.push(row => values.includes(row[key])); return builder;},
        insert: (value: Record<string, unknown>) => {operation = "insert"; payload = value; return builder;},
        update: (value: Record<string, unknown>) => {operation = "update"; payload = value; return builder;},
        delete: () => {operation = "delete"; return builder;},
        maybeSingle: async () => execute(true), returns: async () => execute(),
        then: (resolve: (value: unknown) => unknown) => Promise.resolve(execute()).then(resolve),
      }; return builder;
    },
    storage: {from: () => ({upload: async (path: string, bytes: Uint8Array, options: {contentType: string}) => {objects.set(path, new Blob([bytes as BlobPart], {type: options.contentType})); return {error: null};}, download: async (path: string) => ({data: objects.get(path), error: null}), remove: async (paths: string[]) => {paths.forEach(path => objects.delete(path)); return {error: null};}})},
  };
  return {client: client as never, tables, objects};
}
beforeEach(() => {
  vi.resetAllMocks();
  mock.cloud.mockImplementation(async (_config, _token, _path, body) => body ? {id: "789012", status: "PENDING"} : {data: []});
  mock.sample.mockResolvedValue("4:approval-handle"); mock.message.mockResolvedValue("987654");
});
async function fixture() {
  const db = database();
  const file = new File([await sharp({create: {width: 4, height: 4, channels: 3, background: "#3366ff"}}).png().toBuffer()], "teste.png", {type: "image/png"});
  const asset = await storeTemplateImage(db.client, connection, "actor", file);
  const body = {name: "teste_imagem", text: "Confira nossas novidades.", category: "MARKETING", language: "pt_BR", format: "image", assetId: asset.id, requestKey};
  return {...db, file, asset, body};
}
function approved(): OfficialTemplate {
  const payload = mock.cloud.mock.calls.find(call => call[3])![3];
  return {...payload, id: "789012", status: "APPROVED"};
}
it("stores once, creates using the sample handle, reloads images and sends using automatic media IDs", async () => {
  const f = await fixture();
  await createMediaTemplate(f.client, connection, "actor", f.body);
  const template = approved();
  const [listed] = await attachTemplateImages(f.client, connection, [JSON.parse(JSON.stringify(template))], false);
  expect(listed.media).toMatchObject({ready: true, assets: [{id: f.asset.id, filename: "teste.png"}]});
  expect(listed.media?.assets[0].previewUrl).toContain("sender=456789");
  expect(await templateImagesForSend(f.client, connection, template, false)).toEqual([f.asset.id]);
  expect(mock.message).not.toHaveBeenCalled();
  expect(await templateImagesForSend(f.client, connection, template, true)).toEqual(["987654"]);
  expect(await templateImagesForSend(f.client, connection, template, true)).toEqual(["987654"]);
  expect(mock.message).toHaveBeenCalledTimes(1); expect(mock.usage).toHaveBeenCalledTimes(1);
  f.tables.meta_whatsapp_template_media[0].media_uploaded_at = new Date(Date.now() - 21 * 86400000).toISOString();
  mock.message.mockResolvedValueOnce("876543");
  expect(await templateImagesForSend(f.client, connection, template, true)).toEqual(["876543"]);
  expect(mock.usage).toHaveBeenCalledTimes(1);
});
it("blocks foreign organizations/WABAs and rejects corrupted originals", async () => {
  const f = await fixture();
  await expect(readTemplateImage(f.client, {...connection, organization_id: "org-b"}, f.asset.id)).rejects.toThrow(/conta/);
  await expect(readTemplateImage(f.client, {...connection, waba_id: "999999"}, f.asset.id)).rejects.toThrow(/conta/);
  await expect(createMediaTemplate(f.client, {...connection, organization_id: "org-b"}, "actor", f.body)).rejects.toThrow(/conta/);
  expect(mock.sample).not.toHaveBeenCalled();
  const path = f.tables.meta_whatsapp_template_media[0].object_path as string;
  f.objects.set(path, new Blob([new Uint8Array(f.file.size)]));
  await expect(readTemplateImage(f.client, connection, f.asset.id)).rejects.toThrow(/integridade/);
});
it("never resubmits an uncertain create and reconciles its later Meta listing", async () => {
  const f = await fixture();
  mock.cloud.mockImplementation(async (_c, _t, _p, body) => {if (body) throw Object.assign(new Error("Timeout"), {uncertain: true}); return {data: []};});
  await expect(createMediaTemplate(f.client, connection, "actor", f.body)).rejects.toMatchObject({uncertain: true});
  await expect(createMediaTemplate(f.client, connection, "actor", f.body)).rejects.toMatchObject({uncertain: true});
  expect(mock.sample).toHaveBeenCalledTimes(1);
  const [listed] = await attachTemplateImages(f.client, connection, [approved()], false);
  expect(listed.media?.ready).toBe(true);
  expect(f.tables.meta_whatsapp_template_bindings[0]).toMatchObject({state: "submitted", template_id: "789012"});
});
it("allows corrections after a definite rejection but never rebinds changed approved content", async () => {
  const f = await fixture();
  mock.sample.mockRejectedValueOnce(Object.assign(new Error("Invalid sample"), {uncertain: false}));
  await expect(createMediaTemplate(f.client, connection, "actor", f.body)).rejects.toMatchObject({uncertain: false});
  await createMediaTemplate(f.client, connection, "actor", {...f.body, text: "Texto corrigido."});
  const template = approved(); template.components.find(c => c.type === "BODY")!.text = "Modificado externamente.";
  await expect(templateImagesForSend(f.client, connection, template, true)).rejects.toThrow(/versão aprovada/);
  expect(mock.message).not.toHaveBeenCalled();
});
it("rejects forged image files before storage or accounting", async () => {
  const f = database();
  await expect(storeTemplateImage(f.client, connection, "actor", new File(["not png"], "fake.png", {type: "image/png"}))).rejects.toThrow(/válida/);
  expect(f.objects.size).toBe(0); expect(mock.usage).not.toHaveBeenCalled();
});
