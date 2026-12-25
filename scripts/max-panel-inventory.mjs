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
if(process.argv.includes('--check')){
 if(source(file).replaceAll('\r\n','\n')!==json)throw Error('Atualize o inventário com node scripts/max-panel-inventory.mjs');
}else fs.writeFileSync(file,json);
console.log({pages:Object.keys(pages).length,routes:Object.keys(routes).length,methods:Object.values(routes).flat().length,unknown:Object.keys(routes).filter(p=>!routes[p].length),references:new Set(Object.values(pages).flatMap(p=>p.apiReferences)).size});
