// Source inventory only. Entries here do not grant access, nor prove end-to-end operation.
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
const files=execFileSync('git',['ls-files','-z','src'],{encoding:'utf8'}).split('\0').filter(Boolean).sort();
const tracked=new Set(files);
const source=p=>fs.readFileSync(p,'utf8');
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
const pages=Object.fromEntries(files.filter(p=>/^src\/app\/(admin|dashboard)\/(?:.*\/)?page\.tsx$/.test(p)).map(p=>{
 const text=source(p);
 return [p.slice(7,-9),{removed:/function Page\(\)\s*\{\s*notFound\(\)/.test(text),title:text.match(/title:\s*["']([^"']+)/)?.[1]?.split('|')[0].trim()??'',apiReferences:[...references(p)].sort()}]
}));
const output={pages,routes};
const json=JSON.stringify(output,null,2)+'\n';
const file='docs/max-inventario-paineis.json';
if(process.argv.includes('--check')){
 if(source(file).replaceAll('\r\n','\n')!==json)throw Error('Atualize o inventário com node scripts/max-panel-inventory.mjs');
}else fs.writeFileSync(file,json);
console.log({pages:Object.keys(pages).length,routes:Object.keys(routes).length,methods:Object.values(routes).flat().length,unknown:Object.keys(routes).filter(p=>!routes[p].length),references:new Set(Object.values(pages).flatMap(p=>p.apiReferences)).size});
