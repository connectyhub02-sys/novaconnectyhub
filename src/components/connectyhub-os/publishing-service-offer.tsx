"use client";
import {useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
type Subscription={id:string;status:string;current_period_end:string|null};
export function PublishingServiceOffer({allowed,companyName,subscriptions}:{allowed:boolean;companyName:string;subscriptions:Subscription[]}){
 const router=useRouter(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function action(body:Record<string,unknown>){
  setBusy(true);
  setError('');
  try{
   const r=await fetch('/api/video-services',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   if(!r.ok)throw Error((await r.json()).error);
   router.refresh();
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível continuar.');}finally{setBusy(false);}
 }
 return <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border bg-white p-6 text-slate-900">
 <p className="text-sm text-blue-700">{companyName}</p>
 <h1 className="text-2xl font-semibold">Assinaturas anteriores de publicação</h1>
 <p>Os planos da ConnectyHub já incluem publicações. Confira as cobranças anteriores e gerencie a renovação abaixo.</p>
 <Link href={allowed?"/dashboard/redes-sociais/publicacoes":"/dashboard/planos"} className="inline-block rounded-xl bg-blue-700 px-5 py-3 text-white">{allowed?"Abrir Publicações":"Ver planos"}</Link>
 {subscriptions.map(s=><div key={s.id} className="space-y-2 border-t pt-4 text-sm"><p>{s.status==='canceled'?`Renovações canceladas. Acesso pago até ${s.current_period_end?new Date(s.current_period_end).toLocaleDateString('pt-BR'):'o fim do período'}.`:`Assinatura ${s.status==='pending'?'aguardando pagamento':'contratada'}`}</p>{s.status==='pending'&&<Link className="mr-4 text-blue-700 underline" href={`/dashboard/meus-produtos/checkout/${s.id}`}>Continuar pagamento</Link>}{s.status!=='canceled'&&<button className="text-blue-700 underline" disabled={busy} onClick={()=>{if(confirm('Cancelar as próximas renovações? O acesso já pago permanece até o fim do período.'))void action({action:'cancelRenewals',subscriptionId:s.id});}}>Cancelar renovações</button>}</div>)}
 {error&&<p role="alert" className="text-red-700">{error}</p>}
 </section>;
}
