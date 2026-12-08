import {expect,it} from "vitest";
import {campaignContacts,campaignContactExample} from "../src/lib/meta/campaign-contacts";
it("round-trips the downloadable Excel CSV, preserving names",()=>{expect(campaignContacts(campaignContactExample)).toEqual([{name:"Maria Exemplo",phone:"5511999990001"},{name:"João Exemplo",phone:"5521999990002"}]);});
it("accepts legacy phones, quoted comma names, reversed columns and optional names",()=>{
 expect(campaignContacts("+55 (11) 99999-0001;5511999990001")).toEqual([{phone:"5511999990001",name:""}]);
 expect(campaignContacts('telefone,nome\n5511999990001,"Silva, Maria"')).toEqual([{phone:"5511999990001",name:"Silva, Maria"}]);
 expect(campaignContacts('nome;telefone\n;5511999990001')).toEqual([{phone:"5511999990001",name:""}]);
});
it("rejects conflicting duplicate names, malformed data, overflow and scientific notation",()=>{
 for(const raw of ['nome;telefone\nMaria;5.511E+12','nome;telefone\nA;5511999990001\nB;5511999990001','nome;telefone\nA;5511999990001;extra','nome;telefone\n"ab;5511999990001','nome;email\nA;a@b.com','nome;telefone\n'+ 'a'.repeat(121)+';5511999990001','1'.repeat(300001)])expect(()=>campaignContacts(raw)).toThrow();
});
