import {createHash,createPublicKey,verify} from 'node:crypto';
import {panelNavigation} from '@/lib/ui/panel-navigation';
import {engines} from '@/lib/ai-presence/model';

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
export const maxActions: Record<string,string> = {
  office:'Tower · consultar a equipe e o andamento da sede',office_prepare:'Tower · preparar tarefas da sede para revisão',
  project_read:'Projeto local · mapa e leitura de código',project_audit:'Projeto local · revisão diária e relatório',
  clients:'Clientes e empresas', balance:'Carteiras, saldo e consumo', customer_state:'Situação do cliente e agentes',
  overview:'Resumo do dia', dashboard:'Indicadores administrativos', finance:'Financeiro',
  capacity:'VPS · processador, memória e disco',social_overview:'Redes · vídeos, destinos e entregas da ConnectyHub',
  social_group:'Redes · criar e ampliar agrupamentos',
  social_metrics:'Redes · vídeos, agrupamentos e métricas',social_draft:'Redes · criar, editar e copiar rascunhos',
  social_publish:'Redes · enviar rascunho da ConnectyHub revisado',
  plans:'Planos, preços e limites', pricing:'Custos e tarifas', logs:'Falhas e auditoria',
  agents:'Listar agentes',prompt:'Ler prompts',compliance:'Regras de compliance',operations:'Recibos deste dispositivo',
  marketing:'Divulgação',analytics:'Analytics',seo:'Busca orgânica',ai_presence:'Presença nas IAs · resultado e melhorias',ai_presence_save:'Presença nas IAs · guardar respostas das perguntas',meta_ads:'Meta Ads · prontidão, campanhas e resultados',
  voice_sdr:'SDR interno · preparar público e consultar ligações sem discar',agents_watch:'Agentes dos clientes · funcionamento e falhas',meta_campaign:'Meta Ads · preparar e criar campanha pausada',google_ads:'Google Ads · contas e resultados',
  connections:'Contas conectadas · ConnectyHub e clientes, sem chaves',
  conversations:'Atendimento · conversas e mensagens da ConnectyHub e dos clientes',
  support_cases:'Suporte · casos que a clone Eliane passou',
  panel_map:'Painel · mapa das telas e novidades',
  grant:'Adicionar créditos de IA',remove_credits:'Retirar créditos de IA',agent_power:'Ligar ou desligar atendimento',block_access:'Suspender acesso pago',
  unblock_access:'Reativar acesso pago',edit_price:'Ajustar tarifa',edit_rule:'Editar compliance',edit_prompt:'Editar prompt',
};
export const maxResources:Record<string,string>={
  whatsapp:'WhatsApp',integrations:'Integrações',products:'Produtos',contracts:'Contratos',voices:'Vozes',leads:'Leads',
  sectors:'Setores',automations:'Automações',followups:'Retomadas',attendance:'Atendimentos',bookings:'Agendamentos',
  meetings:'Reuniões',videos:'Vídeos',social:'Redes sociais',social_library:'Biblioteca social',calendar:'Calendário',
  campaigns:'Campanhas',deployments:'Publicações de sistemas',intelligence:'Inteligência',invoices:'Faturas',payments:'Pagamentos',
  credit_movements:'Movimentações de crédito',subscriptions:'Assinaturas',usage:'Consumo',orders:'Pedidos',webhooks:'Webhooks',
  messages:'Mensagens',official:'API oficial',ai_projects:'Projetos de IA',voice_projects:'Projetos de voz',api_clients:'Clientes de API',
  approvals:'Aprovações',traffic:'Tráfego',history:'Histórico de prompts',visitors:'Visitantes',links:'Links',catalog:'Catálogo',
  billing_settings:'Configuração financeira',mcp:'MCP',google:'Google',voice_usage:'Consumo de voz',traffic_drafts:'Rascunhos',
  billing_cycles:'Ciclos de cobrança',private_channels:'Canais privados',whatsapp_threads:'Conversas oficiais',instances:'Instâncias',
};
export const maxPermissions={...maxActions,...Object.fromEntries(Object.entries(maxResources).map(([k,v])=>['resource:'+k,v]))};
/** Read-only operations Max discovers by himself: a new entry reaches him with the next map, without a new app. */
export const maxReads:Record<string,string>={
  panel_news:'Novidades do painel: o que mudou em cada publicação, com o caminho das telas.',
  ai_presence:'Presença nas IAs: em quantas respostas a ConnectyHub aparece, quem aparece no lugar, sites consultados, robôs, páginas no Google e melhorias.',
  connections:'Contas conectadas: catálogo inteiro (WhatsApp, Meta, Google, Drive, Bing, redes, Asaas, Mercado Pago e outras), conectado ou não. Sem organizationId traz a ConnectyHub e o resumo de cada cliente; com organizationId, tudo daquele cliente.',
  conversations:'Atendimento: conversas recentes, quem está atendendo e se o contato está bloqueado. query aceita nome, telefone ou o conversationId, que abre as mensagens. Sem organizationId é a ConnectyHub; com organizationId, aquele cliente.',
  support_cases:'Casos de suporte que a clone Eliane não resolveu, com o que ela já conferiu e as provas. query: open (padrão), resolved ou all.',
};
export type MaxPolicy={operations_enabled?:boolean;full_access?:boolean;allowed_actions?:string[]};
export function maxAllows(device:MaxPolicy,action:string,query?:unknown){
  if(device.operations_enabled!==true)return false;
  if(device.full_access===true)return true;
  const allowed=Array.isArray(device.allowed_actions)?device.allowed_actions:[];
  if(action==='resources' && !query)return allowed.some(k=>k.startsWith('resource:')||k==='plans');
  const key=action==='resources' ? (query==='plans'?'plans':typeof query==='string'?'resource:'+query:'') : action;
  return Object.hasOwn(maxPermissions,key)&&allowed.includes(key);
}
export function parseMaxEnrollment(raw:string){
  if(raw.length>900)return null;
  try{
    const {device,modulus}=JSON.parse(raw);
    if(typeof device!=='string'||!deviceId.test(device)||typeof modulus!=='string'||!/^[A-Za-z0-9_-]{342}$/.test(modulus))return null;
    const key=createPublicKey({key:{kty:'RSA',n:modulus,e:'AQAB'},format:'jwk'});
    if(key.asymmetricKeyDetails?.modulusLength!==2048||key.export({format:'jwk'}).n!==modulus||!(Buffer.from(modulus,'base64url')[255]&1))return null;
    return {id:device,public_modulus:modulus};
  }catch{return null}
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
    policy:operations?'Empresas, carteiras, financeiro, atividade, auditoria, falhas, agentes, prompts, recursos, divulgação, Analytics, busca orgânica e compliance de produtos. O Max pode suspender e reativar os recursos pagos de um cliente, ligar ou desligar o atendimento de um agente, adicionar e retirar créditos e ajustar tarifas, prompts e regras. Para ordens diretas do titular, siga o resultado verificado do Max. Pendências exigem revisão. As demais operações seguem a sessão e as permissões do painel.':'Catálogo de navegação. A visibilidade depende do plano, das permissões e dos recursos habilitados. Sem acesso aos dados de clientes ou a alterações.'
  };
}

