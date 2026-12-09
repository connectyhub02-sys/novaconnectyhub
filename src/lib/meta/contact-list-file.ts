import 'server-only';
import {assertSafeZip} from '@/lib/intelligence/batches';
import {contactTable,MAX_CONTACT_BYTES,MAX_CONTACT_ROWS,parseContactText} from './contact-list-policy';
export async function readContactFile(file:File){
 if(!file.size||file.size>MAX_CONTACT_BYTES)throw new Error('Use um arquivo preenchido de até 5 MB.');
 const bytes=Buffer.from(await file.arrayBuffer());
 if(/\.(csv|txt)$/i.test(file.name)){
  let text:string;try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw new Error('Não foi possível ler os acentos. No Excel, salve como CSV UTF-8 ou envie XLSX.');}return parseContactText(text,/\.txt$/i.test(file.name));
 }
 if(!/\.xlsx$/i.test(file.name))throw new Error('Formato inválido. Envie Excel (.xlsx), CSV UTF-8 ou TXT.');
 try{assertSafeZip(bytes);}catch{throw new Error('Planilha inválida ou muito grande. Salve uma cópia simples em XLSX ou CSV.');}
 const {Workbook}=await import('exceljs');const wb=new Workbook();try{await wb.xlsx.load(bytes as never);}catch{throw new Error('Planilha inválida. Salve uma nova cópia em XLSX ou CSV UTF-8.');}
 if(wb.worksheets.length!==1)throw new Error('Use uma planilha com uma única aba de contatos.');
 const sheet=wb.worksheets[0];if(sheet.rowCount>MAX_CONTACT_ROWS+1||sheet.columnCount>2)throw new Error('Use somente nome e telefone, com até 10.000 contatos.');
 const table:{line:number;cells:string[]}[]=[];
 sheet.eachRow((row,line)=>{const cells:string[]=[];for(let i=1;i<=sheet.columnCount;i++){const cell=row.getCell(i);if(cell.formula)throw new Error('A planilha contém fórmulas. Cole somente os valores antes de importar.');cells.push(typeof cell.value==='number'?String(cell.value):cell.text);}table.push({line,cells});});
 return contactTable(table);
}
