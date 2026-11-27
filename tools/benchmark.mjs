/* Optional local measurement: node tools/benchmark.mjs. Does not change config.js. */
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import os from 'node:os';

const root = resolve(import.meta.dirname, '..'), output = resolve(root, 'test-results');
await mkdir(output, { recursive: true });
const port = 19349, execFileAsync = promisify(execFile), sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', '--disable-component-update', '--enable-precise-memory-info',
  '--remote-debugging-port=' + port, '--user-data-dir=' + resolve(output, 'browser-profile-benchmark-' + Date.now()), 'about:blank'
], { windowsHide: true, stdio: 'ignore' });
chrome.on('error', error => console.error(error.message));
const connections = [], cases = [], errors = [];
async function client(url) {
  const ws = new WebSocket(url), pending = new Map(); let next = 0;
  await new Promise((yes, no) => { ws.addEventListener('open', yes, { once: true }); ws.addEventListener('error', no, { once: true }); });
  ws.addEventListener('message', e => {
    const data = JSON.parse(e.data), request = pending.get(data.id);
    if (request) { clearTimeout(request.timer); pending.delete(data.id); data.error ? request.no(new Error(data.error.message)) : request.yes(data.result); }
    if (data.method === 'Runtime.exceptionThrown') errors.push(data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text);
  });
  const api = { ws, call(method, params = {}) { const id = ++next; const result = new Promise((yes, no) => { const timer = setTimeout(() => { pending.delete(id); no(new Error('Timeout: ' + method)); }, 15000); pending.set(id, { yes, no, timer }); }); ws.send(JSON.stringify({ id, method, params })); return result; } };
  connections.push(api); return api;
}
let browser, page;
async function evaluate(expression) {
  const result = await page.call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}
