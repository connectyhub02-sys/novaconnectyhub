// Component integration tests with fixture APIs only. No login, real token or network publication.
// node scripts/preview-social-remaining.mjs
import { createServer } from 'vite';

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const repo = process.cwd(), directory = path.join(repo, 'tmp/social-insights-ui');
await mkdir(directory, { recursive: true });
execFileSync('ffmpeg', ['-y','-v','error','-f','lavfi','-i','color=c=blue:s=320x180:r=24:d=1','-c:v','libx264','-pix_fmt','yuv420p',path.join(directory,'fixture.mp4')], { timeout: 30000 });
await writeFile(path.join(directory, 'index.html'), '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Teste local das publicações</title><div id="root"></div><script type="module" src="/entry.tsx"></script></html>');
await writeFile(path.join(directory, 'image.tsx'), 'import React from \'react\'; export default function Image({fill,priority,unoptimized,...props}){return <img {...props}/>;}');
await writeFile(path.join(directory, 'navigation.ts'), 'export const useRouter=()=>({push:()=>{},refresh:()=>{}});');
await writeFile(path.join(directory, 'link.tsx'), 'export default function Link({children,...props}){return <a {...props}>{children}</a>;}');
await writeFile(path.join(directory, 'entry.tsx'), `import React from 'react';import {createRoot} from 'react-dom/client';import '@/app/globals.css';import {SocialPublishingConsole} from '@/components/connectyhub-os/social-publishing-console';const shell=new URLSearchParams(location.search).get('shell')==='admin'?'admin':'client';createRoot(document.getElementById('root')).render(<main className="mx-auto max-w-7xl p-3 sm:p-6"><p className="mb-4 text-xs">DADOS FICTÍCIOS · {shell}</p><SocialPublishingConsole companyId="fixture" shell={shell} area="publicacoes" canManage/></main>);`);
const networks = ['instagram', 'facebook', 'tiktok', 'youtube'], mainId = '11111111-1111-4111-8111-111111111111', cutId = '22222222-2222-4222-8222-222222222222';
const check = { version: 2, width: 1920, height: 1080, duration: 600, fps: 30, videoCodec: 'h264', audioCodec: 'aac', warnings: [], sha256: 'fixture' };
const draft = { mediaId: mainId, title: 'Publicação de teste em quatro redes', caption: 'Legenda de teste para comparar os resultados de cada rede.', targets: networks, captions: {}, mediaIds: { facebook: cutId, instagram: cutId }, timezone: 'America/Sao_Paulo', youtube: { privacy: 'private', madeForKids: false, synthetic: false }, tiktok: { privacy: 'SELF_ONLY', comments: false, duet: false, stitch: false, ownBrand: false, branded: false, consent: true } };
const ids = { instagram: '123', facebook: '1_234', tiktok: '345', youtube: 'abcdefghijk' };
const overview = { posts: [{ id: 'post', draft, revision: 1, state: 'approved', created_at: new Date().toISOString(), scheduled_for: null }], deliveries: networks.map(target => ({ id: target, post_id: 'post', target, status: target === 'tiktok' ? 'failed' : 'published', provider_id: ids[target], result_url: null, api_data_deleted_at: null, error_message: target === 'tiktok' ? 'Falha simulada' : null })), media: [{ id: mainId, title: 'Original horizontal · 10 minutos', url: '/fixture.mp4', check }, { id: cutId, title: 'Corte vertical · 30 segundos', url: '/fixture.mp4', check: { ...check, width: 1080, height: 1920, duration: 30 } }], analyses: [], metaPaused: false, tariff: null };
const empty = { views: null, reach: null, likes: null, comments: null, shares: null, saved: null, commonInteractions: null, interactions: null, watchSeconds: null, averageWatchSeconds: null, subscribers: null, skipRate:null,reposts:null,facebookViews:null,crosspostedViews:null };
const values = { instagram: { views: 100, likes: 4, comments: 2, commonInteractions: 6, reach: 70,skipRate:87,reposts:3,facebookViews:60,crosspostedViews:160,averageWatchSeconds:12 }, facebook: { views: 200, likes: 2, comments: 1, commonInteractions: 3 }, youtube: { views: 300, likes: 5, comments: 2, commonInteractions: 7 } };

