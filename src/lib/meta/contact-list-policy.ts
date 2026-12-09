import {officialPhone} from './whatsapp-policy';
import type {CampaignContact} from './campaign-contacts';
export type ContactRow = {line:number;name:string;phone:string;status:'valid'|'duplicate'|'error';reason:string};
export type ContactReport = {contacts:CampaignContact[];rows:ContactRow[];valid:number;duplicates:number;errors:number;total:number};
export type ContactList = {id:string;name:string;revision:number;contact_count:number;created_at:string;updated_at:string;contacts?:CampaignContact[];report?:ContactRow[];campaigns?:{id:string;name:string;status:string;created_at:string}[]};
export const MAX_CONTACT_ROWS=10000;
export const MAX_CONTACT_BYTES=5*1024*1024;
export function contactListName(value:unknown){const name=typeof value==='string'?value.trim():'';if(!name||name.length>120||/[\x00-\x1f]/.test(name))throw new Error('Dê à lista um nome de até 120 caracteres.');return name;}
export function contactTable(table:{line:number;cells:string[]}[],phoneOnly=false):ContactReport{
 const first=table.findIndex(r=>r.cells.some(c=>c.trim()));if(first<0)throw new Error('Arquivo vazio. Baixe o modelo e preencha os contatos.');
 const headers=table[first].cells.map(c=>c.replace(/^\ufeff/,'').trim().toLowerCase());
 const hasHeader=headers.includes('telefone');
 if(!hasHeader&&!phoneOnly)throw new Error('Formato inválido. Use as colunas nome e telefone do modelo.');
 if(hasHeader&&(headers.length>2||new Set(headers).size!==headers.length||headers.some(h=>!['nome','telefone'].includes(h))))throw new Error('Formato inválido. Use somente as colunas nome e telefone.');
 const source=table.slice(hasHeader?first+1:first).filter(r=>r.cells.some(c=>c.trim()));
 if(!source.length||source.length>MAX_CONTACT_ROWS)throw new Error('A lista deve ter entre 1 e 10.000 linhas de contatos.');
 const rows:ContactRow[]=[],seen=new Map<string,number>();
 for(const row of source){
  const name=hasHeader?(row.cells[headers.indexOf('nome')]||'').trim():'',raw=(row.cells[hasHeader?headers.indexOf('telefone'):0]||'').trim();
  const item:ContactRow={line:row.line,name:name.slice(0,500),phone:raw.slice(0,120),status:'valid',reason:''};
  rows.push(item);
  try{
   if(row.cells.length!==(hasHeader?headers.length:1))throw new Error('Quantidade de colunas diferente do cabeçalho.');
   if(name.length>120||/[\x00-\x1f]/.test(name))throw new Error('Nome deve ter até 120 caracteres, sem quebras de linha.');
   const phone=officialPhone(raw);item.phone=phone;
   const previous=seen.get(phone);
   if(previous!==undefined){const old=rows[previous];
    if(old.status==='error'||(old.name&&name&&old.name!==name)){
     old.status='error';old.reason='Mesmo telefone associado a nomes diferentes. Confira o nome correto.';item.status='error';item.reason=old.reason;
    }else{if(!old.name&&name)old.name=name;item.status='duplicate';item.reason='Telefone repetido; será salvo uma única vez.';}
   }else seen.set(phone,rows.length-1);
  }catch(error){item.status='error';item.reason=(error as Error).message;}
 }
 // A conflict invalidates every occurrence, including earlier duplicates.
 for(const row of rows){const original=seen.get(row.phone);if(original!==undefined&&rows[original].status==='error'&&row.status==='duplicate'){row.status='error';row.reason=rows[original].reason;}}
 const contacts=rows.filter(r=>r.status==='valid').map(r=>({name:r.name,phone:r.phone}));
 return {contacts,rows,valid:contacts.length,duplicates:rows.filter(r=>r.status==='duplicate').length,errors:rows.filter(r=>r.status==='error').length,total:rows.length};
}
export function parseContactText(text:string,phoneOnly=false){
 if(text.length>MAX_CONTACT_BYTES)throw new Error('Use um arquivo de até 5 MB.');
 const clean=text.replace(/^\ufeff/,'');const first=clean.split(/\r?\n/,1)[0];const delimiter=first.includes(';')?';':first.includes('\t')?'\t':',';
 const table:{line:number;cells:string[]}[]=[];let cells:string[]=[],cell='',quoted=false,closed=false,line=1,start=1;
 for(let i=0;i<=clean.length;i++){const c=clean[i];
  if(c==='"'){if(quoted&&clean[i+1]==='"'){cell+='"';i++;}else if(quoted){quoted=false;closed=true;}else if(!cell&&!closed)quoted=true;else throw new Error('Formato CSV inválido: confira as aspas.');}
  else if(!quoted&&(c===delimiter||c==='\n'||c==='\r'||c===undefined)){cells.push(cell);cell='';closed=false;if(c!==delimiter){table.push({line:start,cells});cells=[];if(c==='\r'&&clean[i+1]==='\n')i++;line++;start=line;}}
  else if(c!==undefined){if(closed&&c.trim())throw new Error('Formato CSV inválido após as aspas.');if(!closed)cell+=c;if(c==='\n')line++;}
  if(cell.length>2000||cells.length>8||table.length>MAX_CONTACT_ROWS+100)throw new Error('Arquivo fora do formato esperado ou acima de 10.000 contatos.');
 }
 if(quoted)throw new Error('Formato CSV inválido: feche as aspas.');
 return contactTable(table,phoneOnly);
}
export function contactsCsv(contacts:CampaignContact[],safe=false){const cell=(v:string)=>'"'+(safe&&/^[\s]*[=+\-@]/.test(v)?"'"+v:v).replace(/"/g,'""')+'"';return '\ufeffnome;telefone\r\n'+contacts.map(c=>[cell(c.name),cell(c.phone)].join(';')).join('\r\n');}
export function contactReportCsv(rows:ContactRow[]){const cell=(v:string)=>'"'+(/^[\s]*[=+\-@]/.test(v)?"'"+v:v).replace(/"/g,'""')+'"';return '\ufefflinha;nome;telefone;resultado;motivo\r\n'+rows.map(r=>[String(r.line),r.name,r.phone,{valid:'Válido',duplicate:'Repetido',error:'Erro'}[r.status],r.reason].map(cell).join(';')).join('\r\n');}
