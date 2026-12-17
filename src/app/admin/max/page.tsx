import {notFound,redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {Bot,ShieldCheck} from 'lucide-react';
import {requirePlatformAdmin} from '@/lib/supabase/admin-auth';
import {createServiceClient} from '@/lib/supabase/service';
import {deviceId,maxContext,maxActions,maxResources,maxPermissions,parseMaxEnrollment} from '@/lib/max-internal';

export const dynamic='force-dynamic';
export const metadata={title:'Max interno | ConnectyHub'};
const date=(value:string|null)=>value?new Date(value).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Sem registro';

async function enroll(form:FormData){
  'use server';
  const access=await requirePlatformAdmin();
  if(access instanceof Response)notFound();
  const binding=parseMaxEnrollment(String(form.get('token')??'').trim());
  const display_name=String(form.get('label')??'').trim();
  if(!binding||display_name.length<2||display_name.length>80)redirect('/admin/max?aviso=invalido');
  const {error}=await createServiceClient().from('max_internal_identity').insert({...binding,display_name,actor_id:access.userId});
  if(error)redirect('/admin/max?aviso=duplicado');
  revalidatePath('/admin/max');
  redirect('/admin/max?aviso=vinculado');
}

async function configure(form:FormData){
  'use server';
  const access=await requirePlatformAdmin();
  if(access instanceof Response)notFound();
  const id=String(form.get('device'));
  const mode=String(form.get('mode'));
  const selected=[...new Set(form.getAll('permission').map(String))];
  if(!deviceId.test(id)||!['full','custom','off'].includes(mode)||selected.some(k=>!Object.hasOwn(maxPermissions,k)))notFound();
  const {data,error}=await createServiceClient().from('max_internal_identity').update({
    full_access:mode==='full',operations_enabled:mode==='full'||(mode==='custom'&&selected.length>0),
    allowed_actions:selected,policy_updated_at:new Date().toISOString()
  }).eq('id',id).eq('policy_updated_at',String(form.get('revision'))).is('revoked_at',null)
    .gt('expires_at',new Date().toISOString()).select('id').maybeSingle();
  if(error||!data)redirect('/admin/max?aviso=conflito');
  revalidatePath('/admin/max');
  redirect('/admin/max?aviso=salvo#max-'+id);
}

async function revoke(form:FormData){
  'use server';
  const access=await requirePlatformAdmin();
  const id=String(form.get('device'));
  if(access instanceof Response||!deviceId.test(id)||form.get('confirm')!=='on')notFound();
  const {data,error}=await createServiceClient().from('max_internal_identity')
    .update({revoked_at:new Date().toISOString()}).eq('id',id).is('revoked_at',null).select('id').maybeSingle();
  if(error||!data)throw Error('Não foi possível revogar este vínculo.');
  revalidatePath('/admin/max');
}

const feedback:Record<string,string>={
  vinculado:'Dispositivo vinculado. Escolha os acessos para começar.',salvo:'Permissões salvas.',
  conflito:'O vínculo mudou. Atualize a página antes de salvar.',invalido:'Confira o nome e o código público do Max.',
  duplicado:'Não foi possível vincular. Confira se o dispositivo já está cadastrado.',
};
export default async function MaxPage({searchParams}:{searchParams:Promise<{aviso?:string}>}){
  const access=await requirePlatformAdmin();
  if(access instanceof Response){if(access.status===401)redirect('/login');notFound()}
  const {data:devices,error}=await createServiceClient().from('max_internal_identity')
    .select('id,display_name,created_at,last_seen_at,expires_at,revoked_at,operations_enabled,full_access,allowed_actions,policy_updated_at').order('created_at',{ascending:false});
  const context=maxContext('',new Date());
  const {aviso}=await searchParams;
  return <main className="mx-auto max-w-5xl space-y-5 p-5 text-slate-900 sm:p-8">
    <header className="flex items-center gap-3"><Bot size={32}/><div>
      <h1 className="text-2xl font-semibold">Max interno</h1>
      <p className="text-sm text-slate-600">Acesso à ConnectyHub por computador · versão {context.version?.slice(0,12)}</p>
    </div></header>
    {aviso&&Object.hasOwn(feedback,aviso)&&<p role="status" className="rounded-xl bg-blue-50 p-4 text-blue-900">{feedback[aviso]}</p>}
    <details className="rounded-2xl border bg-white p-5 text-sm">
      <summary className="cursor-pointer font-semibold">Menus no catálogo · {context.panels.filter(p=>p.mode==='admin').length} administrativos e {context.panels.filter(p=>p.mode==='client').length} do cliente</summary>
      <p className="my-3 text-slate-600">Estes números contam páginas de navegação. Uma página pode ter várias ações. As permissões de operação são definidas por computador abaixo.</p>
      <div className="grid gap-4 sm:grid-cols-2">{['admin','client'].map(mode=><div key={mode}>
        <strong>{mode==='admin'?'Administração':'Painel do cliente'}</strong>
        <ul className="mt-2 max-h-64 overflow-auto">{context.panels.filter(p=>p.mode===mode).map(p=><li className="border-t py-1.5" key={p.path}>{p.label} <span className="text-xs text-slate-500">{p.path}</span></li>)}</ul>
      </div>)}</div>
    </details>
    <details className="rounded-2xl border bg-white p-5 text-sm">
      <summary className="cursor-pointer font-semibold text-blue-800">+ Vincular outro Max</summary>
      <form action={enroll} className="mt-3 grid gap-3">
        <p>Use o código público gerado pelo Max no outro computador. O vínculo começa sem operações e vale por 90 dias. A chave privada fica no dispositivo.</p>
        <input className="rounded-xl border p-3" name="label" placeholder="Ex. Max da Eliane" aria-label="Nome do dispositivo" minLength={2} maxLength={80} required/>
        <textarea className="rounded-xl border p-3" name="token" aria-label="Código público" placeholder="Código público de vínculo" autoComplete="off" maxLength={900} required/>
        <button className="w-fit rounded-xl bg-blue-700 px-4 py-2 text-white">Vincular sem liberar operações</button>
      </form>
    </details>
    {error&&<p role="alert">Consulta indisponível.</p>}
    {devices?.length===0&&<p>Nenhum dispositivo vinculado.</p>}
    {devices?.map(device=>{
      const active=!device.revoked_at&&Date.parse(device.expires_at)>Date.now();
      const mode=!device.operations_enabled?'off':device.full_access?'full':'custom';
      const selected:string[]=device.allowed_actions??[];
      return <section key={device.id+device.policy_updated_at} id={'max-'+device.id} className="space-y-4 rounded-2xl border bg-white p-5 text-sm">
       <div className="flex flex-wrap items-center gap-2"><ShieldCheck size={20}/><h2 className="text-lg font-semibold">{device.display_name}</h2>
       <span className="rounded-full bg-slate-100 px-3 py-1">{!active?device.revoked_at?'Revogado':'Expirado':mode==='full'?'Acesso total às funções integradas':mode==='off'?'Só catálogo':selected.length+' permissões'}</span></div>
       <p className="break-all text-xs text-slate-600">{device.id} · Vinculado em {date(device.created_at)} · Última consulta {date(device.last_seen_at)} · Válido até {date(device.expires_at)} (Brasília)</p>
       {active&&<><form action={configure} className="space-y-4">
         <input type="hidden" name="device" value={device.id}/><input type="hidden" name="revision" value={device.policy_updated_at}/>
         <fieldset className="flex flex-wrap gap-4"><legend className="mb-2 font-semibold">Permissões do dispositivo</legend>
           {Object.entries({off:'Apenas catálogo',custom:'Personalizado',full:'Acesso total'}).map(([k,title])=>
            <label key={k}><input type="radio" name="mode" value={k} defaultChecked={mode===k}/> {title}</label>)}
         </fieldset>
         <p className="text-slate-600">O acesso total inclui os comandos privados disponíveis e permite usar a sessão assistida do painel. O modo personalizado usa somente as operações marcadas, para todas as empresas. Para operar por nome, habilite também Clientes, Carteiras e Situação do cliente. A revogação interrompe o vínculo do Max. Encerre sessões web separadamente.</p>
         {[maxActions,maxResources].map((group,i)=><details key={i} open={i===0&&mode==='custom'} className="rounded-xl border p-3">
           <summary className="cursor-pointer font-semibold">{i?'Consultas por recurso':'Consultas e alterações'} · modo personalizado</summary>
           <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Object.entries(group).map(([key,title])=>{
             const value=i?'resource:'+key:key;
             return <label key={value} className="flex items-center gap-2"><input type="checkbox" name="permission" value={value} defaultChecked={selected.includes(value)}/>{title}</label>;
           })}</div>
         </details>)}
         <button className="rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white">Salvar permissões</button>
       </form>
       <details className="border-t pt-3 text-rose-800"><summary className="cursor-pointer">Revogar vínculo</summary>
         <form action={revoke} className="mt-3 flex flex-wrap gap-3"><input type="hidden" name="device" value={device.id}/>
           <label><input type="checkbox" name="confirm" required/> Bloquear novas consultas deste Max</label>
           <button className="font-semibold underline">Confirmar revogação</button></form>
       </details></>}
      </section>;
    })}
  </main>;
}
