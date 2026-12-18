import type { ClientDashboardOverviewRows } from "./dashboard-overview";

export type Visitor = { first_seen_at: string; utm_source: string | null; utm_medium: string | null; referrer: string | null };
export type Visits = { series: number[]; sources: number[]; searches: number | null; previous: number | null };
export const sources = ["Busca orgânica", "Busca paga", "Redes sociais", "Direto e outros"];

export function homeDays(now: Date, length: number) {
  const today = new Intl.DateTimeFormat("sv-SE", {timeZone:"America/Sao_Paulo"}).format(now);
  return Array.from({length}, (_,i) => new Date(Date.parse(today) - (length-1-i)*86400000).toISOString().slice(0,10));
}

// UTC−03 for the current reporting window in Brasília.
export function dayIndex(days:string[], at:string|null) {
  if (!at || !Number.isFinite(Date.parse(at))) return -1;
  return days.indexOf(new Date(Date.parse(at) - 10800000).toISOString().slice(0,10));
}

export function firstVisits(days:string[], visitors:Visitor[]):Visits {
  const series = days.map(()=>0), counts = sources.map(()=>0);
  for(const v of visitors){
    const i=dayIndex(days,v.first_seen_at);
    if(i<0)continue;
    series[i]++;
    let host="";
    try{ host=new URL(v.referrer ?? "").hostname; } catch { /* direct */ }
    const origin=(v.utm_source || host).toLowerCase();
    const medium=(v.utm_medium||"").toLowerCase();
    const paid=/^(cpc|ppc|paid|paidsearch|paid_search|paid-search)$/.test(medium);
    const search=/(^|\.)(google|bing|duckduckgo|yahoo)(\.|$)/.test(origin);
    const social=/(^|\.)(facebook|instagram|whatsapp|youtube|tiktok|linkedin|fb|ig|t\.co)(\.|$)/.test(origin);
    const channel = social || medium.includes("social") ? 2 :
      paid && search ? 1 : search && (!medium || medium==="organic") ? 0 : 3;
    counts[channel]++;
  }
  return {series,sources:counts,searches:null,previous:null};
}

type Snapshot=NonNullable<ClientDashboardOverviewRows["metricSnapshots"]>[number];
export function paidTraffic(rows:Snapshot[],days:string[],provider:string){
  // A sync may repeat, or return overlapping multi-day reports for a campaign.
  // Keep only the latest non-overlapping intervals in the selected window.
  const seen=new Map<string,Set<string>>();
  let clicks=0, spend=0;
  const currencies=new Set<string>();
  for(const row of [...rows].sort((a,b)=>(b.collected_at??"").localeCompare(a.collected_at??""))){
    if(row.provider_id!==provider || row.resource_type!=="campaign" || !row.external_id || !row.metrics)continue;
    const start=days.indexOf(row.date_start??""),stop=days.indexOf(row.date_stop??"");
    if(start<0||stop<start)continue;
    const key=String(row.dimensions?.ad_account_id??row.dimensions?.customer_id??"")+":"+row.external_id;
    const used=seen.get(key)??new Set<string>();
    const span=days.slice(start,stop+1);
    if(span.some(day=>used.has(day)))continue;
    span.forEach(day=>used.add(day));
    seen.set(key,used);
    clicks+=Number(row.metrics.clicks)||0;
    spend+=Number(row.metrics.spend)||0;
    currencies.add(row.metrics.spend==null?"":String(row.metrics.currency??row.dimensions?.currency??""));
  }
  return {campaigns:seen.size,clicks,spend:currencies.size===1 && currencies.has("BRL")?spend:null};
}

export function homeStats(rows:ClientDashboardOverviewRows, days:string[], warnings:string[]) {
  const unavailable=(scope:string)=>warnings.some(w=>w.startsWith("Nao foi possivel carregar "+scope+":"));
  function series<T>(scope:string,items:T[],time:(item:T)=>string|null,value:(item:T)=>number=()=>1) {
    if(unavailable(scope))return null;
    const points=days.map(()=>0);
    for(const item of items){
      const i=dayIndex(days,time(item));
      if(i>=0)points[i]+=value(item);
    }
    return points;
  }
  const paid=(rows.salesOrders30d??[]).filter(o=>o.status==="paid"||o.payment_status==="confirmed");
  const snapshots=rows.metricSnapshots??[];
  // Input ordered newest first. Reach is per publication, not unique accounts across posts.
  const reach=new Map<string,number>();
  for(const row of snapshots){
    if(row.resource_type!=="post" || row.dimensions?.platform!=="instagram" ||
      !row.external_id || !days.includes(row.date_start??"") || reach.has(row.external_id)) continue;
    const n=Number(row.metrics?.reach);
    if(Number.isFinite(n)&&n>0)reach.set(row.external_id,n);
  }
  return {
    days,
    reach:reach.size?[...reach.values()].reduce((a,b)=>a+b,0):null,
    conversations:series("conversas",rows.conversations??[],c=>c.last_message_at??c.updated_at??c.created_at),
    leads:series("leads",rows.leads??[],l=>l.created_at),
    orders:series("pedidos do catalogo",paid,o=>o.created_at),
    sales:series("pedidos do catalogo",paid,o=>o.created_at,o=>Number(o.total)||0),
    queue:unavailable("conversas")?null:(rows.conversations??[]).filter(c=>c.status==="waiting_agent").length,
    runs:series("execucoes dos agentes",rows.agentRuns30d??[],r=>r.created_at),
    ads:unavailable("snapshots de trafego")?null:["meta-ads","google-growth"].map(p=>paidTraffic(snapshots,days,p)),
    partial:[rows.leads,rows.conversations,rows.salesOrders30d,rows.agentRuns30d].some(r=>r&&r.length>=1000)||snapshots.length>=500,
  };
}
