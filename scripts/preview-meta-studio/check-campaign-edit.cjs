// Isolated local fixtures; never calls a real account or sends messages.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch();try{
 const p=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:8805/campaigns?existing=1');
 await p.getByRole('button',{name:'Revisar e enviar',exact:true}).click();
 await p.getByRole('dialog').getByRole('button',{name:'Editar campanha',exact:true}).click();
 await p.getByRole('heading',{name:'Editar campanha',exact:true}).waitFor();
 assert.equal(await p.getByLabel('Nome da campanha',{exact:true}).inputValue(),'Campanha de demonstração');
 await p.getByRole('button',{name:'Manter os 250 contatos da campanha'}).waitFor();
 await p.getByLabel('Nome da campanha',{exact:true}).fill('Campanha editada');
 await p.screenshot({path:'output/preview-meta-studio/campaign-edit-desktop.png',fullPage:true});
 await p.getByRole('button',{name:'Salvar e revisar',exact:true}).click();
 await p.getByRole('dialog',{name:'Revisão da campanha'}).waitFor();
 assert.equal(await p.getByRole('dialog').getByRole('checkbox').isChecked(),false);
 assert.equal(await p.evaluate(()=>window.__actionCalls||0),0);
 assert.equal(await p.evaluate(()=>window.__prepareCalls||0),0);
 assert.equal(await p.evaluate(()=>window.__edited.keepAudience),true);
 assert.equal(await p.evaluate(()=>window.__edited.id),'saved');
 await p.getByRole('button',{name:'Voltar',exact:true}).click();
 assert.equal(await p.locator('article').count(),1);
 await p.getByRole('button',{name:'Editar campanha',exact:true}).click();
 await p.getByLabel('Nome da campanha',{exact:true}).fill('Não salvar');
 await p.getByRole('button',{name:'Descartar alterações',exact:true}).click();
 assert.equal(await p.evaluate(()=>window.__editCalls),1);
 await p.evaluate(()=>window.__updateCampaign({status:'running',scheduled_at:new Date(Date.now()+120000).toISOString(),queue_entered_at:new Date().toISOString(),queue_started_at:null}));
 await p.locator('article').getByRole('timer').waitFor();
 const first=await p.locator('article').getByRole('timer').innerText();await p.waitForTimeout(1100);assert.notEqual(await p.locator('article').getByRole('timer').innerText(),first);
 await p.getByRole('button',{name:'Acompanhar envios',exact:true}).click();
 await p.getByRole('dialog').getByRole('timer').waitFor();
 await p.screenshot({path:'output/preview-meta-studio/campaign-clock-desktop.png',fullPage:true});
 for(const width of [390,320]){
  await p.setViewportSize({width,height:844});
  assert.equal(await p.getByRole('dialog').evaluate(el=>el.scrollWidth>el.clientWidth),false);
  await p.screenshot({path:`output/preview-meta-studio/campaign-clock-mobile-${width}.png`,fullPage:true});
 }
 await p.getByRole('button',{name:'Voltar às campanhas',exact:true}).click();
 assert.equal(await p.locator('article').evaluate(el=>el.scrollWidth>el.clientWidth),false);
 await p.getByRole('button',{name:'Editar campanha',exact:true}).click();
 await p.getByText('A programação atual continua ativa até você salvar.',{exact:false}).waitFor();
 await p.screenshot({path:'output/preview-meta-studio/campaign-edit-mobile.png',fullPage:true});
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.equal(errors.length,0);console.log('PASS: edit from review/card, preserved audience, same campaign, save reviews without sending, cancel, scheduled editing and countdowns desktop/390/320.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
