export type FacebookVideoProgress={phase:'ready'|'sending'|'processing';id?:string};
/** Page Video connector: verify processing and actual publication before confirming delivery. */
export async function advanceFacebookVideo(input:{pageId:string;title:string;caption:string;url:string;progress:FacebookVideoProgress;save:()=>Promise<void>;graph:(path:string,body:Record<string,string>,method?:'GET'|'POST')=>Promise<Record<string,unknown>>}){
 const {progress:p,graph}=input;
 if(!/^\d+$/.test(input.pageId))throw Error('Página Facebook inválida.');
 if(p.id){
  if(!/^\d+$/.test(p.id))throw Error('Identificador de vídeo inválido.');
  const result=await graph(`/${p.id}`,{fields:'id,from,status,published'},'GET');
  const from=result.from as {id?:string}|undefined,status=result.status as {video_status?:string}|undefined;
  if(result.id!==p.id||from?.id!==input.pageId)throw Error('O vídeo não foi confirmado na Página original.');
  if(status?.video_status==='error')throw Error('O Facebook recusou o processamento. Confira o vídeo na rede.');
  return {done:status?.video_status==='ready'&&result.published===true,id:p.id,url:`https://www.facebook.com/${p.id}`};
 }
 if(p.phase==='sending')throw Error('Resultado do envio Facebook incerto. Confira a Página antes de um novo envio.');
 p.phase='sending';await input.save();
 const result=await graph(`/${input.pageId}/videos`,{file_url:input.url,title:input.title,description:input.caption,published:'true'});
 if(typeof result.id!=='string'||!/^\d+$/.test(result.id))throw Error('O Facebook não confirmou o identificador. Confira a Página.');
 p.id=result.id;p.phase='processing';await input.save();return {done:false,id:p.id,url:null};
}
