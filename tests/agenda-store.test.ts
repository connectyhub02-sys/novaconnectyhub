import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it, vi } from "vitest";
import { storeAppointment,selectBookingChannel,loadStoreBooking } from "@/lib/sales-catalog/store-booking";
import { toStorefrontProProduct } from "@/lib/storefront-pro/live";
import type { ClientSalesCatalogItem } from "@/lib/sales-catalog/shared";
import type { PublicStorefrontProduct } from "@/components/checkout/public-storefront";
import { commerceDatabase } from "./helpers/commerce-database";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/tracking/tracked-links",()=>({getPublicAppUrl:()=>"https://example.org"}));

describe("booking entry points",()=>{
  const id="11111111-1111-4111-8111-111111111111";
  const item={id,title:"Casa Jardins",salesDestination:"appointment",assignedAgentIds:[],assignedWhatsappInstanceIds:[],sourceWhatsappInstanceId:null,activityProfile:{templateId:"imobiliaria"}} as unknown as ClientSalesCatalogItem;
  const channels=[{id:"a",phone:"5511999999999",agent:"first"},{id:"b",phone:"5547999999999",agent:"second"}];
  it("keeps the original number or fails closed",()=>{
    expect(selectBookingChannel(channels,"b","first",item)?.id).toBe("b");
    expect(selectBookingChannel(channels,"a",null,{...item,assignedAgentIds:["second"]})).toBeUndefined();
    expect(selectBookingChannel(channels,"disconnected",null,item)).toBeUndefined();
    expect(selectBookingChannel(channels,null,"second",item)?.id).toBe("b");
  });
  it("leaves checkout and quotes alone and passes a clean destination through the Pro storefront",()=>{
    const mode={direct:false,activity:null,tableHref:null,itemHref:(text:string)=>"https://wa.me/5511999999999?text="+encodeURIComponent(text)};
    for(const salesDestination of ["connectyhub_checkout","manual_handoff","external_site"] as const)
      expect(storeAppointment({...item,salesDestination},"abc",mode)).toBeUndefined();
    expect(storeAppointment(item,"abc",{direct:true})).toEqual({enabled:true,label:"Agendar visita"});
    const appointment=storeAppointment(item,"abc",mode)!;
    const link = new URL(appointment.whatsappHref!);
    expect(link.searchParams.get("text")).toBe("Olá! Quero agendar visita.\nItem: Casa Jardins\nReferência da agenda: https://example.org/loja/abc/produto/"+id);
    const pro=toStorefrontProProduct({appointment,actionLabel:appointment.label,imageUrls:[],canCheckout:false} as unknown as PublicStorefrontProduct);
    expect(pro.purchaseUrl).toBe(appointment.whatsappHref);
    expect(pro.purchaseLabel).toBe("Agendar visita pelo WhatsApp");
    expect(storeAppointment({...item,activityProfile:{templateId:"revenda_veiculos"}} as ClientSalesCatalogItem,"abc",mode)?.label).toBe("Agendar test-drive pelo WhatsApp");
  });
  it("uses only the connected number for the original conversation inside this company",async()=>{
    const db=commerceDatabase({
      customer_agenda_settings:[{organization_id:"org",enabled:true,store_booking_channel:"whatsapp"}],
      conversations:[{organization_id:"org",id:"chat",channel:"whatsapp",whatsapp_instance_id:"b"}],
      organizations:[{id:"org",business_activity:"imobiliaria"}],
      whatsapp_instances:channels.map(c=>({organization_id:"org",status:"connected",id:c.id,phone_number:c.phone,metadata:{agent_id:c.agent}})),
      agent_registry:channels.map(c=>({organization_id:"org",id:c.agent,status:"active",metadata:{whatsapp_behavior_config:{agentEnabled:true}}})),
    });
    const load=async()=>storeAppointment(item,"abc",await loadStoreBooking(db.client as never,{organizationId:"org",conversationId:"chat",agentId:"first"}));
    expect((await load())?.whatsappHref).toContain("https://wa.me/5547999999999?");
    db.tables.customer_agenda_settings[0].store_booking_channel="both";
    expect(await load()).toMatchObject({enabled:true,whatsappHref:expect.stringContaining("https://wa.me/5547999999999?")});
    db.tables.customer_agenda_settings[0].booking_agent_id="first";
    expect((await load())?.enabled).toBe(true);
    expect((await load())?.whatsappHref).toBeFalsy();
    db.tables.customer_agenda_settings[0].booking_agent_id=null;
    db.tables.conversations[0].organization_id="other";
    expect((await load())?.whatsappHref).toBeFalsy();
  });
  it("only offers a restaurant link with consent, an active table, hours and an eligible number",async()=>{
    const db=commerceDatabase({
      customer_agenda_settings:[{organization_id:"org",enabled:true,store_table_button:false,store_booking_channel:"direct"}],
      customer_agenda_resources:[{organization_id:"org",kind:"table",enabled:true,weekly_hours:[]}],
      whatsapp_instances:[{organization_id:"org",status:"connected",id:"b",phone_number:channels[1].phone,metadata:{agent_id:"second"}}],
      agent_registry:[{organization_id:"org",id:"second",status:"active",metadata:{whatsapp_behavior_config:{agentEnabled:true}}}],
    });
    const load=()=>loadStoreBooking(db.client as never,{organizationId:"org",conversationId:null,agentId:null});
    expect((await load())?.tableHref).toBeFalsy();
    db.tables.customer_agenda_settings[0].store_table_button=true;
    expect((await load())?.tableHref).toBeFalsy();
    db.tables.customer_agenda_resources[0].weekly_hours=[{days:[5],start:"18:00",end:"23:00"}];
    expect(decodeURIComponent((await load())?.tableHref ?? "")).toContain("Quero reservar uma mesa");
    db.tables.whatsapp_instances[0].status="disconnected";
    expect((await load())?.tableHref).toBeFalsy();
  });
  it("preserves existing channels and limits the WhatsApp default to new agendas",async()=>{
    const db=new PGlite();
    try{
      await db.exec("create table customer_agenda_settings(id int primary key); insert into customer_agenda_settings values(1);");
      const sql=readFileSync("supabase/migrations/0333_agenda_store_channels.sql","utf8");
      await db.exec(sql);
      await db.exec("insert into customer_agenda_settings(id) values(2);");
      await db.exec(sql);
      expect((await db.query("select * from customer_agenda_settings order by id")).rows).toEqual([
        {id:1,store_booking_channel:"direct",store_table_button:false},{id:2,store_booking_channel:"whatsapp",store_table_button:false},
      ]);
    } finally {await db.close()}
  },30000);
});
