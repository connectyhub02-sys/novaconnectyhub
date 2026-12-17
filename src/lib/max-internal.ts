import {createHash,createPublicKey,verify} from 'node:crypto';
import {panelNavigation} from '@/lib/ui/panel-navigation';

export const deviceId=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
export function signedRequest(request:Request,now:number){
  const id=request.headers.get('x-max-device')??'';
  const stamp=request.headers.get('x-max-stamp')??'';
  const signature=request.headers.get('x-max-proof')??'';
  if(request.method!=='POST'||new URL(request.url).search||request.headers.has('origin')||
    !deviceId.test(id)||!/^\d{13}$/.test(stamp)||Math.abs(now-Number(stamp))>60000||
    !/^[A-Za-z0-9_-]{342}$/.test(signature))return null;
  const operation=request.headers.get('x-max-operation');
  if(operation!==null&&!/^[a-zA-Z0-9_-]{43}$/.test(operation))return null;
  return {id,stamp:Number(stamp),signature,operation};

}
export function matchesProof(proof:NonNullable<ReturnType<typeof signedRequest>>,modulus:string){
  try{
    const key=createPublicKey({key:{kty:'RSA',n:modulus,e:'AQAB'},format:'jwk'});
    const message=[proof.operation?'connectyhub:max:2':'connectyhub:max:1','POST','/api/internal/max/context',proof.id,proof.stamp,...(proof.operation?[proof.operation]:[])].join('\n');
    return verify('RSA-SHA256',Buffer.from(message),key,Buffer.from(proof.signature,'base64url'));
  }catch{return false}
}
export const maxControlActions=['customer_state','block_access','unblock_access','agent_power','confirm_control','control_receipt'];
export const maxPriceActions=['pricing','edit_price','confirm_price','price_receipt'];
export function maxContext(device:string,now:Date,operations=false){
  const panels=Object.entries(panelNavigation).filter(([path])=>/^\/(admin|dashboard)(\/|$)/.test(path))
    .map(([path,{label,group,aliases}])=>({path,label,group,aliases,mode:path.startsWith('/admin')?'admin':'client'}));
  return {
    schema:1,device,observedAt:now.toISOString(),version:process.env.VERCEL_GIT_COMMIT_SHA??null,
    identity:{company:'ConnectyHub',name:'Max',role:'CTO',scope:'platform.catalog.read'},
    panels,
    controls:operations?maxControlActions.filter(action=>!['confirm_control','control_receipt'].includes(action)):[],
    operations,
    policy:operations?'Empresas, carteiras, financeiro, atividade, auditoria, falhas, agentes, prompts, recursos, divulgação, Analytics, busca orgânica e compliance de produtos. O Max pode suspender e reativar os recursos pagos de um cliente, ligar ou desligar o atendimento de um agente, adicionar créditos e ajustar tarifas, prompts e regras. Toda alteração exige confirmação. As demais operações seguem a sessão e as permissões do painel.':'Catálogo de navegação. A visibilidade depende do plano, das permissões e dos recursos habilitados. Sem acesso aos dados de clientes ou a alterações.'
  };
}

export function parseMaxOperation(body:string,digest:string){
  if(Buffer.byteLength(body)>110000||createHash('sha256').update(body).digest('base64url')!==digest)return null;
  try{
    const input=JSON.parse(body);
    if(!input||typeof input.action!=='string'||![
      'clients','balance','overview','logs',...maxPriceActions,...maxControlActions,'compliance','grant','edit_rule','confirm','receipt','operations',
      'agents','prompt','edit_prompt','marketing','finance','seo','analytics','dashboard','resources'
    ].includes(input.action))return null;
    if(input.organizationId!==undefined&&!/^[0-9a-f-]{36}$/.test(input.organizationId))return null;
    if(input.organizationId&&['dashboard','analytics','seo','pricing','edit_price','confirm_price','price_receipt','compliance','edit_rule','operations'].includes(input.action))return null;
    if(['block_access','unblock_access','customer_state'].includes(input.action)&&!input.organizationId)return null;
    if(input.action==='agent_power'&&(!/^[0-9a-f-]{36}$/.test(input.agentId??'')||typeof input.enabled!=='boolean'))return null;
    if(['confirm_control','control_receipt'].includes(input.action)&&(!/^[0-9a-f-]{36}$/.test(input.receiptId??'')||input.organizationId))return null;
    return input;
  }catch{return null}
}
