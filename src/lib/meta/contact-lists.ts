import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {contactListName,type ContactList,type ContactReport} from './contact-list-policy';
export function contactListId(value:unknown){if(typeof value!=='string'||!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value))throw new Error('Lista inválida.');return value;}
export async function loadContactList(client:SupabaseClient,org:string,id:unknown,revision?:unknown){
 const result=await client.from('meta_whatsapp_contact_lists').select('*').eq('organization_id',org).eq('id',contactListId(id)).is('archived_at',null).maybeSingle();
 if(result.error||!result.data)throw new Error('Lista não encontrada nesta conta.');
 if(revision!==undefined&&result.data.revision!==revision)throw new Error('A lista foi atualizada. Selecione-a novamente e confira os contatos.');
 return result.data as ContactList & {contacts:NonNullable<ContactList['contacts']>};
}
export async function saveContactList(client:SupabaseClient,org:string,actor:string,input:{id:unknown;revision:unknown;name:unknown},report:ContactReport){
 if(!report.valid)throw new Error('Nenhum contato válido. Corrija o arquivo antes de salvar.');
 const revision=Number(input.revision);if(!Number.isSafeInteger(revision)||revision<0)throw new Error('Versão da lista inválida.');
 const saved=await client.rpc('save_meta_contact_list',{p_org:org,p_actor:actor,p_id:contactListId(input.id),p_revision:revision,p_name:contactListName(input.name),p_contacts:report.contacts,p_report:report.rows.filter(r=>r.status!=='valid')});
 if(saved.error)throw new Error(saved.error.message.includes('LIST_CHANGED')?'A lista foi atualizada em outra tela. Abra novamente antes de editar.':'Não foi possível salvar a lista nesta conta.');
 return await loadContactList(client,org,saved.data);
}
