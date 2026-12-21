import { NextResponse } from 'next/server';
import { requirePlatformAdmin } from '@/lib/supabase/admin-auth';
import { selectedOperationUnit } from '@/lib/admin/operation-units';
import { createServiceClient } from '@/lib/supabase/service';
import { getConsultationCatalog } from '@/lib/intelligence/availability';
import { customerService } from '@/lib/intelligence/catalog-presentation';
import { getApiBrasilAccount } from '@/lib/intelligence/providers/apibrasil-account';
import { decryptCredentialValue } from '@/lib/security/credentials-crypto';
import { errorResponse } from '@/lib/intelligence/access';

export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };

export async function GET(request: Request) {
  const auth = await requirePlatformAdmin();
  if (auth instanceof NextResponse) return auth;
  try {
    const client = createServiceClient();
    const unit = await selectedOperationUnit();
    const id = new URL(request.url).searchParams.get('requestId');
    const internal = () =>
      client
        .from('intelligence_requests')
        .select('id,service_code,channel,status,created_at,error_code,expires_at')
        .eq('organization_id', unit.id)
        .eq('channel', 'admin_internal');
    if (id) {
      const { data, error } = await client
        .from('intelligence_requests')
        .select('expires_at,response_cipher')
        .eq('organization_id', unit.id)
        .eq('channel', 'admin_internal')
        .eq('id', id)
        .maybeSingle();
      if (error || !data) throw Error('INTELLIGENCE_REQUEST_NOT_FOUND');
      if (Date.parse(data.expires_at) <= Date.now()) throw Error('INTELLIGENCE_RESULT_EXPIRED');
      if (!data.response_cipher) throw Error('INTELLIGENCE_REQUEST_PENDING');
      return NextResponse.json(
        { response: JSON.parse(decryptCredentialValue(data.response_cipher)) },
        { headers },
      );
    }
    const [services, history, policies, account] = await Promise.all([
      getConsultationCatalog(client),
      internal().order('created_at', { ascending: false }).limit(50),
      client.from('intelligence_supplier_policies').select('provider_id,cost_per_request_brl'),
      getApiBrasilAccount(undefined, true).catch(() => null),
    ]);
    if (history.error || policies.error) throw Error('INTELLIGENCE_UNAVAILABLE');
    const catalog = services.map((s) => {
      const cost = policies.data.find((p) => p.provider_id === s.provider)?.cost_per_request_brl;
      const costBrl = s.provider === 'local' ? 0 : cost == null ? null : Number(cost);
      return {
        ...customerService(s),
        costBrl,
        source: s.provider.startsWith('apibrasil_') ? 'APIBrasil' : s.provider,
        executable: s.executable && costBrl !== null,
      };
    });
    return NextResponse.json(
      { unit: { id: unit.id, name: unit.name }, account, catalog, history: history.data },
      { headers },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