const groups={admin:[],client:[]}, actions=[];
// Opt-in historical receipts scenario: no external TikTok listing/grant needed.
const historyFixture=process.env.SOCIAL_HISTORY_FIXTURE==='true';
if(historyFixture){
 overview.posts=['tiktok','youtube'].map(n=>({id:'old-'+n,draft:{...draft,title:'Histórico confirmado em quatro redes',targets:[n]},revision:1,state:'approved',created_at:new Date().toISOString(),scheduled_for:null}));
 overview.deliveries=['tiktok','youtube'].map(target=>({id:target,post_id:'old-'+target,target,account_id:'fixture',status:'published',provider_id:ids[target],result_url:null,api_data_deleted_at:null,error_message:null}));
 const members=networks.map(network=>({network,id:['tiktok','youtube'].includes(network)?ids[network]:ids[network]+'9',accountId:'fixture'}));
 for(const shell of ['admin','client'])groups[shell].push({id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',members});
}
// Published contents missing on some networks, carousels and drafts: SOCIAL_REPUBLISH_FIXTURE=true.
const republishFixture=process.env.SOCIAL_REPUBLISH_FIXTURE==='true', imported={};
if(republishFixture){
 const pictures=await Promise.all([1,2,3,4,5].map(async n=>{await writeFile(path.join(directory,`slide${n}.svg`),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350"><rect width="1080" height="1350" fill="hsl(${n*60} 60% 45%)"/><text x="540" y="760" font-size="420" text-anchor="middle" fill="#fff">${n}</text></svg>`);return {type:'image',url:`/slide${n}.svg`,thumbnail:null};}));
 const ago=d=>new Date(Date.now()-d*86400000).toISOString(),post=(network,id,caption,days,media)=>({network,id,accountId:'fixture',caption,timestamp:ago(days),permalink:null,media,commentsCount:2});
 const film={type:'video',url:null,thumbnail:'/slide1.svg'};
 imported.youtube=[{...post('youtube','abcdefghij1','Três erros que fazem o cliente desistir da conversa no WhatsApp',20,[film]),title:'3 erros no WhatsApp #shorts'},{...post('youtube','abcdefghij2','Agenda cheia sem depender de indicação',40,[film]),title:'Agenda cheia'}];
 imported.instagram=[post('instagram','901','Carrossel: cinco passos para responder rápido',3,[...pictures.slice(0,4),{type:'video',url:'/fixture.mp4',thumbnail:'/slide5.svg'}]),post('instagram','902','Agenda cheia sem depender de indicação',39,[{type:'video',url:'/fixture.mp4',thumbnail:'/slide2.svg'}]),post('instagram','903','Fotos do evento',5,pictures.slice(0,3))];
 imported.linkedin=[post('linkedin','urn:li:share:1','Texto sem mídia',6,[])];
 overview.posts.push({id:'rascunho',draft:{...draft,title:'Rascunho para excluir',targets:['tiktok']},revision:1,state:'draft',created_at:ago(1),scheduled_for:null});
 overview.accounts=Object.fromEntries(['instagram','facebook','youtube','tiktok','threads','x','linkedin'].map(t=>[t,{target:t,ready:t!=='x',availability:{enabled:true}}]));
}
function republishAnswer(body){
 if(body.action==='republish-source'){const o=body.origin?.[0];
  if(body.mediaId||o?.id==='902')return {kind:'video',mediaId:body.mediaId??cutId,url:'/fixture.mp4',check:{...check,width:1080,height:1920,duration:30},from:body.mediaId?'Arquivo escolhido por você':'Arquivo da publicação no Instagram'};
  const media=imported.instagram.find(p=>p.id===o?.id)?.media;
  return media?{kind:'carousel',items:media.map((m,i)=>({id:String(i),url:m.url,type:m.type})),from:'Arquivo da publicação no Instagram'}:{kind:'missing',message:'YouTube, TikTok, X e LinkedIn não entregam o arquivo de volta. Escolha o vídeo na biblioteca ou envie do computador.'};}
 if(body.action==='republish'){actions.push(body);console.log('REPUBLISH',JSON.stringify(body));return {results:body.networks.map((n,i)=>i===1?{target:n.target,state:'draft',message:'Ficou em rascunho: falha simulada.'}:{target:n.target,state:body.mode==='draft'?'draft':'scheduled',message:body.mode==='draft'?'Rascunho salvo.':'Agendada.'})};}
 if(body.action==='creator')return {accountId:'fixture',info:{creator_nickname:'Conta fictícia',creator_username:'ficticia',privacy_level_options:['PUBLIC_TO_EVERYONE','SELF_ONLY'],max_video_post_duration_sec:600,comment_disabled:false}};
 if(body.action==='delete-draft'){overview.posts=overview.posts.filter(p=>p.id!==body.id);return {message:'Rascunho excluído. Publicações, grupos, métricas e arquivos continuam como estavam.'};}
 return null;
}
const reports={retention:{status:'available',rows:[{label:'0',value:125},{label:'50',value:80},{label:'100',value:45}]},traffic:{status:'available',rows:[{label:'YT_SEARCH',value:180}]},countries:{status:'available',rows:[{label:'BR',value:250}]},demographics:{status:'empty',rows:[]}};
const middleware={name:'safe-fixture-api',configureServer(server){server.middlewares.use('/api/',async(req,res)=>{
 try{
 const url=new URL(req.url,'http://127.0.0.1'),n=url.searchParams.get('network');let body={};
 if(req.method==='POST'){let raw='';for await(const c of req)raw+=c;body=JSON.parse(raw);}
 const shell=url.searchParams.get('shell')??body.shell;if(!['admin','client'].includes(shell))throw Error('Invalid shell');
 let result;
 if(url.pathname.endsWith('/groups')){
  if(req.method==='POST'){
   actions.push({shell,action:body.action});
   if(body.action==='group')groups[shell].push({id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',members:body.members});
   else if(body.action==='edit'){const group=groups[shell].find(g=>g.id===body.id);if(!group||JSON.stringify(group.members)!==JSON.stringify(body.expected))throw Error('O grupo mudou. Atualize a lista.');group.members=body.members;}
   else if(body.action==='ungroup')groups[shell]=groups[shell].filter(g=>g.id!==body.id);else throw Error('Blocked mutation');
  }result={groups:groups[shell],savedGroupId:body.action==='edit'?body.id:body.action==='group'?'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa':null};
 }else if(req.method==='POST'&&republishFixture&&(result=republishAnswer(body))){/* answered by the fixture */}
 else if(req.method==='POST')throw Error('Publication and all other mutations blocked in visual fixture');
 else if(url.pathname.endsWith('/content'))result=url.searchParams.has('ids')?{metrics:Object.fromEntries(url.searchParams.get('ids').split(',').map(id=>[id,{...empty,...values[n]}]))}:{posts:!networks.includes(n)?[]:[{network:n,id:n==='youtube'?'abcdefghijl':ids[n]+'9',accountId:'fixture',caption:'Importado '+n+' para agrupar',timestamp:new Date().toISOString(),media:[],commentsCount:2}],after:null};
 else if(url.pathname.endsWith('/insights'))result={insights:Object.fromEntries(url.searchParams.get('ids').split(',').map(id=>[id,{network:n,id,accountId:'fixture',values:{...empty,...values[n]},period:'lifetime',fetchedAt:new Date().toISOString(),missingPermissions:[],advanced:n==='youtube'?Object.fromEntries(Object.entries(reports).map(([k,v])=>[k,{...v,since:'2026-11-01',until:'2026-11-28'}])):undefined}]))};
 else if(url.pathname.endsWith('/uploads'))result={enabled:false,uploads:[]};
 else result={...overview,facebookVideoEnabled:true};
 if(historyFixture&&url.pathname.endsWith('/content')&&!url.searchParams.has('ids')&&['tiktok','youtube'].includes(n))result={posts:[],after:null};
 if(historyFixture&&url.pathname.endsWith('/insights')&&n==='tiktok')for(const insight of Object.values(result.insights)){insight.missingPermissions=['video.list'];insight.unavailableReason='A leitura de vídeos do TikTok depende da permissão video.list. A publicação conhecida permanece neste grupo.';}
 if(republishFixture&&url.pathname.endsWith('/content')&&!url.searchParams.has('ids'))result={posts:imported[n]??[],after:null};
 res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result));
 }catch(e){res.statusCode=403;res.end(JSON.stringify({error:e.message}));}
 });}};
const server=await createServer({configFile:false,root:directory,plugins:[middleware],resolve:{alias:{'@':path.join(repo,'src'),'next/image':path.join(directory,'image.tsx'),'next/link':path.join(directory,'link.tsx'),'next/navigation':path.join(directory,'navigation.ts')}},css:{postcss:path.join(repo,'postcss.config.mjs')},server:{host:'127.0.0.1',port:8783,strictPort:true,fs:{allow:[repo]}}});
await server.listen();console.log('SAFE FIXTURE http://127.0.0.1:8783 · no production APIs');
