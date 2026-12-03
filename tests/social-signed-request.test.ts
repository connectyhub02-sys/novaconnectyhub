import {createHmac} from 'node:crypto';
import {expect,it} from 'vitest';
import {verifySocialSignedRequest,socialDeletionReceipt,verifySocialDeletionReceipt} from '../src/lib/social/signed-request';
const secret='test-only-app-secret',now=Date.now();
function sign(payload:unknown) {
 const body=Buffer.from(JSON.stringify(payload)).toString('base64url');
 return `${createHmac('sha256',secret).update(body).digest('base64url')}.${body}`;
}
const valid={algorithm:'HMAC-SHA256',user_id:'123',issued_at:Math.floor(now/1000)};
it('provides a verifiable deletion receipt without a user identity',()=>{
 const issued=socialDeletionReceipt(secret,now);
 expect(verifySocialDeletionReceipt(issued.receipt,secret,now)).toEqual({code:issued.code,completedAt:now});
 expect(()=>verifySocialDeletionReceipt(issued.receipt+'x',secret,now)).toThrow();
 expect(()=>verifySocialDeletionReceipt(issued.receipt,secret,now+31*86400000)).toThrow();
 expect(issued.receipt).not.toContain(secret);
});
it('accepts only the subject authenticated by the app signature',()=>{
 expect(verifySocialSignedRequest(sign(valid),secret,now).userId).toBe('123');
 expect(()=>verifySocialSignedRequest(sign(valid),'other-secret',now)).toThrow();
 const forged=Buffer.from(JSON.stringify({...valid,user_id:'456'})).toString('base64url');
 expect(()=>verifySocialSignedRequest(sign(valid).split('.')[0]+'.'+forged,secret,now)).toThrow();
});
it('rejects stale, future, malformed and algorithm-confused revocations',()=>{
 for(const payload of [{...valid,issued_at:valid.issued_at-86401},{...valid,issued_at:valid.issued_at+301},{...valid,algorithm:'none'},{...valid,user_id:'123 OR 1=1'}])
  expect(()=>verifySocialSignedRequest(sign(payload),secret,now)).toThrow();
 for(const value of ['', 'x.y','x.y.z','a'.repeat(8193)])expect(()=>verifySocialSignedRequest(value,secret,now)).toThrow();
});
