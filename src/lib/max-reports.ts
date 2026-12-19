import "server-only";
import { getAdminDashboardOverview } from "@/lib/admin/dashboard-overview";
import { getPlatformAnalytics, platformGoogleReaderAccount, platformGoogleReadToken } from "@/lib/analytics/platform-analytics";
import { platformGoogleConnection } from "@/lib/analytics/platform-google-connection";
import { searchExplorer } from "@/lib/analytics/search-explorer";
import { metaAdsReadiness } from "@/lib/meta/ads-readiness";
import { createServiceClient } from "@/lib/supabase/service";

export async function maxReport(action:string,query?:string,organizationId?:string){
  if(action==='meta_ads'){
    // Without a company, read the head office account that runs ConnectyHub's own ads.
    const client=createServiceClient();
    const org=organizationId??(await client.from('organizations').select('id').eq('slug','connectyhub-platform-whatsapp')
      .eq('plan_code','internal').eq('status','active').single()).data?.id;
    if(!org)return {error:'Sede da ConnectyHub não encontrada.'};
    return {organizationId:org,...await metaAdsReadiness(client,org)};
  }
  if(action==='dashboard'){
    const {generatedAt,hero,revenue,retention,metrics,clientStatus,infraStats,warnings}=await getAdminDashboardOverview();
    return {generatedAt,hero,revenue,retention,metrics,clientStatus,infraStats,partial:warnings.length>0};
  }
  if(action==='analytics'){
    const {status,generatedAt,users,sessions,views,realtimeUsers,sources,pages}=await getPlatformAnalytics();
    return {status,generatedAt,users,sessions,views,realtimeUsers,sources,pages};
  }
  if(action!=='seo')throw Error('Relatório inválido');
  try{
    const own=await platformGoogleConnection('webmasters.readonly');
    const account=own?null:await platformGoogleReaderAccount();
    const token=own?.token||(account?await platformGoogleReadToken(account,'webmasters.readonly'):null);
    if(!token)return {error:'Search Console da plataforma sem conexão de leitura.'};
    const site=own?.site||'https://www.connectyhub.com.br/';
    const params=new URLSearchParams({report:'query'});
    if(query)params.set('query',query);
    const report=await searchExplorer(token,site,params);
    return {site,...report,rows:report.rows.slice(0,20)};
  }catch{return {error:'Não foi possível ler o Search Console da plataforma.'}}
}
