export type CapacityIssue={code:string;message:string;entity:string;calling:boolean};
export type AccountCapacity={
 id:string;identified:boolean;limit:number|null;unlimited:boolean;blocked:boolean;limitReached:boolean;
 observedRecipients:number|null;pendingRecipients:number|null;availableEstimate:number|null;
 observedAt:string|null;usageAt:string|null;nextObservedReleaseAt?:string|null;issues:CapacityIssue[];errors:string[];
 numbers:{id:string;label:string;quality:string;state:string;notices?:string[]}[];
};
export function capacityLimit(tier:unknown):number|null{
 const m=typeof tier==='string'?/^TIER_(\d+)(K|M)?$/.exec(tier):null;
 return m?Number(m[1])*(m[2]==='K'?1000:m[2]==='M'?1000000:1):null;
}
export function remainingCapacity(limit:number|null,used:number|null,pending:number|null,blocked:boolean){
 if(blocked)return 0;
 if(limit===null||used===null||pending===null)return null;
 return Math.max(0,limit-used-pending);
}
