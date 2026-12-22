import {assertConsultationServiceReady} from './availability';
import {randomUUID} from 'node:crypto';
import {errorResponse,readJson} from '@/lib/intelligence/access';
import {readBatchFile,exportCsv,MAX_BATCH_BYTES} from '@/lib/intelligence/batches';
import {getIntelligenceWalletSummary} from '@/lib/intelligence/wallet';
import {calculateIntelligenceQuote} from '@/lib/intelligence/catalog';
import {getPricedConsultationService} from './commercial';
import {requestFingerprint} from '@/lib/intelligence/gateway';
import {encryptCredentialValue,decryptCredentialValue} from '@/lib/security/credentials-crypto';
import {inngest} from '@/lib/inngest/client';
import {loadR2Config} from '@/lib/storage/r2';
import {r2Request} from '@/lib/storage/r2-multipart';
type BatchAccess={client:ReturnType<typeof import('@/lib/supabase/service').createServiceClient>;organizationId:string;maxCreditsPerDay?:number;keyId?:string};
export async function getBatchExport(r:Request,a:BatchAccess){try{
const id=new URL(r.url).searchParams.get('id');
 const {data:b,error}=await a.client.from('intelligence_batches').select('id,status,row_count,processed,error_code,max_credits,created_at,expires_at').eq('organization_id',a.organizationId).eq('id',id??'').maybeSingle();if(error||!b)throw new Error('INTELLIGENCE_BATCH_NOT_FOUND');
 if(new URL(r.url).searchParams.get('format')==='status')return Response.json(b,{headers:{'Cache-Control':'no-store'}});
 if(Date.parse(b.created_at)+30*86400000<Date.now())throw new Error('INTELLIGENCE_RESULT_EXPIRED');
 const results:Array<{row_index:number;response_cipher:string}>=[];for(let offset=0;offset<5000;offset+=500){const {data:page,error:e}=await a.client.from('intelligence_batch_results').select('row_index,response_cipher').eq('batch_id',b.id).order('row_index').range(offset,offset+499);if(e)throw e;results.push(...(page??[]));if(!page||page.length<500)break;}
 const rows=(results??[]).map(row=>{const result=JSON.parse(decryptCredentialValue(row.response_cipher));return {linha:row.row_index+1,estado:result.status,creditos:result.creditsCharged,resultado:JSON.stringify(result.result)};});
 return new Response('\uFEFF'+exportCsv(rows),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="consultas.csv"','Cache-Control':'no-store'}});
}catch(e){return errorResponse(e);}}
export async function postBatch(r:Request,a:BatchAccess){try{

 if(r.headers.get('content-type')?.startsWith('multipart/form-data')){
  const length=Number(r.headers.get('content-length'));if(!length||length>MAX_BATCH_BYTES+65536)throw new Error('INTELLIGENCE_FILE_TOO_LARGE');
  const form=await r.formData();const file=form.get('file');if(!(file instanceof File))throw new Error('INTELLIGENCE_FILE_REQUIRED');
  const table=await readBatchFile(Buffer.from(await file.arrayBuffer()),file.name);const code=String(form.get('serviceCode')??'');const service=await getPricedConsultationService(code,a.client);if(!service)throw new Error('INTELLIGENCE_SERVICE_NOT_FOUND');
  if(service.code==='local.phone.companies')throw new Error('INTELLIGENCE_PROVIDER_BATCH_DENIED');
  const w=await getIntelligenceWalletSummary(a.organizationId,a.client);const quote=calculateIntelligenceQuote(service,table.totalRows,w.serviceDiscounts[service.code]??0);
  if(form.get('action')!=='create')return Response.json({headers:table.headers,rows:table.rows.slice(0,10),totalRows:table.totalRows,quote});
  const sandbox=form.get('sandbox')==='true';if(!sandbox&&(!w.hasAccess||w.availableCredits<quote.totalCredits))throw new Error('INTELLIGENCE_BALANCE_INSUFFICIENT');
  if(!sandbox){if(!w.allowedServiceCodes.includes(service.code))throw new Error('INTELLIGENCE_SERVICE_NOT_INCLUDED');await assertConsultationServiceReady(service.code,a.client);}
  if(!sandbox&&service.provider!=='local')throw new Error('INTELLIGENCE_PROVIDER_BATCH_DENIED');
  const purpose=String(form.get('purpose')??'');const authorized=form.get('authorized')==='true';if(service.requiresAuthorization&&(!purpose.trim()||!authorized))throw new Error('INTELLIGENCE_AUTHORIZATION_REQUIRED');
  if(Number(form.get('maxCredits'))!==quote.totalCredits)throw new Error('INTELLIGENCE_PRICE_CHANGED');
  const mapping=JSON.parse(String(form.get('mapping')??'{}')) as Record<string,string>;
  for(const f of service.requiredFields.filter(f=>f!=='purpose'))if(!table.headers.includes(mapping[f]))throw new Error('INTELLIGENCE_MAPPING_REQUIRED');
  const key=String(form.get('requestId')??'');if(!/^[a-f0-9-]{36}$/.test(key))throw new Error('INTELLIGENCE_IDEMPOTENCY_REQUIRED');
  const fingerprint=requestFingerprint({rows:table.rows,mapping,code,sandbox,purpose,authorized});
  const {data:existing}=await a.client.from('intelligence_batches').select('id,fingerprint').eq('organization_id',a.organizationId).eq('request_key',key).maybeSingle();if(existing){if(existing.fingerprint!==fingerprint)throw new Error('INTELLIGENCE_IDEMPOTENCY_CONFLICT');return Response.json({id:existing.id});}
  const id=randomUUID();const cipher=encryptCredentialValue(JSON.stringify(table.rows));let objectKey:null|string=null;
  // Persist the private archive key before uploading, so retention can remove even an interrupted upload.
  if(process.env.INTELLIGENCE_PRIVATE_R2_BUCKET)objectKey=`intelligence/${a.organizationId}/${id}/input.enc`;
  const {error}=await a.client.from('intelligence_batches').insert({id,organization_id:a.organizationId,request_key:key,fingerprint,service_code:code,mapping,input_cipher:cipher,object_key:objectKey,row_count:table.totalRows,max_credits:quote.totalCredits,unit_credits:quote.unitCredits,sandbox,purpose,authorized,api_key_id:a.keyId??null});if(error)throw new Error('INTELLIGENCE_BATCH_CREATE_FAILED');
  if(objectKey){const cfg=await loadR2Config(a.client);if(!cfg.ok)throw new Error('INTELLIGENCE_STORAGE_UNAVAILABLE');const response=await r2Request({...cfg.config,bucket:process.env.INTELLIGENCE_PRIVATE_R2_BUCKET!},objectKey,'PUT',{},Buffer.from(cipher),{'content-type':'application/octet-stream','cache-control':'no-store'});if(!response.ok)throw new Error('INTELLIGENCE_STORAGE_UNAVAILABLE');}
  return Response.json({id});
 }
 const b=await readJson(r);const id=String(b.id??'');const {data:batch,error}=await a.client.from('intelligence_batches').select('*').eq('id',id).eq('organization_id',a.organizationId).single();if(error||!batch)throw new Error('INTELLIGENCE_BATCH_NOT_FOUND');
 if(b.action==='cancel'){await a.client.from('intelligence_batches').update({status:'cancelled'}).eq('id',id).in('status',['draft','queued','processing','paused']);return Response.json({ok:true});}
 if(b.action!=='start'||!['draft','paused','queued'].includes(batch.status))throw new Error('INTELLIGENCE_BATCH_STATE');
 let reconciledFailure=false;
 if(batch.error_code==='INTELLIGENCE_REQUEST_PENDING'){const {data:last}=await a.client.from('intelligence_requests').select('status,error_code').eq('organization_id',a.organizationId).eq('idempotency_key',`batch:batch:${id}:${batch.processed}:${batch.attempt}`).maybeSingle();if(!last||['processing','uncertain'].includes(last.status))throw new Error('INTELLIGENCE_RECONCILIATION_REQUIRED');reconciledFailure=last.status==='failed'&&last.error_code==='INTELLIGENCE_NOT_EXECUTED_CONFIRMED';}
 if(!batch.input_cipher||Date.parse(batch.expires_at)<Date.now())throw new Error('INTELLIGENCE_FILE_EXPIRED');
 // Reuse the same row key after an infrastructure failure. A fresh attempt is safe only for a known failed execution, which released its reservation.
 const safeNewAttempt=['INTELLIGENCE_SERVICE_NOT_INCLUDED','INTELLIGENCE_BALANCE_INSUFFICIENT','INTELLIGENCE_DAILY_LIMIT','INTELLIGENCE_PRICE_CHANGED','INTELLIGENCE_PROVIDER_DISABLED','INTELLIGENCE_PROVIDER_CREDENTIALS_REQUIRED','INTELLIGENCE_SUPPLIER_BUDGET','INTELLIGENCE_EXTERNAL_DISABLED','INTELLIGENCE_SUPPLIER_RATE_LIMIT','INTELLIGENCE_SUPPLIER_CIRCUIT_OPEN'];
 const attempt=batch.status==='paused'&&(reconciledFailure||safeNewAttempt.includes(batch.error_code))?Number(batch.attempt)+1:Number(batch.attempt);
 const {data:updated,error:stateError}=await a.client.from('intelligence_batches').update({status:'queued',attempt,error_code:null}).eq('id',id).eq('status',batch.status).eq('attempt',batch.attempt).select('id').maybeSingle();if(stateError||!updated)throw new Error('INTELLIGENCE_BATCH_ALREADY_ACTIVE');
 await inngest.send({name:'connectyhub/intelligence.batch',id:`intelligence-${id}-${attempt}-${batch.processed}-${batch.status==='paused'?randomUUID():'start'}`,data:{batchId:id,attempt}});
 return Response.json({ok:true});
}catch(e){return errorResponse(e);}}