/** The panel's own actions, through max-panel/gateway. Only a device with full access has them. */
export const maxPanelUse=['panel_actions','panel_open','panel_change','panel_confirm','panel_cancel','panel_receipts','panel_file'];
/** Max keeps the timer; the panel shows his commitments and sends what was asked on the screen. */
export const maxAgendaSync='max_agenda_sync';
export function parseMaxOperation(body:string,digest:string){
  if(Buffer.byteLength(body)>110000||createHash('sha256').update(body).digest('base64url')!==digest)return null;
  try{
    const input=JSON.parse(body);
    if(!input||typeof input.action!=='string'||![
      'clients','balance','plans','capacity','social_overview','social_metrics','social_groups','social_scan','social_group','social_group_confirm','social_draft','social_publish','social_confirm','overview','logs',...maxPriceActions,...maxControlActions,'compliance','grant','remove_credits','edit_rule','confirm','receipt','operations',
      'agents','prompt','edit_prompt','marketing','finance','seo','analytics','meta_ads','dashboard','resources','office','office_prepare','voice_sdr','agents_watch','meta_campaign','google_ads','ai_presence','ai_presence_save','panel_map','panel_news','connections','conversations','support_cases',maxAgendaSync,...maxPanelUse
    ].includes(input.action))return null;
    if(input.organizationId!==undefined&&!/^[0-9a-f-]{36}$/.test(input.organizationId))return null;
    if(input.action==='office'||input.action==='office_prepare'){
      if(input.organizationId!==undefined)return null;
      if(input.action==='office_prepare'&&(!deviceId.test(input.receiptId??'')||
        typeof input.prompt!=='string'||input.prompt.trim().length<3||input.prompt.length>900||
        typeof input.query!=='string'||!/^[a-z]{2,24}$/.test(input.query)))return null;
    }
    if(input.organizationId&&['dashboard','analytics','seo','plans','capacity','social_overview','social_metrics','social_groups','social_scan','social_group','social_group_confirm','social_draft','social_publish','social_confirm','pricing','edit_price','confirm_price','price_receipt','compliance','edit_rule','operations'].includes(input.action))return null;
    if(['block_access','unblock_access','customer_state','remove_credits'].includes(input.action)&&!input.organizationId)return null;
    // Either an exact amount or an explicit order for the whole balance, never both.
    if(input.action==='remove_credits'&&(input.removeAll===true ? input.amount!==undefined :
      input.removeAll!==undefined&&input.removeAll!==false||typeof input.amount!=='number'||!(input.amount>0)))return null;
    if(input.action===maxAgendaSync&&(input.organizationId||[input.items,input.applied,input.changes].some(v=>v!==undefined&&(!Array.isArray(v)||v.length>300||v.some((i:unknown)=>!i||typeof i!=='object')))))return null;
    if((input.action.startsWith('ai_presence')||input.action.startsWith('panel_'))&&input.organizationId)return null;
    if(input.action==='ai_presence_save'&&(!Object.hasOwn(engines,input.engine??'')||typeof input.anonymous!=='boolean'||
      [input.answers,input.improvements].filter(v=>v!==undefined).length!==1||
      [input.answers??input.improvements].some(v=>!Array.isArray(v)||!v.length||v.length>10||v.some((a:unknown)=>!a||typeof a!=='object'))))return null;
    if(input.action==='conversations'&&input.query!==undefined&&(typeof input.query!=='string'||input.query.length>80))return null;
    if(input.action==='meta_ads'&&input.query!==undefined&&!['readiness','campaigns','insights','history','opportunities'].includes(input.query))return null;
    if(input.action==='meta_campaign'&&(!['prepare','create_paused','pause'].includes(input.op)||
      (input.op==='prepare'?!/^[0-9a-f-]{36}$/.test(input.proposalId??''):!/^[0-9a-f-]{36}$/.test(input.executionId??''))))return null;
    if(input.action==='agent_power'&&(!/^[0-9a-f-]{36}$/.test(input.agentId??'')||typeof input.enabled!=='boolean'))return null;
    if(['confirm_control','control_receipt'].includes(input.action)&&(!/^[0-9a-f-]{36}$/.test(input.receiptId??'')||input.organizationId))return null;
    if(input.action.startsWith('social_')){
      if(input.groupId!==undefined&&(typeof input.groupId!=='string'||!deviceId.test(input.groupId)))return null;
      if(input.query!==undefined&&(typeof input.query!=='string'||input.query.length>240))return null;
      if(input.offset!==undefined&&(!Number.isSafeInteger(input.offset)||input.offset<0))return null;
      if(input.individual!==undefined&&typeof input.individual!=='boolean')return null;
      if(['social_group','social_group_confirm'].includes(input.action)&&(!Array.isArray(input.members)||input.members.length>7))return null;
    }
    if(input.action==='social_draft'){
      if(input.copy!==undefined&&typeof input.copy!=='boolean')return null;
      if(input.postId!==undefined ? (!deviceId.test(input.postId)||!Number.isSafeInteger(input.revision)) :
        (!deviceId.test(input.mediaId??'')||input.copy===true||input.revision!==undefined))return null;
      if(input.startSec!==undefined&&(!Number.isFinite(input.startSec)||input.startSec<0))return null;
    }
    if(['social_publish','social_confirm'].includes(input.action)&&(!deviceId.test(input.postId??'')||!Number.isSafeInteger(input.revision)))return null;
    return input;
  }catch{return null}
}
