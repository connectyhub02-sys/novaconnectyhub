import {createHmac,timingSafeEqual,randomUUID} from 'node:crypto';

/** Receipt contains no user identifier, token or profile data. */
export function socialDeletionReceipt(secret:string,now=Date.now()) {
  const code=randomUUID(),body=Buffer.from(JSON.stringify({code,completedAt:now})).toString('base64url');
  return {code,receipt:`${body}.${createHmac('sha256',secret).update(`deletion-receipt:${body}`).digest('base64url')}`};
}
export function verifySocialDeletionReceipt(receipt:string,secret:string,now=Date.now()) {
  const [body,signature,...extra]=receipt.split('.');
  if(!body||!signature||extra.length||receipt.length>1024)throw Error('Invalid receipt');
  const supplied=Buffer.from(signature,'base64url'),expected=createHmac('sha256',secret).update(`deletion-receipt:${body}`).digest();
  if(supplied.length!==expected.length||!timingSafeEqual(supplied,expected))throw Error('Invalid receipt');
  const value=JSON.parse(Buffer.from(body,'base64url').toString('utf8'));
  if(typeof value.code!=='string'||!/^[0-9a-f-]{36}$/.test(value.code)||!Number.isFinite(value.completedAt)||value.completedAt>now+300000||value.completedAt<now-30*86400000)throw Error('Expired receipt');
  return {code:value.code as string,completedAt:value.completedAt as number};
}

export function verifySocialSignedRequest(value:string,secret:string,now=Date.now()) {
  const parts=value.split('.');
  if(parts.length!==2||value.length>8192||!parts.every(v=>/^[A-Za-z0-9_-]+$/.test(v)))throw Error('Invalid signed request');
  const signature=Buffer.from(parts[0],'base64url'),expected=createHmac('sha256',secret).update(parts[1]).digest();
  if(signature.length!==expected.length||!timingSafeEqual(signature,expected))throw Error('Invalid signature');
  const payload=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));
  if(payload.algorithm!=='HMAC-SHA256'||typeof payload.user_id!=='string'||!/^\d{1,30}$/.test(payload.user_id)||!Number.isFinite(payload.issued_at)||payload.issued_at*1000>now+300000||payload.issued_at*1000<now-86400000)throw Error('Invalid signed request');
  return {userId:payload.user_id as string,issuedAt:payload.issued_at as number};
}
