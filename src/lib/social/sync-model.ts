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
