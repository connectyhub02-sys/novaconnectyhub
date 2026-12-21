import 'server-only';
import {
  apiBrasilContract,
  type ApiBrasilOutputShape,
  type ConsultationInputField,
} from '../apibrasil-contracts';
import { validateCnpj, validatePhone, validateCpf } from '../validators';

const invalid = (): never => {
  throw Error('INTELLIGENCE_INPUT_INVALID');
};
const uncertain = (): never => {
  throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
};
function value(field: ConsultationInputField, raw: unknown): string | number {
  if (typeof raw !== 'string' && typeof raw !== 'number') return invalid();
  const text = String(raw).trim();
  if (!text || text.length > 200) return invalid();
  switch (field.kind) {
    case 'cpf': {
      if (!/^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(text)) return invalid();
      const cpf = validateCpf(text);
      return cpf.valid ? cpf.normalized : invalid();
    }
    case 'cnpj': {
      const cnpj = text.replace(/[.\/-]/g, '').toUpperCase();
      return validateCnpj(cnpj).valid ? cnpj : invalid();
    }
    case 'phone': {
      if (!/^[+()0-9 .-]+$/.test(text)) return invalid();
      const phone = validatePhone(text);
      return phone.valid ? phone.normalized.slice(3) : invalid();
    }
    case 'placa': {
      const plate = text.toUpperCase().replace(/[- ]/g, '');
      return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(plate) ? plate : invalid();
    }
    case 'chassi':
      return /^[A-HJ-NPR-Z0-9]{17}$/i.test(text) ? text.toUpperCase() : invalid();
    case 'cep': {
      const cep = text.replace(/[-. ]/g, '');
      return /^\d{8}$/.test(cep) ? cep : invalid();
    }
    case 'uf':
      return /^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/.test(
        text.toUpperCase(),
      )
        ? text.toUpperCase()
        : invalid();
    case 'tracking': {
      const code = text.replace(/\s/g, '').toUpperCase();
      return /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(code) ? code : invalid();
    }
    case 'bin':
      return /^(\d{6}|\d{8})$/.test(text) ? text : invalid();
    case 'date':
      return /^\d{4}-\d{2}-\d{2}$/.test(text) &&
        Number.isFinite(Date.parse(text)) &&
        new Date(text).toISOString().slice(0, 10) === text
        ? text
        : invalid();
    case 'integer':
    case 'number': {
      if (!/^-?\d+(?:[.,]\d+)?$/.test(text)) return invalid();
      const n = Number(text.replace(',', '.'));
      return Number.isFinite(n) &&
        (field.kind !== 'integer' || Number.isInteger(n)) &&
        n >= (field.minimum ?? -Infinity) &&
        n <= (field.maximum ?? Infinity)
        ? n
        : invalid();
    }
    default:
      return /^[\p{L}\p{N} .,'’()-]+$/u.test(text) ? text : invalid();
  }
}
export function reviewedApiBrasilRequest(code: string, input: Record<string, unknown>) {
  const contract = apiBrasilContract(code);
  if (!contract) return null;
  const fields = Object.fromEntries(contract.fields.map((f) => [f.name, value(f, input[f.name])]));
  const payload: Record<string, unknown> = { tipo: contract.tipo, ...fields, homolog: false };
  if (code === 'br.phone.records' || code === 'br.phone.profile') {
    delete payload.phone;
    if (code === 'br.phone.profile' && String(fields.phone).length !== 11) return invalid();
    payload[code === 'br.phone.records' ? 'telefone' : 'celular'] = fields.phone;
  }
  if (code === 'br.phone.operator') {
    delete payload.phone;
    payload.numbers = [fields.phone];
    payload.options = { webhook: false, retries: 0 };
  }
  if (code === 'br.address.distance') {
    delete payload.originCep;
    delete payload.destinationCep;
    payload.ceps = [fields.originCep, fields.destinationCep];
    payload.mode = 'driving';
  }
  if (code === 'br.utility.freight')
    Object.assign(payload, {
      tipoCarga: 'carga_geral',
      composicaoVeicular: 'composicao_veicular',
      altoDesempenho: false,
      retornoVazio: false,
    });
  return { path: contract.path, payload };
}
function project(raw: unknown, shape: ApiBrasilOutputShape, depth = 0): unknown {
  if (depth > 12) return uncertain();
  if (raw === null) return null;
  if (shape === true) {
    if (
      (typeof raw === 'string' && raw.length <= 10000) ||
      typeof raw === 'boolean' ||
      (typeof raw === 'number' && Number.isFinite(raw))
    )
      return raw;
    return uncertain();
  }
  if (Array.isArray(shape)) {
    if (!Array.isArray(raw) || raw.length > 1000) return uncertain();
    return raw.map((v) => project(v, shape[0], depth + 1));
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return uncertain();
  const obj = raw as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(shape)
      .filter(([k]) => Object.hasOwn(obj, k))
      .map(([k, s]) => [k, project(obj[k], s, depth + 1)]),
  );
}
export function reviewedApiBrasilResult(code: string, raw: unknown): Record<string, unknown> | null {
  const contract = apiBrasilContract(code);
  if (!contract) return null;
  if (
    !raw ||
    typeof raw !== 'object' ||
    Array.isArray(raw) ||
    (raw as Record<string, unknown>).error === true
  )
    return uncertain();
  // The live gateway flattens `dados`; published examples still wrap it.
  const source =
    contract.outputRoot && Object.hasOwn(raw, contract.outputRoot)
      ? (raw as Record<string, unknown>)[contract.outputRoot]
      : raw;
  // In live phone records the supplier sometimes groups related addresses
  // into a nested list (including [[]] for no addresses).
  const fields = source as Record<string, unknown> | null;
  const normalized =
    code === 'br.phone.records' && Array.isArray(fields?.vinculos)
      ? {
          ...fields,
          vinculos: fields.vinculos.map((row) =>
            Array.isArray(row?.enderecos) ? { ...row, enderecos: row.enderecos.flat(1) } : row,
          ),
        }
      : source;
  const result = project(normalized, contract.output) as Record<string, unknown>;
  if (!result || !Object.keys(result).length) return uncertain();
  if (code === 'br.phone.operator') {
    const rows = result.results;
    if (!Array.isArray(rows) || rows.length !== 1 || !Array.isArray(rows[0]?.historico)) return uncertain();
    if (rows[0].historico.some((v: Record<string, unknown>) => !v?.prestadora && !v?.razao_social))
      return uncertain();
  }
  return result;
}
