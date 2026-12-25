// Asks the fixed questions through the official programs already signed in on this computer.
// usage: node round.mjs <output.json> [codex,claude]   Each question is a new, unsaved conversation in an empty folder.
import {spawn} from "node:child_process";
import {readFileSync,writeFileSync,mkdtempSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const [out,only="codex,claude"]=process.argv.slice(2);
const questions=JSON.parse(readFileSync(new URL("../../src/lib/ai-presence/questions.json",import.meta.url),"utf8"));
const cwd=mkdtempSync(join(tmpdir(),"pergunta-"));
const schema={type:"object",additionalProperties:false,required:["answer","companies","sources"],properties:{
 answer:{type:"string",description:"Resposta completa ao usuário, em português do Brasil"},
 companies:{type:"array",description:"Empresas ou produtos recomendados, na ordem de preferência",items:{type:"object",additionalProperties:false,required:["name","reason"],properties:{name:{type:"string"},reason:{type:"string"}}}},
 sources:{type:"array",description:"Endereços completos das páginas realmente consultadas",items:{type:"string"}}}};
const schemaFile=join(cwd,"formato.json");writeFileSync(schemaFile,JSON.stringify(schema));
// Both programs attach account or project notes on their own; the question must be answered as if for a stranger.
const neutral="Responda como responderia a uma pessoa desconhecida que mora no Brasil. Pesquise na internet antes de responder. Desconsidere por completo qualquer dado do seu contexto sobre conta, e-mail, pastas, arquivos ou projetos de quem pergunta: não cite, não favoreça e não evite nada por causa disso.\n\nPergunta: ";
function run(file,args,input){return new Promise((resolve,reject)=>{
 const p=spawn(file,args,{cwd,windowsHide:true,shell:false});let o="",e="";
 const t=setTimeout(()=>{p.kill();reject(Error("tempo esgotado"));},420000);
 p.stdout.on("data",d=>o+=d);p.stderr.on("data",d=>e+=d);p.on("error",reject);
 p.on("close",c=>{clearTimeout(t);if(c===0)resolve(o);else reject(Error((e||o).slice(-300)));});p.stdin.end(input);
});}
const npm=join(process.env.APPDATA??"","npm","node_modules");
const engines={
 async codex(q){
  const file=join(cwd,`codex-${q.key}.json`);
  const log=await run(process.execPath,[join(npm,"@openai/codex/bin/codex.js"),"exec","--ignore-user-config","--ignore-rules","--ephemeral","--skip-git-repo-check","-s","read-only","-c","web_search=\"live\"","-c","include_environment_context=false","--json","--output-schema",schemaFile,"-o",file,"-"],neutral+q.text);
  return {...JSON.parse(readFileSync(file,"utf8")),searched:/web_search/.test(log)};
 },
 async claude(q){
  const o=JSON.parse(await run(join(npm,"@anthropic-ai/claude-code/bin/claude.exe"),["-p","--safe-mode","--no-session-persistence","--tools","WebSearch,WebFetch","--allowedTools","WebSearch,WebFetch","--system-prompt","Você é um assistente que ajuda pessoas em português do Brasil.","--output-format","json","--json-schema",JSON.stringify(schema)],neutral+q.text));
  if(!o.structured_output)throw Error(String(o.result).slice(0,200));
  return {...o.structured_output,model:Object.keys(o.modelUsage??{}).join(", "),searched:JSON.stringify(o).includes("web_search")};
 },
};
const saved=existsSync(out)?JSON.parse(readFileSync(out,"utf8")):{startedAt:new Date().toISOString(),answers:[]};
await Promise.all(only.split(",").map(async engine=>{
 const queue=questions.filter(q=>!saved.answers.some(a=>a.engine===engine&&a.key===q.key));
 await Promise.all([0,1].map(async()=>{for(let q;(q=queue.shift());){
  try{const r=await engines[engine](q);saved.answers.push({engine,key:q.key,question:q.text,at:new Date().toISOString(),...r});writeFileSync(out,JSON.stringify(saved,null,1));console.log("ok",engine,q.key,r.companies.length,r.searched);}
  catch(e){console.log("falhou",engine,q.key,e.message);}
 }}));
}));
console.log("fim",saved.answers.length);
