import {campaignAttempts} from "./campaign-groups";
type PollCampaign = { recoveries?:PollCampaign[]; queue_entered_at?:string|null;queue_started_at?:string|null; status:string; scheduled_at?:string; updated_at?:string; auto_resume?:boolean; retry_after?:string|null };
/** UI refresh only. Provider receipts keep being ingested independently. */
export function campaignPollDelay(campaigns:PollCampaign[], now=Date.now()):number|null {
  const delays=campaignAttempts(campaigns).flatMap(c=>{
    if(c.status==='running'&&c.queue_entered_at&&!c.queue_started_at)return [30000];
    if(c.status==='running') return [Date.parse(c.scheduled_at||'')>now+60000 ? 60000 : 5000];
    if(c.status==='paused' && c.auto_resume) return [30000];
    if(!['completed','cancelled','paused'].includes(c.status)) return [];
    const changed=Date.parse(c.updated_at||'');
    if(!Number.isFinite(changed)) return [];
    const age=Math.max(0,now-changed);
    return age<15*60000?[60000]:age<24*3600000?[300000]:[];
  });
  return delays.length?Math.min(...delays):null;
}
export function campaignPollLabel(delay:number|null):string {
  return delay===null ? 'Atualização periódica encerrada. Use Atualizar para consultar novos recibos.' :
    `Atualização da tela a cada ${delay<60000?`${Math.ceil(delay/1000)} segundos`:`${Math.ceil(delay/60000)} minuto${delay>=120000?'s':''}`}, enquanto esta aba estiver visível.`;
}
