import { selectedOperationUnit } from '@/lib/admin/operation-units';
import { NextResponse } from 'next/server';
import { requirePlatformAdmin } from '@/lib/supabase/admin-auth';
import { isSameOriginRequest } from '@/lib/security/same-origin-request';
import { readJson, errorResponse } from '@/lib/intelligence/access';
import { executeInternalConsultation } from '@/lib/intelligence/internal-use';
export async function POST(request: Request) {
  const auth = await requirePlatformAdmin();
  if (auth instanceof NextResponse) return auth;
  if (!isSameOriginRequest(request))
    return NextResponse.json({ error: 'INTELLIGENCE_ORIGIN_DENIED' }, { status: 403 });
  try {
    const body = await readJson(request);
    const unit = await selectedOperationUnit();
    if (body.unitId !== undefined && body.unitId !== unit.id) throw Error('INTELLIGENCE_WORKSPACE_REQUIRED');
    return NextResponse.json(await executeInternalConsultation(auth.userId, body, unit.id), {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
