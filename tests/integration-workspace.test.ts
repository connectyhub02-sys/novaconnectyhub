import {beforeEach, expect, it, vi} from 'vitest';
import {NextRequest} from 'next/server';
import {readFileSync} from 'node:fs';
const m=vi.hoisted(()=>({workspace:vi.fn(),monitor:vi.fn(),access:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/meta/company-access',()=>({getMetaWorkspace:m.workspace,requireMetaCompanyAccess:m.access}));
vi.mock('@/lib/meta/webhook-monitor',()=>({loadClientMetaWebhookMonitor:m.monitor}));
vi.mock('@/lib/meta/webhook-activation',()=>({}));
vi.mock('@/lib/billing/trial',()=>({}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({})}));
import {GET as hooks} from '@/app/api/dashboard/integrations/meta/webhooks/route';
import {GET as checklist} from '@/app/api/dashboard/integrations/meta/operational-checklist/route';
const req=(org:string)=>new NextRequest('https://www.connectyhub.com.br/api/dashboard/integrations/meta/webhooks?companyId='+org);
beforeEach(()=>vi.clearAllMocks());
it('admin passes the correct shell to Bing independently of diagnostics',()=>{
 const code=(file:string)=>readFileSync('src/'+file+'.tsx','utf8');
 expect(code('app/admin/conexoes/page')).toMatch(/<ClientIntegrationsConsole[^>]*\badmin\b/);
 expect(code('app/dashboard/integracoes/page')).not.toMatch(/<ClientIntegrationsConsole[^>]*\badmin\b/);
 expect(code('components/connectyhub-os/client-integrations-console')).toContain('BingConnectionStatus compact admin={admin}');
});
it.each(['sede','cliente'])('resolves the session unit %s for Meta without admitting other companies',async org=>{
 m.workspace.mockResolvedValue({organization:{id:org},user:{id:'operator'}});
 m.monitor.mockResolvedValue({ok:true});
 expect((await hooks(req(org))).status).toBe(200);
 expect(m.monitor).toHaveBeenCalledWith(expect.objectContaining({organizationId:org}));
 for(const get of [hooks,checklist])expect((await get(req('other'))).status).toBe(403);
 expect(m.monitor).toHaveBeenCalledTimes(1);
 expect(m.access).not.toHaveBeenCalled();
});
