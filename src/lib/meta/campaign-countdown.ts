import type {AccountCapacity} from './account-capacity-policy';

/** Display-only clock. Never schedules work or calls Meta. */
export function campaignCountdown(c:{status:string;scheduled_at:string;auto_resume?:boolean;retry_after?:string|null;queue_entered_at?:string|null;queue_started_at?:string|null},now:number){
  if(!now)return null;
  const retry=c.status==='paused'&&c.auto_resume;
  const scheduled=c.status==='running'&&Date.parse(c.scheduled_at)>now;
  const target=retry?Date.parse(c.retry_after??''):scheduled?Date.parse(c.scheduled_at):NaN;
  const seconds=Number.isFinite(target)?Math.max(0,Math.ceil((target-now)/1000)):0;
  if(!retry&&!scheduled&&!(c.status==='running'&&c.queue_entered_at&&!c.queue_started_at))return null;
  const time=[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
  return {time:seconds>0?time:null,label:seconds>0?(retry?'Próxima verificação em':'Horário programado em'):(retry?'Aguardando nova verificação':'Horário atingido · aguardando fila e capacidade'),retry};
}

/** Match the sender's account; a retry deadline is never a release forecast. */
export function campaignReleaseForecast(phone:string,accounts:AccountCapacity[],now:number,error?:string){
  const account=accounts.find(a=>a.numbers.some(n=>n.id===phone));
  if(error||!account?.identified||account.errors.length)return {state:'unknown' as const,at:null};
  if(!account.blocked&&(account.unlimited||(account.availableEstimate??0)>0))return {state:'available' as const,at:null};
  if(account.blocked&&!account.limitReached)return {state:'restricted' as const,at:null};
  const at=account.nextObservedReleaseAt;
  if(!at||!Number.isFinite(Date.parse(at)))return {state:'unknown' as const,at:null};
  return {state:Date.parse(at)>now?'estimated' as const:'elapsed' as const,at};
}
