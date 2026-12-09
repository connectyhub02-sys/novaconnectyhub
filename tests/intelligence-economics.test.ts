import {expect,it} from 'vitest';
import {consultationEconomics} from '@/lib/intelligence/economics';
it('does not report unknown operating costs as zero',()=>{expect(consultationEconomics({credits:25,initialPriceBrl:.25,providerCost:0,operationalCost:null,targetMargin:70,planCredits:1000})).toMatchObject({cost:null,margin:null,fullBalanceCost:null,suggested:.25});});
it('calculates effective package revenue, consumption discount and conservative variable cost',()=>{const e=consultationEconomics({credits:10,initialPriceBrl:.1,providerCost:.02,operationalCost:.01,targetMargin:70,planPrice:20,planCredits:1000,discount:10});expect(e.revenue).toBeCloseTo(.18);expect(e.fullBalanceCost).toBeCloseTo(3.3333333);expect(e.margin).toBeCloseTo(83.33333);expect(e.consultations).toBe(111);});
