// Runs only against synthetic files in /bench, inside an isolated, resource-limited container.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const root = '/bench';
const background = process.argv.includes('--background');
const report = { startedAt: new Date().toISOString(), synthetic: true, network: 'none', resolution: '1920x1080', fps: 30, targetSeconds: 3600, background, stages: [] };
const save = () => fs.writeFileSync(path.join(root, 'report.json'), JSON.stringify(report, null, 2));
function load(name, imports = {}) {
  const exports = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, name), 'utf8'), { exports, module: { exports }, Buffer, process, console, AbortSignal, fetch, require: n => n.startsWith('node:') ? require(n) : (imports[n] ?? {}) }, { filename: name });
  return exports;
}
function run(stage, args, timeout) {
  const start = Date.now(); save();
  try { execFileSync('ffmpeg', args, { timeout, maxBuffer: 1024 * 1024 }); report.stages.push({ stage, ok: true, seconds: (Date.now() - start) / 1000 }); }
  catch (e) { report.stages.push({ stage, ok: false, seconds: (Date.now() - start) / 1000, signal: e.signal, error: String(e.stderr ?? e.message).slice(-2000) }); save(); throw Error(stage); }
  save();
}
(async () => {
  const source = path.join(root, 'sample.mp4'), video = path.join(root, 'hour.mp4');
  if (!process.argv.includes('--inspect-only')) {
  run('generate-10s-1080p-cbr', ['-y','-v','error','-f','lavfi','-i','testsrc2=size=1920x1080:rate=30:duration=10','-threads','1','-c:v','libx264','-preset','ultrafast','-b:v','4400k','-minrate','4400k','-maxrate','4400k','-bufsize','8800k','-x264-params','nal-hrd=cbr:force-cfr=1','-pix_fmt','yuv420p',source], 180000);
  run('assemble-60m', ['-y','-v','error','-stream_loop','359','-i',source,'-c','copy','-t','3600',video], 180000);
  }
  report.bytes = fs.statSync(video).size;
  if (report.bytes > 2 * 1024 ** 3 || report.bytes < 1.8 * 1024 ** 3) throw Error('Size is outside the representative 1.8–2 GiB interval.');
  const startHash = Date.now(), hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(video, { highWaterMark: 8 * 1024 ** 2 })) hash.update(chunk);
  report.stages.push({ stage: 'stream-sha256', ok: true, seconds: (Date.now() - startHash) / 1000 });
  const policy = load('upload-policy.cjs'), dimensions = load('video-inspection.cjs');
  const media = load('media.cjs', { './upload-policy': policy, './video-inspection': dimensions });
  const started = Date.now();
  save();
  try { report.check = await media.inspectVideoFile(video, report.bytes, hash.digest('hex'), undefined, background); report.stages.push({ stage: 'actual-inspectVideoFile', ok: true, seconds: (Date.now() - started) / 1000 }); }
  catch (e) { report.stages.push({ stage: 'actual-inspectVideoFile', ok: false, seconds: (Date.now() - started) / 1000, error: e.message }); process.exitCode = 1; }
  try { report.peakMemoryBytes = Number(fs.readFileSync('/sys/fs/cgroup/memory.peak', 'utf8').trim()); } catch {}
  report.finishedAt = new Date().toISOString(); save(); console.log(JSON.stringify(report));
})().catch(e => { report.error = e.message; report.finishedAt = new Date().toISOString(); save(); console.error(JSON.stringify(report)); process.exitCode = 1; });
