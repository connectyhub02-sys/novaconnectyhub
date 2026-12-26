import 'server-only';
import {randomUUID} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import {inboxAsset,loadInboxContext,readInboxPosts} from '@/lib/meta/inbox-content';
import {readProviderContent} from '@/lib/social/provider-content';
import {isSocialProvider} from '@/lib/social/policy';
import {readContentGroups,confirmContentGroup} from '@/lib/social/content-groups';
import {contentReferenceKey as key,extendGroupSelection,parseContentReferences,
  type ConfirmedContentGroup as Group,type ContentReference as Ref} from '@/lib/social/content-groups-model';
import {cachedSocialInsights,insightAuthorization} from '@/lib/social/insights-storage';
import {aggregateInsights,finiteMetric,type SocialInsight,type SocialRemotePost} from '@/lib/social/insights-model';
import {remoteKind} from '@/lib/social/content-view';
import {matchContents,plainText as normalized,type HistoryEntry as Entry} from '@/lib/social/content-match';
import {knownHistory,readHistory} from '@/lib/social/history-scan';

export type GroupRequest={action:string;query?:string;groupId?:string;members?:unknown;expected?:unknown;
  individual?:boolean;offset?:number};
const ref=({network,id,accountId}:Ref)=>({network,id,accountId});
const dateBR=(s:string)=>Number.isFinite(Date.parse(s))?new Date(s).toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}):'';
const label=(e:Entry)=>(e.title||e.caption).slice(0,180);
const networks=['facebook','instagram','youtube','tiktok','threads','x','linkedin'] as const;
async function bounded<T>(job:Promise<T>,ms:number){
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{return await Promise.race([job,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),ms)})])}
  finally{clearTimeout(timer)}
}

// Identity is (network, connected account, external ID). Never infer a saved group from text.
export async function networkGroups(client:SupabaseClient,org:string,network:Ref['network']){
  const groups=await readContentGroups(client,org);
  const found=new Map<string,Group>();
  if(groups.some(g=>g.members.some(m=>m.network===network))){
    const {account}=await insightAuthorization(client,org,network);
    for(const g of groups)for(const m of g.members)
      if(m.network===network&&m.accountId===account)found.set(m.id,g);
  }
  return found;
}

export async function groupMetrics(client:SupabaseClient,org:string,group:Group){
  const results=await Promise.allSettled(group.members.map(m=>bounded((async()=>{
    const grant=await insightAuthorization(client,org,m.network);
    if(grant.account!==m.accountId)return null;
    const item=(await cachedSocialInsights(client,org,m.network,[m.id],true))[m.id];
    if(!item||key(item)!==key(m))return null;
    const {network,id,accountId,values,fetchedAt,missingPermissions,unavailableReason,period,since,until,rangeMetrics}=item;
    return {network,id,accountId,values,fetchedAt,missingPermissions,unavailableReason,period,since,until,rangeMetrics};
  })(),16000)));
  const available:SocialInsight[]=[];
  const byNetwork=results.map((r,i)=>{
    const item=r.status==='fulfilled'?r.value:null;
    if(!item)return {...group.members[i],unavailableReason:'Conta ou métricas indisponíveis',views:null,ratePct:null};
    available.push(item);
    const lifetime=(k:'views'|'likes'|'comments')=>item.period==='lifetime'&&!item.rangeMetrics?.includes(k)?finiteMetric(item.values[k]):null;
    const views=lifetime('views'),likes=lifetime('likes'),comments=lifetime('comments');
    const ratePct=views&&likes!==null&&comments!==null?100*(likes+comments)/views:null;
    return {...item,views,ratePct};
  });
  const totals=Object.fromEntries((['views','likes','comments','shares','saved','commonInteractions'] as const)
    .map(k=>[k,aggregateInsights(available,group.members.length,k)]));
  function leaders(metric:'views'|'ratePct'){
    const valid=byNetwork.filter(x=>x[metric]!=null);
    const best=Math.max(...valid.map(x=>x[metric]!));
    return {compared:valid.length,leaders:valid.length>1&&best>0?valid.filter(x=>x[metric]===best).map(x=>x.network):[]};
  }
  const views=leaders('views'),engagement=leaders('ratePct');
  const advice=engagement.leaders.length===1?
    'Teste em outra rede a abertura e o convite à interação usados em '+engagement.leaders[0]+'. Compare a taxa em vídeos de duração semelhante.':
    'Teste duas aberturas em publicações semelhantes e compare curtidas e comentários por visualização.';
  return {source:'social_content_groups',groupId:group.id,networks:group.members.map(m=>m.network),byNetwork,totals,
    comparison:{views,engagement,rate:'100 × (curtidas + comentários) / visualizações acumuladas. Somente redes comparáveis.',
      caveat:'Visualizações não são pessoas únicas. Considere amostras pequenas e a cobertura de cada indicador.',advice}};
}

