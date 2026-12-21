import {isPanelReport} from '@/lib/intelligence/report-access';
import {describe,it,expect,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {APIBRASIL_CONTRACTS,type ApiBrasilOutputShape} from '@/lib/intelligence/apibrasil-contracts';
import {reviewedApiBrasilRequest,reviewedApiBrasilResult} from '@/lib/intelligence/providers/apibrasil-contract-execution';
import {parseApiBrasilResult} from '@/lib/intelligence/providers/apibrasil';
import {getIntelligenceService} from '@/lib/intelligence/catalog';
import {reviewedApiBrasilProduct} from '@/lib/intelligence/apibrasil-portfolio';
import {executeSandboxExternalService} from '@/lib/intelligence/local-services';
import {intelligenceOpenApi} from '@/lib/intelligence/openapi';
const sample=(s:ApiBrasilOutputShape):unknown=>s===true?'TEST':Array.isArray(s)?[sample(s[0])]:Object.fromEntries(Object.entries(s).map(([k,v])=>[k,sample(v)]));
describe.each(APIBRASIL_CONTRACTS)('$code',c=>{
 it('uses a fixed reviewed request and shares its fields across catalog and OpenAPI',()=>{
  const req=reviewedApiBrasilRequest(c.code,{cpf:'PRIVATE',...c.fixture,bearer:'EVIL',homolog:true,tipo:'dados-busca-telefone',url:'https://evil.test'})!;
  expect(req.path).toBe(c.path);expect(req.payload).toMatchObject({tipo:c.tipo,homolog:false});expect(JSON.stringify(req)).not.toMatch(/EVIL|PRIVATE|dados-busca-telefone/);
  const service=getIntelligenceService(c.code)!;expect(service.requiredFields).toEqual(c.fields.map(f=>f.name));
  expect(reviewedApiBrasilProduct(c.id).code).toBe(c.code);
  expect(intelligenceOpenApi.components.schemas[c.code].required).toEqual(service.requiredFields);
  for(const f of c.fields)expect(()=>reviewedApiBrasilRequest(c.code,{...c.fixture,[f.name]:{url:'evil'}})).toThrow('INPUT_INVALID');
 });
 it('returns only reviewed fields from wrapped and flat supplier responses, with authoritative cost',()=>{
  const data={...sample(c.output) as object,owners:[{cpf:'PRIVATE'}],user:{token:'PRIVATE'},socios:[{documento:'PRIVATE'}],pdf:'PRIVATE',faturamento:{value:'PRIVATE'}};
  if(c.code==='br.phone.operator')Object.assign((data as unknown as {results:object[]}).results[0],{telefone:c.fixture.phone});
  if(isPanelReport(c.code)){
    if(c.code==='br.cpf.profile')Object.assign(data,{documento:c.fixture.cpf});
    if(c.code==='br.cpf.companies')Object.assign(data,{cpf:c.fixture.cpf});
    if(c.code==='br.cpf.status')Object.assign(data,{content:{nome:{conteudo:{documento:c.fixture.cpf}}}});
    if(c.code==='br.phone.records')Object.assign(data,{telefone:c.fixture.phone});
    if(c.code==='br.phone.profile')Object.assign(data,{entrada:{celular:c.fixture.phone}});
  }
  const flat=reviewedApiBrasilResult(c.code,data);
  const wrapped=reviewedApiBrasilResult(c.code,c.outputRoot?{[c.outputRoot]:data}:data);
  expect(flat).toEqual(wrapped);expect(JSON.stringify(flat)).not.toContain('PRIVATE');
  const raw={structuredContent:{ok:true,data:{error:false,homolog:false,tax:'0,123456',data}}};
  expect(parseApiBrasilResult(raw,c.code,c.fixture)).toMatchObject({actualCostBrl:.123456,result:flat});
  expect(()=>parseApiBrasilResult({structuredContent:{ok:true,data:{error:false,homolog:true,tax:0,data}}},c.code,{})).toThrow('UNCERTAIN');
  expect(()=>reviewedApiBrasilResult(c.code,{unknown:'unexpected'})).toThrow('UNCERTAIN');
 });
 it('provides an explicitly synthetic local preview without supplier access',()=>{
  expect(executeSandboxExternalService(c.code,c.fixture)).toMatchObject({sandbox:true});
 });
});
it('validates BIN length, calendar dates and numeric ranges before dispatch',()=>{
 expect(()=>reviewedApiBrasilRequest('br.utility.bin',{bin:'4111111111111111'})).toThrow('INPUT_INVALID');
 expect(()=>reviewedApiBrasilRequest('br.utility.freight',{eixos:'6',distanciaKm:'100',dataReferencia:'2026-02-30'})).toThrow('INPUT_INVALID');
 expect(()=>reviewedApiBrasilRequest('br.address.coordinates',{lat:'91',lon:'10'})).toThrow('INPUT_INVALID');
 expect(()=>reviewedApiBrasilRequest('br.company.ccc',{cnpj:'00000000000000',uf:'ZZ'})).toThrow('INPUT_INVALID');
 expect(reviewedApiBrasilRequest('unregistered',{})).toBeNull();
 expect(reviewedApiBrasilRequest('br.address.distance',{originCep:'03189-010',destinationCep:'03186-040'})).toMatchObject({payload:{ceps:['03189010','03186040'],mode:'driving'}});
});

it('limits porting to one authorized phone and never trusts a mismatched historical response',()=>{
 const code='br.phone.operator';
 expect(getIntelligenceService(code)?.requiresAuthorization).toBe(true);
 const input={phone:'+55 (11) 99999-9998',numbers:['123'],options:{webhook:true}};
 expect(reviewedApiBrasilRequest(code,input)).toEqual({path:'/consulta/telefone/credits',payload:{tipo:'telefone-operadora',numbers:['11999999998'],homolog:false,options:{webhook:false,retries:0}}});
 const envelope=(telefone:string)=>({structuredContent:{ok:true,data:{error:false,homolog:false,tax:'0,040',data:{results:[{telefone,historico:[{prestadora:'Exemplo',privateField:'hidden'}]}]}}}});
 expect(parseApiBrasilResult(envelope('11999999998'),code,input).result).toEqual({results:[{historico:[{prestadora:'Exemplo'}]}]});
 expect(()=>parseApiBrasilResult(envelope('11999999997'),code,input)).toThrow('UNCERTAIN');
 expect(()=>reviewedApiBrasilRequest(code,{phone:'123'})).toThrow('INPUT_INVALID');
});

it.each(['response','data'])('validates phone history under %s even without homolog',key=>{
 const code='br.phone.operator',input={phone:'+55 (11) 99999-9998'};
 const row={telefone:'11999999998',historico:[{prestadora:'Exemplo',mensagem:'Prestadora Origem',privateField:'hidden'}]};
 const data={numbers:['5511999999998'],results:[row]};
 const parse=(fields:Record<string,unknown>,extra={})=>parseApiBrasilResult({structuredContent:{ok:true,data:{error:false,tax:'0,040',[key]:fields,...extra}}},code,input);
 expect(parse(data)).toMatchObject({actualCostBrl:.04,result:{results:[{historico:[{prestadora:'Exemplo'}]}]}});
 expect(JSON.stringify(parse(data))).not.toMatch(/hidden|11999999998/);
 for(const fields of [{numbers:['11999999997']},{results:[{...row,telefone:'11999999997'}]},{results:[row,row]},{results:undefined},{results:[],error:true},{results:[],numbers:['11999999997']},{results:[{historico:row.historico}]}]){
  expect(()=>parse({...data,...fields})).toThrow('UNCERTAIN');
 }
 expect(()=>parse(data,{[key==='data'?'response':'data']:data})).toThrow('UNCERTAIN');
 expect(()=>parse(data,{homolog:true})).toThrow('UNCERTAIN');
});

it('reports a paid empty phone response without claiming an inactive line or porting status',()=>{
 const code='br.phone.operator',input={phone:'11999999998'};
 for(const results of [[],[{telefone:input.phone,historico:[]}]]){
  const raw={structuredContent:{ok:true,data:{error:false,homolog:false,tax:'0,040',data:{results}}}};
  const receipt=parseApiBrasilResult(raw,code,input);
  expect(receipt.result).toBeNull();
  expect(receipt.actualCostBrl).toBe(.04);
  expect(receipt.warnings[0]).toContain('sem registros');
 }
});
