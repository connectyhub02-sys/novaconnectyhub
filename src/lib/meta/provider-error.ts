/** Preserve Meta's diagnostic fields without credentials, headers or request bodies. */
export function metaErrorDiagnostic(value: unknown, context: {httpStatus?:number; endpoint?:string; method?:string; secrets?:string[]} = {}) {
  const e=value && typeof value==='object' && !Array.isArray(value)?value as Record<string,unknown>:{};
  const clean=(value:unknown,limit=4000) => {
    if(typeof value!=='string')return undefined;
    let text=value;
    for(const secret of [...(context.secrets||[])].filter(Boolean).sort((a,b)=>b.length-a.length))text=text.split(secret).join('[oculto]');
    return text.replace(/(?:https?:\/\/)[^\s"<>]+/gi,'[URL omitida]').replace(/(?:Bearer\s+|(?:access_token|appsecret_proof|app_secret|authorization)\s*[:=]\s*)[^\s,;"}]+/gi,'[credencial omitida]').replace(/\bEAA[A-Za-z0-9_-]{20,}\b/g,'[token omitido]').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').slice(0,limit);
  };
  const data=e.error_data && typeof e.error_data==='object'?e.error_data as Record<string,unknown>:{};
  return {
    code:typeof e.code==='number'||typeof e.code==='string'?String(e.code).slice(0,40):undefined,
    message:clean(e.message),title:clean(e.title,500),type:clean(e.type,120),error_subcode:typeof e.error_subcode==='number'?e.error_subcode:undefined,
    error_data:{messaging_product:clean(data.messaging_product,50),details:clean(data.details)},
    fbtrace_id:clean(e.fbtrace_id,200),error_user_title:clean(e.error_user_title,300),error_user_msg:clean(e.error_user_msg),
    is_transient:typeof e.is_transient==='boolean'?e.is_transient:undefined,
    http_status:context.httpStatus,endpoint:context.endpoint,method:context.method,recorded_at:new Date().toISOString(),
  };
}
export type MetaErrorDiagnostic=ReturnType<typeof metaErrorDiagnostic>;

export class RecipientSelfSendError extends Error {
  readonly code='recipient_is_sender';
  constructor(){super('Não enviado: este contato é o próprio número remetente. Os demais contatos podem continuar.');}
}

/** Compare exact normalized or provider-confirmed identities; never guess phone aliases. */
export function assertNotSender(sender: string | undefined, phones: string[]) {
  const digits=(sender||'').replace(/[+ ()-]/g,'');
  if(digits && phones.includes(digits))throw new RecipientSelfSendError();
}
