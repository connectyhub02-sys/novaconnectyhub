import {expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
import {Workbook} from 'exceljs';
import {readContactFile} from '../src/lib/meta/contact-list-file';
import {parseContactText,contactReportCsv} from '../src/lib/meta/contact-list-policy';
it('classifies every row, normalizes phones, keeps names linked and excludes duplicates',()=>{
 const result=parseContactText('nome;telefone\r\nMaria;+55 (11) 99999-0001\r\nMaria;5511999990001\r\nJoão;5521999990002\r\nInválido;abc');
 expect(result).toMatchObject({valid:2,duplicates:1,errors:1,total:4,contacts:[{name:'Maria',phone:'5511999990001'},{name:'João',phone:'5521999990002'}]});expect(result.rows[3].line).toBe(5);
});
it('excludes every occurrence of a phone with conflicting names',()=>{
 const result=parseContactText('nome;telefone\nMaria;5511999990001\nMaria;5511999990001\nJoão;5511999990001');expect(result.valid).toBe(0);expect(result.errors).toBe(3);
});
it('rejects wrong structure and malformed CSV, permits zero valid rows only as a report',()=>{
 for(const text of ['email;telefone\na@b.com;5511999990001','nome;telefone;idade\nA;5511999990001;1','nome;telefone\n"A;123','sem cabeçalho'])expect(()=>parseContactText(text)).toThrow();
 expect(parseContactText('nome;telefone\nA;not-phone').valid).toBe(0);
 expect(parseContactText('5511999990001\n5521999990002',true).valid).toBe(2);
});
it('reads quoted fields, reversed columns and empty optional names without guessing country',()=>{
 const r=parseContactText('telefone,nome\n"+55 11 99999-0001","Maria, Silva"\n5521999990002,');expect(r.contacts).toEqual([{phone:'5511999990001',name:'Maria, Silva'},{phone:'5521999990002',name:''}]);
 expect(contactReportCsv([{line:2,name:'=BAD()',phone:'+55',status:'error',reason:'Erro'}])).toContain("'=BAD()");
});
it('bounds input size and row count',()=>{
 expect(()=>parseContactText('nome;telefone\n'+'A;5511999990001\n'.repeat(10001))).toThrow();
});
it('reads a real XLSX with numeric phones and refuses formulas and extra worksheets',async()=>{
 const wb=new Workbook(),sheet=wb.addWorksheet('Contatos');sheet.addRows([['nome','telefone'],['Maria',5511999990001],['João','invalido']]);
 const read=async()=>readContactFile(new File([await wb.xlsx.writeBuffer() as ArrayBuffer],'contatos.xlsx'));
 expect(await read()).toMatchObject({valid:1,errors:1,contacts:[{name:'Maria',phone:'5511999990001'}]});
 sheet.getCell('A2').value={formula:'1+1',result:2};await expect(read()).rejects.toThrow('fórmulas');sheet.getCell('A2').value='Maria';wb.addWorksheet('Outra');await expect(read()).rejects.toThrow('única aba');
});
