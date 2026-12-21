import 'server-only';
import { APIBRASIL_CONTRACTS } from '../apibrasil-contracts';

// A definitive rejection is different from a timeout after a paid dispatch.
export class ApiBrasilRejectedError extends Error {}
export type ApiBrasilHttpRequest = { path: string; payload: Record<string, unknown> };
const paths = new Set([
  ...APIBRASIL_CONTRACTS.map((c) => c.path),
  '/consulta/veiculos/credits',
  '/consulta/cep/credits',
  '/dados/cnpj/credits',
  '/consulta/data-match/credits',
]);
const object = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

export async function callApiBrasilHttp(
  request: ApiBrasilHttpRequest,
  bearer: string,
  requestId: string,
  onDispatch: () => void,
) {
  if (!paths.has(request.path)) throw Error('INTELLIGENCE_DATASET_NOT_IMPLEMENTED');
  if (!/^[a-f0-9-]{36}$/i.test(requestId)) throw Error('INTELLIGENCE_IDEMPOTENCY_REQUIRED');
  if (!bearer) throw Error('INTELLIGENCE_PROVIDER_CREDENTIALS_REQUIRED');
  onDispatch();
  // Never retry here: only the persisted ConnectyHub request can own this charge.
  const response = await fetch('https://gateway.apibrasil.io/api/v2' + request.path, {
    method: 'POST',
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(request.path === '/consulta/telefone/credits' ? 100_000 : 60_000),
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: 'Bearer ' + bearer,
      'Idempotency-Key': requestId,
    },
    body: JSON.stringify(request.payload),
  });
  if (!response.body) throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 2_000_000) {
      await reader.cancel();
      throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
    }
    chunks.push(value);
  }
  let body: Record<string, unknown>;
  try {
    body = object(JSON.parse(Buffer.concat(chunks).toString('utf8')));
  } catch {
    throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  }
  // Error text and the supplier's account envelope never leave this boundary.
  const zero = (v: unknown) =>
    v === undefined || ((typeof v === 'number' || typeof v === 'string') && /^0(?:[.,]0+)?$/.test(String(v)));
  if (
    [401, 402, 403, 422, 429].includes(response.status) &&
    body.error === true &&
    zero(body.tax) &&
    zero(body.valor_consulta) &&
    zero(object(body.extra_charges).total)
  ) {
    throw new ApiBrasilRejectedError(
      response.status === 402
        ? 'INTELLIGENCE_SUPPLIER_BALANCE_INSUFFICIENT'
        : response.status === 429
          ? 'INTELLIGENCE_SUPPLIER_RATE_LIMIT'
          : response.status === 422
            ? 'INTELLIGENCE_INPUT_INVALID'
            : 'INTELLIGENCE_PROVIDER_ACCESS_DENIED',
    );
  }
  if (!response.ok || body.error !== false) throw Error('INTELLIGENCE_PROVIDER_UNCERTAIN');
  return body;
}
