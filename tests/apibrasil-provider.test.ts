import {afterEach,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
vi.mock('@/lib/intelligence/providers/credentials',()=>({loadConsultationCredentials:vi.fn(async()=>({APIBRASIL_BEARER_TOKEN:'synthetic-server-key'}))}));
vi.mock('@/lib/intelligence/providers/apibrasil-http',()=>({callApiBrasilHttp:vi.fn()}));
vi.mock('@/lib/intelligence/providers/apibrasil-account',()=>({getApiBrasilAccount:vi.fn(async()=>({balance:10}))}));
import {apiBrasilCall,apiBrasilMoney,parseApiBrasilResult,executeApiBrasil} from '@/lib/intelligence/providers/apibrasil';
import {callApiBrasilHttp} from '@/lib/intelligence/providers/apibrasil-http';
import {getIntelligenceService} from '@/lib/intelligence/catalog';
import {apiBrasilPrice,parseApiBrasilCatalog} from '@/lib/intelligence/apibrasil-portfolio';
import snapshot from '@/lib/intelligence/apibrasil-snapshot.json';
afterEach(()=>{vi.unstubAllEnvs();vi.clearAllMocks();});
const output=(data:unknown,extra:Record<string,unknown>={})=>({structuredContent:{ok:true,data:{error:false,homolog:false,tax:'0,060',data,...extra}}});
it('parses decimal costs without dropping cents or accepting ambiguous values',()=>{
 expect(apiBrasilMoney('0,060')).toBe(.06);expect(apiBrasilMoney('154,380')).toBe(154.38);expect(apiBrasilMoney('0.19')).toBe(.19);
 for(const invalid of [undefined,NaN,-1,'1,2.3','R$ 1,00','1.000,00',''])expect(apiBrasilMoney(invalid)).toBeNull();
});
it('keeps customer input out of destinations, tool selection, tokens and billing switches',()=>{
 expect(apiBrasilCall('br.vehicle.fipe',{placa:'abc-1234',bearer:'attacker',homolog:true,tipo:'proprietario',url:'https://foreign.test'},'server')).toEqual({name:'apibrasil.vehicles.consulta',arguments:{bearer:'server',tipo:'fipe',placa:'ABC1234',homolog:false}});
 expect(apiBrasilCall('br.company.apibrasil',{cnpj:'00000000000191'},'server')).toMatchObject({name:'apibrasil.discovery.call',arguments:{service:'dados',action:'cnpj/credits',method:'POST'}});
 expect(()=>apiBrasilCall('br.phone.reverse',{phone:'11999999999'},'server')).toThrow('NOT_IMPLEMENTED');
 expect(()=>apiBrasilCall('br.address.ibge',{cep:'invalid'},'server')).toThrow('INPUT_INVALID');
});
it('blocks paid execution even when called independently of the gateway',async()=>{
 vi.stubEnv('INTELLIGENCE_EXTERNAL_CALLS_ENABLED','true');vi.stubEnv('INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED','false');
 await expect(executeApiBrasil(getIntelligenceService('br.vehicle.fipe')!,{placa:'ABC1234'},vi.fn(),'12345678-1234-1234-1234-123456789012')).rejects.toThrow('EXTERNAL_DISABLED');expect(callApiBrasilHttp).not.toHaveBeenCalled();
});
it('does not retry an ambiguous HTTP request',async()=>{
 vi.stubEnv('INTELLIGENCE_EXTERNAL_CALLS_ENABLED','true');vi.stubEnv('INTELLIGENCE_SUPPLIER_ACTIVATION_ALLOWED','true');
 vi.mocked(callApiBrasilHttp).mockRejectedValueOnce(Error('timeout'));
 await expect(executeApiBrasil(getIntelligenceService('br.vehicle.fipe')!,{placa:'ABC1234'},vi.fn(),'12345678-1234-1234-1234-123456789012')).rejects.toThrow();expect(callApiBrasilHttp).toHaveBeenCalledOnce();
});
it('strips supplier account metadata, owners and unexpected nested objects',()=>{
 const result=parseApiBrasilResult(output({confianca:'alta',data:[{marca:'TEST',valor:100,proprietario:'PRIVATE',modelo:{private:'PRIVATE'}}],veiculo:{proprietario:'PRIVATE'}},{user:{email:'PRIVATE'},balance:100}),'br.vehicle.fipe',{});
 expect(result).toMatchObject({actualCostBrl:.06,result:{confidence:'alta',versions:[{marca:'TEST',valor:100}]}});expect(JSON.stringify(result)).not.toContain('PRIVATE');
});
it('returns comparisons only and never claims current phone ownership',()=>{
 const raw=output({matches:[{cpf_cnpj:'52998224725',nome:'NOME TESTE',endereco:'PRIVATE'},{cpf_cnpj:'PRIVATE',nome:'ANOTHER'}],no_matches:[],cartoes_vinculados_ao_nome:['PRIVATE']});
 const result=parseApiBrasilResult(raw,'br.identity.match',{cpf:'52998224725',fullName:'Nome Teste',phone:'11999999999'});
 expect(result.result).toEqual({identityCorrespondence:'matched',phoneOwnership:'not_verified',otherPeopleReturned:false});expect(JSON.stringify(result)).not.toContain('PRIVATE');
});
it('rejects errors with HTTP success semantics, truncated data, unknown costs and synthetic live results',()=>{
 for(const raw of [{isError:true},{structuredContent:{ok:false}}, {structuredContent:{ok:true,truncated:true,data:{error:false}}},output({}, {homolog:true}),output({}, {error:true}),output({}, {tax:'unknown'}),output({}, {extra_charges:{total:'1,00'}})])expect(()=>parseApiBrasilResult(raw,'br.vehicle.fipe',{})).toThrow('UNCERTAIN');
});
it('imports the full declared catalog without inventing missing costs or treating subscriptions as queries',()=>{
 expect(snapshot.products).toHaveLength(648);expect(new Set(snapshot.products.map(p=>p.id)).size).toBe(648);
 const rows=Array.from({length:100},(_,i)=>`- [Synthetic ${i}](https://doc.apibrasil.io/apis/${i===1?'planos':'creditos'}/id-${i}.md): Description${i===2?'':' — R$ 1,23 '+(i===1?'por mês':'por consulta')}`);
 const input='# Catálogo de APIs (100)\n## Test (100)\n'+rows.join('\n');const parsed=parseApiBrasilCatalog(input);
 expect(parsed[0].costBrl).toBe(1.23);expect(parsed[1].billing).toBe('subscription');expect(parsed[2].costBrl).toBeNull();
 expect(()=>parseApiBrasilCatalog(input.replace('(100)\n##','(101)\n##'))).toThrow('INCOMPLETE');expect(()=>parseApiBrasilCatalog(input.replace('id-99','id-98'))).toThrow('DUPLICATE');
});
it('protects 50% contribution after overhead reserve and maximum discount',()=>{
 for(const cost of [.04,.06,.84,36.3,43.6,100]){const p=apiBrasilPrice(cost)!;expect(p.contributionPercent).toBeGreaterThanOrEqual(50);expect(p.credits).toBeGreaterThan(0);}
 expect(apiBrasilPrice(null)).toBeNull();expect(apiBrasilPrice(-1)).toBeNull();expect(apiBrasilPrice(.06)?.credits).toBe(33);
});
