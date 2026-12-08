import {it,expect} from 'vitest';
import {Workbook} from 'exceljs';
import {readBatchFile,exportCsv,parseCsvPreview} from '@/lib/intelligence/batches';
import {intelligenceOpenApi} from '@/lib/intelligence/openapi';
it('preserves quoted multiline CSV and phone input, neutralizes formulas only on export',async()=>{
 const file='nome,telefone,nota\r\n"Ana, Maria",+5511999998888,"Linha 1\nLinha 2"';
 const parsed=await readBatchFile(Buffer.from(file),'clientes.csv');
 expect(parsed.rows[0]).toEqual({nome:'Ana, Maria',telefone:'+5511999998888',nota:'Linha 1\nLinha 2'});
 expect(exportCsv([{nome:'=1+1',telefone:'+5511999998888'}])).toContain('"\'=1+1"');
 expect(()=>parseCsvPreview('cpf,cpf\n1,2')).toThrow('INTELLIGENCE_FILE_INVALID');
 expect(()=>parseCsvPreview('nome\n"incompleto')).toThrow('INTELLIGENCE_CSV_INVALID');
});
it('reads real XLSX and rejects formulas or multiple worksheets',async()=>{
 const workbook=new Workbook();const sheet=workbook.addWorksheet('Leads');sheet.addRows([['cpf','nome'],['00000000000','Teste']]);
 const bytes=Buffer.from(await workbook.xlsx.writeBuffer());
 expect((await readBatchFile(bytes,'leads.xlsx')).rows[0].cpf).toBe('00000000000');
 sheet.getCell('B2').value={formula:'1+1',result:2};
 await expect(readBatchFile(Buffer.from(await workbook.xlsx.writeBuffer()),'bad.xlsx')).rejects.toThrow('INTELLIGENCE_XLSX_FORMULA_DENIED');
 sheet.getCell('B2').value='Teste';workbook.addWorksheet('Extra');
 await expect(readBatchFile(Buffer.from(await workbook.xlsx.writeBuffer()),'multi.xlsx')).rejects.toThrow('INTELLIGENCE_XLSX_ONE_SHEET_REQUIRED');
});
it('documents existing endpoints, bearer authentication and budgeted execution',()=>{
 expect(intelligenceOpenApi.components.securitySchemes.ConsultationKey.scheme).toBe('bearer');
 expect(intelligenceOpenApi.paths['/api/v1/intelligence/execute'].post.requestBody.content['application/json'].schema.properties.maxCredits.minimum).toBe(0);
 expect(intelligenceOpenApi.paths).toHaveProperty('/api/v1/intelligence/batches');
});
