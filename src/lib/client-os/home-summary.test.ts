import { describe,it,expect,vi } from "vitest";
import {homeDays,firstVisits,paidTraffic,homeStats} from "./home-summary";
import { homeTraffic } from "../analytics/home-traffic";
vi.mock("server-only",()=>({}));
const now=new Date("2026-12-19T02:59:59Z");
const days=homeDays(now,7);
describe("Visão geral da empresa",()=>{
  it("usa dias de Brasília, não soma tráfego social pago como busca e exclui visitas fora do intervalo",()=>{
    expect(days[0]).toBe("2026-12-12");
    expect(days.at(-1)).toBe("2026-12-18");
    const base={first_seen_at:now.toISOString(),utm_medium:"cpc",utm_source:"instagram",referrer:null};
    const result=firstVisits(days,[base,{...base,utm_source:"google"},{...base,utm_source:null,utm_medium:null,referrer:"https://www.google.com.br"},{...base,first_seen_at:"2026-12-12T02:59:59Z"}]);
    expect(result.sources).toEqual([1,1,1,0]);
    expect(result.series.at(-1)).toBe(3);
  });
  it("evita duplicar sincronizações, períodos sobrepostos e moedas desconhecidas",()=>{
    const row={id:"a",organization_id:"e",external_id:"c",label:"campanha",provider_id:"meta-ads",resource_type:"campaign",metrics:{spend:10,clicks:8},dimensions:null,date_start:days[0],date_stop:days[2],collected_at:now.toISOString()};
    expect(paidTraffic([row,row,{...row,date_start:days[1]},{...row,provider_id:"google-growth"},{...row,date_start:days[3],date_stop:days[4]}],days,"meta-ads")).toEqual({campaigns:1,clicks:16,spend:null});
    expect(paidTraffic([{...row,dimensions:{currency:"BRL"}}],days,"meta-ads").spend).toBe(10);
  });
  it("separa falhas de consulta de totais zerados",()=>{
    const summary=homeStats({},days,["Nao foi possivel carregar leads: erro"]);
    expect(summary.leads).toBeNull();
    expect(summary.sales).toEqual(days.map(()=>0));
  });
  it("compara sessões de mesmo período e mantém as buscas internas separadas",async()=>{
    const ga=(date:string,source:string,n:number)=>({dimensionValues:[{value:date},{value:source}],metricValues:[{value:String(n)}]});
    const mock=vi.spyOn(globalThis,"fetch").mockResolvedValueOnce(Response.json({rows:[ga("20261211","Paid Search",7),ga("20261212","Organic Social",2),ga("20261218","Paid Search",4)]})).mockResolvedValueOnce(Response.json({rows:[{metricValues:[{value:"9"}]}]}));
    try {
      const data=await homeTraffic("test","123",7,now);
      expect(data).toEqual({series:[2,0,0,0,0,0,4],sources:[0,4,2,0],previous:7,searches:9});
    } finally {mock.mockRestore()}
  });
});
