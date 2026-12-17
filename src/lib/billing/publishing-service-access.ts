import 'server-only';
import type {SupabaseClient} from '@supabase/supabase-js';
import {assertContractAccess,ContractAccessError} from './contract-access';
import {assertBillableAccess, BillingAccessError} from './trial';
import {assertOrganizationOwnerAccountComplete} from '@/lib/account/signup-completion';
import {createServiceClient} from '@/lib/supabase/service';

/** A paid publishing product grants only social publishing for its exact company.
 * It never changes the SaaS plan, wallet, company limit or other feature gates. */
export async function hasPublishingService(client:SupabaseClient,organizationId:string){
 const result=await client.rpc('has_social_publishing_service',{p_org:organizationId});
 if(result.error)throw Error('Não foi possível conferir sua assinatura de publicação.');
 return result.data===true;
}
export async function assertPublishingContract(organizationId:string,client:SupabaseClient=createServiceClient()){
 try{await assertContractAccess(organizationId,client);return;}
 catch(error){if(!(error instanceof ContractAccessError)||!await hasPublishingService(client,organizationId))throw error;}
 await assertOrganizationOwnerAccountComplete({organizationId,client});
}
export async function assertPublishingWrite(input:{client?:SupabaseClient;organizationId:string}){
 const client=input.client??createServiceClient();
 // Normal plan writes do not depend on the old add-on or its availability.
 try {
  await assertBillableAccess({...input,client});
 } catch (error) {
  if (!(error instanceof BillingAccessError) || !await hasPublishingService(client,input.organizationId)) throw error;
  await assertOrganizationOwnerAccountComplete({...input,client});
 }
}
