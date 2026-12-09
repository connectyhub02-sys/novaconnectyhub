import 'server-only';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {SSEClientTransport} from '@modelcontextprotocol/sdk/client/sse.js';
const ENDPOINT='https://mcp.apibrasil.cloud/mcp';
const ORIGIN=new URL(ENDPOINT).origin;
// Never expose tool names, destinations, tokens or payloads as an agent/customer API.
export type ApiBrasilCall={name:'apibrasil.vehicles.consulta'|'apibrasil.credits.consulta'|'apibrasil.discovery.call';arguments:Record<string,unknown>};
export async function withApiBrasilMcp<T>(operation:(client:Client)=>Promise<T>):Promise<T>{
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),45000);
 const guardedFetch:typeof fetch=async(input,init)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url);
  if(url.origin!==ORIGIN||url.username||url.password)throw Error('INTELLIGENCE_PROVIDER_UNAVAILABLE');
  const response=await fetch(url,{...init,redirect:'error',signal:controller.signal});
  if(!response.body)return response;
  let bytes=0;const stream=response.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({transform(chunk,ctrl){bytes+=chunk.byteLength;if(bytes>2_000_000){controller.abort();ctrl.error(Error('INTELLIGENCE_PROVIDER_RESPONSE_LIMIT'));return;}ctrl.enqueue(chunk);}}));
  return new Response(stream,{status:response.status,statusText:response.statusText,headers:response.headers});
 };
 const client=new Client({name:'connectyhub-intelligence',version:'1.0.0'});
 const transport=new SSEClientTransport(new URL(ENDPOINT),{fetch:guardedFetch,eventSourceInit:{fetch:guardedFetch}});
 try{await client.connect(transport,{timeout:15000});return await operation(client);}
 finally{controller.abort();clearTimeout(timer);await client.close().catch(()=>{});}
}
export async function diagnoseApiBrasilMcp(){
 return withApiBrasilMcp(async client=>{const result=await client.listTools(undefined,{timeout:15000});
  return {connected:true,toolCount:result.tools.length,hasCredits:result.tools.some(t=>t.name==='apibrasil.credits.consulta'),hasDiscovery:result.tools.some(t=>t.name==='apibrasil.discovery.catalog'),checkedAt:new Date().toISOString(),paidCalls:0};
 });
}
export async function callReviewedApiBrasilTool(call:ApiBrasilCall,onDispatch:()=>void){
 return withApiBrasilMcp(async client=>{onDispatch();return client.callTool(call,undefined,{timeout:30000});});
}
