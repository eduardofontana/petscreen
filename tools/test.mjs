/* Development-only: node tools/test.mjs. No npm or runtime dependencies. */
import { spawn } from 'node:child_process';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const root = process.env.MASCOT_TEST_ROOT ? resolve(process.env.MASCOT_TEST_ROOT) : resolve(import.meta.dirname, '..');
const artifacts = resolve(root, 'test-results');
await mkdir(artifacts, { recursive: true });
const chrome = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 19347;
const browser = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--hide-scrollbars', '--remote-debugging-port=' + port, '--user-data-dir=' + resolve(artifacts, 'browser-profile-' + process.pid), 'about:blank'], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
browser.stderr.on('data', data => { if (process.env.DEBUG_BROWSER) process.stderr.write(data); });
browser.on('error', error => { console.error(error); process.exitCode = 1; });
const delay = ms => new Promise(r => setTimeout(r, ms));
let socket, nextId = 0;
const pending = new Map(), errors = [], requests = [], results = [];
async function call(method, params = {}) {
  const id = ++nextId;
  const promise = new Promise((resolve, reject) => { const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 20000); pending.set(id, { resolve, reject, timer }); });
  socket.send(JSON.stringify({ id, method, params })); return promise;
}
async function evaluate(expression) {
  const response = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.text + ' ' + response.exceptionDetails.exception?.description);
  return response.result.value;
}
async function open(file, width = 1440, height = 1100) {
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await call('Page.navigate', { url: pathToFileURL(resolve(root, file)).href });
  for (let i = 0; i < 60; i++) {
    const ready = await evaluate(`document.readyState === 'complete' && ${file === 'contact-sheet.html' ? "document.querySelectorAll('figure').length === 92" : '!!window.mascots'}`);
    if (ready) break;
    await delay(100);
    if (i === 59) throw new Error('Page did not initialize: ' + file);
  }
  await delay(950);
}
async function check(name, fn) { if(process.argv.includes('--security') && !name.startsWith('Security /') && !['Local preview / automatic demo','Transparent overlay / local resources / no controls','Vector contact sheet / unique SVG ids','No JS exceptions / no external page requests'].includes(name))return; const smokeNames = ['Local preview / automatic demo','Transparent overlay / local resources / no controls','Vector contact sheet / unique SVG ids','No JS exceptions / no external page requests']; if(process.argv.includes('--smoke') && !smokeNames.includes(name)) return; if(process.argv.includes('--props') && !name.startsWith('Props /') && !smokeNames.includes(name)) return; if(process.argv.includes('--reactions') && !name.startsWith('Reactions /') && !name.startsWith('Props /') && !smokeNames.includes(name)) return; try { const detail = await fn(); results.push({ name, pass: true, detail }); console.log('PASS', name, detail === undefined ? '' : JSON.stringify(detail)); } catch (error) { results.push({ name, pass: false, error: error.message }); console.log('FAIL', name, error.message); } }
async function screenshot(name) { const result = await call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); await writeFile(resolve(artifacts, name + '.png'), Buffer.from(result.data, 'base64')); }
try {
  let tabs;
  for (let i = 0; i < 50; i++) { try { tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json(); break; } catch { await delay(100); } }
  assert.ok(tabs, 'Chrome remote debugging did not start');
  socket = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, j) => { socket.addEventListener('open', r, { once: true }); socket.addEventListener('error', j, { once: true }); });
  socket.addEventListener('message', event => {
    const data = JSON.parse(event.data);
    if (data.id && pending.has(data.id)) { const p = pending.get(data.id); clearTimeout(p.timer); pending.delete(data.id); if (data.error) p.reject(new Error(data.error.message)); else p.resolve(data.result); }
    if (data.method === 'Runtime.exceptionThrown') errors.push(data.params.exceptionDetails.exception?.description || data.params.exceptionDetails.text);
    if (data.method === 'Network.requestWillBeSent') requests.push(data.params.request.url);
  });
  await call('Page.enable'); await call('Runtime.enable'); await call('Network.enable');
  await open('preview.html');
  await check('Local preview / automatic demo', async () => { const data = await evaluate('({count: mascots.getAll().length, names: mascots.getAll().map(a=>a.username), protocol:location.protocol, parts:document.querySelectorAll("[data-part]").length,firstPropAt:mascots.props.nextAt})'); assert.equal(data.count, 1); assert.equal(await evaluate("mascots.spawn('Extra') === null"), true); assert.equal(data.protocol, 'file:'); assert.ok(data.parts > 20);assert.ok(data.firstPropAt>=15&&data.firstPropAt<=25); return data; });
  await screenshot('preview-desktop');
  await check('Security / prototype keys in configuration, commands and states', async () => {
    const data=await evaluate(`(() => {
      mascots.pause();const a=mascots.getAll()[0];a.state='idle';a.stateUntil=Infinity;const failures=[];
      for(const key of ['constructor','toString','__proto__','hasOwnProperty','prototype']){
        try{mascots.setConfig(JSON.parse('{"'+key+'":1}'));}catch(e){failures.push({kind:'config',key,error:e.message});}
        try{if(platformAdapter.command(a.username,key)!==false)failures.push({kind:'command',key,error:'accepted'});}catch(e){failures.push({kind:'command',key,error:e.message});}
        try{if(a.setState(key,1)!==false)failures.push({kind:'state',key,error:'accepted'});}catch(e){failures.push({kind:'state',key,error:e.message});}
        a.state='idle';a.animation.setState('idle');a.stateUntil=Infinity;
      }return{failures,prototypeIntact:!Object.hasOwn(Object.prototype,'SHOW_NAMES')};
    })()`);assert.deepEqual(data.failures,[]);assert.ok(data.prototypeIntact);return data;
  });
  await check('Security / XSS, CSS values, Unicode limits and queue saturation', async () => {
    const data=await evaluate(`(() => {
      mascots.clear();mascots.pause();mascots.setConfig({DEMO_MODE:false,ENABLE_PROPS:false,MAX_MASCOTS:1,CHAT_MAX_LENGTH:120,CHAT_QUEUE_LIMIT:5});
      const name='<img src=x onerror="window.auditInjected=1">';const a=mascots.spawn(name,{color:'url(https://example.invalid/)',accessory:'<script>',personality:'__proto__'});a.state='idle';a.stateUntil=Infinity;a.animation.setState('idle');
      const payload='<svg onload="window.auditInjected=1"></svg><script>window.auditInjected=1</script>';
      mascots.say(name,payload);mascots.update(.02);
      const safe=a.speechText.textContent===payload&&!window.auditInjected&&!a.element.querySelector('img,script,svg[onload]');
      const css=!mascots.setColor(name,'url(https://example.invalid/)')&&!mascots.setAccessory(name,'<img>')&&!mascots.react(name,'<svg>');
      for(let i=0;i<100;i++)mascots.say(name,'😊'.repeat(100000));
      const queued=a.queue.length,unicode=a.queue.every(text=>Array.from(text).length===120&&!text.includes('�'));
      const raw= MascotUtils.text('😊'.repeat(1000000),120);const bounded=Array.from(raw).length===120;
      a.queue.length=0;mascots.update(10);const erased=!a.message&&!a.speechText.textContent&&!a.bubble.title&&a.bubbleMeasureText===null;
      mascots.clear();const mapNames=['__proto__','constructor','toString'].every(n=>{const actor=mascots.spawn(n);const same=mascots.get(n)===actor;mascots.clear();return same;});
      return{safe,css,queued,unicode,bounded,mapNames,erased};
    })()`);assert.ok(data.safe&&data.css&&data.unicode&&data.bounded&&data.mapNames&&data.erased);assert.equal(data.queued,5);return data;
  });
  await check('Security / CSP blocks inline scripts, base changes and connections', async () => {
    const data=await evaluate(`(async () => {
      const violations=[],listen=e=>violations.push(e.effectiveDirective);window.addEventListener('securitypolicyviolation',listen);
      const script=document.createElement('script');script.textContent='window.auditInlineExecuted=true';document.body.appendChild(script);script.remove();
      const base=document.createElement('base');base.href='https://example.invalid/';document.head.appendChild(base);base.remove();
      let connectionBlocked=false;try{await fetch('data:text/plain,blocked-connection');}catch{connectionBlocked=true;}
      await new Promise(resolve=>setTimeout(resolve,40));window.removeEventListener('securitypolicyviolation',listen);
      return{inlineBlocked:!window.auditInlineExecuted,baseBlocked:document.baseURI===location.href,connectionBlocked,violations};
    })()`);assert.ok(data.inlineBlocked&&data.baseBlocked&&data.connectionBlocked);assert.ok(data.violations.some(v=>v.startsWith('script-src')));assert.ok(data.violations.includes('base-uri')&&data.violations.includes('connect-src'));return data;
  });
  await check('Security / destruction releases listeners, RAF and weak references', async () => {
    async function listeners() {
      const response=await call('Runtime.evaluate',{expression:`({visible:(getEventListeners(document).visibilitychange||[]).length,obsVisible:(getEventListeners(window).obsSourceVisibleChanged||[]).length,obsActive:(getEventListeners(window).obsSourceActiveChanged||[]).length,pagehide:(getEventListeners(window).pagehide||[]).length})`,returnByValue:true,includeCommandLineAPI:true});
      if(response.exceptionDetails)throw Error(response.exceptionDetails.text);return response.result.value;
    }
    const before=await listeners();
    const data=await evaluate(`(() => {
      const stage=document.createElement('div');stage.style.cssText='position:absolute;left:-9999px;width:1920px;height:300px';document.body.appendChild(stage);
      const originalRAF=window.requestAnimationFrame,originalCancel=window.cancelAnimationFrame,pending=new Set();window.auditWeakManagers=[];
      window.requestAnimationFrame=callback=>{let id=originalRAF.call(window,time=>{pending.delete(id);callback(time);});pending.add(id);return id;};
      window.cancelAnimationFrame=id=>{pending.delete(id);originalCancel.call(window,id);};let resurrection=false;
      try{for(let i=0;i<30;i++){const manager=new MascotManager(stage,{DEMO_MODE:false,ENABLE_PROPS:false});manager.onPageHide=()=>manager.destroy();window.addEventListener('pagehide',manager.onPageHide,{once:true});manager.spawn('Temporary');window.auditWeakManagers.push(new WeakRef(manager));manager.destroy();manager.destroy();if(manager.spawn('After destroy')!==null)resurrection=true;}}finally{window.requestAnimationFrame=originalRAF;window.cancelAnimationFrame=originalCancel;stage.remove();}
      return{pendingFrames:pending.size,resurrection};
    })()`);
    await delay(80);await call('HeapProfiler.collectGarbage');await delay(40);await call('HeapProfiler.collectGarbage');
    const alive=await evaluate('auditWeakManagers.filter(ref=>ref.deref()).length');const after=await listeners();
    assert.equal(data.pendingFrames,0);assert.equal(data.resurrection,false);assert.deepEqual(after,before);assert.equal(alive,0);return{...data,managersCollected:30-alive,before,after};
  });
  await check('Security / post-GC heap after 1200 mascot lifecycles', async () => {
    await evaluate(`mascots.clear();mascots.pause();mascots.setConfig({DEMO_MODE:false,MAX_MASCOTS:20,ENABLE_PROPS:true,SHOW_NAMES:false,SHOW_REACTIONS:true});window.auditBatch=function(){for(let round=0;round<20;round++){for(let i=0;i<20;i++){const a=mascots.spawn('Heap '+i);mascots.react(a.username,'😈');mascots.say(a.username,'Teste de fila');}mascots.clear();}return{nodes:document.querySelectorAll('*').length,mascots:mascots.items.size,particles:mascots.particles.length,scheduled:mascots.scheduled.length};};auditBatch();`);
    await delay(60);await call('HeapProfiler.collectGarbage');
    const samples=[{...await call('Runtime.getHeapUsage'),...await evaluate('({nodes:document.querySelectorAll("*").length,mascots:mascots.items.size})')}];
    for(let i=0;i<3;i++){const state=await evaluate('auditBatch()');await delay(60);await call('HeapProfiler.collectGarbage');samples.push({...await call('Runtime.getHeapUsage'),...state});}
    const growth=samples.at(-1).usedSize-samples[0].usedSize;
    assert.ok(samples.every(s=>s.nodes===samples[0].nodes&&s.mascots===0));assert.ok(samples.slice(1).every(s=>s.particles===0&&s.scheduled===0));assert.ok(growth<1024*1024,'post-GC growth above 1 MiB: '+growth);
    return{cyclesMeasured:1200,warmupCycles:400,heapGrowthBytes:growth,samples};
  });
  await check('Props / complete scenes, hand contacts, head support and both directions', async () => {
    const data = await evaluate(`(() => {
      mascots.clear();mascots.pause();mascots.setConfig({DEMO_MODE:false,MAX_MASCOTS:1,ENABLE_PROPS:true,ENABLE_SOCIAL_INTERACTIONS:false,MASCOT_SIZE:180});
      window.prepareProp = (type, direction=1, x=mascots.width/2) => {
        mascots.clear();const a=mascots.spawn('Lucifer',{x,color:'#ff6978'});a.direction=direction;a.state='idle';a.stateUntil=Infinity;a.animation.setState('idle');mascots.props.nextAt=mascots.time+9999;mascots.update(1/60);
        if(!mascots.interact('Lucifer',type))throw Error('start '+type);return a;
      };
      window.advanceProp = time => {let tries=0;while(mascots.props.active&&(mascots.props.active.phase!=='acting'||mascots.props.active.age<time)&&tries++<900)mascots.update(1/60);if(!mascots.props.active)throw Error('Scene ended before sample');};
      const samples=[];for(const direction of [1,-1])for(const type of ['mug','button','pillow']){
        const a=prepareProp(type,direction);let frames=0,held=0,speech=false,maxContact=0,bodyContact=0,outside=0;
        while(mascots.props.active&&frames++<1400){mascots.update(1/60);const scene=mascots.props.active;if(!scene)break;
          if(document.querySelectorAll('.prop-scene').length!==1)throw Error('Multiple props');
          if(!Object.values(a.animation.pose).every(Number.isFinite))throw Error('Invalid pose');
          speech=speech||(a.messageSource==='prop'&&!!a.message);
          if(scene.phase!=='acting')continue;const t=scene.age;
          const point=(element,x,y)=>new DOMPoint(x,y).matrixTransform(element.getScreenCTM());
          const rigPoint=socket=>{const matrix=a.rig.getSocketTransform(socket);return point(a.rig.svg,matrix.e,matrix.f);};
          const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
          if(type==='mug'&&t>=1.25&&t<4.55){held++;maxContact=Math.max(maxContact,distance(point(scene.group,0,0),rigPoint('frontHand')));if(t>2.4&&t<2.8)bodyContact=Math.max(bodyContact,distance(point(scene.group,-20,-16),rigPoint('mouth')));}
          if(type==='button'&&t>1.8&&t<2.0){const press=MascotUtils.smooth((t-1.6)/.3)*(1-MascotUtils.smooth((t-2.05)/.25));bodyContact=Math.max(bodyContact,distance(point(scene.group,0,-19+press*3),rigPoint('frontHand')));}
          if(type==='pillow'&&t>3&&t<8.5)bodyContact=Math.max(bodyContact,distance(point(scene.group,0,-19),rigPoint('headRest')));
          if(frames%15===0){const box=scene.group.getBoundingClientRect(),stage=mascots.stage.getBoundingClientRect();if(box.left<stage.left-1||box.right>stage.right+1||box.top<stage.top-1||box.bottom>stage.bottom+1)outside++;}
        }
        if(mascots.props.active)throw Error('Scene stuck '+type);
        if(document.querySelectorAll('.prop-scene').length)throw Error('Scene leaked');
        if(!speech||maxContact>.5||bodyContact>2||outside)throw Error(JSON.stringify({type,direction,speech,maxContact,bodyContact,outside}));
        samples.push({type,direction,frames,held,contactPx:+maxContact.toFixed(3),supportPx:+bodyContact.toFixed(3),speech});
      }return samples;
    })()`); assert.equal(data.length,6);return data;
  });
  await check('Props / interruptions, cleanup, pause, resize and reduced motion', async () => {
    const data=await evaluate(`(() => {
      const interruptions=[];
      for(const action of ['message','jump','event','disable','remove','clear']){
        const a=prepareProp('mug');advanceProp(2.5);
        if(action==='message')mascots.say(a.username,'Mensagem prioritária');
        if(action==='jump')mascots.jump(a.username);
        if(action==='event')mascots.triggerEvent('dance_party');
        if(action==='disable')mascots.setConfig({ENABLE_PROPS:false});
        if(action==='remove')mascots.remove(a.username);
        if(action==='clear')mascots.clear();
        if(mascots.props.active||document.querySelector('.prop-scene')||a.rig.frontArm.end.children.length!==1)throw Error('cleanup '+action);
        if(action==='message'){mascots.update(.02);if(a.message!=='Mensagem prioritária'||a.state!=='talking')throw Error('priority message');}
        if(action==='jump'&&(a.state!=='jumping'||!a.jumpPending))throw Error('priority jump');
        interruptions.push(action);mascots.setConfig({ENABLE_PROPS:true});
      }
      const a=prepareProp('pillow');advanceProp(4);mascots.say(a.username,'Acorde!');mascots.update(.02);if(a.state!=='talking')throw Error('pillow wake');
      prepareProp('button');advanceProp(1.95);mascots.reducedMotion=true;mascots.props.render();if(mascots.props.active.spark.getAttribute('opacity')!=='0.000')throw Error('reduced flash');mascots.reducedMotion=false;
      const age=mascots.props.active.age;mascots.pause();const frozen=mascots.paused&&mascots.props.active.age===age;
      mascots.setConfig({MASCOT_SIZE:96});mascots.resize();mascots.update(.02);const resized=!!mascots.props.active;
      mascots.stage.style.width='120px';mascots.resize();const smallCancelled=!mascots.props.active;const rejected=mascots.interact('Lucifer','mug')===false;mascots.stage.style.width='';mascots.resize();
      mascots.clear();const before=document.querySelectorAll('*').length;for(let i=0;i<30;i++){prepareProp('mug');advanceProp(2.5);mascots.clear();}const after=document.querySelectorAll('*').length;
      return{interruptions,frozen,resized,smallCancelled,rejected,before,after};
    })()`);assert.ok(data.frozen&&data.resized&&data.smallCancelled&&data.rejected);assert.equal(data.before,data.after);return data;
  });
  await check('Props / automatic spacing, API validation and preview controls', async () => {
    const data=await evaluate(`(() => {
      mascots.clear();mascots.setConfig({MASCOT_SIZE:96,ENABLE_PROPS:true,PROP_INTERVAL_MIN:45000,PROP_INTERVAL_MAX:90000});
      let a=mascots.spawn('Lucifer',{x:mascots.width/2});a.state='idle';a.stateUntil=Infinity;a.animation.setState('idle');
      const invalid=!mascots.interact('missing','mug')&&!mascots.interact('Lucifer','invalid');
      mascots.props.nextAt=mascots.time;mascots.update(.02);const first=mascots.props.active.type;const busy=!mascots.interact('Lucifer','button');
      for(let i=0;i<1200&&mascots.props.active;i++)mascots.update(1/60);const interval=mascots.props.nextAt-mascots.time;
      a.state='idle';a.stateUntil=Infinity;mascots.props.nextAt=mascots.time;mascots.update(.02);const second=mascots.props.active.type;mascots.props.cancel('test');
      document.getElementById('enable-props').checked=false;document.getElementById('enable-props').dispatchEvent(new Event('change'));const disabled=!mascots.config.ENABLE_PROPS;
      document.getElementById('enable-props').checked=true;document.getElementById('enable-props').dispatchEvent(new Event('change'));
      a.state='idle';a.stateUntil=Infinity;mascots.resume();document.querySelector('[data-prop-action=mug]').click();const panel=mascots.props.active?.type==='mug';mascots.pause();mascots.clear();
      return{invalid,busy,first,second,interval,disabled,panel};
    })()`);assert.ok(data.invalid&&data.busy&&data.disabled&&data.panel);assert.notEqual(data.first,data.second);assert.ok(data.interval>=45&&data.interval<=90);return data;
  });
  await check('Props / visual snapshots', async () => {
    for(const [type,age] of [['mug',3.3],['button',1.95],['pillow',4]]){
      await evaluate(`mascots.setConfig({MASCOT_SIZE:180,ENABLE_PROPS:true});document.getElementById('size').value=180;document.getElementById('size').dispatchEvent(new Event('input'));document.getElementById('toast').classList.remove('visible');prepareProp('${type}');advanceProp(${age});`);await delay(220);await screenshot('prop-'+type);
    }
    await evaluate('mascots.clear();mascots.setConfig({MASCOT_SIZE:96});');return 'mug / button / pillow at 180 px';
  });
  await check('Props / default size at both edges, initial interval and hidden scene', async () => {
    const data=await evaluate(`(() => {
      mascots.setConfig({MASCOT_SIZE:96,ENABLE_PROPS:true});const edges=[];
      for(const [edge,direction] of [['left',-1],['right',1]])for(const type of ['mug','button','pillow']){
        const a=prepareProp(type,direction,edge==='left'?mascots.bounds().min:mascots.bounds().max);const chosen=mascots.props.active.direction;advanceProp(type==='mug'?2.6:type==='button'?1.95:4);
        const scene=mascots.props.active,box=scene.group.getBoundingClientRect(),stage=mascots.stage.getBoundingClientRect();
        if(box.left<stage.left||box.right>stage.right||box.top<stage.top||box.bottom>stage.bottom)throw Error('edge '+type);
        edges.push({edge,type,chosen});
      }
      const t=mascots.time,age=mascots.props.active.age;mascots.resume();window.dispatchEvent(new CustomEvent('obsSourceVisibleChanged',{detail:{visible:false}}));
      return{edges,hidden:mascots.hidden,t,age};
    })()`);assert.equal(data.edges.length,6);assert.ok(data.hidden);
    await delay(160);assert.equal(await evaluate('mascots.time'),data.t);assert.equal(await evaluate('mascots.props.active.age'),data.age);
    await evaluate("window.dispatchEvent(new CustomEvent('obsSourceVisibleChanged',{detail:{visible:true}}));mascots.clear();");return data;
  });
  await check('Reactions / names hidden by default, reset, optional labels and preview buttons', async () => {
    const data=await evaluate(`(() => {
      const $=id=>document.getElementById(id);$('reset').click();mascots.pause();const a=mascots.get('Lucifer');
      const hidden=!mascots.config.SHOW_NAMES&&!$('show-names').checked&&getComputedStyle(a.nameElement).display==='none';
      $('show-names').checked=true;$('show-names').dispatchEvent(new Event('change'));const enabled=mascots.config.SHOW_NAMES&&getComputedStyle(a.nameElement).display!=='none';
      $('reset').click();mascots.pause();const b=mascots.get('Lucifer');const reset=!mascots.config.SHOW_NAMES&&!$('show-names').checked&&getComputedStyle(b.nameElement).display==='none';
      document.querySelector('[data-emoji="🙄"]').click();mascots.update(.25);const panel=b.reactions.active?.emoji==='🙄';
      $('show-reactions').checked=false;$('show-reactions').dispatchEvent(new Event('change'));const disabled=!b.reactions.active&&b.reactions.element.hidden&&!mascots.react('Lucifer','😈');
      $('reset').click();mascots.pause();return{hidden,enabled,reset,panel,disabled,enabledAgain:mascots.config.SHOW_REACTIONS&&$('show-reactions').checked};
    })()`);assert.ok(Object.values(data).every(Boolean));return data;
  });
  await check('Reactions / API replacement, expiry, safe input, movement and cleanup', async () => {
    const data=await evaluate(`(() => {
      mascots.clear();mascots.pause();mascots.setConfig({DEMO_MODE:false,SHOW_NAMES:false,SHOW_REACTIONS:true,ENABLE_PROPS:true});
      const a=mascots.spawn('Lucifer');a.state='walking';a.stateUntil=Infinity;a.animation.setState('walking');mascots.props.nextAt=mascots.time+9999;
      const invalid=!mascots.react('missing','🙄')&&!mascots.react('Lucifer','<img src=x>')&&!mascots.react('Lucifer',null);
      const element=a.reactions.element,count=document.querySelectorAll('*').length,emojis=[];
      for(const emoji of MascotReaction.emojis){if(!mascots.react('Lucifer',emoji))throw Error('emoji '+emoji);mascots.update(.25);emojis.push(element.textContent);if(a.reactions.element!==element||document.querySelectorAll('*').length!==count)throw Error('reaction allocation');}
      const walking=a.state==='walking';mascots.react('Lucifer','😈');mascots.update(.25);const from=a.x;a.direction*=-1;mascots.update(.25);const moved=a.x!==from;
      const mirrored=getComputedStyle(element).transform.startsWith('matrix(-');mascots.update(1.8);const expired=!a.reactions.active&&element.hidden;
      mascots.react('Lucifer','😂');mascots.remove('Lucifer');const removed=element.hidden&&!a.reactions.active;mascots.clear();const cleaned=!document.querySelector('.mascot-reaction');
      return{invalid,emojis,walking,moved,mirrored,expired,removed,cleaned};
    })()`);for(const key of ['invalid','walking','moved','expired','removed','cleaned'])assert.ok(data[key],key);assert.equal(data.mirrored,false);assert.equal(data.emojis.length,7);return data;
  });
  await check('Reactions / props cues, text coexistence, edges and small-stage hiding', async () => {
    const data=await evaluate(`(() => {
      const results=[];for(const size of [96,180])for(const direction of [1,-1])for(const [type,age,emoji] of [['mug',3.3,'🙄'],['button',1.95,'😈'],['pillow',3.2,'😴']]){
        mascots.setConfig({MASCOT_SIZE:size,SHOW_REACTIONS:true});const a=prepareProp(type,direction,direction<0?mascots.bounds().max:mascots.bounds().min);advanceProp(age);
        const r=a.reactions.element,box=r.getBoundingClientRect(),stage=mascots.stage.getBoundingClientRect();
        if(a.reactions.active?.emoji!==emoji||r.hidden||box.left<stage.left||box.right>stage.right||box.top<stage.top||box.bottom>stage.bottom)throw Error('reaction position '+type+' '+size);
        if(a.bubble.classList.contains('visible')){const b=a.bubble.getBoundingClientRect();if(box.left<b.right&&box.right>b.left&&box.top<b.bottom&&box.bottom>b.top)throw Error('overlap '+type);}
        results.push({type,size,direction,emoji,bubble:a.bubble.classList.contains('visible')});
        if(type==='button'){while(mascots.props.active?.phase!=='leaving')mascots.update(1/60);if(a.reactions.active?.emoji!=='😇')throw Error('innocent reaction');}
        mascots.say('Lucifer','Prioridade');if(a.reactions.active?.source==='prop')throw Error('prop reaction not cancelled');
      }
      const a=prepareProp('mug');advanceProp(3.3);mascots.stage.style.height='60px';mascots.resize();a.reactions.show('😈','manual');mascots.update(.2);const smallHidden=a.reactions.element.hidden;mascots.stage.style.height='';mascots.resize();mascots.clear();
      return{samples:results,smallHidden};
    })()`);assert.equal(data.samples.length,12);assert.ok(data.smallHidden);assert.ok(data.samples.filter(r=>r.type!=='button').every(r=>r.bubble));return data;
  });
  await check('Reactions / simulation clock, hidden source, reduced motion and cooldown', async () => {
    const start=await evaluate(`(() => {mascots.clear();mascots.setConfig({MASCOT_SIZE:96,SHOW_REACTIONS:true});const a=mascots.spawn('Lucifer');a.state='idle';a.stateUntil=Infinity;a.animation.setState('idle');mascots.props.nextAt=mascots.time+9999;mascots.react('Lucifer','💤');mascots.update(.3);mascots.pause();return{started:a.reactions.active.started,opacity:a.reactions.element.style.opacity,transform:a.reactions.element.style.transform};})()`);
    await delay(240);const frozen=await evaluate(`(() => {const a=mascots.get('Lucifer');return{started:a.reactions.active.started,opacity:a.reactions.element.style.opacity,transform:a.reactions.element.style.transform};})()`);assert.deepEqual(frozen,start);
    await evaluate("mascots.resume();window.dispatchEvent(new CustomEvent('obsSourceVisibleChanged',{detail:{visible:false}}));");await delay(180);assert.deepEqual(await evaluate(`(() => {const a=mascots.get('Lucifer');return{started:a.reactions.active.started,opacity:a.reactions.element.style.opacity,transform:a.reactions.element.style.transform};})()`),start);
    const data=await evaluate(`(() => {window.dispatchEvent(new CustomEvent('obsSourceVisibleChanged',{detail:{visible:true}}));mascots.pause();const a=mascots.get('Lucifer');mascots.reducedMotion=true;a.reactions.clear();a.rig.render(SvgRig.rest(),0,1);a.reactions.show('😂','manual');mascots.time+=.3;a.reactions.render();const transform=a.reactions.element.style.transform;mascots.time+=.3;a.reactions.render();const noRise=transform===a.reactions.element.style.transform;a.reactions.clear();a.reactions.readyAt=0;const first=a.reactions.show('❓','behavior');a.reactions.clear();const cooldown=!a.reactions.show('😂','behavior');a.reactions.readyAt=mascots.time;const ready=a.reactions.show('😂','behavior');mascots.reducedMotion=false;mascots.clear();return{noRise,first,cooldown,ready};})()`);assert.ok(Object.values(data).every(Boolean));return{paused:true,hidden:true,...data};
  });
  await check('Public API / validation / limits / safe text', async () => {
    const result = await evaluate(`(() => {
      mascots.clear(); mascots.setConfig({DEMO_MODE:false,MAX_MASCOTS:50,ENABLE_SOCIAL_INTERACTIONS:false});
      const a = mascots.spawn('<img src=x onerror=alert(1)>', {color:'#abcdef'});
      const duplicate = mascots.spawn(a.username) === a;
      const invalid = [mascots.spawn(null)===null, mascots.jump('missing')===false, mascots.setColor(a.username,'red')===false, mascots.emote(a.username,'bad')===false];
      a.state='idle'; a.animation.setState('idle'); a.stateUntil=100;
      mascots.say(a.username, '<script>window.injected=1</script> 😊'); mascots.update(.02);
      const safe = a.bubble.textContent.includes('<script>') && !window.injected && !a.element.querySelector('img,script');
      for(let i=0;i<60;i++) mascots.spawn('User '+i);
      const count = mascots.getAll().length;
      const methods = ['spawn','remove','say','jump','walk','run','sit','sleep','wake','dance','fly','laugh','emote','setColor','setAccessory','get','getAll','clear','pause','resume','setConfig','triggerEvent'].every(k=>typeof mascots[k]==='function');
      return {duplicate,invalid,safe,count,methods};
    })()`);
    assert.ok(result.duplicate && result.safe && result.methods); assert.ok(result.invalid.every(Boolean)); assert.equal(result.count, 50); return result;
  });
  await check('All 14 procedural animations / finite transforms', async () => {
    const result = await evaluate(`(() => {mascots.clear();mascots.pause();const controller=new AnimationController(3); const a=mascots.spawn('Geometry');let poses=0;let outside=[]; for(const state of Object.keys(MascotAnimations)){for(let i=0;i<20;i++){const t=i/19*MascotAnimations[state].duration;const p=controller.sample(state,t,i/19,3,false);a.rig.render(p,t,1);if(!Object.values(p).every(Number.isFinite))throw Error(state); const inverse=a.rig.svg.getScreenCTM().inverse();for(const path of a.rig.body.querySelectorAll('path')){if(path.closest('[display="none"]'))continue;const matrix=inverse.multiply(path.getScreenCTM());const length=path.getTotalLength();for(let n=0;n<=20;n++){const point=path.getPointAtLength(length*n/20).matrixTransform(matrix);if(point.x<2||point.y<2||point.x>254||point.y>254){outside.push({state,part:path.parentElement.dataset.part,x:Math.round(point.x),y:Math.round(point.y)});break;}}} poses++;}}return {poses,outside};})()`);
    assert.equal(result.poses, 280); assert.equal(result.outside.length, 0, JSON.stringify(result.outside.slice(0, 6))); return result;
  });
  await check('Movement, jumping, flight, sleep/wake and message queue', async () => {
    const result = await evaluate(`(() => {
      mascots.clear(); mascots.pause(); const decide=mascots.behavior.decide;mascots.behavior.decide=a=>a.setState('idle',100);const a=mascots.spawn('Physics',{x:500}); a.state='idle';a.stateUntil=100;a.animation.setState('idle');
      mascots.walk('Physics');const before=a.x;for(let i=0;i<60;i++)mascots.update(1/60);const moved=Math.abs(a.x-before)>3;
      mascots.jump('Physics');let maxZ=0;for(let i=0;i<150;i++){mascots.update(1/60);maxZ=Math.max(maxZ,a.z);}const landed=a.grounded&&a.z===0;
      mascots.fly('Physics');let flightZ=0;for(let i=0;i<420;i++){mascots.update(1/60);flightZ=Math.max(flightZ,a.z);}const flightLanded=a.grounded&&a.z===0;
      mascots.sleep('Physics');const slept=a.state==='sleeping';mascots.say('Physics','Acorde!');mascots.update(.02);const woke=a.state==='talking';
      for(let i=0;i<30;i++)mascots.say('Physics','fila');const queue=a.queue.length;
      mascots.behavior.decide=decide;return {moved,maxZ,landed,flightZ,flightLanded,slept,woke,queue};
    })()`);
    for (const key of ['moved','landed','flightLanded','slept','woke']) assert.ok(result[key], key); assert.ok(result.maxZ > 10 && result.flightZ > 10); assert.equal(result.queue, 5); return result;
  });
  await check('Autonomous decisions / behavior diversity', async () => {
    const result = await evaluate(`(() => {mascots.clear();mascots.setConfig({ENABLE_RANDOM_SLEEP:true});for(let i=0;i<5;i++)mascots.spawn('Auto '+i);const states=new Set();for(let i=0;i<6000;i++){mascots.update(1/60);for(const a of mascots.getAll())states.add(a.state);}return [...states];})()`);
    assert.ok(result.includes('walking')); assert.ok(result.length >= 4); return result;
  });
  await check('Adapters / commands / events expire', async () => {
    const result = await evaluate(`(() => {mascots.clear();platformAdapter.receive('viewer_join',{username:'Adapter'});mascots.update(.8);const command=platformAdapter.command('Adapter','!color #123456')&&mascots.get('Adapter').color==='#123456'; const events=[];for(const event of ['dance_party','mass_jump','chaos_mode','sleep_mode','celebration']){mascots.triggerEvent(event,{duration:1500});for(let i=0;i<180;i++)mascots.update(1/60);events.push(mascots.activeEvent===null);}const invalid=!platformAdapter.receive('unknown',{});platformAdapter.receive('viewer_leave',{username:'Adapter'});for(let i=0;i<60;i++)mascots.update(1/60);return{command,events,invalid,removed:mascots.getAll().length===0,particles:mascots.particles.length};})()`);
    assert.ok(result.command && result.invalid && result.removed && result.events.every(Boolean)); assert.equal(result.particles, 0); return result;
  });
  await check('Pause / resume / hidden source / resize', async () => {
    await evaluate("mascots.clear(); mascots.spawn('Pause'); mascots.resume();"); await delay(100);
    const t1 = await evaluate('mascots.pause(); mascots.time'); await delay(150); assert.equal(await evaluate('mascots.time'), t1);
    await evaluate('mascots.resume()'); await delay(120); assert.ok(await evaluate('mascots.time') > t1);
    const t2 = await evaluate("window.dispatchEvent(new CustomEvent('obsSourceVisibleChanged',{detail:{visible:false}}));mascots.time"); await delay(150); assert.equal(await evaluate('mascots.time'), t2);
    await evaluate("window.dispatchEvent(new CustomEvent('obsSourceVisibleChanged',{detail:{visible:true}}))");
    await call('Emulation.setDeviceMetricsOverride', {width:390,height:844,deviceScaleFactor:1,mobile:false}); await delay(200);
    const size = await evaluate('({overflow:document.documentElement.scrollWidth>innerWidth,width:mascots.width,inBounds:mascots.getAll().every(a=>a.x>=mascots.bounds().min&&a.x<=mascots.bounds().max)})'); assert.ok(!size.overflow && size.inBounds); await screenshot('preview-mobile'); return size;
  });
  await open('preview.html');
  await check('Preview controls / add / chat / backgrounds / reset / inspector', async () => {
    const result = await evaluate(`(() => {
      const $=id=>document.getElementById(id);mascots.clear();$('new-name').value='Panel Test';$('spawn-form').requestSubmit();const added=!!mascots.get('Panel Test');
      $('message').value='Painel funcionando 😊';$('chat-form').requestSubmit();const queued=mascots.get('Panel Test').queue.length===1;
      $('size').value=120;$('size').dispatchEvent(new Event('input'));const size=mascots.config.MASCOT_SIZE;
      document.querySelector('[data-bg=white]').click();const background=document.querySelector('.scene').dataset.background;
      $('inspect-state').value='flying';$('inspect-state').dispatchEvent(new Event('input'));const wing=document.querySelector('#rig-inspector [data-part=wings]').getAttribute('display')!== 'none';
      $('clear').click();const empty=mascots.getAll().length===0;$('reset').click();return{added,queued,size,background,wing,empty,reset:mascots.getAll().length===1&&mascots.config.MASCOT_SIZE===96};
    })()`); assert.ok(result.added && result.queued && result.wing && result.empty && result.reset); assert.equal(result.size,120); assert.equal(result.background,'white'); return result;
  });
  await check('15 FPS time scale / active source / cancel pending jump', async () => {
    await evaluate(`mascots.clear();mascots.setConfig({DEMO_MODE:false,TARGET_FPS:15});mascots.spawn('Timing');mascots.resume();`);
    const start=await evaluate('mascots.time');await delay(800);const elapsed=await evaluate('mascots.time')-start;assert.ok(elapsed>.65&&elapsed<1.1,'low FPS elapsed: '+elapsed);
    const inactive=await evaluate("window.dispatchEvent(new CustomEvent('obsSourceActiveChanged',{detail:{active:false}}));mascots.time");await delay(150);assert.equal(await evaluate('mascots.time'),inactive);
    const cancelled=await evaluate(`(() => {window.dispatchEvent(new CustomEvent('obsSourceActiveChanged',{detail:{active:true}}));mascots.pause();const a=mascots.get('Timing');a.state='idle';mascots.jump('Timing');mascots.sit('Timing');for(let i=0;i<30;i++)mascots.update(1/60);return a.grounded&&a.z===0&&!a.jumpPending;})()`);assert.ok(cancelled);return {elapsed,cancelled};
  });
  await open('index.html',1920,300);
  await check('Transparent overlay / local resources / no controls', async () => {const data=await evaluate('({background:getComputedStyle(document.body).backgroundColor,count:mascots.getAll().length,controls:document.querySelectorAll("button,input,select").length,overflow:document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight})');assert.equal(data.background,'rgba(0, 0, 0, 0)');assert.equal(data.controls,0);assert.equal(data.overflow,false);return data;});
  await call('Emulation.setDefaultBackgroundColorOverride', {color:{r:0,g:0,b:0,a:0}}); await screenshot('overlay-transparent');
  await check('1 / 5 / 20 / 50 mascots performance (headless)', async () => {
    const metrics=[];
    for (const count of [1,5,20,50]) {
      await evaluate(`mascots.clear();mascots.setConfig({DEMO_MODE:false,MAX_MASCOTS:50,ENABLE_SOCIAL_INTERACTIONS:true});for(let i=0;i<${count};i++)mascots.spawn('Load '+i);mascots.resume();`);
      await delay(1800);
      metrics.push(await evaluate(`({count:mascots.getAll().length,fps:Math.round(mascots.fps),nodes:document.querySelectorAll('*').length,heap:performance.memory?.usedJSHeapSize||0})`));
    }
    assert.deepEqual(metrics.map(m=>m.count),[1,5,20,50]); return metrics;
  });
  if (!process.argv.includes('--smoke') && !process.argv.includes('--props') && !process.argv.includes('--reactions') && !process.argv.includes('--security')) await screenshot('overlay-50');
  await check('Crowded names do not overlap / speech stays inside stage', async () => {
    const result=await evaluate(`(() => {mascots.pause();mascots.setConfig({SHOW_NAMES:true});for(const a of mascots.getAll()){a.state='idle';a.stateUntil=Infinity;a.z=0;a.grounded=true;a.render();mascots.say(a.username,'😊'.repeat(120));}mascots.update(.02);const stage=mascots.stage.getBoundingClientRect();const names=[...document.querySelectorAll('.mascot-name')].filter(e=>getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none').map(e=>e.getBoundingClientRect());let overlaps=0;for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){const a=names[i],b=names[j];if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)overlaps++;}const bubbles=[...document.querySelectorAll('.speech-bubble.visible')].map(e=>e.getBoundingClientRect());return{names:names.length,overlaps,bubbles:bubbles.length,inside:bubbles.every(b=>b.left>=stage.left&&b.right<=stage.right&&b.top>=stage.top&&b.bottom<=stage.bottom)};})()`);assert.equal(result.overlaps,0);assert.ok(result.names>0&&result.inside&&result.bubbles>0);return result;
  });
  await check('Repeated creation / removal releases DOM and particles', async () => {const data=await evaluate(`(() => {mascots.clear();const before=document.querySelectorAll('*').length;for(let j=0;j<20;j++){for(let i=0;i<50;i++)mascots.spawn('Cycle '+i);mascots.clear();}return{before,after:document.querySelectorAll('*').length,count:mascots.items.size,scheduled:mascots.scheduled.length,particles:mascots.particles.length};})()`);assert.equal(data.before,data.after);assert.equal(data.count+data.scheduled+data.particles,0);return data;});
  await check('Demo disabled starts empty (fresh manager)', async () => {assert.equal(await evaluate(`(() => {mascots.destroy();window.CONFIG.DEMO_MODE=false;const s=document.createElement('script');s.src='app.js';document.body.append(s);return true;})()`),true);await delay(150);assert.equal(await evaluate('mascots.getAll().length'),0);});
  await open('contact-sheet.html',1600,1050);
  await check('Vector contact sheet / unique SVG ids', async()=> {const data=await evaluate(`(() => {const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return{rows:document.querySelectorAll('section').length,poses:document.querySelectorAll('figure').length,unique:ids.length===new Set(ids).size};})()`);assert.equal(data.rows,14);assert.equal(data.poses,92);assert.ok(data.unique);return data;});
  await screenshot('contact-sheet');
  if (process.argv.includes('--export-assets')) {
    await mkdir(resolve(root,'assets'),{recursive:true});
    const svg=await evaluate(`(() => {const rig=new SvgRig(document.createElement('div'));rig.render(SvgRig.rest(),0,1);const svg=rig.svg;svg.setAttribute('xmlns','http://www.w3.org/2000/svg');svg.setAttribute('width','256');svg.setAttribute('height','256');return new XMLSerializer().serializeToString(svg);})()`);
    await writeFile(resolve(root,'assets','mascot.svg'),svg);
  }
  await check('No JS exceptions / no external page requests', async()=> {const external=requests.filter(url=>/^https?:/.test(url));assert.deepEqual(errors,[]);assert.deepEqual(external,[]);return{errors,external};});
} catch (error) { results.push({name:'test runner',pass:false,error:error.stack});console.error(error); }
finally {
  const report={date:new Date().toISOString(),browser:'Chrome headless (local file://)',results,errors};
  await writeFile(resolve(artifacts,process.argv.includes('--smoke')?'smoke-results.json':process.argv.includes('--props')?'props-results.json':process.argv.includes('--reactions')?'reactions-results.json':process.argv.includes('--security')?'security-results.json':'results.json'),JSON.stringify(report,null,2));
  if(socket?.readyState===WebSocket.OPEN){try{await call('Browser.close');}catch{}socket.close();}
  browser.kill();
  if(results.some(r=>!r.pass))process.exitCode=1;
}
