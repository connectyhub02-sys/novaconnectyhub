"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useId, useState, type ReactNode } from "react";
import { CircleDollarSign, MessagesSquare, ShoppingBag, UserRoundPlus, ArrowUpRight, CalendarDays, ChevronRight, Download, Globe, Headset,
  Share2, Maximize2, Megaphone, Network, PlugZap, Search, Store, Users, type LucideIcon } from "lucide-react";
import type { ClientDashboardOverview } from "@/lib/client-os/dashboard-overview";
import type { OfficeView } from "@/lib/client-os/coordination";
import { sources, type Visits } from "@/lib/client-os/home-summary";
import { PanelTabs } from "./panel-tabs";
import { ChartNoAxesCombined } from "lucide-react";
import { headOfficeFloors, rooms, TeamDesk } from "./team-desk";
import { CompanyOffice } from "./company-office";
import s from "./client-pulse.module.css";

type Props = {
  conversations:ReactNode; reports:ReactNode; platform?:ReactNode;
  companyId:string; companyName:string; logo?:string; firstName?:string; adminView:boolean; generatedAt:string;
  home:ClientDashboardOverview["home"];
  whatsapp: ClientDashboardOverview["metrics"]["whatsapp"];
  automation: ClientDashboardOverview["metrics"]["automation"];
};
const number = (n?:number|null)=>n==null?"—":n.toLocaleString("pt-BR");
const money = (n:number)=>n.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
const compactMoney = (n:number)=>n<100000?money(n):n.toLocaleString("pt-BR",{style:"currency",currency:"BRL",notation:"compact",maximumFractionDigits:1});
const sum = (values:number[])=>values.reduce((a,b)=>a+b,0);
const social="/dashboard/redes-sociais/publicacoes";
const analytics="/dashboard/analytics";
const visitors="/dashboard/atendimento/visitantes";
const ads=["/dashboard/trafego/meta-ads","/dashboard/trafego/google-ads"];
const colors=["#0b996d","#8345e6","#dd388a","#2654ea"];
const windowsUrl=process.env.NEXT_PUBLIC_MAX_WINDOWS_URL;

function Trend({values,color,large=false}:{values:number[];color:string;large?:boolean}){
  const id=useId();
  const high=Math.max(...values,1);
  const points=values.map((v,i)=>[i*300/Math.max(1,values.length-1),88-v*79/high]);
  const line=points.map(p=>p.join(",")).join(" ");
  return <svg className={large?s.chart:s.spark} viewBox="0 0 300 95" preserveAspectRatio="none" aria-hidden>
    <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor={color} stopOpacity=".24"/><stop offset="1" stopColor={color} stopOpacity=".01"/></linearGradient></defs>
    {large&&[10,36,62,88].map(y=><path key={y} d={"M0 "+y+"H300"} stroke="#e6ebf4" vectorEffect="non-scaling-stroke"/>)}
    <polygon points={"0,94 "+line+" 300,94"} fill={"url(#"+id+")"}/>
    <polyline points={line} stroke={color} strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" fill="none"/>
  </svg>;
}

