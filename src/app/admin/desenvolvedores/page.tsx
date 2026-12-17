import {redirect,notFound} from 'next/navigation';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {createServiceClient} from '@/lib/supabase/service';
import {getContractAccess} from '@/lib/billing/contract-access';
import {organizationIdPattern} from '@/lib/development-access';
import {DevelopmentConsole} from '@/components/connectyhub-os/development-console';
export const dynamic='force-dynamic';
export const metadata={title:'Central de desenvolvimento | ConnectyHub',robots:{index:false,follow:false}};

export default async function DevelopmentPage({searchParams}:{searchParams:Promise<{empresa?:string;recurso?:string}>}){
  const workspace=await getCurrentWorkspace();
  if(!workspace)redirect('/login');
  if(!workspace.profile.isPlatformAdmin)notFound();
  const db=createServiceClient();
  const companies:{id:string;name:string;slug:string}[]=[];
  for(let offset=0;;offset+=500){
    const page=await db.from('organizations').select('id,name,slug').order('name').order('id').range(offset,offset+499);
    if(page.error)throw Error('Não foi possível listar as empresas.');
    companies.push(...page.data);
    if(page.data.length<500)break;
  }
  const api=await db.from('connectyhub_api_clients').select('organization_id').neq('status','archived');
  const linked=new Set(api.data?.map(row=>row.organization_id));
  const {empresa,recurso}=await searchParams;
  const consultationKeys=recurso==="consultas";
  if(empresa && (!organizationIdPattern.test(empresa)||!companies.some(item=>item.id===empresa)))notFound();
  const billing=empresa?(await getContractAccess(empresa,db)).billing_organization_id:null;
  return <DevelopmentConsole key={(empresa||'select')+String(consultationKeys)} consultationKeys={consultationKeys} companies={companies.map(c=>({...c,linked:linked.has(c.id)}))} initial={empresa} billing={billing}/>;
}
