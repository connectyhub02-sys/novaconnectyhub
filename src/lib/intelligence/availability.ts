import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServiceClient } from '@/lib/supabase/service';
import { INTELLIGENCE_SERVICES, type IntelligenceServiceDefinition } from './catalog';
import { consultationCredentialStatus } from './providers/credentials';
import {getConsultationRates,applyConsultationRate} from './commercial';
import {getApiBrasilAccount} from './providers/apibrasil-account';

export type ConsultationService = IntelligenceServiceDefinition & {
  executable: boolean;
  availabilityReason: string;
  batchSupported: boolean;
};
export type SupplierPolicy = { provider_id: string; enabled: boolean; contract_approved: boolean; cost_per_request_brl: number | null; max_daily_brl?: number; max_monthly_brl?: number };

export function resolveConsultationCatalog(policies: SupplierPolicy[], configured: string[], flags: { free: boolean; paid: boolean; paidActivation?: boolean }): ConsultationService[] {
  return INTELLIGENCE_SERVICES.filter(s => s.provider !== 'bigdatacorp').map(service => {
    const free = ['brasilapi', 'viacep'].includes(service.provider);
    const policy = policies.find(p => p.provider_id === service.provider);
    const executable = service.provider === 'local' || Boolean((!service.requiresPaidActivation || (flags.paidActivation === true && Number(policy?.cost_per_request_brl)>0 && Number(policy?.max_daily_brl)>=Number(policy?.cost_per_request_brl) && Number(policy?.max_monthly_brl)>=Number(policy?.cost_per_request_brl))) && policy?.enabled && policy.contract_approved && policy.cost_per_request_brl !== null && (free ? flags.free : flags.paid && configured.includes(service.provider)));
    return { ...service, executable, status: executable ? 'available' : 'requires_enablement',
      availabilityReason: executable ? 'Disponível' : service.requiresPaidActivation ? 'A integração existe, mas a operação deste serviço ainda não foi liberada pela ConnectyHub. Ter créditos não libera uma fonte indisponível. Nenhum crédito será consumido.' : 'Indisponível no momento. Não consome créditos.',
      batchSupported: service.provider === 'local',
    };
  });
}

export async function getConsultationCatalog(client: SupabaseClient = createServiceClient()) {
  const { data, error } = await client.from('intelligence_supplier_policies').select('provider_id,enabled,contract_approved,cost_per_request_brl,max_daily_brl,max_monthly_brl');
  if (error) throw new Error('INTELLIGENCE_UNAVAILABLE');
  const paid = process.env.INTELLIGENCE_EXTERNAL_CALLS_ENABLED === 'true';
  const credentials = paid ? await consultationCredentialStatus() : [];
  const rates=await getConsultationRates(client);
  const catalog=resolveConsultationCatalog(data ?? [], credentials.filter(c => c.configured && c.readable).map(c => c.provider), { free: process.env.INTELLIGENCE_FREE_PROVIDERS_ENABLED === 'true', paid, paidActivation: process.env.INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED === 'true' }).map(s=>rates.some(r=>r.service_code===s.code)?({...s,...applyConsultationRate(s,rates)}):({...s,priceVersion:'unconfigured',executable:false,status:'requires_enablement' as const,availabilityReason:'Tarifa em configuração. Nenhum crédito será consumido.'}));
  if(!catalog.some(s=>s.executable&&s.provider.startsWith('apibrasil_')))return catalog;
  const account=await getApiBrasilAccount().catch(()=>null);
  return catalog.map(s=>s.executable&&s.provider.startsWith('apibrasil_')&&(!account||account.balance<Number(data?.find(p=>p.provider_id===s.provider)?.cost_per_request_brl))?{...s,executable:false,status:'requires_enablement' as const,availabilityReason:'A operação desta consulta está temporariamente indisponível. Não é um problema com o saldo da sua carteira. Nenhum crédito será consumido.'}:s);
}

export async function assertConsultationServiceReady(code: string, client: SupabaseClient) {
  const service = (await getConsultationCatalog(client)).find(s => s.code === code);
  if (!service?.executable) throw new Error('INTELLIGENCE_SERVICE_UNAVAILABLE');
}
