import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { companyNotice } from './phone-companies';
import { createHash } from 'node:crypto';
import { open, type FileHandle } from 'node:fs/promises';
import { validateCnpj } from './validators';
import { companySources, phoneFormats, type PhoneBusiness, type PhoneCompanies } from './phone-companies';

const filePath = '/app/data/company-phones/phones.idx';
const width = 31,
  header = 8,
  limit = 3;

async function readAt(file: FileHandle, start: number, length: number) {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await file.read(buffer, 0, length, start);
  if (bytesRead !== length) throw Error('INTELLIGENCE_UNAVAILABLE');
  return buffer.toString('ascii');
}

// deploy/ops/company-phones.py publishes an immutable snapshot by atomic rename.
// Search a single open descriptor, even during the monthly file replacement.
export async function findBusinesses(formats: string[], path = filePath) {
  const file = await open(path, 'r');
  try {
    const month = (await readAt(file, 0, header)).trim();
    const count = ((await file.stat()).size - header) / width;
    if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) || !Number.isInteger(count) || count < 1)
      throw Error('INTELLIGENCE_UNAVAILABLE');
    const matches = new Map<string, string>();
    for (const phone of formats) {
      const key = createHash('sha256').update(phone).digest('hex').slice(0, 16);
      let lo = 0,
        hi = count;
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if ((await readAt(file, header + mid * width, 16)) < key) lo = mid + 1;
        else hi = mid;
      }
      // Within a key, CNPJs are sorted and unique. Read one extra to detect shared contacts.
      const block = await readAt(file, header + lo * width, Math.min(limit + 1, count - lo) * width);
      for (const line of block.split('\n')) {
        if (!line.startsWith(key)) break;
        const cnpj = line.slice(16);
        if (!/^[A-Z0-9]{12}\d{2}$/.test(cnpj)) throw Error('INTELLIGENCE_UNAVAILABLE');
        if (!matches.has(cnpj)) matches.set(cnpj, phone);
      }
    }
    return { month, matches: [...matches].slice(0, limit), limited: matches.size > limit };
  } finally {
    await file.close();
  }
}

function short(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 160) || undefined : undefined;
}

// Send only the public CNPJ to the free source. Never expose the raw response,
// individual registration data, addresses, e-mail, alternate phones or QSA.
async function verify(cnpj: string, phone: string, formats: string[]): Promise<PhoneBusiness> {
  const base = { cnpj, phone };
  const unavailable = { ...base, confirmation: 'unavailable' as const };
  if (!/^\d{14}$/.test(cnpj) || !validateCnpj(cnpj).valid) return unavailable;
  try {
    const res = await fetch(companySources.cnpj + cnpj, {
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(5500),
      headers: {
        'User-Agent': 'ConnectyHub-Consultas/1.0 (+https://www.connectyhub.com.br/consultas-e-pesquisa)',
        Accept: 'application/json',
      },
    });
    if (!res.ok || !res.body) return unavailable;
    const reader = res.body.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if ((size += value.byteLength) > 512000) {
        await reader.cancel();
        return unavailable;
      }
      parts.push(value);
    }
    const data = JSON.parse(Buffer.concat(parts).toString('utf8'));
    if (data?.cnpj !== cnpj || !data.descricao_situacao_cadastral) return unavailable;
    const confirmed = [data.ddd_telefone_1, data.ddd_telefone_2].some((n) =>
      formats.includes(String(n ?? '').replace(/\D/g, '')),
    );
    if (!confirmed || data.descricao_situacao_cadastral !== 'ATIVA')
      return { ...base, confirmation: 'changed' };
    return {
      ...base,
      confirmation: 'matched',
      name:
        short(data.nome_fantasia) ||
        (Number(data.codigo_natureza_juridica) === 2135 ? undefined : short(data.razao_social)),
      location: [short(data.municipio), short(data.uf)].filter(Boolean).join(' / '),
      activity: short(data.cnae_fiscal_descricao),
    };
  } catch {
    return unavailable;
  }
}

export async function lookupPhoneCompanies(
  raw: unknown,
  canVerify: boolean,
  path = filePath,
): Promise<PhoneCompanies> {
  const formats = phoneFormats(raw);
  if (!formats.length) throw Error('INTELLIGENCE_INPUT_INVALID');
  const { matches, month, limited } = await findBusinesses(formats, path);
  const companies = await Promise.all(
    matches.map(([cnpj, phone]) =>
      canVerify ? verify(cnpj, phone, formats) : { cnpj, phone, confirmation: 'unavailable' as const },
    ),
  );
  return { month, formats, companies, limited, checkedAt: new Date().toISOString() };
}

export async function publicCompanySearch(client: SupabaseClient, raw: unknown) {
  const { data, error } = await client
    .from('intelligence_supplier_policies')
    .select('enabled,contract_approved,cost_per_request_brl')
    .eq('provider_id', 'brasilapi')
    .maybeSingle();
  const canVerify =
    process.env.INTELLIGENCE_FREE_PROVIDERS_ENABLED === 'true' &&
    !error &&
    data?.enabled === true &&
    data.contract_approved === true &&
    data.cost_per_request_brl != null &&
    Number(data.cost_per_request_brl) === 0;
  return lookupPhoneCompanies(raw, canVerify);
}

export async function companySearchOutput(client: SupabaseClient, raw: unknown) {
  const snapshot = await publicCompanySearch(client, raw);
  const companies = snapshot.companies.filter((c) => c.confirmation !== 'changed');
  return {
    result: companies.length ? { ...snapshot, companies } : null,
    warnings: companies.length
      ? [companyNotice]
      : ['Nenhum vínculo comercial encontrado na base ' + snapshot.month + '. Nenhum crédito consumido.'],
  };
}