function Title({icon:Icon,title,href,color}:{icon:LucideIcon;title:string;href:string;color:string}){
  return <h2><Link prefetch={false} className={s.title} href={href}><Icon size={19} color={color}/>{title}<ChevronRight size={15}/></Link></h2>;
}
function Row({label,value,href}:{label:string;value:ReactNode;href?:string}){
  const content=<><span>{label}</span><strong>{value}</strong></>;
  return href?<Link className={s.row} prefetch={false} href={href}>{content}</Link>:<div className={s.row}>{content}</div>;
}
function VisitsPanel({home,google}:{home:NonNullable<Props["home"]>;google:Visits|null}){
  const traffic=google??home.visitors;
  const points=traffic?.series;
  const total=google?sum(google.series):home.visitorCount;
  const comparison=google?.previous && total!=null ? Math.round(100*(total-google.previous)/google.previous):null;
  const href=google?analytics:visitors;
  return <div className={s.pair}>
    <section>
      <Title icon={Store} title={google?"Visitas ao site":"Novos visitantes"} href={href} color="#2654ea"/>
      <div className={s.legend}>
        <strong>{number(total)}</strong>
        {comparison!=null&&<span data-negative={comparison<0}>{comparison>0?"+":""}{comparison}% vs. período anterior</span>}
        <small>{google?"Sessões · Google Analytics":"Primeira visita · site e loja"}</small>
      </div>
      {points&&total?<><Trend large values={points} color="#2458f6"/>
        <div className={s.ticks}>{home.days.map((day,i)=> (home.days.length===7||i%6===0||i===29)&&
          <span key={day}>{day.slice(8)+"/"+day.slice(5,7)}</span>)}</div>
        <ul className="sr-only">{points.map((v,i)=><li key={i}>{home.days[i]} · {v}</li>)}</ul>
      </>:<p className={s.empty}>{total===0?"Nenhum novo registro no período.":"Evolução diária indisponível. Consulte os visitantes."}</p>}
      <Row label="Buscas dentro do site" value={google?.searches!=null?number(google.searches):"Sem medição"} href={analytics}/>
    </section>
    <section>
      <Title icon={Globe} title={google?"Origem das visitas":"Origem dos novos visitantes"} href={href} color="#2654ea"/>
      <div className={s.sources}>
        {sources.map((name,i)=>{
          const value=traffic?.sources[i];
          const pct=total && value!=null?Math.round(value/total*100):0;
          const Icon=[Search,Megaphone,Share2,Globe][i];
          return <Link key={name} href={href} prefetch={false}>
            <Icon color={colors[i]} size={16}/><span>{name}</span>
            <span className={s.track}><i style={{background:colors[i],width:pct+"%"}}/></span>
            <small>{value!=null&&total?pct+"%":"—"}</small><strong>{number(value)}</strong>
          </Link>;
        })}
      </div>
      <Link href={google?"/dashboard/seo":analytics} className={s.more}>{google?"Explorar busca orgânica":"Ver configuração do Analytics"} <ArrowUpRight size={14}/></Link>
    </section>
  </div>;
}

function DashboardSections({props,marketing}:{props:Props;marketing?:ReactNode}){
  const [tab,select]=useState("conversas");
  useEffect(()=>{
    const jump=()=>{
      const id=location.hash.slice(1);
      if(["relatorios","crm","agentes","leads"].includes(id)){
        select("relatorios");
        requestAnimationFrame(()=>document.getElementById(id)?.scrollIntoView());
      }
    };
    jump();
    window.addEventListener("hashchange",jump);
    return ()=>window.removeEventListener("hashchange",jump);
  },[]);
  return <section className={s.sections}>
    <PanelTabs label="Painel da empresa" value={tab} onChange={select} items={[
      {id:"conversas",label:"Conversas e próximos passos",shortLabel:"Conversas",icon:MessagesSquare,iconColor:"#07866b"},
      {id:"divulgacao",label:"Visitas, anúncios e redes sociais",shortLabel:"Divulgação",icon:Globe,iconColor:"#8744cf",hidden:!marketing},
      {id:"relatorios",label:"Relatórios e armazenamento",shortLabel:"Relatórios",icon:ChartNoAxesCombined,iconColor:"#2463ed"},
      {id:"equipe",label:"7 setores",icon:Users,iconColor:"#087bad",hidden:props.adminView}
    ]}/>
    {tab==="conversas"&&props.conversations}
    {tab==="divulgacao"&&marketing}
    {tab==="relatorios"&&<div id="relatorios">{props.reports}</div>}
    {tab==="equipe"&&(props.adminView
      ? <Link href="/admin/operacao" className="ch-btn ch-btn-secondary"><Users size={16}/>Ver setores e equipe da ConnectyHub</Link>
      : <CompanyOffice companyId={props.companyId}/>)}
  </section>;
}

