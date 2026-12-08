import {inflateRawSync} from 'node:zlib';
import {calculateIntelligenceQuote,getIntelligenceService} from './catalog';
export const MAX_BATCH_ROWS=5000;
export const MAX_BATCH_BYTES=5*1024*1024;
export function sanitizeCsvCell(value:string){return /^[\s]*[=+\-@\t\r]/.test(value)?"'"+value:value;}
export function csvRows(text:string):string[][]{
 if(Buffer.byteLength(text)>MAX_BATCH_BYTES)throw new Error('INTELLIGENCE_FILE_TOO_LARGE');
 const delimiter=text.split(/\r?\n/,1)[0].includes(';')?';':',';
 const rows:string[][]=[];let row:string[]=[];let field='';let quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];
  if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else if(quoted||field==='')quoted=!quoted;else throw new Error('INTELLIGENCE_CSV_INVALID');}
  else if(!quoted&&(c===delimiter||c==='\n'||c==='\r')){row.push(field);field='';if(c!==delimiter){if(row.some(Boolean))rows.push(row);row=[];if(c==='\r'&&text[i+1]==='\n')i++;}}
  else field+=c;
  if(field.length>8000||row.length>64||rows.length>MAX_BATCH_ROWS+1)throw new Error('INTELLIGENCE_FILE_TOO_LARGE');
 }
 if(quoted)throw new Error('INTELLIGENCE_CSV_INVALID');row.push(field);if(row.some(Boolean))rows.push(row);
 return rows;
}
export function normalizeRows(table:string[][]){
 const headers=(table[0]??[]).map(h=>h.replace(/^\uFEFF/,'').trim());
 if(!headers.length||headers.length>64||headers.some(h=>!h||['__proto__','constructor','prototype'].includes(h))||new Set(headers).size!==headers.length||table.length<2||table.length>MAX_BATCH_ROWS+1)throw new Error('INTELLIGENCE_FILE_INVALID');
 const rows=table.slice(1).map(cells=>{if(cells.length>headers.length)throw new Error('INTELLIGENCE_CSV_INVALID');return Object.fromEntries(headers.map((h,i)=>[h,cells[i]??'']));});
 return {headers,rows,totalRows:rows.length};
}
export function parseCsvPreview(text:string,maxPreviewRows=10){const all=normalizeRows(csvRows(text));return {...all,rows:all.rows.slice(0,maxPreviewRows)};}
export function assertSafeZip(bytes:Buffer){
 let count=0,total=0;for(let i=0;i+46<bytes.length;i++){if(bytes.readUInt32LE(i)!==0x02014b50)continue;
  const size=bytes.readUInt32LE(i+24),nameLength=bytes.readUInt16LE(i+28),extra=bytes.readUInt16LE(i+30),comment=bytes.readUInt16LE(i+32);
  if(i+46+nameLength+extra+comment>bytes.length||size===0xffffffff)throw new Error('INTELLIGENCE_XLSX_INVALID');
  const name=bytes.subarray(i+46,i+46+nameLength).toString();if(/vbaProject|externalLinks/i.test(name))throw new Error('INTELLIGENCE_XLSX_ACTIVE_CONTENT');
  const localOffset=bytes.readUInt32LE(i+42),compressed=bytes.readUInt32LE(i+20),method=bytes.readUInt16LE(i+10);
  if(localOffset+30>bytes.length||bytes.readUInt32LE(localOffset)!==0x04034b50||(bytes.readUInt16LE(i+8)&1)!==0)throw new Error('INTELLIGENCE_XLSX_INVALID');
  const start=localOffset+30+bytes.readUInt16LE(localOffset+26)+bytes.readUInt16LE(localOffset+28);if(start+compressed>bytes.length||![0,8].includes(method))throw new Error('INTELLIGENCE_XLSX_INVALID');
  let inflated:Buffer;try{inflated=method===8?inflateRawSync(bytes.subarray(start,start+compressed),{maxOutputLength:Math.max(1,20*1024*1024-total)}):bytes.subarray(start,start+compressed);}catch{throw new Error('INTELLIGENCE_FILE_TOO_LARGE');}
  if(inflated.length!==size)throw new Error('INTELLIGENCE_XLSX_INVALID');
  total+=inflated.length;count++;if(total>20*1024*1024||count>512)throw new Error('INTELLIGENCE_FILE_TOO_LARGE');i+=45+nameLength+extra+comment;
 }if(!count)throw new Error('INTELLIGENCE_XLSX_INVALID');
}
export async function readBatchFile(bytes:Buffer,name:string){
 if(bytes.length>MAX_BATCH_BYTES)throw new Error('INTELLIGENCE_FILE_TOO_LARGE');
 if(/\.csv$/i.test(name))return normalizeRows(csvRows(bytes.toString('utf8')));
 if(!/\.xlsx$/i.test(name))throw new Error('INTELLIGENCE_FILE_TYPE');assertSafeZip(bytes);
 const {Workbook}=await import('exceljs');const wb=new Workbook();await wb.xlsx.load(bytes as never);
 if(wb.worksheets.length!==1)throw new Error('INTELLIGENCE_XLSX_ONE_SHEET_REQUIRED');
 const sheet=wb.worksheets[0];if(sheet.rowCount>MAX_BATCH_ROWS+1||sheet.columnCount>64)throw new Error('INTELLIGENCE_FILE_TOO_LARGE');
 const table:string[][]=[];sheet.eachRow(row=>{const cells:string[]=[];for(let i=1;i<=sheet.columnCount;i++){const cell=row.getCell(i);if(cell.formula)throw new Error('INTELLIGENCE_XLSX_FORMULA_DENIED');cells.push(cell.text);}table.push(cells);});return normalizeRows(table);
}
export function quoteBatchOperation(code:string,count:number,discount=0){const service=getIntelligenceService(code);if(!service)throw new Error('INTELLIGENCE_SERVICE_NOT_FOUND');return calculateIntelligenceQuote(service,count,discount);}
export function exportCsv(rows:Record<string,unknown>[]){const headers=Array.from(new Set(rows.flatMap(Object.keys)));return [headers,...rows.map(r=>headers.map(k=>String(r[k]??'')))].map(row=>row.map(v=>'"'+sanitizeCsvCell(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');}
