export type BingSite = { url: string; verified: boolean };
export type BingPoint = { date: string; clicks: number; impressions: number };
export type BingDimension = { label: string; clicks: number; impressions: number; position: number | null };
export type BingReport = {
  from: string; to: string; generatedAt: string; daily: BingPoint[];
  clicks: number | null; impressions: number | null; ctr: number | null;
  queries: BingDimension[]; pages: BingDimension[]; warnings: string[];
};
export type BingOverview = {
  companyId: string; companyName: string; configured: boolean; connected: boolean;
  canManage: boolean; site: string | null; sites: BingSite[]; report?: BingReport | null; reportError?: string;
};
export class BingError extends Error {
  constructor(message: string, public status = 422) { super(message); }
}
export function bingDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const wcf = /^\/Date\((-?\d+)(?:[+-]\d{4})?\)\/$/.exec(value);
  const date = wcf ? new Date(Number(wcf[1])) : new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0,10) : null;
}
export function bingRange(days: string | null, now = new Date()) {
  const count = days === '7' ? 7 : days === '90' ? 90 : 28;
  const to = now.toISOString().slice(0,10);
  const start = new Date(`${to}T00:00:00Z`); start.setUTCDate(start.getUTCDate()-count+1);
  return { from: start.toISOString().slice(0,10), to };
}
type Row = Record<string, unknown>;
const numeric = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
export function bingRows(value: unknown): Row[] {
  if (!value || typeof value !== 'object' || !Array.isArray((value as {d?: unknown}).d)) throw new BingError('O Bing retornou um relatório inválido.',502);
  return (value as {d: unknown[]}).d.filter((v): v is Row => !!v && typeof v === 'object' && !Array.isArray(v));
}
export function trafficPoints(rows: Row[], range: {from:string;to:string}): BingPoint[] {
  const points = new Map<string,BingPoint>();
  for (const row of rows) {
    const date = bingDate(row.Date), clicks=numeric(row.Clicks), impressions=numeric(row.Impressions);
    if (!date || date<range.from || date>range.to || clicks===null || impressions===null) continue;
    points.set(date,{date,clicks,impressions});
  }
  return [...points.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export function dimensionRows(rows: Row[], range: {from:string;to:string}): BingDimension[] {
  const totals=new Map<string,{label:string;clicks:number;impressions:number;weighted:number;weight:number}>();
  for (const row of rows) {
    const date=bingDate(row.Date), clicks=numeric(row.Clicks), impressions=numeric(row.Impressions);
    if (!date || date<range.from || date>range.to || typeof row.Query!=='string' || clicks===null || impressions===null) continue;
    const item=totals.get(row.Query)??{label:row.Query,clicks:0,impressions:0,weighted:0,weight:0};
    item.clicks+=clicks; item.impressions+=impressions;
    const position=numeric(row.AvgImpressionPosition);
    if(position!==null && position>0){item.weighted+=position*impressions;item.weight+=impressions;}
    totals.set(row.Query,item);
  }
  return [...totals.values()].map(r=>({label:r.label,clicks:r.clicks,impressions:r.impressions,position:r.weight?r.weighted/r.weight:null})).sort((a,b)=>b.clicks-a.clicks||b.impressions-a.impressions).slice(0,50);
}
