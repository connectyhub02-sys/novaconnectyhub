import {it,expect} from "vitest";
import {campaignPollDelay} from "../src/lib/meta/campaign-polling";
const now=Date.parse('2026-12-10T14:00:00Z');
const completed=(age:number)=>({status:'completed',updated_at:new Date(now-age).toISOString()});
it('slows down after sending and retires completed history without affecting receipt ingestion',()=>{
 expect(campaignPollDelay([completed(0)],now)).toBe(60000);
 expect(campaignPollDelay([completed(15*60000)],now)).toBe(300000);
 expect(campaignPollDelay([completed(24*3600000)],now)).toBeNull();
 expect(campaignPollDelay([{status:'completed'},{status:'draft'}],now)).toBeNull();
 expect(campaignPollDelay([],now)).toBeNull();
});
it('keeps active sending fast and scheduled or automatically paused campaigns observable',()=>{
 expect(campaignPollDelay([completed(0),{status:'running'}],now)).toBe(5000);
 expect(campaignPollDelay([{status:'running',scheduled_at:new Date(now+3600000).toISOString()}],now)).toBe(60000);
 expect(campaignPollDelay([{status:'running',scheduled_at:new Date(now+30000).toISOString()}],now)).toBe(5000);
 expect(campaignPollDelay([{status:'paused',auto_resume:true}],now)).toBe(30000);
 expect(campaignPollDelay([{status:'paused',auto_resume:false}],now)).toBeNull();
});

it('keeps a nested recovery observable after its original campaign has completed',()=>{
 expect(campaignPollDelay([{...completed(48*3600000),recoveries:[{status:'running'}]}],now)).toBe(5000);
 expect(campaignPollDelay([{...completed(48*3600000),recoveries:[{status:'paused',auto_resume:true}]}],now)).toBe(30000);
});
