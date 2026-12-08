import {afterEach,beforeEach,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/intelligence/providers/serp-account',()=>({getSerpAccount:vi.fn(async()=>({remaining:250,hourlyLimit:50}))}));
vi.mock('@/lib/intelligence/providers/credentials',()=>({loadConsultationCredentials:vi.fn(async()=>({SERPAPI_API_KEY:'test-key'}))}));
import {executeProvider} from '@/lib/intelligence/providers/execute';
import {loadConsultationCredentials} from '@/lib/intelligence/providers/credentials';
import {getIntelligenceService} from '@/lib/intelligence/catalog';
const fetcher=vi.fn();const dispatched=vi.fn();
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal('fetch',fetcher);vi.stubEnv('INTELLIGENCE_FREE_PROVIDERS_ENABLED','true');vi.stubEnv('INTELLIGENCE_EXTERNAL_CALLS_ENABLED','false');});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('executes ViaCEP with paid providers disabled and never loads a paid key',async()=>{
 fetcher.mockResolvedValue(new Response(JSON.stringify({cep:'01001-000',logradouro:'Praça da Sé'})));
 const result=await executeProvider(getIntelligenceService('br.address.lookup')!,{cep:'01001-000'},dispatched);
 expect(result.result).toMatchObject({logradouro:'Praça da Sé'});expect(String(fetcher.mock.calls[0][0])).toBe('https://viacep.com.br/ws/01001000/json/');expect(loadConsultationCredentials).not.toHaveBeenCalled();expect(dispatched).toHaveBeenCalledOnce();
});
it('preserves not found without fabricating an address',async()=>{fetcher.mockResolvedValue(new Response('{"erro":true}'));expect((await executeProvider(getIntelligenceService('br.address.lookup')!,{cep:'99999999'},dispatched)).result).toBeNull();});
it('rejects malformed input before any network call',async()=>{await expect(executeProvider(getIntelligenceService('br.address.lookup')!,{cep:'https://evil.test'},dispatched)).rejects.toThrow('INPUT_INVALID');expect(fetcher).not.toHaveBeenCalled();});
it('blocks paid sources even when free sources are enabled',async()=>{for(const code of ['web.search','br.person.lookup'])await expect(executeProvider(getIntelligenceService(code)!,{},dispatched)).rejects.toThrow('EXTERNAL_DISABLED');expect(loadConsultationCredentials).not.toHaveBeenCalled();expect(fetcher).not.toHaveBeenCalled();});
it('blocks free sources independently',async()=>{vi.stubEnv('INTELLIGENCE_FREE_PROVIDERS_ENABLED','false');await expect(executeProvider(getIntelligenceService('br.address.lookup')!,{cep:'01001000'},dispatched)).rejects.toThrow('EXTERNAL_DISABLED');expect(fetcher).not.toHaveBeenCalled();});
it('uses the credential resolver for paid execution only after enabling the flag',async()=>{vi.stubEnv('INTELLIGENCE_EXTERNAL_CALLS_ENABLED','true');fetcher.mockResolvedValue(new Response('{"organic_results":[]}'));await executeProvider(getIntelligenceService('web.search')!,{query:'test'},dispatched);expect(loadConsultationCredentials).toHaveBeenCalledWith('serpapi');expect(fetcher.mock.calls[0][0].searchParams.get('api_key')).toBe('test-key');});
it('does not follow provider redirects or retry errors',async()=>{fetcher.mockResolvedValue(new Response('',{status:503}));await expect(executeProvider(getIntelligenceService('br.address.lookup')!,{cep:'01001000'},dispatched)).rejects.toThrow('PROVIDER_UNAVAILABLE');expect(fetcher).toHaveBeenCalledOnce();expect(fetcher.mock.calls[0][1].redirect).toBe('error');});

it('identifies ConnectyHub to BrasilAPI rather than using the denied Node default',async()=>{
 fetcher.mockImplementation(async(_url,init)=>new Response(JSON.stringify({cnpj:'00000000000191',razao_social:'EMPRESA TESTE'}),{status:init?.headers?.['User-Agent']==='ConnectyHub-Consultas/1.0 (+https://www.connectyhub.com.br/consultas-e-pesquisa)'?200:403}));
 const result=await executeProvider(getIntelligenceService('br.company.lookup')!,{cnpj:'00.000.000/0001-91'},dispatched);
 expect(result.result).toMatchObject({cnpj:'00000000000191'});expect(fetcher).toHaveBeenCalledOnce();
 expect(String(fetcher.mock.calls[0][0])).toBe('https://brasilapi.com.br/api/cnpj/v1/00000000000191');
 expect(fetcher.mock.calls[0][1].headers.Accept).toBe('application/json');
 expect(loadConsultationCredentials).not.toHaveBeenCalled();
});
