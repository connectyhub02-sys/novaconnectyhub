import { describe, expect, it } from 'vitest';
import { commerceDatabase } from './helpers/commerce-database';
import { serverModuleHarness } from './helpers/server-module-harness';
import type * as Trial from '../src/lib/billing/trial';

describe('Shared wallet available balance in panel status',()=>{
  it.each([true,false])('uses the responsible wallet and preserves contract access (%s)',async(allowed)=>{
    const db=commerceDatabase({
      organizations:[{id:'payer',plan_code:'internal',status:'active'}],
      credit_wallets:[{organization_id:'payer',balance_credits:'123673.436812',reserved_credits:'123658.521600',lifetime_used_credits:0},{organization_id:'executor',balance_credits:999,reserved_credits:0}],
      billing_cycles:[],
    });
    const api=serverModuleHarness<typeof Trial>('src/lib/billing/trial.ts',{
      './contract-access':{getContractAccess:async()=>({billing_organization_id:'payer',allowed,reason:'paid_expired'})},
    });
    const status=await api.getOrganizationBillingAccess({organizationId:'executor',client:db.client as never});
    expect(status.balanceCredits).toBe(123673.436812);
    expect(status.reservedCredits).toBe(123658.521600);
    expect(status.availableCredits).toBeCloseTo(14.915212,6);
    expect(status.canUseBillableFeatures).toBe(allowed);
  });
});
