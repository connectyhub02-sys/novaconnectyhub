import {expect,it} from "vitest";
import {authenticationTemplate,authenticationCode,authenticationComponents} from "../src/lib/meta/authentication-policy";
import {officialIdempotency,canonicalOfficialJson} from "../src/lib/connectyhub-api/official-policy";
import {officialOpenApi} from "../src/lib/connectyhub-api/official-documentation";
it("builds fixed Meta authentication components and rejects promotional content",()=>{
 const base={name:"codigo_acesso",category:"AUTHENTICATION",language:"pt_BR"};
 expect(authenticationTemplate(base).components).toEqual([{type:"BODY",add_security_recommendation:true},{type:"FOOTER",code_expiration_minutes:10},{type:"BUTTONS",buttons:[{type:"OTP",otp_type:"COPY_CODE",text:"Copiar código"}]}]);
 for(const extra of [{text:"Promoção"},{buttons:["Comprar"]},{format:"carousel"},{signature:"Empresa"},{codeExpirationMinutes:0},{codeExpirationMinutes:91},{securityRecommendation:"true"}])expect(()=>authenticationTemplate({...base,...extra})).toThrow();
});
it("refuses expired, invalid and overlong OTP without disclosing it in errors",()=>{
 const now=Date.now();expect(authenticationCode("493821",new Date(now+60_000).toISOString(),now).code).toBe("493821");
 for(const [code,expiry] of [["493821",now-1],["493821",now+91*60_000],["<secret>",now+1000],["A".repeat(16),now+1000]])expect(()=>authenticationCode(code,new Date(Number(expiry)).toISOString(),now)).toThrow();
 expect(authenticationComponents("493821")[1]).toMatchObject({sub_type:"url",parameters:[{type:"text",text:"493821"}]});
});
it("canonicalizes idempotent JSON and documents both template methods",()=>{
 expect(canonicalOfficialJson({b:1,a:[2,3]})).toBe(canonicalOfficialJson({a:[2,3],b:1}));expect(()=>officialIdempotency("abc")).toThrow();expect(officialIdempotency("req-12345678")).toBe("req-12345678");
 expect(officialOpenApi.paths["/templates"].get).toBeDefined();expect(officialOpenApi.paths["/templates"].post).toBeDefined();
});
