import {officialPhone} from "./whatsapp-policy";
import {campaignPhones} from "./whatsapp-workspace-policy";
export type CampaignContact = {phone:string; name:string};
export const campaignContactExample = "\ufeffnome;telefone\r\nMaria Exemplo;5511999990001\r\nJoão Exemplo;5521999990002\r\n";
/** CSV with explicit headers, or the existing phone-only text format. */
export function campaignContacts(value:unknown):CampaignContact[] {
  if(typeof value!=="string" || value.length>300000) throw new Error("Use um arquivo de até 300 KB.");
  const text=value.replace(/^\ufeff/,"").trim();
  if(!/^(?:"?nome"?|"?telefone"?)[;,\t\r\n]/i.test(text)) return campaignPhones(text).map(phone=>({phone,name:""}));
  const first=text.split(/\r?\n/)[0], separator=first.includes(";")?";":first.includes("\t")?"\t":",";
  const rows:string[][]=[]; let row:string[]=[],cell="",quoted=false;
  for(let i=0;i<=text.length;i++) {
    const c=text[i];
    if(c==='"') {if(quoted && text[i+1]==='"'){cell+='"';i++;}else if(quoted || !cell){quoted=!quoted;}else throw new Error("Aspas inválidas no CSV.");}
    else if((c===separator || c==='\n' || c===undefined)&&!quoted){row.push(cell.trim());cell="";if(c!==separator){if(row.some(Boolean))rows.push(row);row=[];}}
    else if(c!==undefined && (c!=='\r'||quoted))cell+=c;
  }
  if(quoted)throw new Error("Feche as aspas do arquivo CSV.");
  const headers=rows.shift()?.map(v=>v.toLowerCase())||[];
  if(headers.length>2 || !headers.includes("telefone") || headers.some(v=>!["nome","telefone"].includes(v)) || new Set(headers).size!==headers.length)throw new Error("Use as colunas nome e telefone do arquivo de exemplo.");
  if(!rows.length || rows.length>10000)throw new Error("Informe entre 1 e 10.000 contatos.");
  const contacts=new Map<string,CampaignContact>();
  rows.forEach((r,i)=>{
    if(r.length!==headers.length)throw new Error(`Revise as colunas da linha ${i+2}.`);
    let phone:string;try{phone=officialPhone(r[headers.indexOf("telefone")]);}catch{throw new Error(`Telefone inválido na linha ${i+2}. Use DDI e DDD, sem notação científica.`);}
    const name=headers.includes("nome")?r[headers.indexOf("nome")]:"";
    if(name.length>120 || /[\r\n\x00-\x1f]/.test(name))throw new Error(`Nome inválido na linha ${i+2}. Use até 120 caracteres.`);
    const old=contacts.get(phone);
    if(old?.name && name && old.name!==name)throw new Error(`O telefone da linha ${i+2} aparece com nomes diferentes.`);
    contacts.set(phone,{phone,name:name||old?.name||""});
  });
  return [...contacts.values()];
}
