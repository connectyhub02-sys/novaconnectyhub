/** Display-only clock. Never schedules work or calls Meta. */
export function campaignCountdown(c:{status:string;scheduled_at:string;auto_resume?:boolean;retry_after?:string|null;queue_entered_at?:string|null;queue_started_at?:string|null},now:number){
  if(!now)return null;
  const retry=c.status==='paused'&&c.auto_resume;
  const scheduled=c.status==='running'&&Date.parse(c.scheduled_at)>now;
  const target=retry?Date.parse(c.retry_after??''):scheduled?Date.parse(c.scheduled_at):NaN;
  const seconds=Number.isFinite(target)?Math.max(0,Math.ceil((target-now)/1000)):0;
  if(!retry&&!scheduled&&!(c.status==='running'&&c.queue_entered_at&&!c.queue_started_at))return null;
  const time=[Math.floor(seconds/3600),Math.floor(seconds%3600/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
  return {time:seconds>0?time:null,label:seconds>0?(retry?'Próxima tentativa automática em':'Horário programado em'):(retry?'Aguardando a próxima tentativa':'Horário atingido · aguardando fila e capacidade'),retry};
}
