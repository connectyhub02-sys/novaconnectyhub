import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {socialToken} from './publishers';
import {extendedJson,linkedinHeaders,type ExtendedProvider} from './extended-providers';
import {emptyInsightValues,finiteMetric,validSocialId,type SocialInsight,type SocialRemotePost} from './insights-model';
import {missingSocialInsightScopes} from './policy';
import {safeSocialUrl,type InboxMedia} from '@/lib/meta/inbox-model';
const rows=(v:unknown):Record<string,unknown>[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const object=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'?v as Record<string,unknown>:{};
const text=(v:unknown)=>typeof v==='string'?v:'';
function permalink(provider:ExtendedProvider,id:string,value?:unknown){
  if(provider==='x')return `https://x.com/i/status/${encodeURIComponent(id)}`;
  if(provider==='linkedin')return `https://www.linkedin.com/feed/update/${encodeURIComponent(id)}/`;
  const s=text(value);return /^https:\/\/(www\.)?threads\.(net|com)\//.test(s)?s:null;
}
const https=(v:unknown)=>text(v).startsWith('https://')?text(v):null;
const threadsMedia='media_type,media_url,thumbnail_url';
/** Every item of a Threads post, in order: a carousel keeps its files in the children. */
function threadsItems(p:Record<string,unknown>):InboxMedia[]{
  const children=rows(object(p.children).data);
  return (children.length?children:[p]).filter(m=>['IMAGE','VIDEO'].includes(text(m.media_type))||https(m.media_url)||https(m.thumbnail_url))
    .map(m=>({type:m.media_type==='IMAGE'?'image':'video',url:https(m.media_url),thumbnail:https(m.thumbnail_url)}));
}
/** The files of one own Threads post, only from the addresses of Meta. */
export async function readThreadsPost(client:SupabaseClient,org:string,id:string):Promise<{media:InboxMedia[];caption:string;timestamp:string}>{
  if(!validSocialId('threads',id))throw Error('Publicação inválida.');
  const auth=await socialToken(client,org,'threads');
  const post=await extendedJson(`https://graph.threads.com/v1.0/${encodeURIComponent(id)}?fields=id,owner,text,timestamp,${threadsMedia},children{id,${threadsMedia}}`,{headers:{Authorization:`Bearer ${auth.token}`}});
  if(String(object(post.owner).id||post.owner)!==auth.accountId)throw Error('Post de outra conta.');
  return {caption:text(post.text),timestamp:text(post.timestamp),media:threadsItems(post).map(m=>({...m,url:safeSocialUrl(m.url,true)}))};
}
const officialFile=(value:unknown,hosts:readonly string[])=>{try{const url=new URL(text(value));return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&hosts.some(h=>url.hostname===h||url.hostname.endsWith(`.${h}`))?url.href:null}catch{return null}};
/** One own X or LinkedIn post, with its files only from the addresses of the network. */
export async function readExtendedPost(client:SupabaseClient,org:string,provider:'x'|'linkedin',id:string):Promise<{media:InboxMedia[];caption:string;timestamp:string}>{
  if(!validSocialId(provider,id))throw Error('Publicação inválida.');
  const auth=await socialToken(client,org,provider),headers={Authorization:`Bearer ${auth.token}`,...(provider==='linkedin'?linkedinHeaders():{})};
  if(provider==='x'){
    const url=new URL(`https://api.x.com/2/tweets/${encodeURIComponent(id)}`);
    url.search=new URLSearchParams({'tweet.fields':'created_at,author_id,attachments',expansions:'attachments.media_keys','media.fields':'url,preview_image_url,type,variants'}).toString();
    const result=await extendedJson(url,{headers}),post=object(result.data);
    if(post.author_id!==auth.accountId)throw Error('Post de outra conta.');
    const files=new Map(rows(object(result.includes).media).map(m=>[text(m.media_key),m]));
    return {caption:text(post.text),timestamp:text(post.created_at),media:xItems(post,files).map(m=>({...m,url:officialFile(m.url,['twimg.com'])}))};
  }
  const post=object(await extendedJson(`https://api.linkedin.com/rest/posts/${encodeURIComponent(id)}`,{headers}));
  if(post.author!==auth.accountId)throw Error('Post de outra Página.');
  const files=await linkedinFiles([post],headers);
  return {caption:text(post.commentary),timestamp:typeof post.publishedAt==='number'?new Date(post.publishedAt).toISOString():'',
    media:linkedinIds(post).map(file=>({type:file.startsWith('urn:li:video:')?'video':'image',url:officialFile(files.get(file),['licdn.com','linkedin.com']),thumbnail:null}))};
}
/** X sends the files apart from the posts, linked by key. */
function xItems(p:Record<string,unknown>,files:Map<string,Record<string,unknown>>):InboxMedia[]{
  const keys=object(p.attachments).media_keys;
  return (Array.isArray(keys)?keys:[]).map(k=>files.get(String(k))).filter(m=>!!m).map(m=>{
    const mp4=rows(m.variants).filter(v=>v.content_type==='video/mp4'&&https(v.url)).sort((a,b)=>Number(b.bit_rate??0)-Number(a.bit_rate??0))[0];
    return m.type==='photo'?{type:'image',url:https(m.url),thumbnail:null}:{type:'video',url:https(mp4?.url),thumbnail:https(m.preview_image_url)};
  });
}
const linkedinIds=(p:Record<string,unknown>)=>{
  const content=object(p.content),many=rows(object(content.multiImage).images).map(i=>text(i.id));
  return (many.length?many:[text(object(content.media).id)]).filter(id=>/^urn:li:(image|video|document):[A-Za-z0-9_-]+$/.test(id));
};
/** LinkedIn only names the files; their addresses come in a second reading. Without it the items still count. */
async function linkedinFiles(items:Record<string,unknown>[],headers:Record<string,string>){
  const files=new Map<string,string>(),ids=[...new Set(items.flatMap(linkedinIds))];
  await Promise.all((['image','video'] as const).map(async kind=>{
    const own=ids.filter(id=>id.startsWith(`urn:li:${kind}:`)).slice(0,100);
    if(!own.length)return;
    try{
      const data=await extendedJson(`https://api.linkedin.com/rest/${kind}s?ids=List(${own.map(encodeURIComponent).join(',')})`,{headers});
      for(const [id,file] of Object.entries(object(data.results))){const url=https(object(file).downloadUrl);if(url)files.set(id,url);}
    }catch{/* the post is still listed, without its picture */}
  }));
  return files;
}
export async function extendedContent(client:SupabaseClient,org:string,provider:ExtendedProvider,after='',large=false,since='') {
  // The full history (large) is only for matching texts: it does not ask for the files of X and LinkedIn.
  const size=large?100:25;
  const auth=await socialToken(client,org,provider),headers={Authorization:`Bearer ${auth.token}`,...(provider==='linkedin'?linkedinHeaders():{})};
  if(after&&!/^[A-Za-z0-9_=-]{1,1500}$/.test(after))throw Error('Paginação inválida.');
  let result,items:Record<string,unknown>[],next:string|null=null,media=(p:Record<string,unknown>):InboxMedia[]=>threadsItems(p);
  if(provider==='threads'){
    const url=new URL(`https://graph.threads.com/v1.0/${encodeURIComponent(auth.accountId)}/threads`);
    url.search=new URLSearchParams({fields:`id,text,timestamp,permalink,${threadsMedia},children{id,${threadsMedia}}`,limit:String(size),...(after?{after}:{})}).toString();
    result=await extendedJson(url,{headers});items=rows(result.data);next=result.paging?.next?text(result.paging?.cursors?.after)||null:null;
  }else if(provider==='x'){
    const url=new URL(`https://api.x.com/2/users/${encodeURIComponent(auth.accountId)}/tweets`);
    url.search=new URLSearchParams({'tweet.fields':'created_at,public_metrics,author_id,attachments',...(large?{}:{expansions:'attachments.media_keys','media.fields':'url,preview_image_url,type,variants'}),max_results:String(size),...(after?{pagination_token:after}:{}),...(/^\d{1,20}$/.test(since)?{since_id:since}:{})}).toString();
    result=await extendedJson(url,{headers});items=rows(result.data).filter(p=>p.author_id===auth.accountId);next=text(result.meta?.next_token)||null;
    const files=new Map(rows(object(result.includes).media).map(m=>[text(m.media_key),m]));media=p=>xItems(p,files);
  }else{
    if(after&&!/^\d+$/.test(after))throw Error('Paginação inválida.');
    const url=new URL('https://api.linkedin.com/rest/posts');
    url.search=new URLSearchParams({q:'author',author:auth.accountId,count:String(size),start:after||'0',sortBy:'LAST_MODIFIED'}).toString();
    result=await extendedJson(url,{headers});items=rows(result.elements).filter(p=>p.author===auth.accountId);next=rows(result.elements).length===size?String(Number(after||0)+size):null;
    const files=large?new Map<string,string>():await linkedinFiles(items,headers);
    media=p=>linkedinIds(p).map(id=>({type:id.startsWith('urn:li:video:')?'video':'image',url:files.get(id)??null,thumbnail:null}));
  }
  const posts:SocialRemotePost[]=items.filter(p=>validSocialId(provider,text(p.id))).map(p=>{
    const id=text(p.id),caption=text(p.text)||text(p.commentary);
    const date=provider==='linkedin'&&typeof p.publishedAt==='number'?new Date(p.publishedAt).toISOString():text(p.timestamp)||text(p.created_at);
    return {network:provider,accountId:auth.accountId,id,title:caption.slice(0,100),caption,timestamp:date,permalink:permalink(provider,id,p.permalink),media:media(p),commentsCount:finiteMetric(object(p.public_metrics).reply_count)};
  });
  return {posts,after:next};
}
export async function extendedInsights(client:SupabaseClient,org:string,provider:ExtendedProvider,ids:string[]) {
  const auth=await socialToken(client,org,provider),headers={Authorization:`Bearer ${auth.token}`,...(provider==='linkedin'?linkedinHeaders():{})};
  const result:Record<string,SocialInsight>={};
  const missing=missingSocialInsightScopes(provider,auth.scopes);
  for(const id of [...new Set(ids)].filter(id=>validSocialId(provider,id)).slice(0,25)){
    const v:SocialInsight={network:provider,id,accountId:auth.accountId,fetchedAt:new Date().toISOString(),values:emptyInsightValues(),period:'lifetime',missingPermissions:missing};
    result[id]=v;
    try{
      if(provider==='threads'){
        const own=await extendedJson(`https://graph.threads.com/v1.0/${encodeURIComponent(id)}?fields=id,owner`,{headers});
        if(String(object(own.owner).id||own.owner)!==auth.accountId)throw Error('Post de outra conta.');
        if(missing.length)throw Error('Permissão de métricas pendente.');
        const stats=await extendedJson(`https://graph.threads.com/v1.0/${encodeURIComponent(id)}/insights?metric=views,likes,replies,reposts,quotes,shares`,{headers});
        const map:Record<string,number|null>={};for(const item of rows(stats.data))map[text(item.name)]=finiteMetric(object(rows(item.values)[0]).value);
        Object.assign(v.values,{views:map.views??null,likes:map.likes??null,comments:map.replies??null,shares:map.shares??null});
      }else if(provider==='x'){
        const post=await extendedJson(`https://api.x.com/2/tweets/${encodeURIComponent(id)}?tweet.fields=author_id,public_metrics`,{headers});
        if(post.data?.author_id!==auth.accountId)throw Error('Post de outra conta.');
        const m=object(post.data.public_metrics);Object.assign(v.values,{views:finiteMetric(m.impression_count),likes:finiteMetric(m.like_count),comments:finiteMetric(m.reply_count),shares:finiteMetric(m.retweet_count),saved:finiteMetric(m.bookmark_count)});
      }else{
        const post=await extendedJson(`https://api.linkedin.com/rest/posts/${encodeURIComponent(id)}`,{headers});
        if(post.author!==auth.accountId)throw Error('Post de outra Página.');
        const url=new URL('https://api.linkedin.com/rest/organizationalEntityShareStatistics');
        // Rest.li 2.0 parses List(...) before decoding its values. URLSearchParams
        // encodes the parentheses and makes LinkedIn reject the list as a string.
        const collection=id.startsWith('urn:li:ugcPost:')?'ugcPosts':'shares';
        url.search=`q=organizationalEntity&organizationalEntity=${encodeURIComponent(auth.accountId)}&${collection}=List(${encodeURIComponent(id)})`;
        const data=await extendedJson(url,{headers}),entries=rows(data.elements);
        if(!entries.length)v.unavailableReason='O LinkedIn ainda não retornou estatísticas para esta publicação.';
        const m=object(entries[0]?.totalShareStatistics);
        Object.assign(v.values,{views:finiteMetric(m.impressionCount),reach:finiteMetric(m.uniqueImpressionsCount),likes:finiteMetric(m.likeCount),comments:finiteMetric(m.commentCount),shares:finiteMetric(m.shareCount)});
      }
      if(v.values.likes!==null&&v.values.comments!==null)v.values.commonInteractions=v.values.likes+v.values.comments;
    }catch{v.unavailableReason='A rede não disponibilizou estes dados para a conta e as permissões atuais.';}
  }
  return result;
}
