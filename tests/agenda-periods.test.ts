import {it,expect,vi} from "vitest";
import {validateResource,withinHours,availableAppointments} from "@/lib/automations/agenda";
import {commerceDatabase} from "./helpers/commerce-database";
vi.mock("server-only",()=>({}));

const period={days:[1,2,3,4,5,6,7],start:"13:00",end:"17:00",startDate:"2026-12-23",endDate:"2027-01-23"};
const service={name:"Ana",service_name:"Visita",kind:"service",duration_minutes:60,capacity:1};
const accepts=(day:string,minute=780)=>withinHours(validateResource({...service,weekly_hours:[period,
  {...period,startDate:"2027-01-24",endDate:"2027-02-23",start:"09:00",end:"12:00"}]}),{day,minute},{day,minute:minute+60});
it("aplica os dois períodos, com os extremos inclusivos e horários independentes",()=>{
  expect(accepts("2026-12-22")).toBe(false);
  expect(accepts("2026-12-23")).toBe(true);
  expect(accepts("2027-01-23")).toBe(true);
  expect(accepts("2027-01-24")).toBe(false);
  expect(accepts("2027-02-23",600)).toBe(true);
  expect(accepts("2027-02-24",600)).toBe(false);
});
it("valida datas e considera o dia de abertura do turno na madrugada",()=>{
  for(const endDate of [null,undefined,"","2027-02-29","2026-12-22"])
    expect(()=>validateResource({...service,weekly_hours:[{...period,endDate}]})).toThrow();
  const r=validateResource({...service,weekly_hours:[{...period,start:"22:00",end:"02:00"}]});
  for(const [day,expected] of [["2026-12-23",false],["2027-01-24",true],["2027-01-25",false]] as const)
    expect(withinHours(r,{day,minute:30},{day,minute:90})).toBe(expected);
});
it("bloqueia uma hora inteira para as consultas por dia e por janela",async()=>{
  const day="2040-01-01";
  const {client}=commerceDatabase({
    customer_agenda_settings:[{organization_id:"o",enabled:true,timezone:"UTC"}],
    customer_agenda_resources:[{...service,id:"a",organization_id:"o",enabled:true,blocked_dates:[],weekly_hours:[{...period,startDate:day,endDate:day}]}],
    customer_agenda_bookings:[{organization_id:"o",resource_id:"a",status:"booked",starts_at:day+"T13:00Z",ends_at:day+"T14:00Z"}],
  });
  for(const byDay of [undefined,day]){
    const slots=await availableAppointments(client as never,"o","a",new Date(day+"T12:00Z"),1,undefined,byDay);
    expect(slots[0].starts_at).toBe(day+"T14:00:00.000Z");
    expect(slots.at(-1)?.starts_at).toBe(day+"T16:00:00.000Z");
  }
});
