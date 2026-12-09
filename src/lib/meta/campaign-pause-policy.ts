export function campaignPause(error:unknown) {
  const detail=error instanceof Error?error.message.slice(0,500):"Falha no envio oficial.";
  const code=error&&typeof error==="object"&&"code" in error?String(error.code):"send_error";
  const retry=error&&typeof error==="object"&&"retryAt" in error&&typeof error.retryAt==="string"&&Number.isFinite(Date.parse(error.retryAt))?error.retryAt:null;
  return {pause_code:code,pause_reason:detail,paused_at:new Date().toISOString(),retry_after:retry};
}
/** Only pre-send management failures with no message reservation can return to pending. */
export function retryableTemplateLookup(error:unknown,hasMessage:boolean){
  return !hasMessage&&!!error&&typeof error==="object"&&"code" in error&&["80008","template_refresh_pending"].includes(String(error.code))&&!("uncertain" in error&&error.uncertain===true);
}
