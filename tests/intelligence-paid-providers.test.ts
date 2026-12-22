import {afterEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {executePaidProvider} from '@/lib/intelligence/providers/paid';
import {executeProvider} from '@/lib/intelligence/providers/execute';
import {getHistoricalIntelligenceService,getIntelligenceService,INTELLIGENCE_SERVICES} from '@/lib/intelligence/catalog';
import {resolveConsultationCatalog} from '@/lib/intelligence/availability';
import {loadConsultationCredentials} from '@/lib/intelligence/providers/credentials';
import {maintenanceIntegrations} from '@/lib/maintenance-vault';
import {APIBRASIL_SERVICES} from '@/lib/intelligence/apibrasil-catalog';
import {EXTERNAL_PROVIDERS} from '@/lib/intelligence/providers';
const codes=['br.phone.carrier','br.phone.identity_match','email.deliverability','br.cpf.registration','br.person.lookup'];
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('retires sources across catalog, maintenance and execution even with credentials and flags',async()=>{
 const fetcher=vi.fn(),dispatch=vi.fn();vi.stubGlobal('fetch',fetcher);vi.stubEnv('INTELLIGENCE_EXTERNAL_CALLS_ENABLED','true');vi.stubEnv('INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED','true');
 for(const code of codes){
  const historical=getHistoricalIntelligenceService(code)!;expect(historical).toBeDefined();expect(getIntelligenceService(code)).toBeUndefined();
  expect(EXTERNAL_PROVIDERS.some(p=>p.id===historical.provider)).toBe(false);
  await expect(executeProvider(historical,{},dispatch)).rejects.toThrow('PROVIDER_RETIRED');
  await expect(executePaidProvider(historical,{},dispatch)).rejects.toThrow('PROVIDER_RETIRED');
 }
 for(const id of ['twilio_lookup','zerobounce','serpro_cpf','bigdatacorp'])expect(maintenanceIntegrations.some(p=>p.id===id)).toBe(false);
 await expect(loadConsultationCredentials('bigdatacorp',{} as never)).rejects.toThrow('PROVIDER_RETIRED');
 expect(fetcher).not.toHaveBeenCalled();expect(dispatch).not.toHaveBeenCalled();
});
it('keeps existing free services, SerpApi and the reviewed APIBrasil connectors',()=>{
 const expected=['br.address.lookup','local.phone.companies','local.cpf.validate','local.cnpj.validate','local.phone.validate','local.email.validate','local.cep.validate','local.row.sanitize','br.company.lookup','web.search',...APIBRASIL_SERVICES.map(s=>s.code)];
 expect(INTELLIGENCE_SERVICES.map(s=>s.code).sort()).toEqual(expected.sort());
 expect(getIntelligenceService('web.search')?.provider).toBe('serpapi');
 expect(INTELLIGENCE_SERVICES.filter(s=>s.requiresPaidActivation).every(s=>s.provider.startsWith('apibrasil_'))).toBe(true);
 const result=resolveConsultationCatalog([{provider_id:'twilio_line',enabled:true,contract_approved:true,cost_per_request_brl:1,max_daily_brl:100,max_monthly_brl:100}],['twilio_line'],{free:true,paid:true,paidActivation:true});
 expect(result.some(s=>s.provider.startsWith('twilio'))).toBe(false);
 expect(maintenanceIntegrations.some(p=>p.id==='serpapi')).toBe(true);
});
