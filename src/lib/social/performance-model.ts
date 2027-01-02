import {commentsForMax,type CommentPerformance} from './comment-performance-model';
import type {SyncNetwork} from './sync-model';
import {storiesForMax,type StorySummary} from './stories-model';
import {whatsappPostsForMax,type WhatsappPerformance} from './whatsapp-posts-model';

/** What the performance dashboard shows, the same for the screen and for Max. A missing number is null, never zero. */
export const performanceMetrics=['views','reach','engagement','likes','comments','shares','published'] as const;
export type PerformanceMetric=typeof performanceMetrics[number];
export const performanceLabels:Record<PerformanceMetric,string>={views:'Visualizações',reach:'Alcance',engagement:'Engajamento',likes:'Curtidas',comments:'Comentários',shares:'Compartilhamentos',published:'Publicações'};
/** 0 is everything the networks and the panel have: there is no earlier period to compare it with. */
export const performancePeriods=[{days:7,label:'7 dias'},{days:30,label:'30 dias'},{days:90,label:'90 dias'},{days:365,label:'12 meses'},{days:0,label:'Todo o período'}] as const;
export const isPerformancePeriod=(v:number)=>performancePeriods.some(p=>p.days===v);
/** TikTok and X may only tell the total of each post: it counts on the day the post went out. TikTok gives 60 days of daily numbers to who authorizes them. */
export const perPostNetworks:readonly SyncNetwork[]=['tiktok','x'];
export type Share={label:string;value:number};
export type Slot={weekday:number;block:number;views:number;posts:number};
export type TopPost={network:SyncNetwork;id:string;title:string;date:string;permalink:string|null;thumb:string|null;views:number;engagement:number|null};
export type NetworkPerformance={
  network:SyncNetwork;state:'reading'|'ready'|'failed';updatedAt:string|null;followers:number|null;followersChange:number|null;
  /** Previous period first, then the current one: 2 × days values. */
  series:Record<PerformanceMetric,(number|null)[]>;
  /** Metrics counted on the day of each publication, because the network has no daily number for them. */
  perPost:PerformanceMetric[];
  top:TopPost[];slots:Slot[];audience:{age?:Share[];gender?:Share[];country?:Share[]};retention:Share[];averageWatchSeconds:number|null;
};
export type Performance={days:number;all?:boolean;from:string;to:string;networks:NetworkPerformance[];stories?:StorySummary;/** Posts in WhatsApp groups and channels. */whatsapp?:WhatsappPerformance;/** Comments, their automations and the private messages. */comments?:CommentPerformance};

const halves=(n:NetworkPerformance,m:PerformanceMetric)=>{const s=n.series[m],half=s.length/2;return {before:s.slice(0,half),now:s.slice(half)}};
export const known=(n:NetworkPerformance,m:PerformanceMetric)=>halves(n,m).now.some(v=>v!==null);
const sum=(values:(number|null)[])=>values.reduce<number>((a,v)=>a+(v??0),0);

