import "server-only";
import { homeDays, sources, type Visits } from "@/lib/client-os/home-summary";

type GaRows = {rowCount?: number;rows?: {dimensionValues?:{value:string}[];metricValues?:{value:string}[]}[]};

export async function homeTraffic(token:string, property:string, days:7|30, now=new Date()):Promise<Visits>{
  if (!/^\d{1,20}$/.test(property)) throw Error("Selecione uma propriedade.");
  const dates=homeDays(now,days*2);
  async function read(metric:string,dimensions:string[],startDate:string,dimensionFilter?:object):Promise<GaRows>{
    const response=await fetch("https://analyticsdata.googleapis.com/v1beta/properties/"+property+":runReport",{
      method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
      signal:AbortSignal.timeout(9500),cache:"no-store",
      body:JSON.stringify({dateRanges:[{startDate,endDate:dates.at(-1)}],metrics:[{name:metric}],
        dimensions:dimensions.map(name=>({name})),dimensionFilter,limit:3000}),
    });
    if(!response.ok)throw Error("Analytics indisponível.");
    const data:GaRows=await response.json();
    if((data.rowCount??0)>(data.rows?.length??0))throw Error("Dados incompletos.");
    return data;
  }
  const [activity,search]=await Promise.all([
    read("sessions",["date","sessionDefaultChannelGroup"],dates[0]),
    read("eventCount",[],dates[days],{filter:{fieldName:"eventName",stringFilter:{matchType:"EXACT",value:"view_search_results"}}}).catch(()=>null),
  ]);
  const keys=dates.map(d=>d.replaceAll("-",""));
  const series=dates.slice(days).map(()=>0),counts=sources.map(()=>0);
  let previous=0;
  for(const row of activity.rows??[]){
    const [day,channel]=row.dimensionValues??[];
    const index=keys.indexOf(day?.value),n=Number(row.metricValues?.[0]?.value);
    if(index<0 || !Number.isFinite(n))continue;
    if(index<days){previous+=n;continue}
    series[index-days]+=n;
    const key=channel?.value;
    counts[key==="Organic Search"?0:key==="Paid Search"?1:key==="Organic Social"||key==="Paid Social"?2:3]+=n;
  }
  // No event means tracking may not be configured. Never infer a zero.
  const searches=Number(search?.rows?.[0]?.metricValues?.[0]?.value);
  return {series,sources:counts,previous,searches:Number.isFinite(searches)?searches:null};
}
