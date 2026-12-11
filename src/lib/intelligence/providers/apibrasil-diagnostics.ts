import 'server-only';
import {APIBRASIL_CONTRACTS} from '../apibrasil-contracts';
import {reviewedApiBrasilRequest} from './apibrasil-contract-execution';
import {randomUUID} from 'node:crypto';
import {createServiceClient} from '@/lib/supabase/service';
import {getApiBrasilAccount} from './apibrasil-account';
import {loadConsultationCredentials} from './credentials';
import {callApiBrasilHttp,ApiBrasilRejectedError} from './apibrasil-http';
import {apiBrasilMoney,parseApiBrasilResult} from './apibrasil';

const probes = [
  {provider:'apibrasil_cep',code:'br.address.ibge',path:'/consulta/cep/credits',payload:{tipo:'cep',cep:'01001000'}},
  {provider:'apibrasil_fipe',code:'br.vehicle.fipe',path:'/consulta/veiculos/credits',payload:{tipo:'fipe',placa:'ABC1234'}},
  {provider:'apibrasil_cnpj',code:'br.company.apibrasil',path:'/dados/cnpj/credits',payload:{tipo:'cnpj',cnpj:'00000000000000'}},
  {provider:'apibrasil_match',code:'br.identity.match',path:'/consulta/data-match/credits',payload:{tipo:'data-match',nome:'PESSOA FICTICIA',documento:'12345678909',telefone:'11999999999'}},
] as const;

// Admin-only caller. Fixed fictitious samples; never accept customer data or a live-mode switch.
export async function diagnoseApiBrasil(actor:string,serviceCode?:string) {
  const extra=APIBRASIL_CONTRACTS.find(c=>c.code===serviceCode);
  const selected=serviceCode?(extra?[{provider:extra.provider,code:extra.code,...reviewedApiBrasilRequest(extra.code,extra.fixture)!}]:probes.filter(p=>p.code===serviceCode)):probes;
  if(!selected.length)throw Error('INTELLIGENCE_DATASET_NOT_IMPLEMENTED');
  const {APIBRASIL_BEARER_TOKEN:bearer} = await loadConsultationCredentials('apibrasil_fipe');
  const account = await getApiBrasilAccount(bearer, true);
  const checks = [];
  const client = createServiceClient();
  for (const probe of selected) {
    let status:'passed'|'denied'|'error'='error'; let reason='Resposta não validada; mantenha o serviço desabilitado.';
    try {
      const body = await callApiBrasilHttp({path:probe.path,payload:{...probe.payload,homolog:true}},bearer,randomUUID(),()=>{});
      if (body.homolog !== true || apiBrasilMoney(body.tax??body.valor_consulta) !== 0) throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
      parseApiBrasilResult({structuredContent:{ok:true,data:{...body,homolog:false,api_limit_for:'credit'}}},probe.code,{});
      status='passed'; reason='Credencial e formato de resposta conferidos em homologação sem cobrança. Consulta real ainda depende de saldo e habilitação.';
    } catch (error) {
      if (error instanceof ApiBrasilRejectedError && error.message==='INTELLIGENCE_PROVIDER_ACCESS_DENIED') {
        status='denied'; reason='Acesso recusado pela APIBrasil. Confira o cadastro PJ e a liberação deste serviço na conta do fornecedor.';
      }
    }
    const check={status,reason,checkedAt:new Date().toISOString()};
    const {error}=await client.from('intelligence_supplier_policies').update({connection_check:check}).eq('provider_id',probe.provider);
    if(error)throw Error('INTELLIGENCE_UNAVAILABLE');
    checks.push({serviceCode:probe.code,...check});
    // An unexpected/billable envelope must never trigger further probes.
    if(status==='error')break;
  }
  const {error}=await client.from('maintenance_audit_logs').insert({actor_id:actor,event_type:'intelligence.apibrasil_check',target_table:'intelligence_supplier_policies',metadata:{transport:'https',balance:account.balance,checks}});
  if(error)throw Error('INTELLIGENCE_UNAVAILABLE');
  return {transport:'https',account,checks,checkedAt:new Date().toISOString()};
}
