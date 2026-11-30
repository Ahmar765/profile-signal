import assert from 'node:assert/strict';
import {readFile,mkdir,cp,writeFile,mkdtemp} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {collectVisibleTalent} from '../extension/lib/collector.js';
import {advanceTalentPage} from '../extension/lib/pagination.js';

// Set PLAYWRIGHT_MODULE to an existing playwright-core index.mjs if offline.
const {chromium}=process.env.PLAYWRIGHT_MODULE?await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href):await import('playwright');
await mkdir('artifacts',{recursive:true});
// Grant the two optional hosts in an isolated test copy so headless Chrome needs no permission dialog.
// The shipped manifest is checked separately and retains optional, user-granted hosts.
const testExtension=resolve('artifacts/browser-extension');
await cp('extension',testExtension,{recursive:true});
const testManifest=JSON.parse(await readFile(resolve(testExtension,'manifest.json'),'utf8'));
testManifest.host_permissions=testManifest.optional_host_permissions;delete testManifest.optional_host_permissions;
await writeFile(resolve(testExtension,'manifest.json'),JSON.stringify(testManifest));
// Fresh profile prevents older unpacked extensions/workers from a prior run being selected.
const profileDir=await mkdtemp(resolve('artifacts/browser-profile-'));
const context=await chromium.launchPersistentContext(profileDir,{
  headless:true,channel:'chromium',
  ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),
  args:[`--disable-extensions-except=${testExtension}`,`--load-extension=${testExtension}`]
});
let checks=0;const passed=label=>{checks++;console.log(`PASS ${label}`);};
try {
  const errors=[];context.on('weberror',e=>errors.push(e.error().message));
  let worker=context.serviceWorkers()[0];if(!worker) worker=await context.waitForEvent('serviceworker');
  const id=new URL(worker.url()).hostname,panel=await context.newPage();
  const send=(type,data={})=>panel.evaluate(async({type,data})=>chrome.runtime.sendMessage({type,...data}),{type,data});
  await panel.goto(`chrome-extension://${id}/panel.html`);
  await send('DELETE_ALL');await panel.reload();
  await panel.getByText('Your sample starts here.',{exact:true}).waitFor();
  assert.equal((await send('GET')).hasKey,false);passed('extension loads with empty state and no key');
  assert((await panel.locator('#access-status').innerText()).includes('access enabled'));assert(await panel.locator('#scan-start').isVisible());passed('tab access and paginated scan controls are visible');
  assert.equal(await panel.locator('#upwork-access').innerText(),'Check tab connection');
  const wrongTab=await send('CHECK_TAB_CONTROL');assert.equal(wrongTab.ok,false);assert.match(wrongTab.error,/Select an Upwork tab/);passed('granted permission is distinguished from a connected Upwork tab');
  assert.equal(await panel.locator('#scan-state').innerText(),'Ready');
  await panel.locator('.notice summary').click();assert(await panel.locator('#scan-start').isEnabled());assert((await panel.locator('.notice').innerText()).includes('does not disable collection'));await panel.locator('.notice summary').click();passed('information notice does not disable scanning and Ready status is explicit');
  await panel.getByRole('button',{name:'Try fictional demo',exact:true}).click();
  await panel.waitForFunction(()=>document.getElementById('count').textContent==='8');
  assert((await panel.locator('#keywords tr').count())>0);passed('demo computes keyword table');
  const sampleDownloadPromise=panel.waitForEvent('download');await panel.getByRole('button',{name:'Export sample',exact:true}).click();
  const sampleDownload=await sampleDownloadPromise;const sample=JSON.parse(await readFile(await sampleDownload.path(),'utf8'));
  assert.equal(sample.profiles.length,8);assert(!('profile' in sample));assert(!('geminiKey' in sample));passed('JSON download contains sample records without profile inputs or keys');
  await panel.locator('#filter').fill('python');
  const csvDownloadPromise=panel.waitForEvent('download');await panel.getByRole('button',{name:'CSV ↓',exact:true}).click();
  const csvDownload=await csvDownloadPromise;const csvText=await readFile(await csvDownload.path(),'utf8');assert(csvText.includes('python'));assert(!csvText.includes('"openai"'));await panel.locator('#filter').fill('');passed('CSV download respects the keyword filter');
  await panel.getByRole('button',{name:'New sample',exact:true}).click();await panel.locator('#confirm-dialog').waitFor({state:'visible'});await panel.keyboard.press('Escape');await panel.locator('#confirm-dialog').waitFor({state:'hidden'});assert.equal((await send('GET')).state.profiles.length,8);passed('destructive dialog cancels with Escape and preserves data');
  const firstHide=panel.getByRole('button',{name:/Hide keyword/}).first();await firstHide.click();
  await panel.getByRole('button',{name:'Restore 1 hidden terms'}).waitFor();await panel.getByRole('button',{name:'Restore 1 hidden terms'}).click();passed('keyword exclude and restore');
  await panel.getByRole('button',{name:'My profile',exact:true}).click();
  await panel.locator('#niche').fill('AI Automation Developer');await panel.locator('#skills').fill('n8n, Python, API Integration');await panel.locator('#title').fill('Python Developer');await panel.locator('#proof').fill('Built a CRM connector for an internal workflow.');
  await panel.getByRole('button',{name:'Save profile & compare'}).click();await panel.getByText('Profile saved. Keyword comparison updated.',{exact:true}).waitFor();
  assert((await panel.locator('#gaps .gap-item').count())>0);
  await panel.getByRole('button',{name:'Make local starter'}).click();await panel.locator('#draft').waitFor({state:'visible'});assert((await panel.locator('#draft-overview').innerText()).includes('Built a CRM connector'));passed('saved profile, coverage and local drafting');
  await panel.getByRole('button',{name:'Draft with Gemini'}).click();await panel.locator('#api-key').waitFor({state:'visible'});assert((await panel.locator('#status').innerText()).includes('Save a Gemini API key'));passed('missing Gemini credential has actionable state');
  await send('KEY',{key:'synthetic-session-key'});
  const local=await worker.evaluate(()=>chrome.storage.local.get(null));assert(!JSON.stringify(local).includes('synthetic-session-key'));passed('API credential is not in persistent storage');
  // Mock the external provider response, exercising the actual extension route and storage.
  await worker.evaluate(()=>{globalThis.originalFetch=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({titles:['AI Automation Developer | n8n','Python Developer | API Integration','AI Automation with Python'],overview:'I build workflow integrations using Python and n8n.',keywords:['Python','n8n'],notes:['Review the draft.']})}]}}]}),{status:200});});
  const ai=await send('GEMINI');assert.equal(ai.ok,true,ai.error);assert.equal(ai.state.draft.engine,'gemini');
  await worker.evaluate(()=>globalThis.fetch=globalThis.originalFetch);await send('KEY',{key:''});passed('Gemini generation route saves a validated draft with a mocked provider');
  // Test collector on a fully synthetic Upwork URL, without contacting Upwork.
  const fixture=await readFile('tests/fixtures/talent.html','utf8');
  const modernFixture=await readFile('tests/fixtures/talent-current-layout.html','utf8');
  const paginationRequests=[];
  await context.route('https://www.upwork.com/**',route=>{
    const url=new URL(route.request().url()),query=url.searchParams.get('q'),page=Number(url.searchParams.get('page')||1);
    let body=query==='modern'?modernFixture:fixture;
    if(['paged','cancel','blocked','switch'].includes(query)) {
      paginationRequests.push({query,page});
      const cards=Array.from({length:9},(_,i)=>{const id=page===2&&i===0?8:(page-1)*9+i;return `<div class="air3-card-hover"><h5><a href="/freelancers/~page${id}">SYNTHETIC PERSON</a></h5><div><a href="/freelancers/~page${id}">Python Developer</a></div><div id="air3-line-clamp-${id}">I build Python automation and API integration for business workflows and internal reporting applications.</div><span class="air3-token">Python</span></div>`;}).join('');
      const next=page<8?`<a aria-label="Next page" href="/nx/search/talent/?q=${query}&page=${page+1}">Next</a>`:'<button aria-label="Next page" disabled>Next</button>';
      body=query==='blocked'?'<html><body><h1>Verify you are human</h1><nav aria-label="Pagination">'+next+'</nav></body></html>':`<!doctype html><html><body><main>${page===2?'':cards}</main><nav aria-label="Pagination">${next}</nav>${page===2?`<script>setTimeout(()=>document.querySelector('main').innerHTML=${JSON.stringify(cards)},900)</script>`:''}</body></html>`;
    }
    return route.fulfill({status:200,contentType:'text/html',body});
  });
  const talent=await context.newPage();await talent.goto('https://www.upwork.com/nx/search/talent/?q=python');
  const capture=await talent.evaluate(collectVisibleTalent);assert.equal(capture.profiles.length,5);assert(capture.profiles.every(p=>!p.url.includes('hidden')&&!p.url.includes('evil')&&!p.url.includes('header')));assert.equal(capture.profiles[0].title,'Python Developer | API Integration');assert.deepEqual(capture.profiles[0].skills,['Python','API Integration']);assert(!JSON.stringify(capture.profiles).includes('PERSON NAME ONLY'));passed('collector extracts rendered cards and deduplicated links without mistaking names for titles');
  await talent.goto('https://www.upwork.com/nx/search/talent/?q=modern');
  const modern=await talent.evaluate(collectVisibleTalent);assert.equal(modern.profiles.length,2);assert.equal(modern.profiles[0].title,'Full Stack Developer | React and Node.js');assert.equal(modern.profiles[1].title,'Python Automation Developer');assert(modern.profiles.every(p=>p.overview.length>40));assert.deepEqual(modern.profiles[1].skills,['Python','API Integration']);assert(!JSON.stringify(modern.profiles).includes('SYNTHETIC PERSON'));assert(!JSON.stringify(modern.profiles).includes('AGENCY NAME'));assert(!modern.profiles[0].skills.includes('Python'));assert.equal(modern.diagnostics.withOverviews,2);passed('current-style cards extract titles, skill tags and clamped descriptions without legacy selectors or identity leakage');
  await talent.goto('https://www.upwork.com/nx/search/talent/?q=python');
  await send('RESET');await talent.bringToFront();
  const connection=await send('CHECK_TAB_CONTROL');assert.equal(connection.ok,true,connection.error);assert.equal(connection.control.connected,true);assert.equal(connection.control.talentSearch,true);assert.equal((await send('GET')).state.profiles.length,0);passed('tab-control probe connects without collecting profiles or navigating');
  const captured=await send('CAPTURE');assert.equal(captured.ok,true,captured.error);assert.equal(captured.state.profiles.length,5);
  assert.equal(captured.scan.status,'complete');assert.equal(captured.scan.diagnostics.recognizedProfiles,5);
  const repeat=await send('CAPTURE');assert.equal(repeat.state.profiles.length,5);assert(repeat.notice.startsWith('0 added'));
  await talent.goto('https://www.upwork.com/nx/search/talent/?q=design');await talent.bringToFront();
  const mixed=await send('CAPTURE');assert.equal(mixed.ok,false);assert.match(mixed.error,/query differs/);passed('worker capture persists, deduplicates and rejects a different search query');
  await talent.goto('https://www.upwork.com/jobs/');await assert.rejects(talent.evaluate(collectVisibleTalent),/talent search/);passed('collector refuses unrelated pages');
  await talent.goto('https://www.upwork.com/nx/search/talent/?q=python');
  await talent.setContent('<nav aria-label="Pagination"><button aria-label="Next page" disabled>Next</button></nav>');
  assert.equal((await talent.evaluate(advanceTalentPage)).clicked,false);
  await talent.setContent('<nav aria-label="Pagination"><a aria-label="Next page" href="https://evil.test/next">Next</a></nav>');
  await assert.rejects(talent.evaluate(advanceTalentPage),/outside this talent search/);passed('pagination respects disabled Next and rejects off-site links');
  await talent.goto('https://www.upwork.com/nx/search/talent/?q=python');await send('RESET');await talent.bringToFront();
  const sourceWindow=await panel.evaluate(()=>chrome.windows.getCurrent());
  const otherWindow=await worker.evaluate(()=>chrome.windows.create({url:'about:blank',focused:true}));
  const scoped=await send('CAPTURE',{windowId:sourceWindow.id});
  assert.equal(scoped.ok,true,scoped.error);assert.equal(scoped.state.profiles.length,5);
  await worker.evaluate(id=>chrome.windows.remove(id),otherWindow.id);passed('manual capture targets the requested Chrome window even when another is focused');
  const startScan=async query=>{
    await send('RESET');await talent.goto(`https://www.upwork.com/nx/search/talent/?q=${query}`);await talent.bringToFront();await worker.evaluate(id=>chrome.windows.update(id,{focused:true}),sourceWindow.id);
    const started=await send('START_SCAN',{windowId:sourceWindow.id});assert.equal(started.ok,true,started.error);
  };
  const scanFinished=async()=>{
    const deadline=Date.now()+45000;
    while(Date.now()<deadline) {
      const snapshot=await send('GET');
      if(!['running','stopping'].includes(snapshot.scan.status)) return snapshot;
      await new Promise(resolve=>setTimeout(resolve,500));
    }
    throw new Error(`Scan timed out: ${JSON.stringify((await send('GET')).scan)}`);
  };
  await startScan('paged');
  const locked=await send('RESET');assert.equal(locked.ok,false);assert.match(locked.error,/Stop the current scan/);
  const finished=await scanFinished();assert.equal(finished.scan.status,'complete',finished.scan.message);assert.equal(finished.state.profiles.length,50);assert.equal(finished.scan.pages,6);assert.equal(paginationRequests.filter(r=>r.query==='paged').length,6);assert.equal(new Set(finished.state.profiles.map(p=>p.url)).size,50);passed('real Next navigation collects 50 unique profiles across six nine-card pages including delayed cards and a duplicate');
  await startScan('cancel');
  await panel.waitForFunction(async()=>{const r=await chrome.runtime.sendMessage({type:'GET'});return r.state.profiles.length>=9;});
  await send('STOP_SCAN');const stopped=await scanFinished();assert.equal(stopped.scan.status,'stopped');assert.match(stopped.scan.message,/Stopped by you/);assert(stopped.state.profiles.length>=9 && stopped.state.profiles.length<50);passed('Stop scan cancels pagination and retains collected profiles');
  await startScan('switch');await panel.bringToFront();const switched=await scanFinished();assert.equal(switched.scan.status,'stopped');assert.match(switched.scan.message,/switched tabs/);passed('switching away pauses automatic collection');
  await startScan('blocked');const blocked=await scanFinished();assert.equal(blocked.scan.status,'stopped');assert.match(blocked.scan.message,/verification/);assert.equal(blocked.state.profiles.length,0);assert.equal(paginationRequests.filter(r=>r.query==='blocked').length,1);passed('human verification stops the scan without clicking Next');
  await panel.reload();assert.equal(await panel.locator('#scan-state').innerText(),'Stopped');assert((await panel.locator('#scan-status').innerText()).includes('verification'));assert(await panel.locator('#scan-details').isVisible());passed('saved stop reason appears prominently with diagnostic export');
  await panel.bringToFront();await send('RESET');await panel.reload();await panel.getByText('Your sample starts here.',{exact:true}).waitFor();
  const badImport=await send('IMPORT',{text:'[{"url":"javascript:alert(1)","title":"bad"}]'});assert.equal(badImport.ok,false);assert.equal((await send('GET')).state.profiles.length,0);passed('bad imports leave storage unchanged');
  const input=JSON.stringify({profiles:[{url:'https://www.upwork.com/freelancers/~test',title:'<img src=x onerror=alert(1)> Python Developer',overview:'API integration',skills:['Python']}]});await send('IMPORT',{text:input});await panel.reload();await panel.locator('#sample-details').click();assert.equal(await panel.locator('#profiles img').count(),0);assert((await panel.locator('#profiles').innerText()).includes('<img'));passed('imported markup renders as inert text');
  await send('DELETE_ALL');await panel.reload();
  for(const width of [320,400,768,1024,1440]) {
    await panel.setViewportSize({width,height:1050});await panel.locator('[data-view="research"]').click();await panel.getByText('Your sample starts here.',{exact:true}).waitFor();
    for(const view of ['research','profile','gemini']) {
      await panel.locator(`[data-view="${view}"]`).click();
      const fits=await panel.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);assert(fits,`${view} overflows at ${width}`);
    }
  }passed('all three views fit at 320, 400, 768, 1024 and 1440 pixels');
  await panel.setViewportSize({width:400,height:1100});await panel.locator('[data-view="research"]').click();await panel.getByRole('button',{name:'Try fictional demo',exact:true}).click();await panel.waitForFunction(()=>document.getElementById('count').textContent==='8');
  // Unique paths allow repeated QA even when a Windows image viewer holds an older PNG open.
  if(process.env.CAPTURE_UI==='1') {
    const stamp=Date.now();
    await panel.screenshot({path:`artifacts/research-${stamp}.png`,fullPage:true});await panel.locator('[data-view="profile"]').click();await panel.screenshot({path:`artifacts/profile-${stamp}.png`,fullPage:true});
  }
  await panel.reload();assert.equal((await send('GET')).state.profiles.length,8);passed('research persists after reload');
  assert.deepEqual(errors,[]);passed('no uncaught browser errors');
  await send('DELETE_ALL');console.log(`Browser verification: ${checks} checks passed.`);
} finally {await context.close();}
