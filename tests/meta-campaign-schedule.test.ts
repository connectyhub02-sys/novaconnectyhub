import {describe,it,expect} from "vitest";
import {campaignScheduledAt,localScheduleToIso} from "../src/lib/meta/campaign-schedule";
const now=Date.parse("2026-12-07T15:00:00Z");
describe("campaign scheduling",()=>{
  it("distinguishes immediate confirmation from a future instant and preserves timezone offsets",()=>{
    expect(campaignScheduledAt(null,now)).toBeNull();
    expect(campaignScheduledAt(undefined,now)).toBeNull();
    expect(campaignScheduledAt("2026-12-08T09:00:00-03:00",now)).toBe("2026-12-08T12:00:00.000Z");
  });
  it("rejects past dates, ambiguous timestamps and schedules beyond a year",()=>{
    for(const value of ["2026-12-07T15:00:00Z","2026-12-06T15:00:00Z","2026-12-08T09:00","invalid",123,"2027-12-09T09:00:00Z","2027-02-30T09:00:00Z","2026-12-08T24:00:00Z"])
      expect(()=>campaignScheduledAt(value,now)).toThrow();
  });
  it("requires valid calendar dates and converts the displayed local time to an instant",()=>{
    expect(localScheduleToIso("2026-12-08","09:00",now)).toBe(new Date(2026,11,8,9,0).toISOString());
    for(const [day,time] of [["","09:00"],["2026-12-08",""],["2027-02-30","09:00"],["2026-12-08","25:00"]])
      expect(()=>localScheduleToIso(day,time,now)).toThrow();
  });
});
