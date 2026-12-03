"use client";
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {resumableVideoUpload} from '@/lib/social/resumable-upload-client';
import type {SocialUploadView} from '@/lib/social/upload-policy';
export function VideoServicePublish({assetId,jobId,name,companyId,allowed}:{assetId:string;jobId:string;name:string;companyId:string;allowed:boolean}){
 const router=useRouter();
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState('');
 const returnPath=`/dashboard/meus-videos/publicar?asset=${assetId}`;
 async function prepare(){setBusy(true);setError('');try{
  const url=`/api/dashboard/social/uploads?shell=client&companyId=${encodeURIComponent(companyId)}`;
  const check=await fetch(url);const overview=await check.json();if(!check.ok||!overview.enabled)throw Error(overview.error??'O envio para publicação está indisponível.');
  setStatus('Preparando uma cópia para publicação. Sua entrega original será preservada.');
  const r=await fetch('/api/video-services',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'file',jobId,assetId})});const d=await r.json();if(!r.ok)throw Error(d.error);
  const download=await fetch(d.url);if(!download.ok)throw Error('Não foi possível ler a entrega.');
  const file=new File([await download.blob()],name,{type:'video/mp4'});
  let receipt=await resumableVideoUpload(file,url,new AbortController().signal,setStatus,false);
  if(receipt.status==='processing')setStatus('Validando a cópia para publicação. Você pode aguardar ou voltar à biblioteca depois.');
  for(let i=0;i<90&&receipt.status==='processing';i++){await new Promise(resolve=>setTimeout(resolve,4000));const res=await fetch(url,{cache:'no-store'});if(!res.ok)throw Error('Não foi possível consultar o processamento. Abra a biblioteca para acompanhar.');const state=await res.json();receipt=state.uploads.find((u:SocialUploadView)=>u.id===receipt.id)??receipt;}
  if(receipt.status!=='ready'||!receipt.mediaId)throw Error(receipt.error??'O vídeo continua em processamento. Acompanhe na biblioteca de publicação.');
  router.push(`/dashboard/redes-sociais/publicacoes?create=1&media=${encodeURIComponent(receipt.mediaId)}`);
 }catch(e){setError(e instanceof Error?e.message:'Não foi possível preparar a publicação.');setBusy(false);}}
 return <section className="mx-auto max-w-2xl space-y-5 rounded-xl border bg-white p-6"><h1 className="text-2xl font-semibold">Publicar nas minhas redes</h1><p>{name}</p>{allowed?<><p>Vamos abrir o estúdio com o vídeo selecionado. Você escolhe as redes conectadas, revisa os detalhes e confirma a publicação ou o agendamento.</p><button disabled={busy} className="rounded-lg bg-blue-700 px-5 py-3 text-white disabled:opacity-50" onClick={()=>void prepare()}>{busy?'Preparando…':'Continuar para publicação'}</button></>:<><p>A produção do seu vídeo já está contratada. Para publicar pelas ferramentas da ConnectyHub, contrate a publicação separada ou um plano completo.</p><Link href={`/dashboard/meus-videos/publicacao?company=${companyId}`} onClick={()=>sessionStorage.setItem('connectyhub:after-plan-purchase',returnPath)} className="inline-block rounded-lg bg-blue-700 px-5 py-3 text-white">Contratar somente publicação</Link><Link href="/dashboard/planos" onClick={()=>sessionStorage.setItem('connectyhub:after-plan-purchase',returnPath)} className="inline-block rounded-lg bg-blue-700 px-5 py-3 text-white">Conhecer planos com publicação</Link><p className="text-sm text-slate-600">Você também pode baixar e publicar seu vídeo por conta própria.</p></>}{status&&<p role="status" className="text-sm text-blue-700">{status}</p>}{error&&<p role="alert" className="text-red-700">{error}</p>}<Link href="/dashboard/meus-videos" className="block text-blue-700 underline">Voltar aos meus vídeos</Link></section>;
}
