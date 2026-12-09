import {afterEach,beforeEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/intelligence/providers/credentials',()=>({loadConsultationCredentials:vi.fn(async()=>({INTELLIGENCE_TWILIO_API_KEY:'test-key',INTELLIGENCE_TWILIO_API_SECRET:'test-secret',ZEROBOUNCE_API_KEY:'test-key',SERPRO_CPF_CONSUMER_KEY:'test-key',SERPRO_CPF_CONSUMER_SECRET:'test-secret'}))}));
import {executePaidProvider} from '@/lib/intelligence/providers/paid';
import {getIntelligenceService} from '@/lib/intelligence/catalog';
import {resolveConsultationCatalog} from '@/lib/intelligence/availability';
const fetcher=vi.fn(),dispatch=vi.fn();
const service=(code:string)=>getIntelligenceService(code)!;
const response=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status});
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal('fetch',fetcher);vi.stubEnv('INTELLIGENCE_EXTERNAL_CALLS_ENABLED','true');vi.stubEnv('INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED','true');});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('blocks paid dispatch independently from the existing Serp free quota',async()=>{
 vi.stubEnv('INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED','false');
 await expect(executePaidProvider(service('br.phone.carrier'),{phone:'11999999999'},dispatch)).rejects.toThrow('EXTERNAL_DISABLED');
 expect(fetcher).not.toHaveBeenCalled();expect(dispatch).not.toHaveBeenCalled();
 const p={provider_id:'twilio_line',enabled:true,contract_approved:true,cost_per_request_brl:.05};
 expect(resolveConsultationCatalog([p],['twilio_line'],{free:true,paid:true,paidActivation:false}).find(s=>s.code==='br.phone.carrier')?.executable).toBe(false);
});
it('normalizes phone input, requests only line intelligence and excludes private fields',async()=>{
 fetcher.mockResolvedValue(response({line_type_intelligence:{error_code:null,carrier_name:'TEST',type:'mobile',private_address:'must not leave'},caller_name:'must not leave'}));
 const r=await executePaidProvider(service('br.phone.carrier'),{phone:'(11) 99999-9999'},dispatch);
 expect(r.result).toMatchObject({carrier_name:'TEST',type:'mobile'});expect(JSON.stringify(r)).not.toContain('must not leave');
 expect(String(fetcher.mock.calls[0][0])).toContain('PhoneNumbers/%2B5511999999999?Fields=line_type_intelligence');expect(dispatch).toHaveBeenCalledOnce();
 expect(fetcher.mock.calls[0][1]).toMatchObject({redirect:'error',cache:'no-store'});
});
it('requires the supplied identity and never provides a reverse telephone directory',async()=>{
 await expect(executePaidProvider(service('br.phone.identity_match'),{phone:'11999999999'},dispatch)).rejects.toThrow('INPUT_INVALID');expect(fetcher).not.toHaveBeenCalled();
 fetcher.mockResolvedValue(response({identity_match:{error_code:null,first_name_match:'exact_match',last_name_match:'no_match',address_line_match:'partial_match',summary_score:40,full_name:'must not leave',cpf:'must not leave'}}));
 const r=await executePaidProvider(service('br.phone.identity_match'),{phone:'11999999999',firstName:'TEST',lastName:'SYNTHETIC',addressLine1:'TEST ONLY 1'},dispatch);
 expect(r.result).toMatchObject({address_lines_match:'partial_match',summary_score:40});expect(JSON.stringify(r)).not.toContain('must not leave');
});
it('returns uncertain for partial-package failures and never retries dispatch',async()=>{
 fetcher.mockResolvedValue(response({line_type_intelligence:{error_code:60601}}));
 await expect(executePaidProvider(service('br.phone.carrier'),{phone:'11999999999'},dispatch)).rejects.toThrow('UNCERTAIN');expect(fetcher).toHaveBeenCalledOnce();
});
it('does not charge for inconclusive ZeroBounce results or enable paid add-ons',async()=>{
 fetcher.mockResolvedValue(response({status:'unknown',firstname:'must not leave'}));
 expect(await executePaidProvider(service('email.deliverability'),{email:'synthetic@example.test'},dispatch)).toMatchObject({result:null,costWaived:true});
 expect(fetcher.mock.calls[0][1].body.get('verify_plus')).toBe('false');expect(fetcher.mock.calls[0][1].body.get('activity_data')).toBe('false');
 expect(String(fetcher.mock.calls[0][0])).not.toContain('test-key');
});
it('returns delivery signals without ancillary person data',async()=>{
 fetcher.mockResolvedValue(response({status:'invalid',sub_status:'mailbox_not_found',mx_found:true,firstname:'must not leave',gender:'must not leave'}));
 const r=await executePaidProvider(service('email.deliverability'),{email:'synthetic@example.test'},dispatch);
 expect(r.result).toMatchObject({status:'invalid',mx_found:true});expect(JSON.stringify(r)).not.toContain('must not leave');
});
it('rejects invalid CPF and impossible dates before authentication or billable dispatch',async()=>{
 for(const input of [{cpf:'11111111111',birthDate:'2000-01-01',fullName:'TEST'},{cpf:'52998224725',birthDate:'2000-02-31',fullName:'TEST'}])await expect(executePaidProvider(service('br.cpf.registration'),input,dispatch)).rejects.toThrow('INPUT_INVALID');
 expect(fetcher).not.toHaveBeenCalled();expect(dispatch).not.toHaveBeenCalled();
});
it('uses CPF v3 and returns only registration plus comparison of the supplied name',async()=>{
 fetcher.mockResolvedValueOnce(response({access_token:'synthetic-token'})).mockResolvedValueOnce(response({nome:'TEST SYNTHETIC',ni:'52998224725',nascimento:'01012000',situacao:{codigo:'0',descricao:'REGULAR'},nomeSocial:'must not leave'},206));
 const r=await executePaidProvider(service('br.cpf.registration'),{cpf:'52998224725',birthDate:'2000-01-01',fullName:'test synthetic'},dispatch);
 expect(r.result).toMatchObject({matched:true,nameMatches:true,partial:true,registrationStatus:{codigo:'0'}});expect(JSON.stringify(r)).not.toContain('52998224725');expect(JSON.stringify(r)).not.toContain('must not leave');
 expect(String(fetcher.mock.calls[1][0])).toBe('https://gateway.apiserpro.serpro.gov.br/consulta-cpf-df/v3/cpf/52998224725/01012000');expect(dispatch).toHaveBeenCalledOnce();
});
it('distinguishes billable Serpro not-found from token failure',async()=>{
 fetcher.mockResolvedValueOnce(response({},401));
 await expect(executePaidProvider(service('br.cpf.registration'),{cpf:'52998224725',birthDate:'2000-01-01',fullName:'TEST'},dispatch)).rejects.toThrow('PROVIDER_UNAVAILABLE');expect(dispatch).not.toHaveBeenCalled();
 fetcher.mockResolvedValueOnce(response({access_token:'test'})).mockResolvedValueOnce(response({},404));
 expect((await executePaidProvider(service('br.cpf.registration'),{cpf:'52998224725',birthDate:'2000-01-01',fullName:'TEST'},dispatch)).result).toMatchObject({matched:false});
});
