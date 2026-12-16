import {voiceJson, VoiceError} from './contract';

// Stateless Streamable HTTP. Auth and charging are handled by the same project routes as REST.
type Args = Record<string, unknown>;
type Dispatch = (path:string[], request:Request) => Promise<Response>;
const object = (properties:Args={},required:string[]=[]) => ({type:'object',properties,required,additionalProperties:false});
const str = {type:'string',minLength:1};
const bound = {type:'number',minimum:0,maximum:1};
const spend = {idempotency_key:{...str,maxLength:128,pattern:'^[!-~]+$'},max_credits:{type:'number',minimum:0}};
const speech = {
  text:{...str,maxLength:4800},voice_id:str,model_id:str,language_code:str,output_format:str,
  voice_settings:object({stability:bound,similarity_boost:bound,speed:{type:'number'},style:bound,use_speaker_boost:{type:'boolean'}}),
  performance:object({style:str,intensity:str,preview:{type:'boolean'},delivery:{enum:['adaptive','calm','direct','upbeat','manual']}},['style','intensity','preview']),
};
const design = {operation:{enum:['voice_design','voice_design_save']},description:str,sample_text:str,preview_id:str,name:str};
const tools = [
  ['voice_models','Consultar modelos e tarifas do projeto.',object()],
  ['voice_list','Listar vozes disponíveis neste projeto.',object()],
  ['voice_quote','Estimar créditos sem gerar áudio.',object(speech,['text','voice_id'])],
  ['voice_generate','Gerar áudio pago após confirmar a cotação. Repetir com a mesma chave.',object({...speech,...spend},['text','voice_id','max_credits','idempotency_key'])],
  ['voice_receipt','Consultar o recibo e o caminho autenticado do áudio.',object({id:str},['id'])],
  ['voice_design_quote','Cotar o desenho ou salvamento de voz.',object(design,['operation','description'])],
  ['voice_design','Desenhar com sample_text ou salvar com name e preview_id. Usa créditos.',object({...design,...spend},['operation','description','idempotency_key','max_credits'])],
  ['voice_operation','Consultar progresso e prévias do desenho de voz.',object({id:str},['id'])],
] as const;
const listed = tools.map(([name,description,inputSchema]) => ({
  name,description,inputSchema,annotations:{readOnlyHint:!['voice_generate','voice_design'].includes(name),destructiveHint:false,idempotentHint:true},
}));
const record = (x:unknown):x is Args => !!x && typeof x==='object' && !Array.isArray(x);

export async function voiceMcp(raw:unknown,dispatch:Dispatch) {
  const message = record(raw)?raw:{};
  const id = typeof message.id==='string'||typeof message.id==='number'?message.id:null;
  const fail = (code:number, detail:string) => voiceJson({jsonrpc:'2.0',id,error:{code,message:detail}});
  const ok = (result:unknown) => voiceJson({jsonrpc:'2.0',id,result});
  if (message.jsonrpc!=='2.0'||typeof message.method!=='string') return fail(-32600,'JSON-RPC 2.0 inválido.');
  if (id===null) return message.method.startsWith('notifications/') ? new Response(null,{status:202}) : fail(-32600,'ID obrigatório.');
  const params = record(message.params)?message.params:{};
  if(message.method==='initialize'){
    const versions=['2025-11-25','2025-06-18','2025-03-26'];
    const requested=String(params.protocolVersion);
    return ok({protocolVersion:versions.includes(requested)?requested:versions[0],capabilities:{tools:{}},serverInfo:{name:'connectyhub-voice',version:'1.0.0'}});
  }
  if(message.method==='ping')return ok({});
  if(message.method==='tools/list')return ok({tools:listed});
  if(message.method!=='tools/call')return fail(-32601,'Método desconhecido.');
  const tool=listed.find(t=>t.name===params.name);
  const args = params.arguments ?? {};
  if(!tool||!record(args)||Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k))
     ||tool.inputSchema.required.some(k=>!Object.hasOwn(args,k)))return fail(-32602,'Ferramenta ou argumentos inválidos.');
  const {idempotency_key:key,max_credits:limit,...input}=args;
  const headers = new Headers({'Content-Type':'application/json'});
  if(!tool.annotations.readOnlyHint){
    if(typeof key!=='string'||!/^[!-~]{1,128}$/.test(key)||typeof limit!=='number'||!Number.isFinite(limit)||limit<0)return fail(-32602,'Informe chave e teto de créditos válidos.');
    headers.set('Idempotency-Key',key);
    headers.set('X-Max-Credits',String(limit));
  }
  let path:string[];
  let post=false;
  switch(tool.name){
    case 'voice_models': path=['models'];break;
    case 'voice_list': path=['voices'];break;
    case 'voice_operation':
    case 'voice_receipt':
      if(typeof args.id!=='string'||!/^[a-f0-9-]{36}$/i.test(args.id))return fail(-32602,'ID inválido.');
      path=[tool.name==='voice_operation'?'operations':'generations',args.id];break;
    case 'voice_design_quote':
    case 'voice_design':
      if(!['voice_design','voice_design_save'].includes(String(input.operation))||typeof input.operation!=='string')return fail(-32602,'Operação de voz inválida.');
      path=['operations'];post=true;break;
    default:path=['generations'];post=true;
  }
  if(tool.name.endsWith('_quote'))path.push('quote');
  const request = new Request('https://connectyhub.invalid/api/v1/voice/'+path.join('/'),{method:post?'POST':'GET',headers,body:post?JSON.stringify(input):undefined});
  try{
    const response=await dispatch(path,request);
    return ok({isError:!response.ok,content:[{type:'text',text:await response.text()}]});
  }catch(error){
    const detail=error instanceof VoiceError?{code:error.code,message:error.message,request_id:error.requestId}:{code:'service_unavailable',message:'Verifique o recibo antes de tentar novamente.'};
    return ok({isError:true,content:[{type:'text',text:JSON.stringify({error:detail})}]});
  }
}
