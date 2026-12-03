export type VideoKind = 'edit' | 'clone';
export type VideoMode = 'one_time' | 'recurring';
export const videoPartBytes=8*1024*1024;
export function videoRange(header:string|null,size:number){
 if(!header)return {start:0,end:size-1,partial:false};
 const m=/^bytes=(\d*)-(\d*)$/.exec(header);if(!m||(!m[1]&&!m[2]))throw Error('Intervalo inválido.');
 const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));
 const end=m[1]?(m[2]?Math.min(Number(m[2]),size-1):size-1):size-1;
 if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)throw Error('Intervalo inválido.');
 return {start,end,partial:true};
}
export const videoStates: Record<string,string> = {draft:'Rascunho',submitted:'Enviado à equipe',in_production:'Em produção',review:'Prévia para revisão',changes_requested:'Ajustes solicitados',delivered:'Seu vídeo está pronto'};
export const videoAssetRoles: Record<string,string> = {source:'Material bruto',reference:'Referência',preview:'Prévia editada',final:'Vídeo final'};
export function videoSelection(input: Record<string,unknown>) {
 const edit=Number(input.edit??1),clone=Number(input.clone??0),mode=input.mode??'one_time';
 if(!Number.isInteger(edit)||!Number.isInteger(clone)||edit<0||clone<0||edit+clone<1||edit+clone>100||!['one_time','recurring'].includes(String(mode)))throw Error('Escolha de 1 a 100 vídeos e uma modalidade válida.');
 return {edit,clone,mode:mode as VideoMode};
}
export function videoTotal(edit:number,clone:number,editPrice:number,clonePrice:number,mode:VideoMode,cycle=1,progressive=true){
 const base=Math.round((edit*editPrice+clone*clonePrice)*100);
 const discount=mode==='recurring'&&progressive?Math.min(Math.max(cycle,1)*5,15):mode==='one_time'?(edit+clone>=8?8:edit+clone>=4?5:0):0;
 return {base:base/100,discount,total:Math.round(base*(100-discount)/100)/100};
}
export function videoBalance(purchase:{edit_quantity:number;clone_quantity:number;used_edit?:number;used_clone?:number},jobs:{kind:string;state:string}[]){
 return {edit:Math.max(0,purchase.edit_quantity-(purchase.used_edit??jobs.filter(j=>j.kind==='edit'&&j.state!=='draft').length)),clone:Math.max(0,purchase.clone_quantity-(purchase.used_clone??jobs.filter(j=>j.kind==='clone'&&j.state!=='draft').length))};
}
export function videoTransition(current:string,next:string,admin:boolean){
 if(admin)return ['submitted','in_production','review','changes_requested','delivered'].includes(current)&&['in_production','review','delivered'].includes(next);
 return current==='review'&&['changes_requested','delivered'].includes(next);
}
export function videoFile(name:string,type:string,size:number,role:string,admin:boolean){
 if(!Number.isSafeInteger(size)||size<1||size>2*1024**3)throw Error('Cada arquivo deve ter até 2 GB.');
 if(!Object.hasOwn(videoAssetRoles,role)||(!admin&&!['source','reference'].includes(role)))throw Error('Tipo de material não permitido.');
 const extension=name.toLowerCase().split('.').pop();
 const accepted:Record<string,string[]>={mp4:['video/mp4'],mov:['video/quicktime'],m4v:['video/x-m4v','video/mp4'],webm:['video/webm'],jpg:['image/jpeg'],jpeg:['image/jpeg'],png:['image/png'],webp:['image/webp'],pdf:['application/pdf'],mp3:['audio/mpeg'],wav:['audio/wav','audio/x-wav']};
 if(!extension||!accepted[extension]?.includes(type))throw Error('Envie MP4, MOV, WebM, imagem, PDF, MP3 ou WAV.');
 if(['preview','final'].includes(role)&&type!=='video/mp4')throw Error('Entregue a prévia e o vídeo final em MP4.');
 return {name:name.replace(/[\x00-\x1f]/g,'').slice(0,180),type,size,role};
}
