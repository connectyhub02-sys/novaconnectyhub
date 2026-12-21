import reports from './apibrasil-reports.json';
import expansion from './apibrasil-expanded.json';
import contracts from './apibrasil-contracts.json';

export type ConsultationInputField = {
  name: string;
  label: string;
  kind:
    | 'text'
    | 'cpf'
    | 'cnpj'
    | 'uf'
    | 'cep'
    | 'integer'
    | 'number'
    | 'date'
    | 'tracking'
    | 'bin'
    | 'placa'
    | 'chassi'
    | 'phone';
  minimum?: number;
  maximum?: number;
};
export type ApiBrasilOutputShape = true | { [key: string]: ApiBrasilOutputShape } | ApiBrasilOutputShape[];
export type ApiBrasilContract = {
  id: string;
  code: string;
  provider: `apibrasil_${string}`;
  label: string;
  cost: number;
  category: 'enderecos' | 'empresas' | 'veiculos' | 'pessoas_contatos';
  description: string;
  path: string;
  tipo: string;
  fields: ConsultationInputField[];
  outputRoot: string;
  output: ApiBrasilOutputShape;
  fixture: Record<string, unknown>;
};
// Manually reviewed input and output contracts, against supplier OpenAPI examples.
// No discovery endpoint, arbitrary tipo, URL, HTTP method or raw result passthrough.
export const APIBRASIL_CONTRACTS = [...contracts, ...expansion, ...reports] as unknown as ApiBrasilContract[];
export const apiBrasilContract = (code: string) => APIBRASIL_CONTRACTS.find((c) => c.code === code);
