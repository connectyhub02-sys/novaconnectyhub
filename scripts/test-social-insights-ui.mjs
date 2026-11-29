// Component integration tests with fixture APIs only. No login, real token or network publication.
// node scripts/test-social-insights-ui.mjs
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
const repo = process.cwd(), directory = path.join(repo, 'tmp/social-insights-ui');
await mkdir(directory, { recursive: true });
execFileSync('ffmpeg', ['-y','-v','error','-f','lavfi','-i','color=c=blue:s=320x180:r=24:d=1','-c:v','libx264','-pix_fmt','yuv420p',path.join(directory,'fixture.mp4')], { timeout: 30000 });
await writeFile(path.join(directory, 'index.html'), '<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Teste local das publicações</title><div id="root"></div><script type="module" src="/entry.tsx"></script></html>');
await writeFile(path.join(directory, 'navigation.ts'), 'export const useRouter=()=>({push:()=>{},refresh:()=>{}});');
await writeFile(path.join(directory, 'link.tsx'), 'export default function Link({children,...props}){return <a {...props}>{children}</a>;}');
await writeFile(path.join(directory, 'entry.tsx'), `import React from 'react';import {createRoot} from 'react-dom/client';import '@/app/globals.css';import {SocialPublishingConsole} from '@/components/connectyhub-os/social-publishing-console';const shell=new URLSearchParams(location.search).get('shell')==='admin'?'admin':'client';createRoot(document.getElementById('root')).render(<main className="mx-auto max-w-7xl p-3 sm:p-6"><p className="mb-4 text-xs">DADOS FICTÍCIOS · {shell}</p><SocialPublishingConsole companyId="fixture" shell={shell} area="publicacoes" canManage/></main>);`);
const networks = ['instagram', 'facebook', 'tiktok', 'youtube'], mainId = '11111111-1111-4111-8111-111111111111', cutId = '22222222-2222-4222-8222-222222222222';
const check = { version: 2, width: 1920, height: 1080, duration: 600, fps: 30, videoCodec: 'h264', audioCodec: 'aac', warnings: [], sha256: 'fixture' };
const draft = { mediaId: mainId, title: 'Publicação de teste em quatro redes', caption: 'Legenda de teste para comparar os resultados de cada rede.', targets: networks, captions: {}, mediaIds: { facebook: cutId, instagram: cutId }, timezone: 'America/Sao_Paulo', youtube: { privacy: 'private', madeForKids: false, synthetic: false }, tiktok: { privacy: 'SELF_ONLY', comments: false, duet: false, stitch: false, ownBrand: false, branded: false, consent: true } };
const ids = { instagram: '123', facebook: '1_234', tiktok: '345', youtube: 'abcdefghijk' };
const overview = { posts: [{ id: 'post', draft, revision: 1, state: 'approved', created_at: new Date().toISOString(), scheduled_for: null }], deliveries: networks.map(target => ({ id: target, post_id: 'post', target, status: target === 'tiktok' ? 'failed' : 'published', provider_id: ids[target], result_url: null, api_data_deleted_at: null, error_message: target === 'tiktok' ? 'Falha simulada' : null })), media: [{ id: mainId, title: 'Original horizontal · 10 minutos', url: '/fixture.mp4', check }, { id: cutId, title: 'Corte vertical · 30 segundos', url: '/fixture.mp4', check: { ...check, width: 1080, height: 1920, duration: 30 } }], analyses: [], metaPaused: false, tariff: null };
const empty = { views: null, reach: null, likes: null, comments: null, shares: null, saved: null, commonInteractions: null, interactions: null, watchSeconds: null, averageWatchSeconds: null, subscribers: null };
const values = { instagram: { views: 100, likes: 4, comments: 2, commonInteractions: 6, reach: 70 }, facebook: { views: 200, likes: 2, comments: 1, commonInteractions: 3 }, youtube: { views: 300, likes: 5, comments: 2, commonInteractions: 7 } };
const youtubeAnalytics = {
  youtubeAnalyticsVersion: 1, since: '2026-11-01', until: '2026-11-28',
  rangeMetrics: ['watchSeconds','averageWatchSeconds','subscribers','shares'],
  advanced: Object.fromEntries(Object.entries({
    retention: {status:'available', rows:[{label:'0',value:125},{label:'50',value:80},{label:'100',value:45}]},
    traffic: {status:'available',rows:[{label:'YT_SEARCH',value:180}]},
    countries: {status:'available',rows:[{label:'BR',value:250}]},
    demographics: {status:'empty',rows:[]},
  }).map(([key,report])=>[key,{...report,since:'2026-11-01',until:'2026-11-28'}])),
};
const server = await createServer({ configFile: false, root: directory, resolve: { alias: { '@': path.join(repo, 'src'), 'next/link': path.join(directory, 'link.tsx'), 'next/navigation': path.join(directory, 'navigation.ts') } }, css: { postcss: path.join(repo, 'postcss.config.mjs') }, server: { host: '127.0.0.1', port: 8783, strictPort: true, fs: { allow: [repo] } } });
await server.listen();
const browser = await chromium.launch({ headless: true });
const report = [];
try {
  for (const shell of ['admin', 'client']) for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 1000 } });
    const errors = [], actions = [];
    const uploadFile = { name: 'retomada.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(8 * 1024 * 1024 + 1024, 7) };
    let uploadReceipt = null, completedPolls = 0, firstPartResolve;
    const firstPart = new Promise(resolve => { firstPartResolve = resolve; }), uploadedParts = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await page.route('**/api/**', async route => {
      const request = route.request(), url = new URL(request.url()), network = url.searchParams.get('network');
      assert.equal(url.searchParams.get('shell') ?? request.postDataJSON()?.shell, shell);
      let result;
      if (url.pathname.endsWith('/uploads')) {
        if (request.method() === 'GET') {
          if (uploadReceipt?.status === 'processing' && ++completedPolls >= 2) uploadReceipt = { ...uploadReceipt, status: 'ready', mediaId: 'uploaded' };
          result = { enabled: true, maxBytes: 2 * 1024 ** 3, availableBytes: 2 * 1024 ** 3, uploads: uploadReceipt ? [uploadReceipt] : [] };
        } else if (url.searchParams.get('action') === 'part') {
          const number = Number(url.searchParams.get('part')); uploadedParts.push(number);
          assert.equal(request.postDataBuffer().length, number === 1 ? 8 * 1024 ** 2 : 1024);
          uploadReceipt = { ...uploadReceipt, received: Math.min(number * 8 * 1024 ** 2, uploadFile.buffer.length) };
          result = uploadReceipt;
          if (number === 1) { firstPartResolve(); await new Promise(resolve => setTimeout(resolve, 1500)); }
        } else {
          const body = request.postDataJSON();
          if (body.action === 'start') {
            assert.equal(body.hashes.length, 2);
            uploadReceipt ??= { id: 'uploaded', name: uploadFile.name, size: uploadFile.buffer.length, received: 0, status: 'uploading', error: null, expiresAt: new Date(Date.now() + 48 * 3600000).toISOString(), mediaId: null };
            result = uploadReceipt;
          } else if (body.action === 'complete') result = uploadReceipt = { ...uploadReceipt, status: 'processing' };
          else throw Error(`Unexpected upload action: ${body.action}`);
        }
      }
      else if (url.pathname.endsWith('/groups')) result = { groups: [] };
      else if (url.pathname.endsWith('/content')) result = url.searchParams.has('ids') ? { metrics: Object.fromEntries(url.searchParams.get('ids').split(',').map(id => [id, { ...empty, ...values[network] }])) } : { posts: [], after: null };
      else if (url.pathname.endsWith('/insights')) result = { insights: { [ids[network]]: { network, id: ids[network], accountId: 'fixture', values: { ...empty, ...values[network], ...(network==='youtube'?{watchSeconds:3600,averageWatchSeconds:12.5,subscribers:0,shares:4}:{}) }, period: 'lifetime', fetchedAt: new Date().toISOString(), missingPermissions: [], series: [{ date: '2026-11-27', views: 20 }, { date: '2026-11-28', views: values[network]?.views ?? null }], seriesKind: network==='youtube'?'daily':'observations', ...(network==='youtube'?youtubeAnalytics:{}) } } };
      else if (request.method() === 'GET') result = { ...overview, resumableUploads: true, media: [...overview.media, ...(uploadReceipt?.status === 'ready' ? [{ id: 'uploaded', title: uploadFile.name, url: '/fixture.mp4', check }] : [])] };
      else {
        const body = request.postDataJSON(); actions.push(body.action);
        if (body.action === 'save') result = { id: 'draft', revision: 1 };
        else if (body.action === 'review') result = [{ target: 'youtube', label: 'Canal de teste' }, { target: 'facebook', label: 'Página de teste' }];
        else throw Error(`Unexpected mutation: ${body.action}`);
      }
      await route.fulfill({ json: result }).catch(e => { if (!(url.pathname.endsWith('/uploads') && url.searchParams.get('part') === '1')) throw e; });
    });
    await page.goto(`http://127.0.0.1:8783/?shell=${shell}`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /^Publicação de teste em quatro redes/ }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Recarregar', exact: true }).waitFor();
    assert.equal(await dialog.getByRole('tab').count(), 5);
    await dialog.locator('p').filter({ hasText: /^600$/ }).waitFor();
    await dialog.getByText('16', { exact: true }).waitFor();
    assert.ok(await dialog.getByText('Parcial · 3 de 4 redes', { exact: true }).count());
    const overflow = await dialog.evaluate(el => el.scrollWidth - el.clientWidth);
    assert.ok(overflow <= 1, `Dialog overflow ${overflow}px`);
    await page.waitForTimeout(1700); // Finish Recharts entrance animation before visual evidence.
    await page.screenshot({ path: path.join(directory, `${shell}-${width}-total.png`) });
    await dialog.getByRole('tab', { name: 'YouTube', exact: true }).click();
    await dialog.getByRole('heading', { name: 'Desempenho no YouTube' }).waitFor();
    await dialog.getByText('1 h', {exact:true}).first().waitFor();
    await dialog.getByText('12,5 s', {exact:true}).first().waitFor();
    assert.equal(await dialog.getByText(/Algumas estatísticas dependem de autorização adicional/).count(),0);
    await dialog.getByRole('heading',{name:'Retenção do público',exact:true}).scrollIntoViewIfNeeded();
    await page.waitForTimeout(1700);
    await page.screenshot({path:path.join(directory,`${shell}-${width}-youtube-retention.png`)});
    await dialog.getByText('Pesquisa do YouTube',{exact:true}).scrollIntoViewIfNeeded();
    await dialog.getByText('Brasil',{exact:true}).waitFor();
    await dialog.getByText(/O YouTube não retornou dados para este período/).waitFor();
    assert.ok(await dialog.getByText(/Dias no fuso do Pacífico/).count());
    await page.screenshot({path:path.join(directory,`${shell}-${width}-youtube-audience.png`)});
    assert.ok(await dialog.evaluate(el=>el.scrollWidth-el.clientWidth)<=1);
    await dialog.getByRole('tab', { name: 'TikTok', exact: true }).click();
    await dialog.getByText('Falhou', { exact: true }).waitFor();
    await dialog.getByRole('button', { name: 'Fechar detalhes' }).click();
    await page.getByRole('button', { name: /Ações de Publicação de teste/ }).click();
    await page.getByRole('menuitem', { name: 'Gerenciar entregas' }).click();
    await page.getByRole('button', { name: 'Retomar somente esta rede' }).waitFor();
    await page.getByRole('button', { name: 'Fechar detalhes', exact: true }).click();
    await page.getByRole('button', { name: 'Criar publicação', exact: true }).click();
    await page.getByLabel('Escolher da biblioteca').selectOption(mainId);
    await page.getByLabel('Título do vídeo (usado também no YouTube)').fill('Vídeo longo com corte por rede');
    await page.getByRole('checkbox', { name: 'YouTube', exact: true }).check();
    await page.getByRole('checkbox', { name: 'Facebook', exact: true }).check();
    await page.getByLabel('O vídeo foi feito para crianças?').selectOption('false');
    await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
    await page.getByText('Rascunho salvo. Revise os destinos antes de aprovar.', { exact: true }).waitFor();
    assert.ok(await page.getByRole('button', { name: 'Revisar e aprovar', exact: true }).isDisabled());
    const facebook = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Prévia e opções de Facebook' }) });
    await facebook.locator('summary').click();
    await facebook.getByLabel('Arquivo para esta rede').selectOption(cutId);
    await page.getByRole('button', { name: 'Salvar rascunho', exact: true }).click();
    await page.getByRole('button', { name: 'Revisar e aprovar', exact: true }).click();
    await page.getByRole('heading', { name: '3. Aprovação desta versão' }).waitFor();
    await page.screenshot({ path: path.join(directory, `${shell}-${width}-editor.png`), fullPage: true });
    // Pause while the first response is in flight, reload, then resume the same file.
    await page.getByLabel('Enviar ou retomar vídeo').setInputFiles(uploadFile);
    await firstPart;
    await page.getByRole('button', { name: 'Pausar envio', exact: true }).click();
    await page.getByText('Envio pausado. Selecione o mesmo arquivo para retomar.', { exact: true }).waitFor();
    page.once('dialog', dialog => dialog.accept());
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Criar publicação', exact: true }).click();
    await page.getByLabel('Enviar ou retomar vídeo').setInputFiles(uploadFile);
    await page.getByText('Pronto na biblioteca', { exact: false }).waitFor({ timeout: 20000 });
    assert.deepEqual(uploadedParts, [1, 2]);
    await page.getByRole('button', { name: 'Usar este vídeo', exact: true }).click();
    await page.getByText('Vídeo validado e selecionado.', { exact: true }).waitFor();
    assert.equal(await page.getByLabel('Escolher da biblioteca').inputValue(), 'uploaded');
    const uploadOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(uploadOverflow <= 1, `Upload overflow ${uploadOverflow}px`);
    await page.screenshot({ path: path.join(directory, `${shell}-${width}-upload-resumed.png`), fullPage: true });
    assert.deepEqual(errors, []); assert.ok(!actions.includes('approve'));
    report.push({ shell, width, tabs: 5, totalViews: 600, commonInteractions: 16, partialCoverage: '3/4', youtubeAnalytics:{watchTime:true,averageDuration:true,retention:true,traffic:true,countries:true,emptyDemographics:true,noFalseOAuthWarning:true}, incompatibleFileBlocked: true, destinationVariantAccepted: true, uploadPausedAndResumedAfterReload: true, uploadedParts, uploadOverflow, overflow, errors });
    await page.close();
  }
  await writeFile(path.join(directory, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} finally { await browser.close(); await server.close(); }
