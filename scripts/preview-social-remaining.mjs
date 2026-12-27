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
await mkdir(path.join(directory,'enviar-video'),{recursive:true});
await writeFile(path.join(directory,'enviar-video/index.html'),'<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Enviar vídeo (simulado)</title><div id="root"></div><script type="module" src="/phone.tsx"></script></html>');
await writeFile(path.join(directory,'phone.tsx'),`import React from 'react';import {createRoot} from 'react-dom/client';import '@/app/globals.css';import {PhoneUploadPage} from '@/app/enviar-video/phone-upload-page';createRoot(document.getElementById('root')).render(<PhoneUploadPage/>);`);
await writeFile(path.join(directory, 'image.tsx'), 'import React from \'react\'; export default function Image({fill,priority,unoptimized,...props}){return <img {...props}/>;}');
await writeFile(path.join(directory, 'navigation.ts'), 'export const useRouter=()=>({push:()=>{},refresh:()=>{}});');
await writeFile(path.join(directory, 'link.tsx'), 'export default function Link({children,...props}){return <a {...props}>{children}</a>;}');
await writeFile(path.join(directory, 'entry.tsx'), `import React from 'react';import {createRoot} from 'react-dom/client';import '@/app/globals.css';import {SocialPublishingConsole} from '@/components/connectyhub-os/social-publishing-console';const shell=new URLSearchParams(location.search).get('shell')==='admin'?'admin':'client';createRoot(document.getElementById('root')).render(<main data-connecty-mode={shell} className="mx-auto max-w-7xl p-3 sm:p-6"><p className="mb-4 text-xs">DADOS FICTÍCIOS · {shell}</p><SocialPublishingConsole companyId="fixture" shell={shell} area="publicacoes" canManage/></main>);`);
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
 imported.instagram=[post('instagram','901','Carrossel: cinco passos para responder rápido',3,[...pictures.slice(0,4),{type:'video',url:'/fixture.mp4',thumbnail:'/slide5.svg'}]),post('instagram','902','Agenda cheia sem depender de indicação',39,[{type:'video',url:'/fixture.mp4',thumbnail:'/slide2.svg'}]),post('instagram','903','Fotos do evento',5,pictures.slice(0,3)),post('instagram','905','A inteligência artificial está avançando mais rápido do que muitas pessoas imaginavam.',10,[{type:'video',url:null,thumbnail:'/slide3.svg'}]),post('instagram','906','Bastidores do estúdio, direto do TikTok',12,[{type:'video',url:'/fixture.mp4',thumbnail:'/slide1.svg'}]),post('instagram','904','Busca travada de propósito',11,[{type:'video',url:null,thumbnail:'/slide4.svg'}])];
 imported.linkedin=[post('linkedin','urn:li:share:1','Texto sem mídia',6,[])];
 overview.posts.push({id:'rascunho',draft:{...draft,title:'Rascunho para excluir',targets:['tiktok']},revision:1,state:'draft',created_at:ago(1),scheduled_for:null});
 overview.accounts=Object.fromEntries(['instagram','facebook','youtube','tiktok','threads','x','linkedin'].map(t=>[t,{target:t,ready:t!=='x',availability:{enabled:true}}]));
}
function republishAnswer(body){
 if(body.action==='republish-source'||body.action==='republish-check')return null;
 if(body.action==='republish'){actions.push(body);console.log('REPUBLISH',JSON.stringify(body));return {results:body.networks.map((n,i)=>{
  if(i===3)return {target:n.target,state:'draft',message:'Ficou em rascunho: falha simulada.'};
  const postId=`sim-${body.requestId}-${n.target}`,state=body.mode==='draft'?'draft':body.mode==='now'?'queued':'scheduled';
  // Simulated deliveries: the first goes live, the second fails once, the third stays unconfirmed.
  if(body.mode==='now'&&!overview.deliveries.some(d=>d.post_id===postId))overview.deliveries.push({id:`d-${postId}`,post_id:postId,target:n.target,account_id:'fixture',status:'queued',born:Date.now(),end:['published','failed','uncertain'][i]??'published',provider_id:null,result_url:null,api_data_deleted_at:null,error_message:null});
  return {target:n.target,state,postId,message:{draft:'Rascunho salvo.',queued:'Na fila de envio.',scheduled:'Agendada.'}[state]};})};}
 if(body.action==='retry'){const d=overview.deliveries.find(d=>d.id===body.id);if(d?.status!=='failed')throw Error('Somente falhas confirmadas podem ser retomadas.');Object.assign(d,{status:'queued',born:Date.now(),end:'published',error_message:null});actions.push(body);return {message:'ok'};}
 if(body.action==='creator')return {accountId:'fixture',info:{creator_nickname:'Conta fictícia',creator_username:'ficticia',privacy_level_options:['PUBLIC_TO_EVERYONE','SELF_ONLY'],max_video_post_duration_sec:600,comment_disabled:false}};
 if(body.action==='delete-draft'){overview.posts=overview.posts.filter(p=>p.id!==body.id);return {message:'Rascunho excluído. Publicações, grupos, métricas e arquivos continuam como estavam.'};}
 return null;
}
// Saved contents: SOCIAL_SYNC_FIXTURE=true. TikTok was just connected and its history is still arriving.
const syncFixture=process.env.SOCIAL_SYNC_FIXTURE==='true',syncStart=Date.now();let syncAsked=0;
const syncOld=(network,i,more={})=>({network,accountId:'fixture',id:network==='youtube'?`guardado${String(i).padStart(3,'0')}`:network==='linkedin'?`urn:li:ugcPost:${7000+i}`:String(7000+i),title:`${network} guardado ${i}`,caption:'Publicação guardada pelo painel',timestamp:new Date(syncStart-(i+2)*86400000).toISOString(),permalink:null,media:[{type:'video',url:null,thumbnail:'/slide'+(i%5+1)+'.svg'}],commentsCount:i,...more});
function syncAnswer(shell){
 const now=Date.now(),t=i=>new Date(i).toISOString(),after=syncAsked&&now-syncAsked>6000?t(syncAsked+6000):null,arrived=Math.min(12,Math.floor((now-syncStart)/2500)),full=arrived>=12;
 const nets=['instagram','facebook','youtube','tiktok','threads',...(shell==='admin'?['x']:[]),'linkedin'];
 return {networks:nets.map(network=>network==='tiktok'?{network,state:full?'ready':'reading',posts:arrived,updatedAt:full?after??t(now):null}:{network,state:network==='threads'?'failed':'ready',posts:3,updatedAt:network==='x'?after??t(now-3*3600000):after??t(now-20*60000),error:network==='threads'?'A última leitura não terminou. O painel tenta de novo sozinho.':undefined}),
  posts:[...Array.from({length:arrived},(_,i)=>syncOld('tiktok',i)),...(shell==='admin'?[syncOld('x',1,{title:'Vídeo do X guardado'})]:[]),syncOld('linkedin',2,{title:'Vídeo do LinkedIn sem capa',media:[{type:'video',url:'/fixture.mp4',thumbnail:null}]}),syncOld('instagram',3,{title:'Capa vencida, mostra a primeira cena',media:[{type:'video',url:'/fixture.mp4',thumbnail:'/capa-vencida.jpg'}]}),syncOld('youtube',4,{title:'Vídeo apagado no YouTube',removed:true}),...(after?[syncOld('instagram',0,{id:'7999',title:'Postado pelo celular agora há pouco',timestamp:t(now)})]:[])]};
}
const wait=ms=>new Promise(r=>setTimeout(r,ms)),vertical={...check,width:1080,height:1920,duration:30};
/** The long answers, line by line, with the same messages of the real server. */
async function republishStream(body,line){
 const say=(step,text,network,percent)=>line({progress:{step,text,network,percent}}),o=body.origin?.[0],clean=from=>({kind:'video',mediaId:cutId,url:'/fixture.mp4',check:vertical,from});
 if(body.action==='republish-check'){
  say('networks','Procurando este conteúdo nas redes que faltam · 120 publicações lidas');await wait(1200);
  return {destinations:Object.fromEntries(body.networks.map(n=>[n,n==='facebook'&&o.id==='902'?{state:'doubt',note:'Encontrei uma publicação parecida nesta rede. Diga se é o mesmo conteúdo.',ids:['1_9'],matches:[{id:'1_9',date:new Date(Date.now()-39*86400000).toISOString(),title:'Agenda cheia sem depender de indicação'}]}:n==='x'?{state:'doubt',ids:['unread'],matches:[],note:'O X cobra por leitura, então não procurei no perfil. Confirme que este conteúdo ainda não está lá.'}:n==='threads'&&o.id==='902'?{state:'pending',note:'Já está agendado para esta rede.'}:{state:'free',note:''}]))};
 }
 say('library','Procurando o original na biblioteca');await wait(700);
 if(body.mediaId)return clean('Arquivo escolhido por você');
 if(body.use)return {...clean('Cópia escolhida por você no Facebook'),use:body.use};
 if(o.id==='906'){say('origin','Consultando a publicação no Instagram','instagram');await wait(700);return {...clean('Arquivo da publicação no Instagram'),marked:true};}
 if(o.id==='904'){await new Promise(()=>{});}
 say('origin',`Consultando a publicação`,o.network);await wait(700);
 const media=imported.instagram.find(p=>p.id===o.id)?.media;
 if(o.id==='902'){for(const p of [10,40,80,100]){say('download','Baixando o arquivo do Instagram','instagram',p);await wait(300);}say('check','Conferindo medidas, qualidade e marca de outra rede','instagram');await wait(500);return clean('Arquivo da publicação no Instagram');}
 if(o.id==='905'){say('copies','Procurando o mesmo conteúdo nas outras redes · 340 publicações lidas');await wait(700);return {kind:'missing',message:'Ainda não temos o arquivo deste conteúdo. Envie pelo celular ou escolha na biblioteca.',candidates:[],tried:[{reason:'Este conteúdo está no seu Instagram, mas foi postado direto por lá, então ainda não temos o arquivo original.'},{network:'instagram',reason:'O Instagram não liberou o arquivo deste vídeo. Isso pode acontecer por causa da música ou de direitos autorais.'},{reason:'Não encontrei cópia deste conteúdo nas outras redes conectadas.'}]};}
 if(media)return {kind:'carousel',use:o,items:media.map((m,i)=>({id:String(i),url:m.url,type:m.type})),from:'Arquivo da publicação no Instagram'};
 return {kind:'missing',message:'Encontrei vídeos parecidos, mas não tenho certeza. Veja se um destes é o mesmo, envie pelo celular ou escolha na biblioteca.',tried:[{network:o.network,reason:'O YouTube não entrega o arquivo do vídeo ao painel. Ele informa só a capa, o texto e a duração.'}],candidates:[{network:'facebook',id:'1_7',accountId:'fixture',date:new Date(Date.now()-39*86400000).toISOString(),title:'Agenda cheia sem depender de indicação',note:'O texto ou o horário combina, mas a imagem não comprovou que é o mesmo vídeo.'}]};
}
// The phone upload in memory: the code, the pieces and the check, with no storage and no database.
const phone={token:'',opened:false,size:0,received:0,at:0,expires:0};
function phoneAnswer(url,req,body){
 if(url.pathname.endsWith('/dashboard/social/phone-upload')){
  if(req.method==='POST'){Object.assign(phone,{token:'A'.repeat(32),opened:false,size:0,received:0,at:0,expires:Date.now()+600000});console.log('PHONE',JSON.stringify(body));return {id:'code',token:phone.token,expiresAt:new Date(phone.expires).toISOString()};}
  return phone.at?Date.now()-phone.at>3000?{state:'ready',mediaId:cutId}:{state:'checking'}:phone.size?{state:'sending',percent:Math.floor(phone.received/phone.size*100)}:{state:phone.opened?'opened':'waiting'};
 }
 if(req.headers['x-upload-code']!==phone.token||!phone.token)throw Error('Este código venceu ou já foi usado. Gere outro no painel.');
 const view=status=>({id:'up',name:'video.mp4',size:phone.size,received:phone.received,status,error:null,expiresAt:'',mediaId:null});
 if(url.searchParams.get('action')==='part'){phone.received+=body.length;return view('uploading');}
 if(body.action==='open'){phone.opened=true;return {title:'A inteligência artificial está avançando mais rápido do que muitas pessoas imaginavam.'};}
 if(body.action==='start'){phone.size=body.size;phone.received=0;return view('uploading');}
 phone.at=Date.now();return view('processing');
}
const reports={retention:{status:'available',rows:[{label:'0',value:125},{label:'50',value:80},{label:'100',value:45}]},traffic:{status:'available',rows:[{label:'YT_SEARCH',value:180}]},countries:{status:'available',rows:[{label:'BR',value:250}]},demographics:{status:'empty',rows:[]}};
const middleware={name:'safe-fixture-api',configureServer(server){server.middlewares.use('/api/',async(req,res)=>{
 try{
 const url=new URL(req.url,'http://127.0.0.1'),n=url.searchParams.get('network');let body={};
 const piece=url.searchParams.get('action')==='part';if(req.method==='POST'){const parts=[];for await(const c of req)parts.push(c);const raw=Buffer.concat(parts);body=piece?raw:JSON.parse(raw.toString());}
 if(url.pathname.endsWith('/phone-upload')){if(piece)await wait(400);res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(phoneAnswer(url,req,body)));}
 const shell=url.searchParams.get('shell')??body.shell;if(!['admin','client'].includes(shell))throw Error('Invalid shell');
 let result;
 if(republishFixture&&body.stream&&['republish-source','republish-check'].includes(body.action)){
  res.setHeader('Content-Type','application/x-ndjson');res.write('');const line=v=>res.write(JSON.stringify(v)+'\n');
  try{line({result:await republishStream(body,line)});}catch(e){line({error:e.message});}return res.end();
 }
 for(const d of overview.deliveries)if(d.born){const age=Date.now()-d.born;d.status=age<6000?'queued':age<14000?'processing':d.end;if(d.status==='failed')d.error_message='A rede recusou o vídeo (simulado).';if(d.status==='published')d.result_url='https://example.com/post';}
 if(url.pathname.endsWith('/sync')){if(!syncFixture)throw Error('Sem cópia nesta demonstração.');if(req.method==='POST'){console.log('SYNC',body.network??'todas');if(!body.network)syncAsked=Date.now();result={networks:body.network?[body.network]:['instagram','facebook','youtube','linkedin']};}else result=syncAnswer(shell);}
 else if(url.pathname.endsWith('/groups')){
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
