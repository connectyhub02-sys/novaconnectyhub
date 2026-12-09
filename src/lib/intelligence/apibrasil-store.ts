import 'server-only';
import {createServiceClient} from '@/lib/supabase/service';
import snapshot from './apibrasil-snapshot.json';
import {APIBRASIL_CATALOG_URL,parseApiBrasilCatalog,type ApiBrasilSnapshot} from './apibrasil-portfolio';
export async function getApiBrasilPortfolio(){
 const {data,error}=await createServiceClient().from('intelligence_supplier_catalogs').select('snapshot').eq('provider_id','apibrasil').maybeSingle();
 if(error)throw Error('APIBRASIL_CATALOG_UNAVAILABLE');
 return (data?.snapshot??snapshot) as ApiBrasilSnapshot;
}
export async function refreshApiBrasilPortfolio(actor:string){
 const response=await fetch(APIBRASIL_CATALOG_URL,{headers:{Accept:'text/markdown','Accept-Language':'pt-BR'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok||!response.body)throw Error('APIBRASIL_CATALOG_UNAVAILABLE');
 const reader=response.body.getReader();let size=0;const chunks:Uint8Array[]=[];
 for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>2_000_000){await reader.cancel();throw Error('APIBRASIL_CATALOG_LIMIT');}chunks.push(part.value);}
 const products=parseApiBrasilCatalog(Buffer.concat(chunks).toString('utf8'));
 const value:ApiBrasilSnapshot={source:APIBRASIL_CATALOG_URL,observedAt:new Date().toISOString(),products};
 const {error}=await createServiceClient().rpc('admin_sync_apibrasil_catalog',{p_actor:actor,p_snapshot:value});if(error)throw Error('APIBRASIL_CATALOG_UNAVAILABLE');
 return value;
}
