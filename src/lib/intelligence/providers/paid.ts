import type { IntelligenceServiceDefinition } from '../catalog';
import { validateCpf, validateEmail, validatePhone } from '../validators';
import { loadConsultationCredentials } from './credentials';

// Responses are projected explicitly: no raw names, addresses or credentials leave this adapter.
async function readObject(response: Response): Promise<Record<string, unknown>> {
  if (!response.body) throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const {done, value} = await reader.read(); if (done) break;
    size += value.length;
    if (size > 500_000) { await reader.cancel(); throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN'); }
    chunks.push(value);
  }
  let data: unknown;
  try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  return data as Record<string, unknown>;
}
function supplied(input: Record<string, unknown>, key: string, max: number) {
  const value = input[key];
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\x00-\x1f]/.test(value)) throw Error('INTELLIGENCE_INPUT_INVALID');
  return value.trim();
}
function birthDate(input: Record<string, unknown>) {
  const value = supplied(input, 'birthDate', 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw Error('INTELLIGENCE_INPUT_INVALID');
  const date = new Date(value+'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10) !== value || date.getTime() > Date.now() || Number(value.slice(0,4)) < 1900) throw Error('INTELLIGENCE_INPUT_INVALID');
  return value.slice(8)+value.slice(5,7)+value.slice(0,4);
}
const normalizedName = (v: string) => v.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toUpperCase();
const object = (v: unknown): Record<string,unknown> | null => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string,unknown> : null;
const scalar = (v: unknown) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? v : null;
const pick = (data: Record<string,unknown>, keys: string[]) => Object.fromEntries(keys.map(k=>[k,scalar(data[k])]));

export async function executePaidProvider(service: IntelligenceServiceDefinition, input: Record<string,unknown>, onDispatch: ()=>void) {
  if (process.env.INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED !== 'true' || process.env.INTELLIGENCE_EXTERNAL_CALLS_ENABLED !== 'true') throw Error('INTELLIGENCE_EXTERNAL_DISABLED');
  let url: URL; let init: RequestInit;
  if (service.provider === 'twilio_line' || service.provider === 'twilio_identity') {
    const phone = validatePhone(supplied(input, 'phone', 32));
    if (!phone.valid) throw Error('INTELLIGENCE_INPUT_INVALID');
    url = new URL('https://lookups.twilio.com/v2/PhoneNumbers/'+encodeURIComponent(phone.normalized));
    url.searchParams.set('Fields', service.provider === 'twilio_line' ? 'line_type_intelligence' : 'identity_match');
    if (service.provider === 'twilio_identity') {
      const first = supplied(input, 'firstName', 128);
      if (/\s/.test(first)) throw Error('INTELLIGENCE_INPUT_INVALID');
      url.searchParams.set('FirstName', first);
      url.searchParams.set('LastName', supplied(input, 'lastName', 128));
      url.searchParams.set('AddressLine1', supplied(input, 'addressLine1', 256));
      if (input.cpf) { const cpf = validateCpf(supplied(input,'cpf',18)); if (!cpf.valid) throw Error('INTELLIGENCE_INPUT_INVALID'); url.searchParams.set('NationalId',cpf.normalized); }
    }
    const key = await loadConsultationCredentials(service.provider);
    if (!key.INTELLIGENCE_TWILIO_API_KEY || !key.INTELLIGENCE_TWILIO_API_SECRET) throw Error('INTELLIGENCE_PROVIDER_CREDENTIALS_REQUIRED');
    init = {headers:{Authorization:'Basic '+Buffer.from(key.INTELLIGENCE_TWILIO_API_KEY+':'+key.INTELLIGENCE_TWILIO_API_SECRET).toString('base64')}};
  } else if (service.provider === 'zerobounce') {
    const email = validateEmail(supplied(input, 'email', 254)); if (!email.valid) throw Error('INTELLIGENCE_INPUT_INVALID');
    const key = await loadConsultationCredentials('zerobounce');
    if (!key.ZEROBOUNCE_API_KEY) throw Error('INTELLIGENCE_PROVIDER_CREDENTIALS_REQUIRED');
    url = new URL('https://api.zerobounce.net/v2/validate');
    // Explicitly disable paid add-ons and avoid sending IP/name/address.
    init = {method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({email:email.normalized,api_key:key.ZEROBOUNCE_API_KEY,timeout:'15',activity_data:'false',verify_plus:'false'})};
  } else if (service.provider === 'serpro_cpf') {
    const cpf = validateCpf(supplied(input, 'cpf', 18)); if (!cpf.valid) throw Error('INTELLIGENCE_INPUT_INVALID');
    const date = birthDate(input); supplied(input,'fullName',200);
    const key = await loadConsultationCredentials('serpro_cpf');
    if (!key.SERPRO_CPF_CONSUMER_KEY || !key.SERPRO_CPF_CONSUMER_SECRET) throw Error('INTELLIGENCE_PROVIDER_CREDENTIALS_REQUIRED');
    // Token acquisition is not a consultation. Failure here is safe to release without uncertainty.
    let token: Record<string,unknown>;
    try {
      const auth = await fetch('https://gateway.apiserpro.serpro.gov.br/token', {method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(10000),headers:{Authorization:'Basic '+Buffer.from(key.SERPRO_CPF_CONSUMER_KEY+':'+key.SERPRO_CPF_CONSUMER_SECRET).toString('base64'),'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'});
      if (!auth.ok) throw Error(); token = await readObject(auth);
      if (typeof token.access_token !== 'string' || !token.access_token || token.access_token.length > 10000 || /[\r\n]/.test(token.access_token)) throw Error();
    } catch { throw Error('INTELLIGENCE_PROVIDER_UNAVAILABLE'); }
    url = new URL('https://gateway.apiserpro.serpro.gov.br/consulta-cpf-df/v3/cpf/'+cpf.normalized+'/'+date);
    init = {headers:{Authorization:'Bearer '+token.access_token,Accept:'application/json'}};
  } else { throw Error('INTELLIGENCE_DATASET_NOT_IMPLEMENTED'); }

  onDispatch();
  const response = await fetch(url,{...init,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)}).catch(()=>{throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');});
  if (service.provider === 'serpro_cpf') {
    if (response.status === 404) return {result:{matched:false,registrationStatus:null,nameMatches:null},warnings:['CPF e nascimento não correspondem a um registro da fonte. O fornecedor cobra esta consulta; a tarifa da plataforma se aplica.']};
    if ([400,401,403,500,502,504].includes(response.status)) throw Error('INTELLIGENCE_PROVIDER_UNAVAILABLE');
  }
  if (!response.ok) throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  const data = await readObject(response);
  if (service.provider === 'zerobounce') {
    if (!['valid','invalid','catch-all','unknown','spamtrap','abuse','do_not_mail'].includes(String(data.status))) throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
    if (data.status === 'unknown') return {result:null,costWaived:true,warnings:['Verificação inconclusiva (unknown). Nenhum Crédito de Consulta foi consumido.']};
    return {result:pick(data,['status','sub_status','mx_found','mx_record','smtp_provider','free_email','did_you_mean','catchall_domain','processed_at']),warnings:['Validação na fonte; não garante entrega futura e não identifica o titular do e-mail.']};
  }
  if (service.provider === 'serpro_cpf') {
    const status = object(data.situacao);
    if (!status || typeof status.codigo !== 'string' || typeof status.descricao !== 'string') throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
    return {result:{matched:true,registrationStatus:pick(status,['codigo','descricao']),nameMatches:typeof data.nome === 'string'?normalizedName(data.nome)===normalizedName(String(input.fullName)):null,partial:response.status===206},warnings:['Nome comparado de forma exata, ignorando acentos e espaços. Divergência não prova fraude. Situação cadastral não é score nem capacidade financeira.']};
  }
  const result = object(data[service.provider === 'twilio_line' ? 'line_type_intelligence' : 'identity_match']);
  if (!result || result.error_code !== null) throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  if (service.provider === 'twilio_line') return {result:pick(result,['carrier_name','type','mobile_country_code','mobile_network_code']),warnings:['Operadora e tipo de linha não comprovam titularidade, linha ativa ou WhatsApp.']};
  if (result.address_lines_match == null && result.address_line_match != null) result.address_lines_match = result.address_line_match;
  return {result:pick(result,['first_name_match','last_name_match','address_lines_match','national_id_match','summary_score']),warnings:['Correspondência de dados informados, sujeita à cobertura e atualização da fonte. Não comprova posse do telefone nem capacidade financeira.']};
}