/** Total of the period and how it moved. Only days both periods have are compared, so a late report is not read as a fall. */
export function performanceTotal(networks:NetworkPerformance[],metric:PerformanceMetric){
  const has=networks.filter(n=>known(n,metric));
  if(!has.length)return {value:null,change:null,missing:networks.map(n=>n.network),partial:[] as SyncNetwork[]};
  let now=0,before=0,compared=0;const value=has.reduce((a,n)=>a+sum(halves(n,metric).now),0);
  for(const n of has){
    const h=halves(n,metric),pairs=h.now.map((v,i)=>[v,h.before[i]] as const).filter(([a,b])=>a!==null&&b!==null);
    // Less than most of the days in one of the periods is not a comparison.
    if(pairs.length<h.now.length*.7)continue;
    compared+=sum(h.now);now+=sum(pairs.map(p=>p[0]));before+=sum(pairs.map(p=>p[1]));
  }
  // Networks without a past stay out of the comparison only while they are a small part of the total.
  return {value,change:compared>=value*.9&&before>0?Math.round((now-before)/before*100):null,
    missing:networks.filter(n=>!has.includes(n)).map(n=>n.network),
    // The numbers of these networks start in the middle of the period.
    partial:has.filter(n=>{const s=halves(n,metric).now;return s.findIndex(v=>v!==null)>s.length*.1}).map(n=>n.network)};
}
export type ChartPoint={date:string;now:number|null;before:number|null};
/** Day by day up to three months, week by week in the year, month by month beyond it. */
export function performanceChart(networks:NetworkPerformance[],metric:PerformanceMetric,from:string,all=false):ChartPoint[]{
  const has=networks.filter(n=>known(n,metric)),length=has[0]?has[0].series[metric].length/2:0,size=length>92?7:1,points:ChartPoint[]=[];
  const add=(side:'now'|'before',start:number,step:number)=>{
    const values=has.flatMap(n=>halves(n,metric)[side].slice(start,start+step)).filter(v=>v!==null);
    return values.length?values.reduce<number>((a,v)=>a+v!,0):null;
  };
  // The last days without any report yet are left out instead of drawn as a fall to zero.
  const dateAt=(i:number)=>new Date(Date.parse(`${from}T12:00:00Z`)+i*86_400_000).toISOString().slice(0,10),monthly=length>400;
  for(let i=0;i<length;){
    const date=dateAt(i),step=monthly?new Date(Date.UTC(Number(date.slice(0,4)),Number(date.slice(5,7)),0)).getUTCDate()-Number(date.slice(8))+1:size;
    points.push({date,now:add('now',i,step),before:all?null:add('before',i,step)});i+=step;
  }
  return points;
}
export const topPosts=(networks:NetworkPerformance[],limit=5)=>networks.flatMap(n=>n.top).sort((a,b)=>b.views-a.views).slice(0,limit);
export const weekdays=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
export const blocks=['0h–6h','6h–9h','9h–12h','12h–15h','15h–18h','18h–21h','21h–24h'];
export const blockOf=(hour:number)=>hour<6?0:Math.floor(hour/3)-1;
/** Average views per post in each part of the week. One post alone is chance, so the best needs at least two. */
export function bestSlots(networks:NetworkPerformance[]){
  const cells=new Map<string,Slot>();
  for(const s of networks.flatMap(n=>n.slots)){const k=`${s.weekday}:${s.block}`,c=cells.get(k)??{...s,views:0,posts:0};c.views+=s.views;c.posts+=s.posts;cells.set(k,c);}
  const all=[...cells.values()].map(c=>({...c,average:c.views/c.posts}));
  const sure=all.filter(c=>c.posts>=2).sort((a,b)=>b.average-a.average);
  return {cells:all,best:sure[0]??null,max:Math.max(0,...(sure.length?sure:all).map(c=>c.average))};
}
export const compact=(v:number|null)=>v===null?'—':v>=1e6?`${(v/1e6).toLocaleString('pt-BR',{maximumFractionDigits:v>=1e7?1:2})} mi`:v>=1e4?`${(v/1e3).toLocaleString('pt-BR',{maximumFractionDigits:v>=1e5?0:1})} mil`:Math.round(v).toLocaleString('pt-BR');

/** The short version Max reads aloud. */
export function performanceSummary(p:Performance,names:Partial<Record<SyncNetwork,string>>){
  const totals=(networks:NetworkPerformance[])=>Object.fromEntries(performanceMetrics.map(m=>{const t=performanceTotal(networks,m);
    return [performanceLabels[m],{total:t.value,variacaoPercentual:t.change,...(t.missing.length?{naoInformam:t.missing.map(n=>names[n]??n)}:{}),...(t.partial.length?{soParteDoPeriodo:t.partial.map(n=>names[n]??n)}:{})}];}));
  const slot=bestSlots(p.networks).best;
  return {periodo:{dias:p.days,de:p.from,ate:p.to,comparacao:p.all?'todo o período, sem comparação':`${p.days} dias anteriores`},todasAsRedes:{...totals(p.networks),seguidores:p.networks.some(n=>n.followers!==null)?p.networks.reduce((a,n)=>a+(n.followers??0),0):null},
    redes:p.networks.map(n=>({rede:names[n.network]??n.network,estado:n.state,atualizadaEm:n.updatedAt,seguidores:n.followers,variacaoSeguidores:n.followersChange,contadoNoDiaDaPublicacao:n.perPost.map(m=>performanceLabels[m]),...totals([n])})),
    melhoresPublicacoes:topPosts(p.networks).map(t=>({rede:names[t.network]??t.network,titulo:t.title,data:t.date.slice(0,10),visualizacoes:t.views,link:t.permalink})),
    melhorHorario:slot?{dia:weekdays[slot.weekday],faixa:blocks[slot.block],mediaPorPost:Math.round(slot.average),posts:slot.posts}:null,
    ...(p.stories?{storiesEStatus:storiesForMax(p.stories)}:{}),
    ...(p.whatsapp?{gruposECanaisDoWhatsapp:whatsappPostsForMax(p.whatsapp)}:{}),
    ...(p.comments?{comentariosEDirect:commentsForMax(p.comments)}:{}),
    avisos:['O alcance somado pode contar a mesma pessoa em dias e redes diferentes.','null quer dizer que a rede não informou; não é zero.']};
}
