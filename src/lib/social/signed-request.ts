import {createHmac,timingSafeEqual} from 'node:crypto';

export function verifySocialSignedRequest(value:string,secret:string,now=Date.now()) {
  const parts=value.split('.');
  if(parts.length!==2||value.length>8192||!parts.every(v=>/^[A-Za-z0-9_-]+$/.test(v)))throw Error('Invalid signed request');
  const signature=Buffer.from(parts[0],'base64url'),expected=createHmac('sha256',secret).update(parts[1]).digest();
  if(signature.length!==expected.length||!timingSafeEqual(signature,expected))throw Error('Invalid signature');
  const payload=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));
  if(payload.algorithm!=='HMAC-SHA256'||typeof payload.user_id!=='string'||!/^\d{1,30}$/.test(payload.user_id)||!Number.isFinite(payload.issued_at)||payload.issued_at*1000>now+300000||payload.issued_at*1000<now-86400000)throw Error('Invalid signed request');
  return {userId:payload.user_id as string,issuedAt:payload.issued_at as number};
}