async function processes() { return (await browser.call('SystemInfo.getProcessInfo')).processInfo; }
async function memory(info) {
  const ids = info.map(p => Number(p.id)).filter(Number.isFinite).join(',');
  const script = `$measureProcessIds=@(${ids}); @($measureProcessIds | ForEach-Object {try {$measuredProcess=[System.Diagnostics.Process]::GetProcessById($_);$measuredProcess.Refresh();[pscustomobject]@{id=$_;workingSet=$measuredProcess.WorkingSet64;privateBytes=$measuredProcess.PrivateMemorySize64}} catch {}}) | ConvertTo-Json -Compress`;
  const result = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true });
  const entries = JSON.parse(result.stdout || '[]'); return Array.isArray(entries) ? entries : [entries];
}
function cpuDelta(before, after) {
  const start = new Map(before.map(p => [p.id, p.cpuTime]));
  const byType = {};
  for (const p of after) { const seconds = Math.max(0, p.cpuTime - (start.get(p.id) ?? p.cpuTime)); byType[p.type] = (byType[p.type] || 0) + seconds; }
  return { seconds: Object.values(byType).reduce((a, b) => a + b, 0), byType };
}
function percentile(values, q) { if (!values.length) return null; const sorted = [...values].sort((a, b) => a - b); return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]; }
function rounded(n, digits = 3) { return n == null ? null : +n.toFixed(digits); }
async function measure(name, seconds, expression, app = true) {
  if (expression) await evaluate(expression);
  await sleep(1200);
  await evaluate(`window.resourceProbe={frames:[],states:{},props:[],start:performance.now()};
    if(window.mascots){if(!mascots.resourceOriginalUpdate)mascots.resourceOriginalUpdate=mascots.onUpdate;mascots.onUpdate=function(dt){mascots.resourceOriginalUpdate?.(dt);const b=window.resourceProbe;b.frames.push(performance.now());for(const a of mascots.getAll())b.states[a.state]=(b.states[a.state]||0)+1;const type=mascots.props.active?.type;if(type&&!b.props.includes(type))b.props.push(type);};}`);
  const first = await processes(), wallStart = performance.now();
  const metricStart = Object.fromEntries((await page.call('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  let previous = first, previousTime = wallStart, cpuPeak = 0, heapPeak = 0;
  const samples = [];
  while ((performance.now() - wallStart) / 1000 < seconds) {
    await sleep(1000);
    const current = await processes(), stamp = performance.now(), delta = cpuDelta(previous, current);
    const cpu = delta.seconds / ((stamp - previousTime) / 1000) / os.cpus().length * 100;
    const metric = Object.fromEntries((await page.call('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
    cpuPeak = Math.max(cpuPeak, cpu); heapPeak = Math.max(heapPeak, metric.JSHeapUsedSize || 0);
    samples.push({ atSeconds: rounded((stamp - wallStart) / 1000), cpuPercent: rounded(cpu), jsHeapBytes: metric.JSHeapUsedSize });
    previous = current; previousTime = stamp;
  }
  const last = await processes(), wallEnd = performance.now(), elapsed = (wallEnd - wallStart) / 1000, delta = cpuDelta(first, last);
  const metricEnd = Object.fromEntries((await page.call('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const probe = await evaluate(`(() => {const b=window.resourceProbe;return{frames:b.frames,start:b.start,end:performance.now(),states:b.states,props:b.props,nodes:document.querySelectorAll('*').length,count:window.mascots?.items.size||0};})()`);
  const processMemory = await memory(last), totals = processMemory.reduce((sum, p) => ({ privateBytes: sum.privateBytes + p.privateBytes, workingSet: sum.workingSet + p.workingSet }), { privateBytes: 0, workingSet: 0 });
  const intervals = probe.frames.slice(1).map((t, i) => t - probe.frames[i]);
  const duration = (probe.end - probe.start) / 1000;
  const result = {
    name, elapsedSeconds: rounded(elapsed), mascots: probe.count,
    cpuAveragePercent: rounded(delta.seconds / elapsed / os.cpus().length * 100), cpuPeak1sPercent: rounded(cpuPeak),
    cpuByProcessTypePercent: Object.fromEntries(Object.entries(delta.byType).map(([k, v]) => [k, rounded(v / elapsed / os.cpus().length * 100)])),
    browserPrivateMiB: rounded(totals.privateBytes / 1048576, 1), browserWorkingSetSumMiB: rounded(totals.workingSet / 1048576, 1),
    rendererPrivateMiB: rounded(processMemory.filter(p => last.find(i => i.id === p.id)?.type === 'renderer').reduce((sum, p) => sum + p.privateBytes, 0) / 1048576, 1),
    jsHeapEndMiB: rounded((metricEnd.JSHeapUsedSize || 0) / 1048576, 2), jsHeapPeakMiB: rounded(heapPeak / 1048576, 2),
    updatesPerSecond: app ? rounded(probe.frames.length / duration, 1) : null,
    updateIntervalP95Ms: rounded(percentile(intervals, .95), 2),
    rendererTaskMsPerSecond: rounded((metricEnd.TaskDuration - metricStart.TaskDuration) * 1000 / elapsed, 2),
    scriptMsPerSecond: rounded((metricEnd.ScriptDuration - metricStart.ScriptDuration) * 1000 / elapsed, 2),
    layoutMsPerSecond: rounded((metricEnd.LayoutDuration - metricStart.LayoutDuration) * 1000 / elapsed, 2),
    nodes: probe.nodes, states: probe.states, props: probe.props, processMemory, samples
  };
  cases.push(result); console.log(JSON.stringify({ name, cpu: result.cpuAveragePercent, peak: result.cpuPeak1sPercent, privateMiB: result.browserPrivateMiB, jsMiB: result.jsHeapEndMiB, fps: result.updatesPerSecond, p95: result.updateIntervalP95Ms, props: result.props }));
}
try {
  let tabs, version;
  for (let i = 0; i < 60; i++) { try { tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); version = await (await fetch('http://127.0.0.1:' + port + '/json/version')).json(); break; } catch { await sleep(100); } }
  if (!tabs) throw new Error('Chrome did not start');
  browser = await client(version.webSocketDebuggerUrl); page = await client(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
  await page.call('Page.enable'); await page.call('Runtime.enable'); await page.call('Performance.enable');
  await page.call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 300, deviceScaleFactor: 1, mobile: false });
  await measure('Navegador vazio', 6, null, false);
  await page.call('Page.navigate', { url: pathToFileURL(resolve(root, 'index.html')).href });
  for (let i = 0; i < 60; i++) { if (await evaluate('!!window.mascots')) break; await sleep(100); }
  await evaluate(`mascots.setConfig({DEMO_MODE:false,ENABLE_PROPS:false,ENABLE_SOCIAL_INTERACTIONS:false});mascots.clear();`);
  await measure('Overlay vazio', 6, null);
  await evaluate(`window.resetResourceActor=function(){mascots.clear();const a=mascots.spawn('Lucifer',{x:960,color:'#ff6978'});a.depth=0;a.speed=36;a.direction=1;a.state='idle';a.stateUntil=Infinity;a.animation.setState('idle');mascots.props.nextAt=mascots.time+9999;return a;};mascots.behavior.decide=a=>a.setState('walking',Infinity);`);
  await measure('1 mascote caminhando, aura ligada', 12, `resetResourceActor();mascots.setConfig({ENABLE_PROPS:true,ENABLE_GLOW:true,TARGET_FPS:60});mascots.get('Lucifer').setState('walking',Infinity);`);
  for (const [type, seconds] of [['mug',10],['button',10],['pillow',15]]) {
    await measure('Interação: ' + type, seconds, `resetResourceActor();if(!mascots.interact('Lucifer','${type}'))throw Error('Prop did not start');`);
  }
  await measure('Fonte oculta', 6, `window.dispatchEvent(new CustomEvent('obsSourceVisibleChanged',{detail:{visible:false}}));`);
  await measure('1 mascote caminhando, aura desligada', 10, `window.dispatchEvent(new CustomEvent('obsSourceVisibleChanged',{detail:{visible:true}}));resetResourceActor();mascots.setConfig({ENABLE_GLOW:false});mascots.get('Lucifer').setState('walking',Infinity);`);
  await measure('1 mascote caminhando, limite 30 FPS', 10, `resetResourceActor();mascots.setConfig({ENABLE_GLOW:true,TARGET_FPS:30});mascots.get('Lucifer').setState('walking',Infinity);`);
  const report = {
    measuredAt: new Date().toISOString(), system: { cpu: os.cpus()[0].model.trim(), logicalThreads: os.cpus().length, ramGiB: rounded(os.totalmem()/1073741824,2), os: os.release(), browser: version.Browser },
    method: { resolution:'1920x300', mascotSize:96, gpuAcceleration:false, scope:'Only processes reported by the isolated Chrome instance. Node and PowerShell sampler excluded.', cpu:'Delta of cumulative process CPU seconds / elapsed seconds / logical processor count * 100.', memory:'PrivateMiB is private committed bytes, not physical RAM. Working-set sum can double-count shared pages. JS heap is exact CDP Performance data, no forced GC.', workload:'One mascot walking continuously. Each prop case includes approach, interaction, departure and any remaining time walking. Approximately one-second CPU samples; memory snapshot at case end. Short synthetic run; no OBS or game running as part of the test.' }, cases, errors
  };
  await writeFile(resolve(output,'resource-benchmark.json'), JSON.stringify(report,null,2));
  if (errors.length) process.exitCode=1;
} catch(error) { console.error(error); process.exitCode=1; await writeFile(resolve(output,'resource-benchmark-error.json'),JSON.stringify({error:error.stack,cases,errors},null,2)); }
finally { if(browser)try{await browser.call('Browser.close');}catch{} for(const c of connections)c.ws.close();chrome.kill(); }
