import {notFound,redirect} from 'next/navigation';
import {getCurrentWorkspace} from '@/lib/supabase/profile';
import {ApiDocsReference} from '@/components/connectyhub-os/api-docs-reference';
import {buildConnectyhubDocsCatalog} from '@/lib/connectyhub-api/docs-catalog';
import {connectyhubOpenApiSpec} from '@/lib/connectyhub-api/openapi';
export const dynamic='force-dynamic';
export const metadata={title:'Documentação interna | ConnectyHub',robots:{index:false,follow:false}};
export default async function Page(){
  const w=await getCurrentWorkspace();
  if(!w)redirect('/login');
  if(!w.profile.isPlatformAdmin)notFound();
  return <ApiDocsReference catalog={buildConnectyhubDocsCatalog(connectyhubOpenApiSpec)}/>;
}
