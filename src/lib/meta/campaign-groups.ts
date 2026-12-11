/** One level: a recovery cannot itself be recovered. Keep original attempt counts intact. */
export function campaignAttempts<T extends {recoveries?:T[]}>(campaigns:T[]):T[] {
  return campaigns.flatMap(c=>[c,...(c.recoveries??[])]);
}
export type CampaignResultSummary = {
  total:number;
  counts:Record<string,number>;
  recovered:number;
  recovery_reserved:number;
  recovery_exhausted:number;
  recovery_eligible:number;
};
