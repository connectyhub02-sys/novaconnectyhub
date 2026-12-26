import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {socialToken} from './publishers';
import {extendedJson,linkedinHeaders,type ExtendedProvider} from './extended-providers';
import {emptyInsightValues,finiteMetric,validSocialId,type SocialInsight,type SocialRemotePost} from './insights-model';
import {missingSocialInsightScopes} from './policy';
const rows=(v:unknown):Record<string,unknown>[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const object=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'?v as Record<string,unknown>:{};
const text=(v:unknown)=>typeof v==='string'?v:'';
function permalink(provider:ExtendedProvider,id:string,value?:unknown){
  if(provider==='x')return `https://x.com/i/status/${encodeURIComponent(id)}`;
  if(provider==='linkedin')return `https://www.linkedin.com/feed/update/${encodeURIComponent(id)}/`;
  const s=text(value);return /^https:\/\/(www\.)?threads\.(net|com)\//.test(s)?s:null;
}
export async function extendedContent(client:SupabaseClient,org:string,provider:ExtendedProvider,after='',large=false) {
  const size=large?100:25;
  const auth=await socialToken(client,org,provider),headers={Authorization:`Bearer ${auth.token}`,...(provider==='linkedin'?linkedinHeaders():{})};
  if(after&&!/^[A-Za-z0-9_=-]{1,1500}$/.test(after))throw Error('Paginação inválida.');
  let result,items:Record<string,unknown>[],next:string|null=null;
  if(provider==='threads'){
    const url=new URL(`https://graph.threads.com/v1.0/${encodeURIComponent(auth.accountId)}/threads`);
    url.search=new URLSearchParams({fields:'id,text,timestamp,permalink,media_type,media_url,thumbnail_url',limit:String(size),...(after?{after}:{})}).toString();
    result=await extendedJson(url,{headers});items=rows(result.data);next=result.paging?.next?text(result.paging?.cursors?.after)||null:null;
  }else if(provider==='x'){
    const url=new URL(`https://api.x.com/2/users/${encodeURIComponent(auth.accountId)}/tweets`);
    url.search=new URLSearchParams({'tweet.fields':'created_at,public_metrics,author_id',max_results:String(size),...(after?{pagination_token:after}:{})}).toString();
    result=await extendedJson(url,{headers});items=rows(result.data).filter(p=>p.author_id===auth.accountId);next=text(result.meta?.next_token)||null;
  }else{
    if(after&&!/^\d+$/.test(after))throw Error('Paginação inválida.');
    const url=new URL('https://api.linkedin.com/rest/posts');
    url.search=new URLSearchParams({q:'author',author:auth.accountId,count:String(size),start:after||'0',sortBy:'LAST_MODIFIED'}).toString();
    result=await extendedJson(url,{headers});items=rows(result.elements).filter(p=>p.author===auth.accountId);next=rows(result.elements).length===size?String(Number(after||0)+size):null;
  }
  const posts:SocialRemotePost[]=items.filter(p=>validSocialId(provider,text(p.id))).map(p=>{
    const id=text(p.id),caption=text(p.text)||text(p.commentary);
    const date=provider==='linkedin'&&typeof p.publishedAt==='number'?new Date(p.publishedAt).toISOString():text(p.timestamp)||text(p.created_at);
    const mediaUrl=text(p.media_url),thumb=text(p.thumbnail_url);
    return {network:provider,accountId:auth.accountId,id,title:caption.slice(0,100),caption,timestamp:date,permalink:permalink(provider,id,p.permalink),media:provider==='threads'?[{type:p.media_type==='IMAGE'?'image':'video',url:mediaUrl.startsWith('https://')?mediaUrl:null,thumbnail:thumb.startsWith('https://')?thumb:null}]:[],commentsCount:finiteMetric(object(p.public_metrics).reply_count)};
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
