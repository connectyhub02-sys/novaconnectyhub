// Runs before every build (package.json, prebuild), so the published map always matches the published code.
// Source inventory only. Entries here do not grant access, nor prove end-to-end operation.
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
// The image build has no git history, so the folder itself is the source.
const files=fs.readdirSync('src',{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>path.posix.join(e.parentPath.replaceAll('\\','/'),e.name)).sort();
const tracked=new Set(files);
const source=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n');
const http=/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/;
function methods(p){
 const names=new Set();
 const add=n=>{if(n&&http.test(n.text))names.add(n.text)};
 for(const s of ts.createSourceFile(p,source(p),ts.ScriptTarget.Latest,true).statements){
  if(ts.isExportDeclaration(s)&&s.exportClause&&ts.isNamedExports(s.exportClause))s.exportClause.elements.forEach(e=>add(e.name));
  if(!s.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword))continue;
  if(ts.isFunctionDeclaration(s))add(s.name);
  if(ts.isVariableStatement(s))s.declarationList.declarations.forEach(d=>ts.isObjectBindingPattern(d.name)?d.name.elements.forEach(e=>add(e.name)):add(d.name));
 }
 return [...names].sort();
}
const routes=Object.fromEntries(files.filter(p=>/^src\/app\/api\/(admin|dashboard)\/.*\/route\.ts$/.test(p)).map(p=>[p.slice(7,-9),methods(p)]));
function references(file,seen=new Set(),out=new Set()){
 if(seen.has(file))return out;
 seen.add(file);
 const text=source(file);
 for(const [,route] of text.matchAll(/['"\x60](\/api\/(?:admin|dashboard)\/[a-z0-9/_-]+)/gi)){
  if(routes[route])out.add(route);
 }
 for(const dep of ts.preProcessFile(text,true,true).importedFiles){
  const name=dep.fileName;
  if(!name.startsWith('@/')&&!name.startsWith('.'))continue;
  const base=name.startsWith('@/')?'src/'+name.slice(2):path.posix.join(path.posix.dirname(file),name);
  if(!base.startsWith('src/components/')||base.endsWith('/connecty-shell'))continue;
  const child=['.tsx','.ts','/index.tsx','/index.ts'].map(s=>base+s).find(p=>tracked.has(p));
  if(child)references(child,seen,out);
 }
 return out;
}
const pageFiles=files.filter(p=>/^src\/app\/(admin|dashboard)\/(?:.*\/)?page\.tsx$/.test(p));
const parts=new Map(pageFiles.map(p=>{const seen=new Set();references(p,seen);return [p,seen]}));
const uses=new Map();
for(const seen of parts.values())for(const f of seen)uses.set(f,(uses.get(f)??0)+1);
// Shared pieces (buttons, cards) would mark every screen as changed.
const stamp=p=>{const h=createHash('sha256');for(const f of [...parts.get(p)].sort())if(uses.get(f)<=8)h.update(f+'\n'+source(f)+'\n');return h.digest('hex').slice(0,10)};
const pages=Object.fromEntries(pageFiles.map(p=>{
 const text=source(p);
 return [p.slice(7,-9),{removed:/function Page\(\)\s*\{\s*notFound\(\)/.test(text),title:text.match(/title:\s*["']([^"']+)/)?.[1]?.split('|')[0].trim()??'',apiReferences:[...references(p)].sort(),stamp:stamp(p)}]
}));
const output={pages,routes};
const json=JSON.stringify(output,null,2)+'\n';
const file='src/lib/panel-map/inventory.json';
// What each route accepts, read from its own source. Max finds here the name of an action and its fields.
const fieldsIn=text=>[...new Set([...text.matchAll(/\b(?:body|b|p|input|data|raw|payload)\??\.([a-zA-Z_]\w*)(?!\w*\()/g)].map(m=>m[1]))]
 .filter(f=>!['action','data','error','success','get','has','ok','status','refused','body','map','filter','length'].includes(f));
// Files that a method receives. It may read them itself or hand the request to another function of the same file.
function form(text,part){
 const all=[...text.matchAll(/^(?:export )?(?:async )?function (\w+)/gm)];
 const bodies=new Map(all.map((m,i)=>[m[1],text.slice(m.index,all[i+1]?.index)]));
 // The last method of a file would otherwise carry every helper written below it.
 const next=part.slice(1).search(/^(?:export )?(?:async )?function \w+/m);if(next>=0)part=part.slice(0,next+1);
 const seen=new Set();
 const reach=piece=>{for(const [name,body] of bodies)if(!seen.has(name)&&!piece.startsWith(body)&&new RegExp('\\b'+name+'\\b').test(piece.replace(/^.*function \w+/,''))){seen.add(name);reach(body)}};
 reach(part);
 const whole=[part,...[...seen].map(n=>bodies.get(n))].join('\n');
 if(!/\.formData\(\)/.test(whole))return null;
 const names=[...new Set([...whole.matchAll(/(?:\b(?:formData|form)\??|formData\(\)\))\.(?:get|getAll|has)\(\s*["'](\w+)["']/g)].map(m=>m[1]))];
 const isFile=n=>/^(files?|avatar|logo)$/.test(n);
 return {files:names.filter(isFile),fields:names.filter(n=>!isFile(n)),...(/\brequest\.json\(\)/.test(whole)?{json:true}:{})};
}
function contract(route){
 const text=source('src/app'+route+'/route.ts');
 const starts=[...text.matchAll(/export (?:async function|const) (GET|POST|PUT|PATCH|DELETE)\b/g)].map(m=>({name:m[1],at:m.index}));
 const out={};
 for(const [i,s] of starts.entries()){
  const part=text.slice(s.at,starts[i+1]?.at);
  const marks=[...part.matchAll(/(?:\baction\s*===\s*|case\s+|get\("view"\)\s*===\s*|view\s*===\s*)["']([\w.-]+)["']/g)];
  const named={};
  for(const [n,m] of marks.entries()){
   const piece=part.slice(m.index,Math.min(marks[n+1]?.index??part.length,m.index+1600));
   // "*": the whole request goes to another function, so there may be more fields than the ones listed.
   named[m[1]]=[...new Set([...(named[m[1]]??[]),...fieldsIn(piece),...(/[(,]\s*(?:b|body)\s*[),]/.test(piece)?['*']:[])])];
  }
  const params=[...new Set([...part.matchAll(/(?:searchParams|params|\bp|\bq)\.(?:get|getAll)\("([\w-]+)"\)/g)].map(m=>m[1]))];
  const sent=s.name==='GET'?null:form(text,part);
  const fields=s.name==='GET'?[]:fieldsIn(marks.length?part.slice(0,marks[0].index):part);
  out[s.name]={...(params.length?{params}:{}),...(fields.length?{fields}:{}),...(marks.length?{actions:named}:{}),...(sent?{form:sent}:{})};
 }
 return out;
}
const written=[[file,json],
 ['src/lib/max-panel/contracts.json',JSON.stringify(Object.fromEntries(Object.keys(routes).map(r=>[r,contract(r)])),null,1)+'\n'],
 ['src/lib/max-panel/handlers.ts','// Written by scripts/max-panel-inventory.mjs before every build. Do not edit.\nexport const panelHandlers: Record<string, () => Promise<Record<string, unknown>>> = {\n'+
  Object.keys(routes).map(r=>`  ${JSON.stringify(r)}: () => import(${JSON.stringify('@/app'+r+'/route')}),`).join('\n')+'\n};\n'],
];
if(process.argv.includes('--check')){
 for(const [path,text] of written)if(source(path)!==text)throw Error('Atualize o inventário com node scripts/max-panel-inventory.mjs');
}else for(const [path,text] of written)fs.writeFileSync(path,text);
console.log({pages:Object.keys(pages).length,routes:Object.keys(routes).length,methods:Object.values(routes).flat().length,unknown:Object.keys(routes).filter(p=>!routes[p].length),references:new Set(Object.values(pages).flatMap(p=>p.apiReferences)).size});