// Receipts supplement provider lists for deliveries that have already scrolled off the feed.
async function receipts(client:SupabaseClient,org:string){
  const r=await client.from('social_deliveries').select('account_id,provider_id,target,updated_at,social_posts!inner(draft)')
    .eq('organization_id',org).eq('social_posts.organization_id',org).eq('status','published')
    .is('api_data_deleted_at',null).order('updated_at',{ascending:false}).limit(1000);
  if(r.error)throw Error('receipts');
  const entries:Entry[]=[];
  for(const row of r.data){
    if(!row.account_id||!row.provider_id||!networks.includes(row.target))continue;
    const p=Array.isArray(row.social_posts)?row.social_posts[0]:row.social_posts;
    const d=p?.draft;
    entries.push({network:row.target,id:row.provider_id,accountId:row.account_id,title:d?.title||'',
      caption:d?.captions?.[row.target]||d?.caption||'',mediaId:d?.mediaId,timestamp:row.updated_at,kind:'video'});
  }
  return entries;
}
// Titles of the saved groups only. The whole history belongs to social_scan.
async function catalogue(client:SupabaseClient,org:string,groups:Group[]){
  const entries=new Map<string,Entry>(),incomplete:string[]=[];
  const refs=groups.flatMap(g=>g.members);
  const saved=await bounded(receipts(client,org),2500).catch(()=>{incomplete.push('recibos');return []});
  const known=knownHistory(org);
  const until=Date.now()+9500;
  await Promise.all(networks.map(async network=>{
    const needed=new Set(refs.filter(m=>m.network===network).map(key));
    if(!needed.size)return;
    const wait=<T>(p:Promise<T>)=>bounded(p,Math.max(1,until-Date.now()));
    try{
      const {account}=await wait(insightAuthorization(client,org,network));
      for(const e of saved)if(e.network===network&&e.accountId===account)entries.set(key(e),e);
      for(const e of known)if(e.network===network&&e.accountId===account){entries.set(key(e),{...e,mediaId:entries.get(key(e))?.mediaId});needed.delete(key(e))}
      if(!needed.size)return;
      const ctx=isSocialProvider(network)?null:await wait(loadInboxContext(client,org));
      let after='';
      for(let page=0;page<6&&Date.now()<until;page++){
        const response=isSocialProvider(network)?await wait(readProviderContent(client,org,network,after)):
          await wait(readInboxPosts(ctx!,network,after));
        if('error' in response&&response.error)incomplete.push(network);
        for(const p of response.posts as SocialRemotePost[]){
          const accountId=ctx?inboxAsset(ctx,network as 'facebook'|'instagram'):p.accountId;
          if(accountId!==account)continue;
          const m={network,id:p.id,accountId:account};
          const old=entries.get(key(m));
          entries.set(key(m),{...m,kind:remoteKind(p),timestamp:p.timestamp,title:p.title||old?.title||'',
            caption:p.caption||old?.caption||'',mediaId:old?.mediaId});
          needed.delete(key(m));
        }
        if(!response.after||!needed.size)return;
        if(after===response.after)break;
        after=response.after;
      }
      incomplete.push(network);
    }catch{incomplete.push(network)}
  }));
  return {entries,incomplete};
}

