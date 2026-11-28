import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/client-os/sales-catalog", () => ({ mapSalesCatalogItem: vi.fn(), attachSalesCatalogSkus: vi.fn() }));
import { serviceAvailable, serviceScopes, googleAccountPath, childPath, sameWebsite } from "@/lib/google/services-policy";
import { serviceList, serviceRequest } from "@/lib/google/services-http";
import { assertManagedVersion, googleTagIds, publishGtm } from "@/lib/google/tagmanager-service";
import { ownedMerchantInput, syncMerchantProducts, registerMerchantDeveloper, merchantOverview } from "@/lib/google/merchant-service";
import { adsenseOverview } from "@/lib/google/adsense-service";
const fetchMock = vi.fn();
beforeEach(() => { vi.clearAllMocks(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => vi.unstubAllGlobals());
describe("optional service authorization", () => {
 it("keeps unverified scopes off customer OAuth while allowing own admin pilot", () => {
  expect(serviceAvailable("merchant", false, {})).toBe(false);
  expect(serviceAvailable("tagmanager", false, {})).toBe(false);
  expect(serviceAvailable("adsense", false, {})).toBe(true);
  expect(serviceAvailable("merchant", true, {})).toBe(true);
  expect(serviceAvailable("merchant", false, {GOOGLE_MERCHANT_OAUTH_VERIFIED:"true"})).toBe(true);
  expect(serviceScopes("adsense")).toEqual(["https://www.googleapis.com/auth/adsense.readonly"]);
 });
 it("rejects parent/account traversal and different tenant paths", () => {
  expect(() => googleAccountPath("merchant", "accounts/1/../../accounts/2")).toThrow();
  expect(() => childPath("accounts/2/containers/3", "accounts/1", "containers")).toThrow();
  expect(sameWebsite("https://site.test/loja/a", "https://site.test/loja/b")).toBe(false);
  expect(sameWebsite("https://site.test/", "https://site.test/loja/a")).toBe(false);
  expect(sameWebsite("https://site.test/loja/a/", "https://site.test/loja/a")).toBe(true);
 });
});
describe("Google transport", () => {
 it("identifies project registration instead of requiring repeated OAuth", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({error:{status:"UNAUTHENTICATED",details:[{reason:"unauthorized",metadata:{REASON:"GCP_NOT_REGISTERED"}}]}},{status:401}));
  await expect(serviceRequest("grant","https://merchantapi.googleapis.com/accounts/v1/accounts")).rejects.toMatchObject({reason:"GCP_NOT_REGISTERED",message:expect.stringContaining("registro")});
 });
 it("refuses credentials to other destinations and refuses redirects", async () => {
  await expect(serviceRequest("secret", "https://attacker.test/")).rejects.toThrow();
  expect(fetchMock).not.toHaveBeenCalled();
  fetchMock.mockResolvedValueOnce(Response.json({}));
  await serviceRequest("secret", "https://adsense.googleapis.com/v2/accounts");
  expect(fetchMock.mock.calls[0][1].redirect).toBe("error");
 });
 it("paginates fully and never presents a failed later page as a complete list", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ accounts:[{id:1}],nextPageToken:"next" })).mockResolvedValueOnce(Response.json({ accounts:[{id:2}] }));
  expect(await serviceList("grant","https://adsense.googleapis.com/v2/accounts","accounts")).toHaveLength(2);
  expect(String(fetchMock.mock.calls[1][0])).toContain("pageToken=next");
  fetchMock.mockResolvedValueOnce(Response.json({ accounts:[{id:1}],nextPageToken:"next" })).mockResolvedValueOnce(Response.json({error:{message:"private token",status:"PERMISSION_DENIED"}},{status:403}));
  await expect(serviceList("grant","https://adsense.googleapis.com/v2/accounts","accounts")).rejects.toThrow("não autorizou");
 });
});
function version() { return {path:"accounts/1/containers/2/versions/3", fingerprint:"f", containerVersionId:"3", tag:[{path:"tag",name:"ConnectyHub G-ABCD",type:"googtag",parameter:[{key:"tagId",type:"template",value:"G-ABCD"}],firingTriggerId:["2147479553"],consentSettings:{consentStatus:"needed",consentType:{type:"list",list:[{type:"template",value:"analytics_storage"}]}}}]}; }
describe("reviewed Tag Manager versions", () => {
 it("accepts only known IDs and the exact consent-gated tag plan", () => {
  expect(googleTagIds("G-ABCD", "AW-12345678")).toHaveLength(2);
  expect(() => googleTagIds("<script>", "")).toThrow();
  expect(() => assertManagedVersion(version(), ["G-ABCD"])).not.toThrow();
  const altered = version(); altered.tag[0].consentSettings.consentStatus="notNeeded";
  expect(() => assertManagedVersion(altered,["G-ABCD"])).toThrow();
  const injection = version(); injection.tag[0].parameter.push({key:"configSettingsTable",type:"template",value:"extra"});
  expect(() => assertManagedVersion(injection,["G-ABCD"])).toThrow();
  expect(() => assertManagedVersion({...version(),customTemplate:[{}]},["G-ABCD"])).toThrow();
 });
 it("does not publish after a fingerprint changed", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({account:[{path:"accounts/1"}]})).mockResolvedValueOnce(Response.json({...version(),fingerprint:"changed"}));
  await expect(publishGtm("grant","accounts/1","accounts/1/containers/2","accounts/1/containers/2/versions/3","f",["G-ABCD"])).rejects.toThrow("mudou");
  expect(fetchMock.mock.calls.every(c=>c[1].method==="GET")).toBe(true);
 });
});
describe("Merchant isolation", () => {
 it("distinguishes missing shipping setup from a permission failure", async () => {
  const respond = (shippingStatus: number) => fetchMock.mockImplementation(async (url: URL) => {
   if (url.pathname.endsWith("/shippingSettings")) return Response.json({error:{status:shippingStatus === 404 ? "NOT_FOUND" : "PERMISSION_DENIED"}},{status:shippingStatus});
   return Response.json(url.pathname.endsWith("/accounts") ? {accounts:[{name:"accounts/1"}]} : {});
  });
  respond(404);
  expect((await merchantOverview("grant","accounts/1")).shipping).toEqual({data:{services:[],notConfigured:true}});
  respond(403);
  expect((await merchantOverview("grant","accounts/1")).shipping).toMatchObject({error:expect.stringContaining("não autorizou")});
 });
 it("bootstraps registration without the reads Google blocks beforehand", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({name:"accounts/1/developerRegistration",gcpIds:["123"]}));
  await registerMerchantDeveloper("grant","accounts/1","owner@example.test");
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(String(fetchMock.mock.calls[0][0])).toBe("https://merchantapi.googleapis.com/accounts/v1/accounts/1/developerRegistration:registerGcp");
  expect(fetchMock.mock.calls[0][1].method).toBe("POST");
  await expect(registerMerchantDeveloper("grant","accounts/1/../2","owner@example.test")).rejects.toThrow();
  expect(fetchMock).toHaveBeenCalledTimes(1);
 });
 it("recognizes plain and base64 receipts but never another tenant or suffix", () => {
  const id="pt~BR~ch-own-item";
  expect(ownedMerchantInput("accounts/1/productInputs/"+id,"accounts/1","own","item")).toBe(true);
  expect(ownedMerchantInput("accounts/1/productInputs/"+Buffer.from(id).toString("base64url"),"accounts/1","own","item")).toBe(true);
  expect(ownedMerchantInput("accounts/1/productInputs/"+id+"-other","accounts/1","own","item")).toBe(false);
  expect(ownedMerchantInput("accounts/2/productInputs/"+id,"accounts/1","own","item")).toBe(false);
 });
 it("never sends products for a customer using the shared root website", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({accounts:[{name:"accounts/1"}]})).mockResolvedValueOnce(Response.json({uri:"https://www.connectyhub.com.br/",claimed:true}));
  const client={from:vi.fn()};
  await expect(syncMerchantProducts(client as never,"grant",{organization_id:"own",account_path:"accounts/1",config:{dataSource:"accounts/1/dataSources/2"}} as never,"https://www.connectyhub.com.br/loja/a")).rejects.toThrow("reivindicado");
  expect(client.from).not.toHaveBeenCalled();
 });
});
describe("AdSense reporting", () => {
 it("requires a domain belonging to the selected account", async () => {
  fetchMock.mockImplementation(async (url:URL)=> Response.json(url.pathname.endsWith("/accounts") ? {accounts:[{name:"accounts/pub-1"}]} : url.pathname.endsWith("/sites") ? {sites:[{domain:"own.test"}]} : {adClients:[]}));
  await expect(adsenseOverview("grant","accounts/pub-1","foreign.test")).rejects.toThrow("site desta conta");
  expect(fetchMock.mock.calls.some(c=>String(c[0]).includes("reports:generate"))).toBe(false);
 });
});
