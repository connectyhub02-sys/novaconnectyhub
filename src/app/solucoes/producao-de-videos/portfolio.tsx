"use client";
/* eslint-disable @next/next/no-img-element -- Versioned compressed public portfolio assets; native images preserve source framing. */
import {useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,Pause,Play,X} from 'lucide-react';
import works from './portfolio.json';
import styles from './portfolio.module.css';
const base='https://pub-9f5b2802265a4ee2b52bc4e080f3941e.r2.dev/marketing/video-services/portfolio-v1';
const categories={clone:'Clone / IA',edit:'Edição de gravações',special:'Produção especial'};
type Work=typeof works[number];
const people=[{name:'Magno',id:0,reference:'magno-ref.jpg',label:'Folha de referência do clone'},{name:'Eliane',id:4,reference:'eliane-ref.jpg',label:'Folha de referência do clone'},{name:'Fabiana',id:18,reference:'fabiana-ref.jpg',label:'Folha de referência do clone'},{name:'Ivan',id:13,reference:'ivan-ref.jpg',label:'Quadros da gravação original'},{name:'Renata',id:15,reference:'renata-ref.jpg',label:'Imagem-base do avatar'}];
export function VideoPortfolio(){
 const rail=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDialogElement>(null);
 const [filter,setFilter]=useState('all'),[paused,setPaused]=useState(false),[expanded,setExpanded]=useState(false),[selected,setSelected]=useState<Work|null>(null),[person,setPerson]=useState(0),[referenceMode,setReferenceMode]=useState('real');
 const entries=works.filter(w=>filter==='all'||w.category===filter);
 const p=people[person],hasReal=person<2,reference=hasReal&&referenceMode==='real'?p.name.toLowerCase()+'-real.jpg':p.reference,referenceLabel=hasReal&&referenceMode==='real'?'Fotografia original':p.label,example=works.find(w=>w.id===p.id)!;
 useEffect(()=>{
  const media=matchMedia('(prefers-reduced-motion: reduce)');
  const timer=setInterval(()=>{const el=rail.current;if(!el||paused||expanded||selected||media.matches||document.hidden||el.matches(':hover')||el.contains(document.activeElement)||[...document.querySelectorAll('video')].some(v=>!v.paused))return;const box=el.getBoundingClientRect();if(box.top>innerHeight||box.bottom<0)return;el.scrollTo({left:el.scrollLeft+el.clientWidth>=el.scrollWidth-4?0:el.scrollLeft+el.clientWidth*.5,behavior:'smooth'});},4500);
  return()=>clearInterval(timer);
 },[paused,expanded,selected]);
 useEffect(()=>{if(selected)dialog.current?.showModal();},[selected]);
 const stopOtherVideos=(current:HTMLVideoElement)=>document.querySelectorAll('video').forEach(v=>{if(v!==current)v.pause();});
 function card(w:Work){return <button key={w.id} className={styles.card} onClick={()=>{setPaused(true);setSelected(w);}} aria-label={`Assistir ${w.name}`}><span className={styles.cover}><img src={`${base}/${w.id}.jpg`} alt="" loading="lazy"/><span className={styles.play}><Play size={18}/></span><span className={styles.duration}>{Math.floor(w.duration/60)}:{String(w.duration%60).padStart(2,'0')}</span></span><span className={styles.caption}><strong>{w.name}</strong><small>{categories[w.category as keyof typeof categories]}</small></span></button>;}
 return <>
 <section id="estilos" className={styles.section}>
  <header className={styles.heading}><p>PRODUZIDO PELA NOSSA EQUIPE</p><h2>Veja o que a nossa equipe<br/><em>já colocou no mundo.</em></h2><span>Da nossa marca ao projeto de cada cliente. Assista às produções completas.</span></header>
  <div className={styles.tools}><div className={styles.filters}>{[['all','Todos'],['clone','Clones / IA'],['edit','Edições'],['special','Especiais']].map(([key,label])=><button key={key} aria-pressed={filter===key} onClick={()=>{setFilter(key);setPaused(true);rail.current?.scrollTo({left:0});}}>{label}</button>)}</div><div className={styles.arrows}><button aria-label="Trabalhos anteriores" onClick={()=>{setPaused(true);rail.current?.scrollBy({left:-400,behavior:'smooth'});}}><ChevronLeft size={20}/></button><button aria-label={paused?'Continuar carrossel':'Pausar carrossel'} onClick={()=>setPaused(!paused)}>{paused?<Play size={18}/>:<Pause size={18}/>}</button><button aria-label="Próximos trabalhos" onClick={()=>{setPaused(true);rail.current?.scrollBy({left:400,behavior:'smooth'});}}><ChevronRight size={20}/></button></div></div>
  <div ref={rail} className={expanded?styles.grid:styles.rail} onFocus={()=>setPaused(true)}>{entries.map(card)}</div>
  <div className={styles.galleryFooter}><span>{entries.length} produções · vídeos completos</span><button aria-expanded={expanded} onClick={()=>{setExpanded(!expanded);setPaused(true);}}>{expanded?'Recolher galeria':'Ver todos os trabalhos'}</button></div>
 </section>
 <section className={`${styles.section} ${styles.clones}`} id="clones">
  <header className={styles.heading}><p>CLONES PRODUZIDOS PELA NOSSA EQUIPE</p><h2>Tem ritmo. Tem voz.<br/><em>Tem a sua presença.</em></h2><span>Conheça as referências de produção e veja o resultado com clone e IA.</span></header>
  <div className={styles.people}>{people.map((item,i)=><button key={item.name} aria-pressed={person===i} onClick={()=>{setPerson(i);setReferenceMode('real');}}>{item.name}</button>)}</div>
  {hasReal&&<div className={styles.referenceControls}><button aria-pressed={referenceMode==='real'} onClick={()=>setReferenceMode('real')}>Pessoa real</button><button aria-pressed={referenceMode==='sheet'} onClick={()=>setReferenceMode('sheet')}>Folha de rosto</button></div>}
  <div className={styles.comparison}><figure><figcaption>{p.name} · {referenceLabel}</figcaption><a href={`${base}/${reference}`} target="_blank" rel="noreferrer" aria-label={`Ampliar referência de ${p.name}`}><img src={`${base}/${reference}`} alt={`${referenceLabel} de ${p.name}`} loading="lazy"/></a></figure><figure><figcaption>{p.name} em cena <b>CLONE / IA</b></figcaption><video key={p.id} controls playsInline preload="none" poster={`${base}/${p.id}.jpg`} src={`${base}/${p.id}.mp4`} onPlay={e=>stopOtherVideos(e.currentTarget)} aria-label={`Vídeo com clone de ${p.name}`}/><button className={styles.expandVideo} onClick={()=>{setPaused(true);setSelected(example);}}>Ampliar vídeo <Play size={13}/></button></figure></div>
  <div className={styles.steps}>{[['01','Suas referências','Imagem, voz e autorização para o projeto.'],['02','Seu clone em cena','Aparência, apresentação e cenas planejadas.'],['03','Seu vídeo pronto','Clone, materiais reais, edição e som juntos.']].map(([n,title,copy])=><article key={n}><b>{n}</b><h3>{title}</h3><p>{copy}</p></article>)}</div>
  <p className={styles.note}>Folhas de referência e imagens-base de avatares são materiais de produção; não são apresentadas como fotografias originais. Clones e cenas geradas estão identificados.</p>
 </section>
 <dialog ref={dialog} className={styles.dialog} onClose={()=>{dialog.current?.querySelector('video')?.pause();setSelected(null);}} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}><div><h3>{selected?.name}</h3><button autoFocus aria-label="Fechar vídeo" onClick={()=>dialog.current?.close()}><X/></button></div>{selected&&<video key={selected.id} src={`${base}/${selected.id}.mp4`} poster={`${base}/${selected.id}.jpg`} controls playsInline preload="metadata" onPlay={e=>stopOtherVideos(e.currentTarget)}/>}<p>{selected?categories[selected.category as keyof typeof categories]:''} · Produção ConnectyHub</p></dialog>
 </>;
}
