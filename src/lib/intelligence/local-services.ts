import {apiBrasilContract,type ApiBrasilOutputShape} from './apibrasil-contracts';
import { sanitizeLeadRow,validateCep,validateCnpj,validateCpf,validateEmail,validatePhone } from "./validators";
export function executeLocalService(serviceCode: string, input: Record<string, unknown>) {
  switch (serviceCode) {
    case "local.cpf.validate": {
      const res = validateCpf(String(input.cpf ?? ""));
      return { result: res as unknown as Record<string, unknown>, warnings: res.warnings };
    }
    case "local.cnpj.validate": {
      const res = validateCnpj(String(input.cnpj ?? ""));
      return { result: res as unknown as Record<string, unknown>, warnings: res.warnings };
    }
    case "local.email.validate": {
      const res = validateEmail(String(input.email ?? ""));
      return { result: res as unknown as Record<string, unknown>, warnings: res.warnings };
    }
    case "local.cep.validate": {
      const res = validateCep(String(input.cep ?? ""));
      return { result: res as unknown as Record<string, unknown>, warnings: res.warnings };
    }
    case "local.phone.validate": {
      const res = validatePhone(String(input.phone ?? ""));
      return { result: res as unknown as Record<string, unknown>, warnings: res.warnings };
    }
    case "local.row.sanitize": {
      const res = sanitizeLeadRow({
        phone: input.phone ? String(input.phone) : undefined,
        email: input.email ? String(input.email) : undefined,
        document: input.document ? String(input.document) : undefined,
        cep: input.cep ? String(input.cep) : undefined,
      });
      return { result: res as unknown as Record<string, unknown>, warnings: [] };
    }
    default:
      return null;
  }
}

export function executeSandboxExternalService(serviceCode: string, input: Record<string, unknown>) {
  if (serviceCode === "local.phone.companies") return { sandbox: true, empresas: [{ nome: "EMPRESA DE DEMONSTRAÇÃO", cnpj: "00.000.000/0000-00" }] };
  const contract=apiBrasilContract(serviceCode);
  if(contract){const synthetic=(shape:ApiBrasilOutputShape):unknown=>shape===true?'EXEMPLO SINTÉTICO':Array.isArray(shape)?[synthetic(shape[0])]:Object.fromEntries(Object.entries(shape).map(([k,v])=>[k,synthetic(v)]));return {sandbox:true,...synthetic(contract.output) as Record<string,unknown>};}
  switch (serviceCode) {
    case 'br.phone.carrier': return {sandbox:true,carrier_name:'OPERADORA SINTÉTICA',type:'mobile'};
    case 'br.phone.identity_match': return {sandbox:true,first_name_match:'no_data_available',last_name_match:'no_data_available',address_lines_match:'no_data_available',national_id_match:'no_data_available',summary_score:null};
    case 'email.deliverability': return {sandbox:true,status:'valid',mx_found:true};
    case 'br.cpf.registration': return {sandbox:true,matched:true,registrationStatus:{codigo:'0',descricao:'REGULAR (SINTÉTICO)'},nameMatches:true,partial:false};
    case "br.address.lookup":
      return {sandbox:true,cep:String(input.cep??"01001000"),logradouro:"ENDEREÇO SINTÉTICO",localidade:"DEMONSTRAÇÃO"};
    case "br.company.lookup":
      return {
        sandbox: true,
        cnpj: String(input.cnpj ?? "00000000000191"),
        razao_social: "EMPRESA DEMONSTRACAO SANDBOX LTDA",
        situacao_cadastral: "ATIVA (SINTETICO)",
        uf: "SP",
      };
    case "br.person.lookup":
      return {
        sandbox: true,
        cpf_masked: "***.***.***-00",
        status: "SINTETICO_SEM_DADOS_REAIS",
      };
    case "br.contact.phone_or_email":
      return {
        sandbox: true,
        found: true,
        contact_type: "sintetico",
      };
    case "br.person.financial_indicators":
      return {
        sandbox: true,
        estimated_bracket: "SINTETICO",
        disclaimer: "Indicador sintético de sandbox. Não comprova patrimônio ou capacidade financeira.",
      };
    case "web.search":
      return {
        sandbox: true,
        query: String(input.query ?? ""),
        results: [
          {
            title: "Resultado sintético de sandbox (SerpApi)",
            url: "https://example.com/sandbox",
            snippet: "Nenhum fornecedor externo real foi consultado neste modo.",
          },
        ],
      };
    default:
      return null;
  }
}

