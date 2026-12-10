const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch();try{const p=await b.newPage({viewport:{width:1440,height:1000}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto('http://127.0.0.1:8798/campaigns?existing=1');
await p.getByRole('button',{name:'Revisar e enviar',exact:true}).waitFor();
await p.evaluate(()=>window.__updateCampaign({status:'completed',counts:{failed:232,delivered:18}}));
await p.getByRole('button',{name:'Recuperar falhas',exact:true}).click();
await p.getByText('206 falhas elegíveis',{exact:true}).waitFor();
assert.equal(await p.evaluate(()=>window.__recoveryCalls||0),0);assert.equal(await p.evaluate(()=>window.__actionCalls||0),0);
await p.getByRole('button',{name:'Preparar recuperação para revisão',exact:true}).click();
await p.getByRole('dialog',{name:/Revisão da campanha/}).waitFor();
assert.equal(await p.evaluate(()=>window.__recoveryCalls),1);assert.equal(await p.evaluate(()=>window.__actionCalls||0),0);
assert(await p.getByRole('checkbox').isChecked()===false);
assert.equal(errors.length,0);await p.screenshot({path:'output/preview-meta-studio/recovery-review.png'});
console.log('Recovery preview, draft-only preparation and unchecked send confirmation passed');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});

