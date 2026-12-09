import {expect,it} from "vitest";
import {defaultCampaignParameters,resolveCampaignParameters,normalizeCampaignParameters,campaignPreviewParameters} from "../src/lib/meta/campaign-personalization";
it("defaults only recognizable greetings to contact names and leaves other fields explicit",()=>{
 expect(defaultCampaignParameters("Olá, {{1}}! Pedido {{2}}.")).toEqual([{source:"recipient_name",fallback:""},""]);
 expect(defaultCampaignParameters("Seu pedido {{1}} está pronto.")).toEqual([""]);
});
it("keeps preview and actual delivery consistent for names, fixed text and explicit fallback",()=>{
 const params=[{source:"recipient_name" as const,fallback:"amigo(a)"},"Campanha"];
 for(const name of ["Maria Silva","João Souza",""])expect(resolveCampaignParameters(params,name)).toEqual(campaignPreviewParameters(params,name));
 expect(resolveCampaignParameters(["Texto igual"],"Maria")).toEqual(["Texto igual"]);
});
it("never serializes binding objects as text and rejects invalid names or sources",()=>{
 for(const value of [[{source:"phone",fallback:""}],[{source:"recipient_name"}],[{source:"recipient_name",fallback:"a\nb"}],[{source:"recipient_name",fallback:"",name:"Maria"}]])expect(()=>normalizeCampaignParameters(value)).toThrow();
 expect(()=>resolveCampaignParameters([{source:"recipient_name",fallback:""}],null)).toThrow("Falta o nome");
 expect(()=>resolveCampaignParameters([{source:"recipient_name",fallback:""}],"Maria\nAna")).toThrow("Nome do destinatário inválido");
});