function Overview({props,view,google}:{props:Props;view:OfficeView|null;google:Visits|null}){
  const {home:h,whatsapp,automation}=props;
  if(!h)return <><p role="status">Não foi possível reunir os indicadores. Consulte os relatórios abaixo.</p><DashboardSections props={props}/></>;
  const icons=[MessagesSquare,UserRoundPlus,Globe,ShoppingBag,CircleDollarSign];
  const steps = [
    ["Atendimentos",h.conversations,"/dashboard/atendimento","#0b996d","Conversas movimentadas no período"],
    ["Novos leads",h.leads,"/dashboard/atendimento","#2463ed","Leads cadastrados"],
    [google?"Visitas ao site":"Novos visitantes",google?.series??h.visitors?.series,google?analytics:visitors,"#8445ef",google?"Sessões da propriedade conectada":"Primeira visita registrada"],
    ["Pedidos pagos",h.orders,"/dashboard/links","#008e9d","Pedidos criados no período com pagamento confirmado"],
    ["Vendas",h.sales,"/dashboard/links","#0b996d","Total dos pedidos pagos criados no período"],
  ] as const;
  const people=view?.members.filter(m=>m.human);
  return <>
    <div className={s.strip}>{steps.map(([label,points,href,color,help],i)=>{
      const Icon=icons[i];
      const total=points?sum(points):i===2?h.visitorCount:null;
      return <Link prefetch={false} href={href} key={label} title={i===4&&total!=null?help+" · "+money(total):help}>
        <span className={s.metric}><Icon size={16} color={color}/>{label}</span><div><strong>{i===4&&total!=null?compactMoney(total):number(total)}</strong>
        {points&&total? <Trend values={points} color={color}/>:null}</div>
      </Link>;
    })}</div>
    {props.platform}
    {props.adminView&&<h2 className="ch-admin-home__sub">Sede · atendimento e divulgação</h2>}
    {h.partial&&<small role="status">Alguns indicadores usam os registros mais recentes disponíveis. Confira os totais nos respectivos setores.</small>}
    <div className={s.trio}>
      <section>
        <Title icon={Headset} title="Atendimento agora" href="/dashboard/atendimento" color="#008565"/>
        <Row label="Atendentes conectados" value={people?number(people.filter(m=>m.working||m.state==="Conectado").length)+" de "+people.length:"—"} href="/dashboard/whatsapp"/>
        <Row label="Em atendimento" value={people?number(people.filter(m=>m.working).length):"—"}/>
        <Row label="Conversas na fila" value={number(h.queue)} href="/dashboard/atendimento"/>
      </section>
      <section>
        <Title icon={Share2} title="Divulgação" href={social} color="#db3588"/>
        <Row label="Publicações por destino" value={number(h.published)} href={social}/>
        <Row label="Agendadas" value={number(h.scheduled)} href="/dashboard/redes-sociais/calendario"/>
        <Row label="Campanhas com dados" value={h.ads?.some(d=>d.campaigns)?number(sum(h.ads.map(d=>d.campaigns))):"Sem dados"}/>
      </section>
      <section>
        <Title icon={PlugZap} title="Conexões e automações" href="/dashboard/integracoes" color="#7c3aed"/>
        <Row label="Integrações conectadas" value={number(h.connections)} href="/dashboard/integracoes"/>
        <Row label="WhatsApp conectado" value={number(whatsapp.connected)+" de "+number(whatsapp.total)} href="/dashboard/whatsapp"/>
        <Row label="Execuções de agentes" value={h.runs?number(sum(h.runs)):"—"} href="/dashboard/automacoes"/>
        {automation.failed30d>0&&<Row label="Falhas em 30 dias" value={number(automation.failed30d)} href="/dashboard/automacoes"/>}
      </section>
    </div>
    <DashboardSections props={props} marketing={<>
      <VisitsPanel home={h} google={google}/>
      <div className={s.pair}>
        <section>
          <Title icon={Megaphone} title="Tráfego pago" href={ads[0]} color="#7734de"/>
          {["Meta Ads","Google Ads"].map((name,i)=>{
            const data=h.ads?.[i];
            return <Row label={name} key={name} href={ads[i]} value={data?.campaigns?
              number(data.campaigns)+(data.campaigns===1?" campanha":" campanhas"):"Ver conta ↗"}/>;
          })}
          <Row label="Cliques registrados" value={h.ads?.some(d=>d.campaigns)?number(sum(h.ads.map(d=>d.clicks))):"—"}/>
          <Row label="Investimento" value={h.ads?.some(d=>d.campaigns)&&h.ads.every(d=>!d.campaigns||d.spend!=null)?money(sum(h.ads.map(d=>d.spend??0))):"Sem valor consolidado"}/>
        </section>
        <section>
          <Title icon={Share2} title="Redes sociais" href={social} color="#db3588"/>
          <Row label="Rascunhos" value={number(h.drafts)} href={social}/>
          <Row label={h.reach?"Alcance somado · Instagram":"Desempenho orgânico"} href="/dashboard/meta/analise" value={h.reach?number(h.reach):"Ver análise ↗"}/>
        </section>
      </div>
    </>}/>
  </>;
}

