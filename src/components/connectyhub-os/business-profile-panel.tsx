"use client";
import {useEffect,useRef,useState} from "react";
import {MapPin} from "lucide-react";
import type {BusinessAccount,BusinessLocation,BusinessReport} from "@/lib/google/business-profile";

const labels:Record<string,string>={
  WEBSITE_CLICKS:"Cliques no site",CALL_CLICKS:"Cliques para ligar",BUSINESS_DIRECTION_REQUESTS:"Pedidos de rota",
  BUSINESS_IMPRESSIONS_DESKTOP_MAPS:"Maps · computador",BUSINESS_IMPRESSIONS_MOBILE_MAPS:"Maps · celular",
  BUSINESS_IMPRESSIONS_DESKTOP_SEARCH:"Pesquisa · computador",BUSINESS_IMPRESSIONS_MOBILE_SEARCH:"Pesquisa · celular"
};
const stars:Record<string,string>={ONE:"1",TWO:"2",THREE:"3",FOUR:"4",FIVE:"5"};
const field="w-full min-w-0 rounded-xl border border-slate-300 bg-white p-2.5 text-sm text-slate-900";
type Result={state?:"pending"|"authorize"|"ready"|"REPLIED"|string; accounts?:BusinessAccount[];locations?:BusinessLocation[];report?:BusinessReport;error?:string};
async function request(url:string,body?:unknown,signal?:AbortSignal):Promise<Result>{
  const r=await fetch(url,{cache:"no-store",signal,...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
  const d:Result=await r.json();
  if(!r.ok)throw Error(d.error||"Não foi possível consultar o Google.");
  return d;
}
export function BusinessProfilePanel({companyId}:{companyId:string}){
  const base="/api/dashboard/integrations/google/",query="?companyId="+encodeURIComponent(companyId),url=base+"business"+query;
  const [state,setState]=useState("loading"),[accounts,setAccounts]=useState<BusinessAccount[]>([]),[locations,setLocations]=useState<BusinessLocation[]>([]);
  const [account,setAccount]=useState(""),[location,setLocation]=useState(""),[report,setReport]=useState<BusinessReport>();
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [message,setMessage]=useState(""),[reviewId,setReviewId]=useState(""),lock=useRef(false);
  useEffect(()=>{
    const ctrl=new AbortController();
    request(url+"&operation=status",undefined,ctrl.signal).then(r=>{if(!ctrl.signal.aborted)setState(r.state||"ready")})
      .catch(e=>{if(!ctrl.signal.aborted){setState("ready");setError(e.message)}});
    return ()=>ctrl.abort();
  },[url]);
  function clearDraft(){setReviewId("");setMessage("");}
  async function open(a="",l=""){
    if(lock.current)return;
    lock.current=true;setBusy(true);setError("");setNotice("");setReport(undefined);clearDraft();setAccount(a);setLocation(l);
    if(!a)setAccounts([]);
    if(!l)setLocations([]);
    try{
      const r=await request(url+"&"+new URLSearchParams({account:a,location:l}));
      if(r.state){setState(r.state);return;}
      if(r.accounts){setAccounts(r.accounts);if(!r.accounts.length)setNotice("Nenhuma conta disponível neste acesso Google.");}
      if(r.locations){setLocations(r.locations);if(!r.locations.length)setNotice("Nenhum estabelecimento encontrado nesta conta.");}
      setReport(r.report);
    }catch(e){setError(e instanceof Error?e.message:"Consulta indisponível.");}
    finally{lock.current=false;setBusy(false);}
  }
  const review=report?.reviews?.items.find(r=>r.reviewId===reviewId);
  async function send(){
    if(lock.current||!report||!message.trim()||(reviewId&&!review))return;
    const action=review?"reply":"post";
    const verb=review?(review.reply?"Substituir resposta":"Responder a "+(review.author||"esta avaliação")):"Publicar novidade";
    if(!window.confirm(verb+" em "+report.site.title+" no Google?\n\n"+message.trim()))return;
    lock.current=true;setBusy(true);setError("");setNotice("");
    try{
      const result=await request(url,{action,account,location,message,reviewId,previousReply:review?.reply??"",confirm:true});
      clearDraft();setNotice(result.state==="REPLIED"?"Resposta enviada ao Google.":"Novidade enviada ao Google. A exibição depende da análise do Google.");
      setReport(undefined);
      try{setReport((await request(url+"&"+new URLSearchParams({account,location}))).report);}
      catch{setError("A atualização falhou. Consulte o local antes de enviar outra vez.");}
    }catch(e){setError((e instanceof Error?e.message:"Envio não confirmado.")+" Confira o perfil no Google antes de repetir.");}
    finally{lock.current=false;setBusy(false);}
  }
  return <section id="perfil-da-empresa" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-900 shadow-sm" aria-busy={busy}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-base font-semibold"><MapPin size={19} aria-hidden/>Perfil da Empresa no Google</h2>
      <p className="mt-1 text-slate-600">Estabelecimentos, avaliações, novidades e desempenho na Pesquisa e no Maps.</p></div>
      {state==="ready"&&<button className="ch-btn ch-btn-secondary" disabled={busy} onClick={()=>open()}>{accounts.length?"Atualizar contas":"Consultar estabelecimentos"}</button>}
      {state==="authorize"&&<a className="ch-btn ch-btn-primary" href={base+"connect"+query+"&service=business&returnTo=google_hub"}>Autorizar perfil</a>}
    </div>
    {state==="pending"&&<p className="rounded-xl bg-blue-50 p-3 text-blue-900">Em breve · A autorização do Google para conectar perfis de clientes ainda está pendente.</p>}
    {state==="authorize"&&<p>Use a conta Google que gerencia este estabelecimento. Publicações e respostas exigem sua confirmação.</p>}
    {(state==="loading"||busy)&&<p role="status">Consultando o Google…</p>}
    {notice&&<p role="status" className="text-blue-800">{notice}</p>}
    {error&&<p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-900">{error}</p>}
    {state==="ready"&&accounts.length>0&&<div className="grid gap-3 sm:grid-cols-2">
      <label>Conta Google<select className={field} disabled={busy} value={account} onChange={e=>open(e.target.value)}><option value="">Escolha uma conta</option>{accounts.map(a=><option key={a.name} value={a.name}>{a.accountName||a.name}</option>)}</select></label>
      <label>Estabelecimento<select className={field} disabled={busy||!locations.length} value={location} onChange={e=>open(account,e.target.value)}><option value="">Escolha o local</option>{locations.map(l=><option key={l.name} value={l.name}>{[l.title,l.storefrontAddress?.locality,l.storefrontAddress?.administrativeArea].filter(Boolean).join(" · ")}</option>)}</select></label>
      {location&&<button disabled={busy} className="ch-btn ch-btn-secondary" onClick={()=>open(account,location)}>Atualizar local</button>}
    </div>}
    {report&&state==="ready"&&<>
      <h3 className="font-semibold">{report.site.title} · Últimos 28 dias completos</h3>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">{report.metrics.map(m=><div key={m.metric} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-600">{labels[m.metric]}</dt><dd className="text-xl font-semibold">{m.total?.toLocaleString("pt-BR")??"—"}</dd>{m.days>0&&m.days<28&&<dd className="text-xs">Parcial · {m.days} dias</dd>}</div>)}</dl>
      <p className="text-xs text-slate-500">Traço indica dado indisponível. Maps e Pesquisa mostram impressões por dispositivo.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div><h3 className="font-semibold">Avaliações {report.reviews?.count!=null&&"("+report.reviews.count+")"} {report.reviews?.average!=null&&"· "+report.reviews.average.toFixed(1)+" / 5"}</h3>
        <div className="max-h-80 overflow-auto divide-y divide-slate-100">{!report.reviews?"Não foi possível carregar as avaliações. Confira a verificação do estabelecimento.":!report.reviews.items.length?"Sem avaliações.":report.reviews.items.map(r=><article className="space-y-2 py-3 break-words" key={r.reviewId}><strong>{r.author||"Anônimo"} · {stars[r.starRating??""]||"—"}/5</strong><p>{r.comment}</p>{r.reply&&<p className="rounded-lg bg-blue-50 p-2">{r.reply}</p>}<button className="ch-btn ch-btn-secondary" disabled={busy} onClick={()=>{setReviewId(r.reviewId);setMessage(r.reply??"")}}>{r.reply?"Editar resposta":"Responder"}</button></article>)}</div></div>
        <div><h3 className="font-semibold">Novidades</h3><div className="max-h-80 overflow-auto divide-y divide-slate-100">{!report.posts?"Novidades indisponíveis.":!report.posts.length?"Sem novidades.":report.posts.map(p=><article key={p.name} className="py-3 break-words"><p>{p.summary}</p><small>{p.createTime&&new Date(p.createTime).toLocaleDateString("pt-BR")} · {p.state==="LIVE"?"Publicada":p.state==="REJECTED"?"Recusada":"Em processamento"}</small></article>)}</div></div>
      </div>
      {(review||report.site.metadata.canOperateLocalPost!==false)&&<div className="space-y-2 rounded-xl border border-slate-200 p-3">
        <label className="font-semibold">{review?"Resposta para "+(review.author||"a avaliação"):"Nova publicação de texto"}<textarea className={field+" mt-2"} rows={4} disabled={busy} value={message} maxLength={review?4096:1500} onChange={e=>setMessage(e.target.value)}/></label>
        <div className="flex flex-wrap gap-2"><button className="ch-btn ch-btn-primary" disabled={busy||!message.trim()} onClick={send}>{review?"Revisar resposta":"Revisar publicação"}</button>{review&&<button disabled={busy} className="ch-btn ch-btn-secondary" onClick={clearDraft}>Cancelar resposta</button>}</div>
      </div>}
    </>}
  </section>;
}
