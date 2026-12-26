import {expect,it,vi} from 'vitest';
import {serverModuleHarness} from './helpers/server-module-harness';
import * as view from '@/lib/social/content-view';
import * as policy from '@/lib/social/policy';
import {matchContents,type HistoryEntry} from '@/lib/social/content-match';
import type {Target} from '@/lib/social/publishing-policy';

const post=(network:Target,id:string,caption:string,timestamp='2026-12-01T10:00:00Z',more:Partial<HistoryEntry>={}):HistoryEntry=>
  ({network,id,accountId:'a',title:'',caption,timestamp,kind:'video',...more});
const ids=(list:{members:HistoryEntry[]}[])=>list.map(s=>s.members.map(m=>`${m.network}:${m.id}`).sort());

it('junta o mesmo conteúdo em datas distantes, inclusive com o título cortado do YouTube e o X sem mídia informada',()=>{
  const full='Você está só passando o tempo ou construindo algo que fica? #foco @connectyhub https://x.co/a';
  const {suggestions}=matchContents([
    post('instagram','1',full,'2026-12-03T10:00:00Z'),
    post('tiktok','2',full.replace('#foco','#reels'),'2026-08-10T10:00:00Z'),
    post('youtube','3','Assista no canal','2026-10-01T10:00:00Z',{title:'Você está só passando o tempo ou const'}),
    post('x','4','Você está só passando o tempo ou construindo algo que fica?','2026-12-03T10:05:00Z',{kind:'unknown'}),
    post('facebook','5','Outro assunto completamente diferente','2026-12-03T10:00:00Z'),
  ],[]);
  expect(ids(suggestions)).toEqual([['instagram:1','tiktok:2','x:4','youtube:3']]);
  expect(suggestions[0].basis).toBe('texto parecido, confira o vídeo');
});
it('preserva grupos salvos: rede que falta vira ampliação e repetição não vira grupo novo',()=>{
  const text='Uma abertura de vídeo bem específica';
  const saved=[post('instagram','1',text),post('facebook','2',text)];
  const groups=[{id:'g',members:saved.map(({network,id,accountId})=>({network,id,accountId}))}];
  const {suggestions,reposts}=matchContents([...saved,post('tiktok','3',text,'2026-05-01T10:00:00Z'),
    post('instagram','4',text,'2026-04-01T10:00:00Z')],groups);
  expect(suggestions).toMatchObject([{groupId:'g',basis:'mesmo texto em datas diferentes',members:[{network:'tiktok',id:'3'}]}]);
  expect(reposts).toMatchObject([{groupId:'g',members:[{network:'instagram',id:'4'}]}]);
});
it('texto padrão repetido em muitos vídeos não mistura conteúdos diferentes',()=>{
  const list=[1,2,3,4,5].flatMap(d=>(['instagram','tiktok'] as const).map(n=>post(n,`${n}${d}`,'Siga a ConnectyHub para mais',`2026-12-0${d}T10:00:00Z`)));
  const {suggestions}=matchContents(list,[]);
  expect(ids(suggestions).sort()).toEqual([1,2,3,4,5].map(d=>[`instagram:instagram${d}`,`tiktok:tiktok${d}`]));
});
it('entradas repetidas entram uma vez e só imagens não viram sugestão',()=>{
  const a=post('instagram','1','Mesmo texto nas duas redes'),b=post('facebook','2','Mesmo texto nas duas redes');
  expect(matchContents([a,a,b,b],[]).suggestions[0].members).toHaveLength(2);
  expect(matchContents([{...a,kind:'image'},{...b,kind:'image'}],[]).suggestions).toHaveLength(0);
});

function scanner(page:(network:string,after:string)=>Promise<{posts:unknown[];after:string|null;error?:string}>){
  return serverModuleHarness<typeof import('@/lib/social/history-scan')>('src/lib/social/history-scan.ts',{
    './content-view':view,'./policy':policy,'./insights-storage':{insightAuthorization:async()=>({account:'a'})},
    './provider-content':{readProviderContent:(_:unknown,o:string,n:string,after:string)=>page(n,after)},
    '@/lib/meta/inbox-content':{},
  },[],{setTimeout,clearTimeout});
}
const db={} as Parameters<typeof import('@/lib/social/history-scan').readHistory>[0];
const item=(id:number)=>({id:String(id),accountId:'a',caption:'c',timestamp:'2026-12-01T10:00:00Z',media:[{type:'video'}]});
it('lê todas as páginas, não só seis, e não relê o que já tem',async()=>{
  const page=vi.fn(async(_:string,after:string)=>{const n=Number(after||0);return {posts:[item(n)],after:n<39?String(n+1):null}});
  const api=scanner(page);
  expect(await api.readHistory(db,'o',['tiktok'])).toMatchObject({reading:false,history:[{state:'complete',posts:40,pages:40}]});
  await api.readHistory(db,'o',['tiktok']);
  expect(page).toHaveBeenCalledTimes(40);
  expect(api.knownHistory('o')).toHaveLength(40);
  expect(api.knownHistory('outra')).toHaveLength(0);
});
it('cursor repetido para com aviso e queda preserva o que foi lido',async()=>{
  const api=scanner(async(network,after)=>{
    if(network==='x')return {posts:[item(1)],after:'same'};
    if(after)throw Error('offline');
    return {posts:[item(1)],after:'2'};
  });
  const r=await api.readHistory(db,'o',['x','youtube'],5000,[]);
  expect(r.history).toMatchObject([{network:'x',state:'partial',posts:1},{network:'youtube',state:'partial',posts:1}]);
  expect(r.history[0].reason).toContain('repetir');
  expect(r.history[1].reason).toContain('continua desta página');
});
it('responde enquanto ainda lê, em vez de cortar a busca',async()=>{
  let release=()=>{};const wait=new Promise<void>(r=>{release=r});
  const api=scanner(async()=>{await wait;return {posts:[item(1)],after:null}});
  expect((await api.readHistory(db,'o',['tiktok'],5)).reading).toBe(true);
  release();
  expect(await api.readHistory(db,'o',['tiktok'])).toMatchObject({reading:false,history:[{state:'complete'}]});
});
