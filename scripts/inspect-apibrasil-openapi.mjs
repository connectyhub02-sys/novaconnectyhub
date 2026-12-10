// Read-only supplier documentation inventory; never calls the paid gateway.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
const snapshot=JSON.parse(await readFile('src/lib/intelligence/apibrasil-snapshot.json','utf8'));
await mkdir('tmp/apibrasil/specs',{recursive:true});
const queue=[...snapshot.products];let done=0;const failures=[];
await Promise.all(Array.from({length:4},async()=>{while(queue.length){const p=queue.shift();try{const url=p.docsUrl.replace(/\.md$/,'/openapi.json');if(!url.startsWith('https://doc.apibrasil.io/apis/'))throw Error('Unexpected documentation host');const r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error(String(r.status));const spec=await r.json();await writeFile('tmp/apibrasil/specs/'+p.id+'.json',JSON.stringify(spec));}catch(e){failures.push({id:p.id,error:e.message});}done++;if(done%100===0)console.log('Documentation checked',done);}}));
await writeFile('tmp/apibrasil/failures.json',JSON.stringify(failures));console.log({checked:done,failures:failures.length});
