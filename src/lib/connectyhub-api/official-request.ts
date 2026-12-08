import "server-only";
import {GatewayHttpError} from "./gateway";
export async function limitedOfficialBody(request:Request,max:number) {
 const reader=request.body?.getReader();
 if(!reader) return new Uint8Array();
 const chunks:Uint8Array[]=[];let size=0;
 try {for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new GatewayHttpError(413,"payload_too_large","Arquivo ou corpo acima do limite.");}chunks.push(value);}} finally {reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}return bytes;
}
