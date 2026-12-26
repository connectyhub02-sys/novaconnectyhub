import {contentReferenceKey as key,type ConfirmedContentGroup as Group,type ContentReference as Ref} from './content-groups-model';
import {CROSS_POST_WINDOW_MS} from './content-view';

export type HistoryEntry=Ref & {title:string;caption:string;timestamp:string;kind:string;mediaId?:string};
export type MatchBasis='mesma mídia na biblioteca'|'mesmo texto e horário próximo'|'mesmo texto em datas diferentes'|'texto parecido, confira o vídeo';
const strength:MatchBasis[]=['mesma mídia na biblioteca','mesmo texto e horário próximo','mesmo texto em datas diferentes','texto parecido, confira o vídeo'];

export const plainText=(s:string)=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
/** The words of a post without links, mentions and hashtags, which each network cuts or changes. */
export const contentText=(s:string)=>plainText(s.replace(/https?:\/\/\S+/gi,' ').replace(/[#@][\p{L}\p{N}_.]+/gu,' '));
function texts(e:HistoryEntry){
  const caption=contentText(e.caption),title=contentText(e.title);
  // YouTube cuts the title of the caption the other networks show in full.
  return [...new Set([caption,caption.startsWith(title)?'':title])].filter(t=>t.length>=12);
}
const time=(e:HistoryEntry)=>Date.parse(e.timestamp)||0;
const near=(a:HistoryEntry,b:HistoryEntry)=>Math.abs(time(a)-time(b))<=CROSS_POST_WINDOW_MS;
function basisOf(a:HistoryEntry,b:HistoryEntry):MatchBasis{
  if(a.mediaId&&a.mediaId===b.mediaId)return strength[0];
  const own=texts(a);
  if(texts(b).some(t=>own.includes(t)))return near(a,b)?strength[1]:strength[2];
  return strength[3];
}

/**
 * Same content on different networks, whatever the dates. Nothing already saved is offered again:
 * a missing network becomes an extension of the saved group and everything else is reported as a repost.
 */
export function matchContents(all:HistoryEntry[],groups:Group[]){
  const saved=new Map(groups.flatMap(g=>g.members.map(m=>[key(m),g.id] as const)));
  const entries=[...new Map(all.map(e=>[key(e),e])).values()].filter(e=>e.kind==='video'||e.kind==='unknown'||saved.has(key(e)))
    .sort((a,b)=>time(b)-time(a)||key(a).localeCompare(key(b)));
  const parent=entries.map((_,i)=>i);
  const root=(i:number):number=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
  const join=(a:number,b:number)=>{parent[root(a)]=root(b)};
  const byText=new Map<string,number[]>(),byMedia=new Map<string,number>();
  entries.forEach((e,i)=>{
    if(e.mediaId){const first=byMedia.get(e.mediaId);if(first===undefined)byMedia.set(e.mediaId,i);else join(i,first)}
    for(const t of texts(e))byText.set(t,[...(byText.get(t)??[]),i]);
  });
  const fixed=new Set<string>();
  for(const [t,list] of byText){
    const perNetwork=new Map<string,number>();
    for(const i of list)perNetwork.set(entries[i].network,(perNetwork.get(entries[i].network)??0)+1);
    // A standard text used in many videos of one network says nothing about the video: only the time links them.
    if(Math.max(...perNetwork.values())>3){
      fixed.add(t);
      for(let n=1;n<list.length;n++)if(near(entries[list[n-1]],entries[list[n]]))join(list[n-1],list[n]);
    }else for(let n=1;n<list.length;n++)join(list[0],list[n]);
  }
  // A cut text only counts when a single longer text continues it.
  const sorted=[...byText.keys()].filter(t=>!fixed.has(t)).sort(),stack:string[]=[],longer=new Map<string,string[]>();
  for(const t of sorted){
    while(stack.length&&!t.startsWith(stack[stack.length-1]))stack.pop();
    const cut=stack[stack.length-1];
    if(cut&&cut.length>=20)longer.set(cut,[...(longer.get(cut)??[]),t]);
    stack.push(t);
  }
  for(const [cut,list] of longer)if(list.length===1)join(byText.get(cut)![0],byText.get(list[0])![0]);

  const clusters=new Map<number,HistoryEntry[]>();
  entries.forEach((e,i)=>clusters.set(root(i),[...(clusters.get(root(i))??[]),e]));
  const suggestions:{basis:MatchBasis;groupId?:string;members:HistoryEntry[]}[]=[];
  const reposts:{groupId?:string;members:HistoryEntry[]}[]=[];
  const closest=(anchor:HistoryEntry,list:HistoryEntry[])=>list.reduce((a,b)=>Math.abs(time(b)-time(anchor))<Math.abs(time(a)-time(anchor))?b:a);
  const weakest=(anchor:HistoryEntry,members:HistoryEntry[])=>strength[Math.max(...members.map(m=>strength.indexOf(basisOf(anchor,m))))];
  for(const cluster of clusters.values()){
    let free=cluster.filter(e=>!saved.has(key(e)));
    const groupIds=[...new Set(cluster.map(e=>saved.get(key(e))).filter((id):id is string=>!!id))];
    if(groupIds.length){
      if(groupIds.length===1&&free.length){
        const group=groups.find(g=>g.id===groupIds[0])!,anchor=cluster.find(e=>saved.has(key(e)))!;
        const added:HistoryEntry[]=[];
        for(const network of new Set(free.map(e=>e.network))){
          if(group.members.some(m=>m.network===network))continue;
          added.push(closest(anchor,free.filter(e=>e.network===network)));
        }
        if(added.length)suggestions.push({basis:weakest(anchor,added),groupId:group.id,members:added});
        free=free.filter(e=>!added.includes(e));
      }
      if(free.length)reposts.push({groupId:groupIds.length===1?groupIds[0]:undefined,members:free});
      continue;
    }
    while(free.length){
      const anchor=free[0],members=[anchor];
      for(const network of new Set(free.map(e=>e.network))){
        if(network!==anchor.network)members.push(closest(anchor,free.filter(e=>e.network===network)));
      }
      // Networks that do not say whether there is a video (X, LinkedIn) only join one that does.
      if(members.length<2||!members.some(m=>m.kind==='video')){if(cluster.length>1)reposts.push({members:free});break}
      suggestions.push({basis:weakest(anchor,members.slice(1)),members});
      free=free.filter(e=>!members.includes(e));
    }
  }
  suggestions.sort((a,b)=>strength.indexOf(a.basis)-strength.indexOf(b.basis)||time(b.members[0])-time(a.members[0]));
  return {suggestions,reposts};
}
