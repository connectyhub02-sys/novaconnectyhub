import "server-only";
import { serviceList, serviceRequest, GoogleServiceError } from "./services-http";

export const businessScope = "https://www.googleapis.com/auth/business.manage";
export function businessAvailable(platform: boolean) {
  return platform || process.env.GOOGLE_BUSINESS_PROFILE_OAUTH_VERIFIED === "true";
}
export type BusinessAccount = { name: string; accountName: string };
export type BusinessLocation = { name: string; title: string; storefrontAddress?: { locality?: string; administrativeArea?: string }; metadata?: { mapsUri?: string; canOperateLocalPost?: boolean } };
export type BusinessReview = { reviewId: string; reviewer?: { displayName?: string }; starRating?: string; comment?: string; reviewReply?: { comment?: string } };
export type LocalPost = { name: string; summary?: string; state?: string; createTime?: string };
const legacy = "https://mybusiness.googleapis.com/v4/";
const deny = (message: string): never => { throw new GoogleServiceError(message, 403, "PROFILE_ACCESS"); };
export async function businessAccounts(token: string) {
  const accounts = await serviceList<BusinessAccount>(token, "https://mybusinessaccountmanagement.googleapis.com/v1/accounts?pageSize=20", "accounts");
  return accounts.filter(a => /^accounts\/[0-9]+$/.test(a.name)).map(({name,accountName})=>({name,accountName}));
}
export async function businessLocations(token: string, account: string) {
  if (!/^accounts\/[0-9]+$/.test(account) || !(await businessAccounts(token)).some(a => a.name === account)) return deny("Selecione uma conta autorizada desta empresa.");
  const url = "https://mybusinessbusinessinformation.googleapis.com/v1/" + account + "/locations?pageSize=100&readMask=name,title,storefrontAddress,metadata";
  const rows = await serviceList<BusinessLocation>(token, url, "locations");
  return rows.filter(r=>/^locations\/[0-9]+$/.test(r.name)).map(({name,title,storefrontAddress,metadata})=>({
    name,title,storefrontAddress:{locality:storefrontAddress?.locality,administrativeArea:storefrontAddress?.administrativeArea},
    metadata:{canOperateLocalPost:metadata?.canOperateLocalPost, mapsUri:metadata?.mapsUri?.startsWith("https://") ? metadata.mapsUri : undefined}
  }));
}
async function resolveLocation(token: string, account: string, location: string) {
  if (!/^locations\/[0-9]+$/.test(location)) return deny("Local inválido.");
  const site = (await businessLocations(token,account)).find(s=>s.name===location);
  if (!site) return deny("Esse local não pertence à conta selecionada.");
  return {site, path: legacy + account + "/" + location};
}
const indicators = ["WEBSITE_CLICKS","CALL_CLICKS","BUSINESS_DIRECTION_REQUESTS","BUSINESS_IMPRESSIONS_DESKTOP_MAPS","BUSINESS_IMPRESSIONS_MOBILE_MAPS","BUSINESS_IMPRESSIONS_DESKTOP_SEARCH","BUSINESS_IMPRESSIONS_MOBILE_SEARCH"] as const;
async function dailyMetric(token:string,location:string,metric:string,now:number) {
  const url = new URL("https://businessprofileperformance.googleapis.com/v1/"+location+":getDailyMetricsTimeSeries");
  url.searchParams.set("dailyMetric",metric);
  for (const [key,days] of [["start_date",28],["end_date",1]] as const) {
    const [year,month,day]=new Date(now-days*86400000).toISOString().slice(0,10).split("-");
    for(const [part,value] of Object.entries({year,month,day})) url.searchParams.set("dailyRange."+key+"."+part,String(Number(value)));
  }
  const data=await serviceRequest<{timeSeries?:{datedValues?:{date?:{year:number;month:number;day:number};value?:string}[]}}>(token,url.href);
  const days=data.timeSeries?.datedValues?.filter(d=>d.date)??[];
  return {metric,days:days.length,total:days.length?days.reduce((n,d)=>n+Number(d.value??0),0):null};
}
export async function businessReport(token:string,account:string,location:string) {
  const {site,path}=await resolveLocation(token,account,location);
  const now=Date.now();
  const [reviews,posts,metrics]=await Promise.all([
    serviceRequest<{reviews?:BusinessReview[];averageRating?:number;totalReviewCount?:number}>(token,path+"/reviews?pageSize=20&orderBy=updateTime%20desc").catch(()=>null),
    serviceRequest<{localPosts?:LocalPost[]}>(token,path+"/localPosts?pageSize=20").catch(()=>null),
    Promise.all(indicators.map(metric=>dailyMetric(token,location,metric,now).catch(()=>({metric,days:0,total:null}))))
  ]);
  return {site,metrics,posts:posts?.localPosts?.map(({name,summary,state,createTime})=>({name,summary,state,createTime}))??(posts?[]:null),
    reviews:reviews ? {average:reviews.averageRating,count:reviews.totalReviewCount,items:(reviews.reviews??[]).map(({reviewId,reviewer,comment,starRating,reviewReply})=>({reviewId,author:reviewer?.displayName,comment,starRating,reply:reviewReply?.comment}))} : null};
}
export type BusinessReport = Awaited<ReturnType<typeof businessReport>>;
export async function businessWrite(token:string,input:Record<string,unknown>) {
  const {action,account,location,reviewId,confirm}=input;
  const message=typeof input.message==="string"?input.message.trim():"";
  if(confirm!==true || typeof account!=="string"|| typeof location!=="string" || !message || (action!=="reply"&&action!=="post") || message.length>(action==="reply"?4096:1500))
    throw new GoogleServiceError("Revise o texto, o destino e a confirmação.",400,"INVALID_INPUT");
  const {site,path}=await resolveLocation(token,account,location);
  if(action==="post"){
    if(site.metadata.canOperateLocalPost===false) return deny("O Google não permite publicar nesse local.");
    const created=await serviceRequest<LocalPost>(token,path+"/localPosts","POST",{languageCode:"pt-BR",summary:message,topicType:"STANDARD"});
    return {state:created.state??"RECEIVED"};
  }
  if(typeof reviewId!=="string"||!/^[\w-]{1,512}$/.test(reviewId)) return deny("Avaliação inválida.");
  const target=path+"/reviews/"+reviewId;
  const review=await serviceRequest<BusinessReview>(token,target);
  if(review.reviewId!==reviewId || (review.reviewReply?.comment??"")!==input.previousReply) return deny("A avaliação mudou. Atualize antes de responder.");
  await serviceRequest(token,target+"/reply","PUT",{comment:message});
  return {state:"REPLIED"};
}
