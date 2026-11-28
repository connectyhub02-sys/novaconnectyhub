import "server-only";
import { createHash } from "node:crypto";
import { childPath, googleAccountPath } from "./services-policy";
import { serviceList, serviceRequest } from "./services-http";
export type GtmAccount = { path: string; name: string; accountId: string };
export type GtmContainer = { path: string; name: string; publicId: string; usageContext?: string[] };
type GtmTag = { path: string; name: string; type: string; parameter?: { key: string; value?: string; type: string }[]; firingTriggerId?: string[]; fingerprint?: string; blockingTriggerId?: string[]; setupTag?: unknown[]; teardownTag?: unknown[]; paused?: boolean; consentSettings?: { consentStatus?: string; consentType?: { type?: string; list?: { type?: string; value?: string }[] } } };
export type GtmVersion = { path: string; fingerprint: string; containerVersionId: string; name?: string; tag?: GtmTag[]; customTemplate?: unknown[]; zone?: unknown[]; variable?: unknown[]; trigger?: unknown[] };
const root = "https://tagmanager.googleapis.com/tagmanager/v2/";
export async function gtmAccounts(token: string) { return serviceList<GtmAccount>(token, `${root}accounts`, "account"); }
export async function assertGtmAccount(token: string, account: string) {
  googleAccountPath("tagmanager", account);
  if (!(await gtmAccounts(token)).some(a => a.path === account)) throw new Error("Esta conta Tag Manager não está acessível nesta conexão.");
}
export async function gtmContainers(token: string, account: string) {
  await assertGtmAccount(token, account);
  return serviceList<GtmContainer>(token, `${root}${account}/containers`, "container");
}
export function googleTagIds(ga4: unknown, ads: unknown) {
  const ids: string[] = [];
  if (typeof ga4 === "string" && ga4) { if (!/^G-[A-Z0-9]{4,20}$/.test(ga4)) throw new Error("ID Analytics inválido."); ids.push(ga4); }
  if (typeof ads === "string" && ads) { if (!/^AW-\d{6,15}$/.test(ads)) throw new Error("ID Google Ads inválido."); ids.push(ads); }
  if (!ids.length) throw new Error("Selecione o Analytics ou informe um ID de tag Google Ads.");
  return ids;
}
export function assertManagedVersion(version: GtmVersion, ids: string[]) {
  if (version.customTemplate?.length || version.zone?.length || version.variable?.length || version.trigger?.length) throw new Error("Este contêiner tem configurações adicionais. Revise e publique no Tag Manager para preservar essas alterações.");
  if (!ids.length || new Set(ids).size !== ids.length || version.tag?.length !== ids.length || !ids.every(id => version.tag?.filter(tag => {
    const parameter = tag.parameter?.[0], consent = tag.consentSettings;
    return tag.type === "googtag" && tag.name === `ConnectyHub ${id}` && tag.parameter?.length === 1 && parameter?.key === "tagId" && parameter.type === "template" && parameter.value === id
      && tag.firingTriggerId?.length === 1 && tag.firingTriggerId[0] === "2147479553" && !tag.blockingTriggerId?.length && !tag.setupTag?.length && !tag.teardownTag?.length && !tag.paused
      && consent?.consentStatus === "needed" && consent.consentType?.type === "list" && consent.consentType.list?.length === 1 && consent.consentType.list[0].type === "template" && consent.consentType.list[0].value === (id.startsWith("G-") ? "analytics_storage" : "ad_storage");
  }).length === 1)) throw new Error("A versão contém tags, acionadores ou consentimentos diferentes da preparação. Prepare novamente antes de publicar.");
}
export async function prepareGtm(token: string, account: string, org: string, siteUrl: string, ids: string[]) {
  const containers = await gtmContainers(token, account), containerName = `ConnectyHub ${org}`;
  const existing = containers.filter(c => c.name === containerName && c.usageContext?.includes("web"));
  if (existing.length > 1) throw new Error("Há contêineres duplicados. Revise a conta no Tag Manager.");
  const container = existing[0] || await serviceRequest<GtmContainer>(token, `${root}${account}/containers`, "POST", { name: containerName, usageContext: ["web"], domainName: [new URL(siteUrl).hostname], notes: `Medição da operação ${org}` });
  childPath(container.path, account, "containers");
  const versionName = `ConnectyHub ${createHash("sha256").update(ids.join("|")).digest("hex").slice(0, 16)}`;
  const versions = await serviceList<{ path: string; name: string; containerVersionId: string; deleted?: boolean }>(token, `${root}${container.path}/version_headers`, "containerVersionHeader");
  const previous = versions.filter(v => v.name === versionName && !v.deleted).sort((a,b) => Number(b.containerVersionId) - Number(a.containerVersionId))[0];
  if (previous) {
    const version = await serviceRequest<GtmVersion>(token, `${root}${container.path}/versions/${previous.containerVersionId}`);
    assertManagedVersion(version, ids); return { container, version, ids };
  }
  const workspaces = await serviceList<{ path: string; name: string }>(token, `${root}${container.path}/workspaces`, "workspace");
  const workspace = workspaces.find(w => w.name === versionName) || await serviceRequest<{ path: string }>(token, `${root}${container.path}/workspaces`, "POST", { name: versionName });
  childPath(workspace.path, container.path, "workspaces");
  const tags = await serviceList<GtmTag>(token, `${root}${workspace.path}/tags`, "tag");
  if (tags.some(t => !ids.includes(t.name.replace(/^ConnectyHub /, "")) || t.type !== "googtag")) throw new Error("Há outras tags neste contêiner. Use um contêiner dedicado ou revise no Google.");
  for (const id of ids) {
    const tag = { name: `ConnectyHub ${id}`, type: "googtag", parameter: [{ key: "tagId", type: "template", value: id }], firingTriggerId: ["2147479553"], consentSettings: { consentStatus: "needed", consentType: { type: "list", list: [{ type: "template", value: id.startsWith("G-") ? "analytics_storage" : "ad_storage" }] } } };
    const old = tags.find(t => t.name === tag.name);
    if (old) { childPath(old.path, workspace.path, "tags"); await serviceRequest(token, `${root}${old.path}?fingerprint=${encodeURIComponent(old.fingerprint || "")}`, "PUT", tag); }
    else await serviceRequest(token, `${root}${workspace.path}/tags`, "POST", tag);
  }
  const prepared = await serviceRequest<{ containerVersion?: GtmVersion; compilerError?: boolean; syncStatus?: { mergeConflict?: boolean; syncError?: boolean } }>(token, `${root}${workspace.path}:create_version`, "POST", { name: versionName, notes: "Preparada pela ConnectyHub. Publicação depende da confirmação da versão." });
  if (prepared.compilerError || prepared.syncStatus?.mergeConflict || prepared.syncStatus?.syncError || !prepared.containerVersion) throw new Error("O Google não conseguiu preparar uma versão sem conflitos. Revise no Tag Manager.");
  assertManagedVersion(prepared.containerVersion, ids);
  return { container, version: prepared.containerVersion, ids };
}
export async function publishGtm(token: string, account: string, containerPath: string, versionPath: string, fingerprint: string, ids: string[]) {
  await assertGtmAccount(token, account); childPath(containerPath, account, "containers"); childPath(versionPath, containerPath, "versions");
  const version = await serviceRequest<GtmVersion>(token, `${root}${versionPath}`);
  if (version.fingerprint !== fingerprint) throw new Error("A versão mudou no Google. Revise a preparação novamente.");
  assertManagedVersion(version, ids);
  const result = await serviceRequest<{ containerVersion?: GtmVersion; compilerError?: boolean }>(token, `${root}${versionPath}:publish?fingerprint=${encodeURIComponent(fingerprint)}`, "POST");
  if (result.compilerError || !result.containerVersion) throw new Error("O Google não confirmou a publicação da versão.");
  const live = await serviceRequest<GtmVersion>(token, `${root}${containerPath}/versions:live`);
  if (live.containerVersionId !== version.containerVersionId) throw new Error("Publicação enviada, mas a versão ativa ainda não foi confirmada. Atualize o serviço.");
  return live;
}
