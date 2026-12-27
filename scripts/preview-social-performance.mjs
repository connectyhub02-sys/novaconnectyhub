// Shows the performance tab inside the real panel frame, from saved answers of the performance route. It never calls production.
// Usage: PERFORMANCE_DATA=<folder with perf-<shell>-<days>.json> node scripts/preview-social-performance.mjs
import {createServer} from 'vite';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
const repo=process.cwd(),directory=path.join(repo,'tmp/social-performance-ui'),data=process.env.PERFORMANCE_DATA;
if(!data)throw Error('Informe PERFORMANCE_DATA.');
await mkdir(directory,{recursive:true});
const file=(name,text)=>writeFile(path.join(directory,name),text);
await file('index.html','<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Desempenho (cópia)</title><div id="root"></div><script type="module" src="/entry.tsx"></script></html>');
await file('image.tsx',"import React from 'react';export default function Image({fill,priority,unoptimized,...props}){return <img {...props}/>;}");
await file('link.tsx',"import React from 'react';export default function Link({children,prefetch,...props}){return <a {...props}>{children}</a>;}");
await file('navigation.ts',"const router={push:()=>{},refresh:()=>{},replace:()=>{},prefetch:()=>{}};export const useRouter=()=>router;export const usePathname=()=>window.__path;export const useSearchParams=()=>new URLSearchParams();export const redirect=()=>{};");
await file('entry.tsx',`import React from 'react';import {createRoot} from 'react-dom/client';import '@/app/globals.css';
import {PlatformProductsConsole} from '@/components/connectyhub-os/platform-products-console';import {TooltipProvider} from '@/components/ui/tooltip';import {SocialContentBrowser} from '@/components/connectyhub-os/social-content-browser';import {ConnectyShell} from '@/components/connectyhub-os/connecty-shell';import {SocialPerformance} from '@/components/connectyhub-os/social-performance';import {SocialTabs} from '@/components/connectyhub-os/social-tabs';import {socialNavigation,socialPath} from '@/lib/social/policy';
const shell=new URLSearchParams(location.search).get('shell')==='client'?'client':'admin';window.__path=socialPath(shell,'desempenho');
const products=new URLSearchParams(location.search).get('screen')==='produtos';if(products)window.__path='/admin/produtos-connectyhub';
const root=createRoot(document.getElementById('root'));const nothing=()=>{};if(new URLSearchParams(location.search).get('screen')==='publicacoes')root.render(<ConnectyShell mode={shell} activeHref={window.__path} isPlatformAdmin workspaceName="ConnectyHub"><SocialTabs items={socialNavigation(shell).filter(i=>!['contas','calendario'].includes(i.key))} active="publicacoes"/><SocialContentBrowser companyId="copia" shell={shell} calendar={false} posts={[]} deliveries={[]} media={[]} onOpen={nothing} onCreate={nothing} canManage/></ConnectyShell>);else if(products)root.render(<TooltipProvider><ConnectyShell mode="admin" activeHref={window.__path} isPlatformAdmin workspaceName="ConnectyHub"><PlatformProductsConsole catalog={{schemaReady:true,products:[],imports:[],commissions:[],settings:{configured:false,categories:['Serviços'],attributes:[]}} as never}/></ConnectyShell></TooltipProvider>);else root.render(<ConnectyShell mode={shell} activeHref={window.__path} isPlatformAdmin={shell==='admin'} workspaceName="ConnectyHub"><SocialTabs items={socialNavigation(shell).filter(i=>!['contas','calendario'].includes(i.key))} active="desempenho"/><SocialPerformance companyId="copia" shell={shell}/></ConnectyShell>);`);
const api={name:'saved-answers',configureServer(server){server.middlewares.use('/api/',async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');res.setHeader('Content-Type','application/json');
  if(!url.pathname.endsWith('/social/performance')){res.statusCode=404;return res.end('{"error":"cópia"}');}
  try{res.end(await readFile(path.join(data,`perf-${url.searchParams.get('shell')==='client'?'client':'admin'}-${Number(url.searchParams.get('days'))}.json`)));}catch{res.statusCode=404;res.end('{"error":"Sem dados na cópia."}');}
});}};
const own=n=>path.join(directory,n);
const server=await createServer({configFile:false,root:directory,publicDir:path.join(repo,'public'),plugins:[api],define:{'process.env':{}},resolve:{alias:{'@':path.join(repo,'src'),'next/image':own('image.tsx'),'next/link':own('link.tsx'),'next/navigation':own('navigation.ts')}},css:{postcss:path.join(repo,'postcss.config.mjs')},server:{host:'127.0.0.1',port:8784,strictPort:true,fs:{allow:[repo]}}});
await server.listen();console.log('http://127.0.0.1:8784');
