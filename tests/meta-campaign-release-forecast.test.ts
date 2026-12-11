import {describe,it,expect} from 'vitest';
import {campaignCountdown,campaignReleaseForecast} from '../src/lib/meta/campaign-countdown';
import type {AccountCapacity} from '../src/lib/meta/account-capacity-policy';

const now=Date.parse('2026-12-11T14:15:00Z');
const release='2026-12-11T23:01:20Z';
const account:AccountCapacity={id:'business:1',identified:true,limit:250,unlimited:false,blocked:false,limitReached:false,observedRecipients:249,pendingRecipients:1,availableEstimate:0,observedAt:new Date(now).toISOString(),usageAt:new Date(now).toISOString(),nextObservedReleaseAt:release,issues:[],errors:[],numbers:[{id:'1',label:'Demo',quality:'GREEN',state:'AVAILABLE'}]};

describe('Campaign verification and capacity release are separate',()=>{
 it('uses the verification deadline only for the clock, and the sender account for release',()=>{
  const c={status:'paused',auto_resume:true,scheduled_at:'2026-12-11T14:00:00Z',retry_after:'2026-12-11T15:13:00Z'};
  expect(campaignCountdown(c,now)).toMatchObject({label:'Próxima verificação em',time:'00:58:00'});
  expect(campaignReleaseForecast('1',[account],now)).toEqual({state:'estimated',at:release});
  expect(campaignReleaseForecast('2',[account],now)).toEqual({state:'unknown',at:null});
 });
 it('does not claim sending or release when either clock expires',()=>{
  expect(campaignCountdown({status:'paused',auto_resume:true,scheduled_at:'',retry_after:new Date(now).toISOString()},now)).toMatchObject({time:null,label:'Aguardando nova verificação'});
  expect(campaignReleaseForecast('1',[account],Date.parse(release))).toEqual({state:'elapsed',at:release});
 });
 it('hides unavailable, invalid or failed estimates instead of substituting the retry time',()=>{
  for(const a of [{...account,identified:false},{...account,errors:['Unavailable']},{...account,nextObservedReleaseAt:null},{...account,nextObservedReleaseAt:'invalid'}]){
   expect(campaignReleaseForecast('1',[a],now)).toEqual({state:'unknown',at:null});
  }
  expect(campaignReleaseForecast('1',[account],now,'Refresh failed')).toEqual({state:'unknown',at:null});
 });
 it('recognizes released capacity and non-capacity restrictions without a promised send time',()=>{
  expect(campaignReleaseForecast('1',[{...account,availableEstimate:5}],now)).toEqual({state:'available',at:null});
  expect(campaignReleaseForecast('1',[{...account,blocked:true}],now)).toEqual({state:'restricted',at:null});
  expect(campaignReleaseForecast('1',[{...account,blocked:true,limitReached:true}],now)).toEqual({state:'estimated',at:release});
 });
});
