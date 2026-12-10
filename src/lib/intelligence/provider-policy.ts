import {APIBRASIL_CONTRACTS} from './apibrasil-contracts';
// Product decision, 2026-12-09: APIBrasil, SerpApi and existing free sources.
// Historical records and credentials are preserved; retired sources cannot execute.
export const RETIRED_CONSULTATION_PROVIDERS = ['bigdatacorp','twilio_line','twilio_identity','zerobounce','serpro_cpf'] as const;
export const ACTIVE_CONSULTATION_PROVIDERS = [...APIBRASIL_CONTRACTS.map(c=>c.provider),'local','viacep','brasilapi','serpapi','apibrasil_fipe','apibrasil_cep','apibrasil_cnpj','apibrasil_match'] as const;
export function isActiveConsultationProvider(provider:string){return (ACTIVE_CONSULTATION_PROVIDERS as readonly string[]).includes(provider);}
