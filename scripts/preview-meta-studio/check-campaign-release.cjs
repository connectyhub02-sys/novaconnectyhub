// Synthetic fixtures only. No production API or send action.
const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch();try{
 const p=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{
  const now=Date.now(),release=new Date(now+8*3600000).toISOString();
  window.__feedItems=[{id:'saved',phone_number_id:'12345',name:'Campanha em espera · demonstração',template_name:'oferta',template_snapshot:{id:'t',name:'oferta',language:'pt_BR',components:[{type:'BODY',text:'Olá!'}]},parameters:[],status:'paused',auto_resume:true,pause_code:'meta_capacity_wait',pause_reason:'Limite da conta atingido.',scheduled_at:new Date(now-3600000).toISOString(),retry_after:new Date(now+58*60000).toISOString(),total:250,counts:{pending:191,delivered:51,sent:1,failed:7}}];
  window.__capacity=[{id:'business:demo',identified:true,limit:250,unlimited:false,blocked:false,limitReached:false,availableEstimate:0,observedRecipients:249,pendingRecipients:1,observedAt:new Date(now).toISOString(),usageAt:new Date(now).toISOString(),nextObservedReleaseAt:release,issues:[],errors:[],numbers:[{id:'12345',label:'Demo',quality:'GREEN',state:'AVAILABLE'}]}];
 });
 await p.goto('http://127.0.0.1:8805/campaigns?existing=1');
 await p.getByText('Liberação estimada de capacidade',{exact:true}).waitFor();
 const card=p.locator('article');
 assert.match(await card.innerText(),/Zerar não garante o envio/);
 const time=await card.getByRole('timer').innerText(),calls=await p.evaluate(()=>window.__feedCalls);
 await p.waitForTimeout(1100);assert.notEqual(await card.getByRole('timer').innerText(),time);
 assert.equal(await p.evaluate(()=>window.__feedCalls),calls);
 await p.screenshot({path:'output/preview-meta-studio/campaign-release-card.png',fullPage:true});
 await p.getByRole('button',{name:'Acompanhar envios',exact:true}).click();
 const dialog=p.getByRole('dialog');
 assert.match(await dialog.innerText(),/Liberação estimada de capacidade/);
 for(const width of [1440,390,320]){
  await p.setViewportSize({width,height:1000});
  assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth),false);
  await p.screenshot({path:`output/preview-meta-studio/campaign-release-modal-${width}.png`,fullPage:true});
 }
 await p.getByRole('button',{name:'Voltar às campanhas',exact:true}).click();
 assert.equal(await card.evaluate(el=>el.scrollWidth>el.clientWidth),false);
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await p.screenshot({path:'output/preview-meta-studio/campaign-release-card-mobile.png',fullPage:true});
 await p.evaluate(()=>{window.__capacityError='Falha de diagnóstico';window.__feedItems[0].retry_after=new Date(Date.now()-1000).toISOString();});
 await p.getByRole('button',{name:'Atualizar',exact:true}).click();
 await p.getByText('Sem previsão disponível',{exact:true}).waitFor();
 await p.getByText('Aguardando nova verificação',{exact:true}).waitFor();
 assert.equal(await p.getByRole('timer').count(),0);
 assert.equal(await p.evaluate(()=>window.__actionCalls||0),0);
 assert.equal(errors.length,0);
 console.log('PASS: separate verification/release, local timer without requests, expired verification, unavailable forecast, card/modal at 1440/390/320, no send action.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
