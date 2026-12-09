// Exercises real UI against the isolated in-memory preview, never production.
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true});let checks=0;const errors=[];
 const check=(v,message)=>{if(!v)throw Error(message);checks++;};
 const context=await browser.newContext({timezoneId:'America/Sao_Paulo',viewport:{width:1440,height:1000}});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.clock.setFixedTime(new Date('2026-12-07T15:00:00Z'));
 await page.goto((process.env.PREVIEW_URL||'http://127.0.0.1:8796')+'/campaigns');
 async function fill(name){
  await page.getByRole('textbox',{name:'Nome da campanha',exact:true}).fill(name);
  await page.getByRole('combobox',{name:'Modelo aprovado',exact:true}).selectOption('template');
  await page.getByRole('button',{name:'Digitar contatos',exact:true}).click();
  await page.getByRole('textbox',{name:/Destinatários/}).fill('5511999990001');
  await page.getByRole('checkbox',{name:/Tenho autorização/}).check();
  await page.getByRole('textbox',{name:'Como essa autorização foi obtida?'}).fill('Formulário de inscrição');
 }
 await fill('Campanha X');
 await page.getByRole('radio',{name:'Programar data e hora'}).check();
 await page.getByRole('button',{name:'Amanhã',exact:true}).click();
 check(await page.getByLabel('Data',{exact:true}).inputValue()==='2026-12-08','tomorrow in local timezone');
 check(await page.getByText('America/Sao_Paulo',{exact:true}).isVisible(),'timezone visible');
 await page.getByRole('button',{name:'Revisar campanha',exact:true}).click();
 const review=page.getByRole('dialog',{name:'Revisão da campanha'});await review.waitFor();
 check(await page.evaluate(()=>window.__prepared.scheduledAt)==='2026-12-08T12:00:00.000Z','UTC conversion');
 check(await page.evaluate(()=>!window.__action),'saving does not arm campaign');
 check(await page.getByRole('button',{name:'Confirmar agendamento',exact:true}).isDisabled(),'review consent required');
 await page.getByRole('checkbox',{name:/Revisei o número/}).check();
 await page.getByRole('button',{name:'Confirmar agendamento',exact:true}).click();await page.getByRole('dialog',{name:'Acompanhar campanha'}).getByRole('button',{name:'Voltar às campanhas'}).click();
 check(await page.getByText('Programada',{exact:true}).isVisible(),'scheduled status');
 check(await page.evaluate(()=>window.__action.accepted===true&&window.__action.action==='start'),'explicit approval arms schedule');
 await page.getByRole('button',{name:'Nova campanha',exact:true}).click();await fill('Campanha Y');
 await page.getByRole('radio',{name:'Programar data e hora'}).check();await page.getByRole('button',{name:'Amanhã',exact:true}).click();
 await page.getByRole('button',{name:'Revisar campanha',exact:true}).click();await page.getByRole('checkbox',{name:/Revisei o número/}).check();await page.getByRole('button',{name:'Confirmar agendamento',exact:true}).click();await page.getByRole('dialog',{name:'Acompanhar campanha'}).getByRole('button',{name:'Voltar às campanhas'}).click();
 check(await page.getByText('Programada',{exact:true}).count()===2,'multiple scheduled campaigns');
 const first=page.getByRole('article').filter({hasText:'Campanha X'});
 await first.getByRole('button',{name:'Pausar',exact:true}).click();await first.getByText('Pausada',{exact:true}).waitFor();check(await first.getByText('Pausada',{exact:true}).isVisible(),'pause before due');
 await first.getByRole('button',{name:'Cancelar pendentes',exact:true}).click();await first.getByText('Cancelada',{exact:true}).waitFor();check(await first.getByText('Cancelada',{exact:true}).isVisible(),'cancel before due');
 await page.getByRole('button',{name:'Nova campanha',exact:true}).click();await fill('Campanha Z');
 await page.getByRole('radio',{name:'Programar data e hora'}).check();
 await page.getByLabel('Data',{exact:true}).fill('2026-12-07');await page.getByLabel('Horário',{exact:true}).fill('09:00');
 await page.getByRole('button',{name:'Revisar campanha',exact:true}).click();check(await page.getByRole('alert').filter({hasText:'futuros'}).isVisible(),'rejects past time');
 await page.getByRole('button',{name:'Amanhã',exact:true}).click();
 await page.screenshot({path:'output/preview-meta-studio/scheduling-desktop.png',fullPage:true});
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no overflow '+width);
  await page.getByRole('group',{name:'Quando enviar?'}).scrollIntoViewIfNeeded();
  await page.screenshot({path:`output/preview-meta-studio/scheduling-${width}.png`});
 }
 await page.getByRole('radio',{name:'Após confirmar'}).check();await page.getByRole('button',{name:'Revisar campanha',exact:true}).click();
 check(await page.evaluate(()=>window.__prepared.scheduledAt===null),'immediate does not keep hidden date');
 check(await page.getByRole('button',{name:'Confirmar e iniciar agora',exact:true}).isVisible(),'immediate confirmation is explicit');
 const other=await browser.newContext({timezoneId:'America/Manaus'});const p=await other.newPage();await p.clock.setFixedTime(new Date('2026-12-07T15:00:00Z'));await p.goto((process.env.PREVIEW_URL||'http://127.0.0.1:8796')+'/campaigns');
 await p.getByRole('radio',{name:'Programar data e hora'}).check();await p.getByRole('button',{name:'Amanhã',exact:true}).click();
 check(await p.getByText('America/Manaus',{exact:true}).isVisible(),'timezone follows device');
 check(!errors.length,errors.join(';'));console.log(JSON.stringify({checks,pageErrors:errors}));await browser.close();
})().catch(error=>{console.error(error);process.exit(1);});
