export function campaignPause(error:unknown) {
  const detail=error instanceof Error?error.message.slice(0,500):"Falha no envio oficial.";
  const code=error&&typeof error==="object"&&"code" in error?String(error.code):"send_error";
  const retry=error&&typeof error==="object"&&"retryAt" in error&&typeof error.retryAt==="string"&&Number.isFinite(Date.parse(error.retryAt))?error.retryAt:null;
  const diagnostic=error&&typeof error==='object'&&'diagnostic' in error?error.diagnostic:null;
  return {pause_code:code,pause_reason:detail,pause_details:diagnostic??null,paused_at:new Date().toISOString(),retry_after:retry,auto_resume:false};
}
/** A new check can wait longer than Meta's estimate, but never less. */
export function automaticCampaignPause(error:unknown,attempts=0,now=Date.now()) {
  const pause=campaignPause(error);
  const attempt=Math.min(1000000,Math.max(0,Number.isSafeInteger(attempts)?attempts:0)+1);
  const base=pause.pause_code==="template_refresh_pending"?60000:300000;
  const delay=Math.min(3600000,base*2**Math.min(attempt-1,6));
  return {...pause,auto_resume:true,auto_retry_attempts:attempt,retry_after:new Date(Math.max(now+delay,pause.retry_after?Date.parse(pause.retry_after):0)).toISOString()};
}
/** Only pre-send management failures with no message reservation can return to pending. */
export function retryableTemplateLookup(error:unknown,hasMessage:boolean){
  return !hasMessage&&!!error&&typeof error==="object"&&"code" in error&&["80008","template_refresh_pending"].includes(String(error.code))&&!("uncertain" in error&&error.uncertain===true);
}
