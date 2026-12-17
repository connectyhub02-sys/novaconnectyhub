import {notFound,redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {Bot,ShieldCheck} from 'lucide-react';
import {requirePlatformAdmin} from '@/lib/supabase/admin-auth';
import {createServiceClient} from '@/lib/supabase/service';
import {deviceId,maxContext} from '@/lib/max-internal';

export const dynamic='force-dynamic';
export const metadata={title:'Max interno | ConnectyHub'};
const date=(value:string|null)=>value?new Date(value).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'Sem registro';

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

export default async function MaxPage(){
  const access=await requirePlatformAdmin();
  if(access instanceof Response){if(access.status===401)redirect('/login');notFound()}
  const {data:device,error}=await createServiceClient().from('max_internal_identity')
    .select('id,created_at,last_seen_at,expires_at,revoked_at,operations_enabled').order('created_at',{ascending:false}).limit(1).maybeSingle();
  const context=maxContext('',new Date(),device?.operations_enabled===true);
  const enabled=device&&!device.revoked_at&&Date.parse(device.expires_at)>Date.parse(context.observedAt);
  const status=error?'Consulta indisponível':!device?'Sem vínculo':device.revoked_at?'Revogado':!enabled?'Expirado':!device.last_seen_at?'Aguardando primeira consulta':'Vínculo ativo';
  return <main className="mx-auto max-w-4xl space-y-6 p-5 text-slate-900 sm:p-8">
    <header className="rounded-2xl bg-slate-950 p-7 text-white">
      <p className="flex items-center gap-2 text-sm text-cyan-300"><Bot size={20}/> ConnectyHub · Uso interno</p>
      <h1 className="my-3 text-3xl font-semibold">Max · CTO da ConnectyHub</h1>
      <p className="text-sm text-slate-300">Vínculo privado do computador interno e permissões de operação.</p>
    </header>
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck size={20}/>{status}</h2>
      {device&&<dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">{[
        ['Identificador do Max',device.id],['Vinculado em',date(device.created_at)],
        ['Última consulta aceita',date(device.last_seen_at)],['Validade',date(device.expires_at)],
        ...(device.revoked_at?[['Revogado em',date(device.revoked_at)]]:[])
      ].map(([label,value])=><div key={label}><dt className="text-slate-500">{label}</dt><dd className="mt-1 break-all font-medium">{value}</dd></div>)}</dl>}
      <p className="mt-4 text-xs text-slate-500">Horário de Brasília. O registro de consulta não indica presença contínua.</p>
    </section>
    <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="font-semibold">Permissões do dispositivo</h2>
      <div className="flex flex-wrap gap-3">{['admin','client'].map(mode=><span key={mode} className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">{mode==='admin'?'Administração':'Painel do cliente'} · {context.panels.filter(x=>x.mode===mode).length} entradas</span>)}</div>
      <p className="text-sm">{context.policy}</p>
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
        <h3 className="font-semibold">Painel integrado ao Max</h3>
        <p className="mt-1">Saldo, concessão de créditos, bloqueio, desbloqueio e controle do atendimento funcionam pelo vínculo privado. Bloquear mantém o login e suspende os recursos pagos. Para as demais funções que exigem sessão, conecte a conta administrativa nas configurações do Max. O acesso a um cliente segue o fluxo de acesso assistido. Confira a empresa selecionada e a conta pagadora antes de confirmar alterações.</p>
        <p className="mt-2 text-xs text-slate-600">A sessão do painel é independente da chave do dispositivo. Revogar o vínculo bloqueia novos comandos. Para encerrar uma sessão iniciada, use Sair no painel integrado.</p>
      </div>
      <p className="text-sm text-slate-500">Versão publicada · {context.version?.slice(0,12)??'local'}</p>
    </section>
    {device&&!device.revoked_at&&<details className="rounded-2xl border border-rose-200 bg-white p-5 text-sm">
      <summary className="cursor-pointer font-semibold text-rose-800">Revogar vínculo deste computador</summary>
      <form action={revoke} className="mt-4 space-y-4">
        <input type="hidden" name="device" value={device.id}/>
        <label className="flex gap-2"><input type="checkbox" name="confirm" required/>Bloquear novas consultas. Para reconectar será necessário outro vínculo.</label>
        <button type="submit" className="rounded-lg bg-rose-700 px-4 py-2 font-semibold text-white">Confirmar revogação</button>
      </form>
    </details>}
  </main>;
}