export function ClientPulse(props:Props){
  const {companyId,companyName,home,firstName,adminView}=props;
  const days=home?.days.length??7;
  const [unavailable,hideLogo]=useState(false);
  const logo=unavailable?undefined:props.logo;
  const [report,save]=useState<{url:string;data:Visits}|null>(null);
  const url=home?.analytics?"/api/dashboard/analytics?home=1&companyId="+encodeURIComponent(companyId)+"&days="+days+"&date="+home.days.at(-1):"";
  useEffect(()=>{
    if(!url)return;
    const request=new AbortController();
    void fetch(url,{signal:request.signal,cache:"no-store"}).then(async res=>{
      if(!res.ok)return;
      const data=await res.json();
      if(!request.signal.aborted&&data.organizationId===companyId&&data.traffic)save({url,data:data.traffic});
    }).catch(()=>{}); // local first visits remain available
    return ()=>request.abort();
  },[companyId,url]);
  const hour=new Date(new Date(props.generatedAt).getTime()-10800000).getUTCHours();
  const greeting=hour<12?"Bom dia":hour<18?"Boa tarde":"Boa noite";
  return <div className={s.home}>
    <header className={s.heading}>
      <h1>{firstName?greeting+", "+firstName:companyName}</h1>
      <nav aria-label="Período dos indicadores">
        <CalendarDays size={15}/>{[7,30].map(n=><Link prefetch={false} key={n} aria-current={days===n?"true":undefined}
          href={(adminView?"/admin/operacao/inicio":"/dashboard")+"?dias="+n} scroll={false}>{n} dias</Link>)}
      </nav>
    </header>
    <TeamDesk brand={companyName} logo={logo} shell={adminView?"admin":"client"} companyId={companyId} home={(view,failed,open,scene,visit,currentRoom,floors)=>{
      const active=view?.members.filter(m=>m.working);
      return <>
        <section className={s.office} aria-label="Meu escritório">
          <div className={s.surface}>{scene}</div>
          <div className={s.caption}>
            {logo&&<Image src={logo} alt="" width={32} height={32} unoptimized onError={()=>hideLogo(true)}/>}
            <h2 title={companyName}>{companyName}</h2>
            <small data-online={!!view&&!view.partial}><i/>{view?view.partial?"Leitura parcial":floors?floors.current+"º andar":view.floor?view.floor+"º andar":"Equipe conectada":failed?"Sem conexão":"Atualizando"}</small>
          </div>
          <button type="button" className={s.expand} aria-label="Ampliar escritório 3D" onClick={()=>open("tower")}><Maximize2 size={16}/><span>Ampliar</span></button>
          <div className={s.base}>
            <span>{view?<>{view.members.length} na equipe · {active?.length} em atividade</>:"Equipe digital"}</span>
            <span>Arraste para olhar · Toque no chão para andar</span>
          </div>
        </section>
        <div className={s.tools} id="setores">
          {!adminView&&<FloorCompanies currentId={companyId}/>}
          {floors&&<nav aria-label="Andares da ConnectyHub">
            {headOfficeFloors.map(([floor,label])=>
              <button type="button" key={floor} aria-pressed={floors.current===floor} onClick={()=>floors.choose(floor)}>{floor}º andar · {label}</button>)}
          </nav>}
          <nav aria-label="Explorar escritório">
            {rooms.map(([room,name])=>
              <button type="button" key={room} aria-pressed={room===currentRoom} onClick={()=>visit(room)}>{name}</button>)}
          </nav>
          <div className={s.actions}>
            <button type="button" onClick={()=>open("work")}><Network size={16}/>Coordenar tarefas</button>
            {windowsUrl?.startsWith("https://")&&<a href={windowsUrl}><Download size={16}/>Baixar Max para Windows</a>}
          </div>
        </div>
        <Overview props={props} view={view} google={report?.url===url?report.data:null}/>
      </>;
    }}/>
  </div>;
}

/** All companies of a contract share one floor; each one is a room the client can switch to. */
function FloorCompanies({currentId}:{currentId:string}){
  const [companies,setCompanies]=useState<Array<{id:string;name:string}>>([]);
  const [busy,setBusy]=useState<string|null>(null);
  useEffect(()=>{
    const request=new AbortController();
    fetch("/api/dashboard/company-selection",{cache:"no-store",signal:request.signal}).then(r=>r.ok?r.json():null)
      .then(data=>{if(Array.isArray(data?.companies))setCompanies(data.companies);}).catch(()=>{});
    return ()=>request.abort();
  },[]);
  if(companies.length<2)return null;
  async function choose(id:string){
    if(id===currentId||busy)return;
    setBusy(id);
    const res=await fetch("/api/dashboard/company-selection",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({companyId:id})}).catch(()=>null);
    if(res?.ok)window.location.reload();else setBusy(null);
  }
  return <nav aria-label="Empresas neste andar">
    {companies.map(c=><button type="button" key={c.id} aria-pressed={c.id===currentId} disabled={!!busy} onClick={()=>choose(c.id)}>{busy===c.id?"Abrindo…":c.name}</button>)}
  </nav>;
}