/** Every video each network still offers, compared by content and not by date. */
async function scanHistory(client:SupabaseClient,org:string,groups:Group[],input:GroupRequest){
  const [{entries:read,history,reading},saved]=await Promise.all([readHistory(client,org,networks),receipts(client,org).catch(()=>[])]);
  const progress={savedGroups:groups.length,scanned:read.length,networks:history};
  if(reading)return {...progress,status:'reading',saved:false,
    note:'Ainda lendo o histórico. Repita social_scan com os mesmos campos para continuar; as listas saem só com tudo lido, para não repetir itens.'};
  const entries=new Map(read.map(e=>[key(e),e]));
  const accounts=new Map(read.map(e=>[e.network,e.accountId]));
  for(const e of saved){
    const old=entries.get(key(e));
    if(old)entries.set(key(e),{...old,title:old.title||e.title,mediaId:e.mediaId});
    else if(accounts.get(e.network)===e.accountId)entries.set(key(e),e);
  }
  const all=[...entries.values()],matches=matcher(input.query);
  const grouped=new Set(groups.flatMap(g=>g.members.map(key)));
  const {suggestions,reposts}=matchContents(all,groups);
  const show=(e:Entry)=>({...ref(e),title:label(e),timestamp:e.timestamp});
  const used=new Set([...suggestions,...reposts].flatMap(p=>p.members.map(key)));
  const pick=<T extends {members:Entry[]}>(list:T[])=>list.filter(p=>p.members.some(matches)).map(p=>({...p,members:p.members.map(show)}));
  const separate=all.filter(e=>!grouped.has(key(e))&&!used.has(key(e))&&(e.kind==='video'||e.kind==='unknown')&&matches(e))
    .sort((a,b)=>b.timestamp.localeCompare(a.timestamp)||key(a).localeCompare(key(b))).map(show);
  const page=pager(input.offset);
  return {...progress,scanned:all.length,status:history.every(h=>h.state==='complete')?'complete':'partial',saved:false,
    groups:page(groups.map(g=>({groupId:g.id,members:g.members,title:label(g.members.map(m=>entries.get(key(m))).find(Boolean)??{title:'',caption:''} as Entry)||null}))),
    suggestions:page(pick(suggestions)),reposts:page(pick(reposts)),ungrouped:page(separate),
    note:'Sugestões para revisão, da mais segura para a menos segura (basis). Com groupId é ampliação de um grupo já salvo. reposts são repetições que não devem virar outro grupo. Depois de gravar um grupo recomece em offset 0, pois a lista encolhe. Em networks, state e reason dizem até onde cada rede deixou ler.'};
}
const matcher=(query='')=>{
  const words=normalized(query).split(' ').filter(Boolean);
  return (e:Entry)=>{
    const text=normalized([e.title,e.caption,dateBR(e.timestamp)].join(' ')).split(' ');
    return words.every(w=>text.includes(w));
  };
};
const pager=(offset=0)=><T>(a:T[])=>({count:a.length,items:a.slice(offset,offset+20),nextOffset:offset+20<a.length?offset+20:null});

export async function findGroups(client:SupabaseClient,org:string,input:GroupRequest){
  const groups=await readContentGroups(client,org);
  if(input.groupId){
    const g=groups.find(g=>g.id===input.groupId);
    return g?groupMetrics(client,org,g):{error:'Agrupamento não encontrado. Atualize a lista.'};
  }
  if(input.action==='social_scan')return scanHistory(client,org,groups,input);
  const {entries,incomplete}=await catalogue(client,org,groups);
  const words=normalized(input.query||'').split(' ').filter(Boolean);
  const matches=matcher(input.query),page=pager(input.offset);
  const described=groups.map(g=>{
    const known=g.members.map(m=>entries.get(key(m))).filter((e):e is Entry=>!!e);
    const e=known.find(matches)??known[0];
    return {groupId:g.id,members:g.members,title:e?label(e):null,date:e?dateBR(e.timestamp):null,
      timestamp:e?.timestamp,match:!words.length||known.some(matches)};
  }).sort((a,b)=>(b.timestamp??'').localeCompare(a.timestamp??''));
  const results=described.filter(g=>g.match);
  const coverage={savedGroups:groups.length,unidentified:described.filter(g=>!g.title).length,incomplete};
  if(words.length&&results.length===1)
    return {...coverage,title:results[0].title,date:results[0].date,...await groupMetrics(client,org,groups.find(g=>g.id===results[0].groupId)!)};
  return {...coverage,groups:page(results),note:'Use groupId para analisar um grupo. Redes incompletas podem limitar a busca pelo título.'};
}

export async function saveGroup(client:SupabaseClient,org:string,actor:string,input:GroupRequest){
  const groups=await readContentGroups(client,org);
  const current=groups.find(g=>g.id===input.groupId);
  if(input.groupId&&!current)return {error:'Grupo removido. Atualize os agrupamentos.'};
  try{
    if(!Array.isArray(input.members)||!input.members.length)return {error:'Indique as publicações selecionadas.'};
    const members=parseContentReferences(current?extendGroupSelection(current.members,input.members):input.members);
    if(current&&members.length===current.members.length)return {error:'Nenhuma publicação nova neste grupo.'};
    const ids=new Set(members.map(key));
    if(groups.some(g=>g!==current&&g.members.some(m=>ids.has(key(m)))))return {error:'Publicação já agrupada. Consulte o grupo salvo.'};
    if(input.action==='social_group')return {preview:true,id:randomUUID(),groupId:current?.id,expected:current?.members,
      members,change:current?'Ampliar agrupamento':'Criar agrupamento',published:false};
    if(input.action!=='social_group_confirm')return {error:'Ação inválida.'};
    const savedGroupId=await confirmContentGroup(client,org,actor,members,current?{id:current.id,expected:input.expected}:undefined);
    return {savedGroupId,members,published:false};
  }catch{return {error:'Não foi possível validar o agrupamento. Confira as contas, redes e publicações e atualize a lista antes de tentar novamente.'}}
}
