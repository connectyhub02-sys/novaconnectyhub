import {expect,it} from 'vitest';
import {checkoutAmounts,consultationMoney} from '../src/lib/intelligence/money';
const offer={code:'intelligence_avulso',billingCycle:'one_time',credits:2900,priceBrl:29};
it('preserves terms for packages, restricts custom amounts to eligible one-time offers',()=>{
 expect(checkoutAmounts(offer,undefined)).toEqual({priceBrl:29,credits:2900});
 expect(checkoutAmounts(offer,'100,01')).toEqual({priceBrl:100.01,credits:10001});
 for(const value of ['28.99','1e2','100,005','NaN',null,100]) expect(checkoutAmounts(offer,value)).toBeNull();
 for(const override of [{billingCycle:'recurring'},{credits:3000},{code:'intelligence_custom'}]) expect(checkoutAmounts({...offer,...override},'100')).toBeNull();
});
it('shows the balance in reais including fractional discounts',()=>{
 expect(consultationMoney(10000)).toBe('R$\u00a0100,00');
 expect(consultationMoney(723)).toBe('R$\u00a07,23');
 expect(consultationMoney(10000-723)).toBe('R$\u00a092,77');
 expect(consultationMoney(2.5)).toBe('R$\u00a00,025');
});