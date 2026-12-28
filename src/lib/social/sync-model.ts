import type {Target} from './publishing-policy';
export const syncNetworks=['facebook','instagram','youtube','tiktok','threads','x','linkedin'] as const satisfies readonly Target[];
export type SyncNetwork=typeof syncNetworks[number];
export const isSyncNetwork=(value:unknown):value is SyncNetwork=>syncNetworks.includes(value as SyncNetwork);
/** waiting: connected and not read yet · reading: history arriving · ready · failed: the last reading did not finish. */
export type SyncStatus={network:SyncNetwork;state:'waiting'|'reading'|'ready'|'failed';posts:number;updatedAt:string|null;error?:string};
export function syncAge(updatedAt:string|null,now:number){
  if(!updatedAt)return 'ainda não atualizado';
  const minutes=Math.max(0,Math.floor((now-Date.parse(updatedAt))/60_000));
  if(minutes<1)return 'agora mesmo';
  if(minutes<60)return `há ${minutes} min`;
  const hours=Math.floor(minutes/60);
  return hours<24?`há ${hours} h`:`há ${Math.floor(hours/24)} ${Math.floor(hours/24)===1?'dia':'dias'}`;
}
const MINUTE=60_000,NEW_POST_MS=48*60*MINUTE;
/** For how long a number is still good to show. A new post changes fast; X charges for each reading and never shortens. */
export function metricsMaxAge(network:Target,postedAt:string|null|undefined,now:number,asked=false){
  if(network==='x')return 60*MINUTE;
  if(asked)return 5*MINUTE;
  return postedAt&&now-Date.parse(postedAt)<NEW_POST_MS?15*MINUTE:60*MINUTE;
}
/** On an open screen, whether this number is to be asked again by itself. X only when the person opens or asks. */
export const metricsDue=(network:Target,postedAt:string|null|undefined,askedAt:number|undefined,now:number)=>
  askedAt===undefined||(network!=='x'&&now-askedAt>=metricsMaxAge(network,postedAt,now));
