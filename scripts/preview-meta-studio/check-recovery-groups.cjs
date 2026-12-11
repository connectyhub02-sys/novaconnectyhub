// Local synthetic fixture only. No production endpoints and no send confirmation.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch();try{
 const p=await b.newPage({viewport:{width:1440,height:1000}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:8804/campaigns?existing=1');
 await p.getByRole('button',{name:'Revisar e enviar',exact:true}).waitFor();
 await p.evaluate(()=>{const root=window.__feedItems[0];return window.__updateCampaign({name:'Lista 02',status:'completed',counts:{read:7,delivered:11,failed:232},summary:{total:250,counts:{read:64,delivered:148,sent:4,failed:34},recovered:194,recovery_reserved:206,recovery_exhausted:8,recovery_eligible:0},recoveries:[{...root,id:'recovery-1',recovery_parent_id:root.id,name:'Recuperação · Lista 02',status:'completed',total:206,counts:{read:57,delivered:137,sent:4,failed:8}}]});});
 assert.equal(await p.locator('article').count(),1);
 await p.getByText('212 de 250 contatos receberam',{exact:true}).waitFor();
 assert.equal(await p.getByRole('button',{name:'Recuperar falhas',exact:true}).count(),0);
 await p.locator('summary').filter({hasText:'Recuperações (1)'}).click();
 await p.getByRole('button',{name:'Acompanhar',exact:true}).click();
 await p.getByRole('dialog',{name:'Acompanhar campanha'}).waitFor();
 await p.getByRole('button',{name:'Voltar às campanhas',exact:true}).click();
 await p.screenshot({path:'output/preview-meta-studio/recovery-group-desktop.png',fullPage:true});
 for(const width of [390,320]){
  await p.setViewportSize({width,height:844});
  assert.equal(await p.locator('article').evaluate(el=>el.scrollWidth>el.clientWidth),false,`card overflow ${width}`);
  await p.screenshot({path:`output/preview-meta-studio/recovery-group-mobile-${width}.png`,fullPage:true});
 }
 await p.setViewportSize({width:1440,height:1000});await p.reload();
 await p.getByRole('button',{name:'Revisar e enviar',exact:true}).waitFor();
 await p.evaluate(()=>window.__updateCampaign({status:'completed',counts:{failed:232,delivered:18}}));
 await p.getByRole('button',{name:'Recuperar falhas',exact:true}).click();
 await p.getByText('206 falhas elegíveis',{exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>window.__recoveryCalls||0),0);
 await p.getByRole('button',{name:'Preparar recuperação para revisão',exact:true}).click();
 await p.getByRole('dialog',{name:'Revisão da campanha'}).waitFor();
 assert.equal(await p.locator('article').count(),1);
 assert.equal(await p.evaluate(()=>window.__actionCalls||0),0);
 assert.equal(await p.getByRole('checkbox').isChecked(),false);
 assert.equal(errors.length,0);
 console.log('PASS: grouped counts, single root card, nested tracking/review, no implicit send, responsive 1440/390/320.');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exit(1)});
