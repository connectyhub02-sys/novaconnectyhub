// Isolated real UI with synthetic contacts; never sends a campaign.
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1440,height:1000}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));let checks=0;
 const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 await page.goto((process.env.PREVIEW_URL||'http://127.0.0.1:8796')+'/campaigns?personalized=1');
 await page.getByRole('textbox',{name:'Nome da campanha',exact:true}).fill('Nomes por destinatário');
 await page.getByRole('combobox',{name:'Modelo aprovado',exact:true}).selectOption('template');
 const source=page.getByRole('combobox',{name:/Preencher/});
 check(await source.inputValue()==='recipient_name','greeting defaults to recipient name');
 const csv='nome;telefone\nMaria Silva;5511999990001\nJoão Souza;5511999990002';
 await page.getByRole('button',{name:'Digitar contatos',exact:true}).click();
 await page.getByRole('textbox',{name:/Destinatários/}).fill(csv);
 await page.getByText('Maria Silva',{exact:true}).waitFor();
 check(await page.getByText('Olá, Maria Silva! Temos novidades para você.',{exact:true}).isVisible(),'first contact preview');
 await page.getByRole('button',{name:'Próximo',exact:true}).click();
 check(await page.getByText('Olá, João Souza! Temos novidades para você.',{exact:true}).isVisible(),'second contact preview');
 await source.selectOption('fixed');await page.getByRole('textbox',{name:/Texto que todos receberão/}).fill('pessoal');
 check(await page.getByText('Olá, pessoal! Temos novidades para você.',{exact:true}).isVisible(),'fixed text retained');
 await source.selectOption('recipient_name');
 await page.getByRole('checkbox',{name:/Tenho autorização/}).check();
 await page.getByRole('textbox',{name:'Como essa autorização foi obtida?'}).fill('Inscrição de teste local');
 await page.getByRole('textbox',{name:/Destinatários/}).fill('nome;telefone\n;5511999990001\nJoão Souza;5511999990002');
 await page.getByRole('button',{name:'Revisar campanha',exact:true}).click();
 check(await page.evaluate(()=>!window.__prepared),'missing name cannot prepare');
 await page.getByRole('textbox',{name:/Se faltar nome/}).fill('amigo(a)');
 if(await page.getByRole('button',{name:'Anterior',exact:true}).isEnabled())await page.getByRole('button',{name:'Anterior',exact:true}).click();
 check(await page.getByText('Olá, amigo(a)! Temos novidades para você.',{exact:true}).isVisible(),'explicit missing-name fallback');
 await page.screenshot({path:'output/preview-meta-studio/personalization-desktop.png',fullPage:true});
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no overflow '+width);
  await page.getByRole('region',{name:'Personalizar a mensagem',exact:true}).scrollIntoViewIfNeeded();
  await page.screenshot({path:`output/preview-meta-studio/personalization-${width}.png`});
 }
 await page.getByRole('button',{name:'Revisar campanha',exact:true}).click();
 await page.getByRole('dialog',{name:'Revisão da campanha'}).waitFor();
 check(await page.evaluate(()=>JSON.stringify(window.__prepared.parameters)===JSON.stringify([{source:'recipient_name',fallback:'amigo(a)'}])),'binding stored');
 check(await page.evaluate(()=>!window.__action),'review never activates campaign');
 check(!errors.length,errors.join(';'));
 console.log(JSON.stringify({checks,pageErrors:errors}));await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
