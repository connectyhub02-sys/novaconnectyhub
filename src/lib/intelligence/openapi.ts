import {isPanelReport} from './report-access';
import { INTELLIGENCE_PRICE_VERSION, INTELLIGENCE_SERVICES } from './catalog';
const json = <T extends object>(schema: T) => ({ 'application/json': { schema } });
const object = { type: 'object', additionalProperties: true };
const error = { description: 'Código de erro INTELLIGENCE_*; nunca repita uma operação incerta com outra chave.', content: json({type:'object',properties:{error:{type:'string'}}}) };
const responses = { '200': { description: 'Operação concluída', content: json(object) }, '400':error,'401':error,'402':error,'403':error,'409':error,'429':error,'503':error };
const secured = { security: [{ ConsultationKey: [] }] };
const serviceCode = { type: 'string', description:'Consulte GET /services para disponibilidade real, requiredFields e optionalFields. Serviços pagos em preparação não executam em produção.', enum: INTELLIGENCE_SERVICES.filter(s=>s.provider!=='bigdatacorp'&&!isPanelReport(s.code)).map(s=>s.code) };
export const intelligenceOpenApi = {
  openapi:'3.1.0', info:{title:'ConnectyHub — Consultas e Pesquisa',version:INTELLIGENCE_PRICE_VERSION,
    description:'Saldo de consultas em reais. Os campos técnicos em Credits usam 100 unidades por real. Tarifas publicadas no catálogo; executable informa integração liberada; falhas operacionais retornam 503 sem confundir com saldo insuficiente do cliente (402). Sandbox explícito, sem débito. Resultados: 30 dias; arquivos de entrada: 7 dias.'},
  servers:[{url:'https://www.connectyhub.com.br'}],
  components:{schemas:Object.fromEntries(INTELLIGENCE_SERVICES.map(s=>[s.code,{type:'object',required:s.requiredFields,properties:Object.fromEntries(s.requiredFields.map(name=>[name,{type:'string',description:s.inputFields?.find(f=>f.name===name)?.label??name}]))}])),securitySchemes:{ConsultationKey:{type:'http',scheme:'bearer',bearerFormat:'chi_<64 caracteres hexadecimais>',description:'Gerada no painel. Escopos consultations:read, consultations:execute e batches:write. Limite de 60 requisições/minuto por chave e orçamento diário configurável.'}}},
  paths:{
    '/api/v1/intelligence/portfolio':{get:{summary:'Portfólio de serviços; executable=true indica integração liberada para solicitações',responses:{'200':responses['200']}}},
    '/api/v1/intelligence/services':{get:{summary:'Catálogo público',responses:{'200':responses['200']}}},
    '/api/v1/intelligence/credits/balance':{get:{...secured,summary:'Saldo de consultas (consultations:read)',responses}},
    '/api/v1/intelligence/quotes':{post:{...secured,summary:'Orçamento (consultations:read)',requestBody:{required:true,content:json({type:'object',required:['serviceCode'],properties:{serviceCode,quantity:{type:'integer',minimum:1,maximum:5000,default:1}}})},responses}},
    '/api/v1/intelligence/execute':{post:{...secured,summary:'Executar consulta (consultations:execute)',
      description:'Sandbox não exige compra. Execução real exige acesso ao produto, serviço incluído no pacote e saldo. Serviços contratados constam em allowedServiceCodes de /credits/balance; INTELLIGENCE_SERVICE_NOT_INCLUDED retorna 403. Mesma chave e entrada repetem o resultado sem novo débito. Conflito de entrada: 409. Operação pendente: consulte o histórico; não envie outra chave.',
      parameters:[{in:'header',name:'Idempotency-Key',required:true,schema:{type:'string',minLength:1,maxLength:160}}],
      requestBody:{required:true,content:json({type:'object',required:['serviceCode','input'],properties:{serviceCode,input:object,sandbox:{type:'boolean',default:false},purpose:{type:'string',description:'Finalidade da consulta, obrigatória para empresas por telefone.'},authorizationGranted:{type:'boolean',default:false},maxCredits:{type:'number',minimum:0}},
        description:'local.phone.companies recebe input.phone brasileiro com DDD, purpose e authorizationGranted na raiz. Sem lotes. Uma tarifa por consulta com resultado. result.companies contém até três CNPJs públicos e possíveis vínculos, sem confirmar titularidade. Sem correspondência, result é null e creditsCharged é zero.',
        example:{serviceCode:'local.phone.companies',input:{phone:'+55 11 99876-1234'},purpose:'Conferir contato comercial',authorizationGranted:true,sandbox:true,maxCredits:97}})},
      responses:{...responses,'200':{description:'Resultado (ou replay idempotente)',content:json({type:'object',properties:{requestId:{type:'string',format:'uuid'},serviceCode,status:{type:'string'},sandbox:{type:'boolean'},evidenceLevel:{type:'string'},result:{type:['object','null']},creditsCharged:{type:'number'},amountBrl:{type:'number'},sourceCheckedAt:{type:'string',format:'date-time'},fromCache:{type:'boolean'},warnings:{type:'array',items:{type:'string'}}}})}}}},
    '/api/v1/intelligence/requests/{id}':{get:{...secured,summary:'Estado e resultado da própria organização (consultations:read)',parameters:[{in:'path',name:'id',required:true,schema:{type:'string',format:'uuid'}}],responses}},
    '/api/v1/intelligence/batches':{
      get:{...secured,summary:'Exportar CSV ou consultar progresso (consultations:read)',parameters:[{in:'query',name:'id',required:true,schema:{type:'string',format:'uuid'}},{in:'query',name:'format',schema:{type:'string',enum:['status','csv'],default:'csv'}}],responses:{...responses,'200':{description:'CSV com neutralização de fórmulas',content:{'text/csv':{schema:{type:'string'}}}}}},
      post:{...secured,summary:'Prévia, criação e controle de lista (batches:write)',description:'CSV/XLSX até 5 MB e 5.000 linhas; uma planilha, sem fórmulas. Prévia não executa. Crie com orçamento, depois envie action=start. Cancelamento preserva a linha já em execução. Somente validações locais em lotes. Consulte GET /batches?id=... para exportar.',
        requestBody:{required:true,content:{...json({type:'object',required:['id','action'],properties:{id:{type:'string',format:'uuid'},action:{enum:['start','cancel']}}}),
          'multipart/form-data':{schema:{type:'object',required:['file','serviceCode','action'],properties:{file:{type:'string',format:'binary'},serviceCode,action:{enum:['preview','create']},mapping:{type:'string',description:'JSON: campo do serviço → coluna do arquivo'},sandbox:{type:'string',enum:['true','false']},purpose:{type:'string'},authorized:{type:'string',enum:['true','false']},maxCredits:{type:'number'},requestId:{type:'string',format:'uuid',description:'Obrigatório em create; preserve em retries.'}}}}}},responses}}
  },
};
