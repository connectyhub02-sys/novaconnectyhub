import { expect, it, vi } from "vitest";
import { adminAreaSections, isOwnOperation } from "@/lib/ui/admin-areas";
import { panelNavigation } from "@/lib/ui/panel-navigation";
import { skills, teamSectors } from "@/lib/client-os/team";
import { internalDepartments, operationTools, plannedSeats } from "@/lib/admin/operation-model";
import { internalRoster } from "@/lib/admin/operation-roster";
import { selectCreativeImages } from "@/lib/social/creative-selection";

vi.mock("server-only",()=>({}));
vi.mock("@/lib/supabase/service",()=>({createServiceClient:vi.fn()}));

it("partitions the navigation without losing or duplicating any entries",()=>{
  const items=Object.keys(panelNavigation).filter(href=>href.startsWith("/admin")).map(href=>({href}));
  const sections=[{label:"Admin",items}];
  const own=adminAreaSections(sections,"/admin/operacao")[0].items;
  const platform=adminAreaSections(sections,"/admin")[0].items;
  expect([...own,...platform].map(i=>i.href).sort()).toEqual(items.map(i=>i.href).sort());
  expect(own.map(i=>i.href)).toEqual(expect.arrayContaining(["/admin/operacao","/admin/criativos","/admin/trafego/meta-ads"]));
  expect(platform.map(i=>i.href)).toEqual(expect.arrayContaining(["/admin/automacoes","/admin/skills","/admin/planos"]));
  expect(isOwnOperation("/admin/redes-sociais/publicacoes?artes=a,b")).toBe(true);
  expect(isOwnOperation("/admin/metadados")).toBe(false);
});
it("maps all customer skills to an internal tool or an explicit gap",()=>{
  expect(internalDepartments).toHaveLength(13);
  expect(plannedSeats).toBe(50);
  expect(internalDepartments.map(d=>d.id)).toEqual(expect.arrayContaining(teamSectors.map(s=>s.id)));
  expect(Object.keys(operationTools).sort()).toEqual(skills.map(s=>s.id).sort());
  for(const tool of Object.values(operationTools)){
    expect(tool.note.length).toBeGreaterThan(5);
    if(tool.href) expect(isOwnOperation(tool.href)).toBe(true);
  }
});
it("only reports internal attendants and uses a connected channel in the internal company",()=>{
  const agent={id:"a",persona_name:"Luna",name:"Cadastro",status:"paused",scope:"platform",organization_id:null,metadata:{admin_whatsapp:true,agent_kind:"whatsapp"}};
  const channel={organization_id:"own",status:"connected",metadata:{admin_whatsapp:true,agent_id:"a"}};
  const staff=[agent,{...agent,scope:"company"},{...agent,organization_id:"customer"},{...agent,status:"archived"},{...agent,metadata:null}];
  expect(internalRoster("own",staff,[{...channel,organization_id:"customer"}])).toEqual([{id:"a",name:"Luna",channel:"Sem vínculo confirmado",paused:true}]);
  expect(internalRoster("own",staff,[channel,{...channel,status:"disconnected"}])[0].channel).toBe("WhatsApp conectado");
  expect(internalRoster("own",staff,null)[0].channel).toBe("Canal sem confirmação");
});
it("opens a complete ordered selection only for the current company",()=>{
  const media=Array.from({length:11},(_,i)=>({id:String(i),companyId:"own",contentType:"image/jpeg",storageUrl:"url"+i}));
  const library=[...media,{...media[0],id:"other",companyId:"customer"},{...media[0],id:"gone",storageUrl:""},{...media[0],id:"movie",contentType:"video/mp4"}] as Parameters<typeof selectCreativeImages>[2];
  expect(selectCreativeImages("2,0","own",library)).toEqual([{url:"url2",type:"image"},{url:"url0",type:"image"}]);
  expect(selectCreativeImages("0,1,2,3,4,5,6,7,8,9","own",library)).toHaveLength(10);
  for(const input of [null,["1"],"","0,","0,1,0","0,missing","other","gone","movie","0,1,2,3,4,5,6,7,8,9,10"]){
    expect(selectCreativeImages(input,"own",library)).toEqual([]);
  }
});
