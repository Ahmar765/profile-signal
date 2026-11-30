import {analyze,csv} from './lib/research.js';
import {hasUpworkControl,requestUpworkControl} from './lib/tab-access.js';

const $=id=>document.getElementById(id);
let state,research,visibleRows=[],limit=30,dirty=false,busy=false,scan={status:'idle'},pollTimer=null;
const profileFields=['niche','audience','skills','title','overview','proof'];
const node=(tag,text,className)=>{const el=document.createElement(tag);if(text!==undefined) el.textContent=text;if(className) el.className=className;return el;};
const tell=(message,error=false)=>{const el=$('status');el.textContent=message;el.classList.toggle('error',error);el.hidden=!message;};
async function send(type,data={}) {
  const response=await chrome.runtime.sendMessage({type,...data});
  if(!response?.ok) throw new Error(response?.error||'Extension is unavailable. Reload it from chrome://extensions.');
  if(response.state) state=response.state;
  if(response.scan) scan=response.scan;
  return response;
}
async function action(work) {
  if(busy) return;
  busy=true;document.body.setAttribute('aria-busy','true');
  const buttons=[...document.querySelectorAll('button')].filter(b=>!b.closest('dialog') && b.id!=='scan-stop');
  buttons.forEach(b=>b.disabled=true);
  try {await work();} catch(e) {tell(e.message,true);} finally {
    busy=false;document.body.removeAttribute('aria-busy');buttons.forEach(b=>b.disabled=false);
    renderScan();
  }
}
function showView(view) {
  document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('active',b.dataset.view===view);b.setAttribute('aria-pressed',String(b.dataset.view===view));});
  for(const name of ['research','profile','gemini']) $('view-'+name).hidden=name!==view;
}
function fillProfile() {profileFields.forEach(f=>$(f).value=state.profile[f]||'');dirty=false;$('unsaved').hidden=true;titleCount();}
function titleCount() {$('title-count').textContent=`${$('title').value.length} / 70`;$('title-count').classList.toggle('dirty',$('title').value.length>70);}
function render() {
  research=analyze(state.profiles,state.profile,state.excluded);
  $('count').textContent=String(state.profiles.length);$('progress').value=state.profiles.length;
  const demo=state.profiles.some(p=>p.kind==='demo');
  $('context').textContent=demo?'FICTIONAL DEMO · 8 invented profiles. No marketplace data.':state.context?`Search: ${state.context.query||'(no query)'} · ${state.context.sort||'Displayed order'}`:state.profiles.length?'Imported research sample · Verify that all records match your niche.':'Start with one service and one talent search.';
  $('restore').hidden=!state.excluded.length;$('restore').textContent=`Restore ${state.excluded.length} hidden terms`;
  renderKeywords();renderProfiles();renderComparison();renderDraft();renderScan();
}
async function refreshAccess() {
  const allowed=await hasUpworkControl();
  $('access-status').textContent=allowed?'Upwork tab access enabled. Use Check tab connection to verify access to the selected Upwork tab.':'Enable tab control to let this extension read and click within Upwork pages in this Chrome window. Chrome will ask you to allow access.';
  $('upwork-access').textContent=allowed?'Check tab connection':'Enable Upwork tab control';
}
function renderScan() {
  const running=['running','stopping'].includes(scan.status);
  $('scan-progress').dataset.status=scan.status;
  $('scan-state').textContent=({idle:'Ready',running:'Collecting',stopping:'Stopping',stopped:'Stopped',complete:'Complete'})[scan.status]||'Ready';
  $('scan-status').textContent=scan.message||'Open talent search and start a scan.';
  $('scan-details').hidden=!scan.message;
  $('scan-stop').hidden=!running;
  $('scan-stop').disabled=scan.status==='stopping';
  $('scan-stop').textContent=scan.status==='stopping'?'Stopping…':'Stop scan';
  for(const id of ['scan-start','capture','reset','demo','delete-all','import-file']) $(id).disabled=busy||running;
  if(running && !pollTimer) pollTimer=setTimeout(pollScan,750);
}
async function pollScan() {
  pollTimer=null;
  try {
    const before=JSON.stringify(state);
    const wasRunning=['running','stopping'].includes(scan.status);
    await send('GET');
    if(before!==JSON.stringify(state)) render();else renderScan();
    if(wasRunning && !['running','stopping'].includes(scan.status)) tell(scan.message,scan.status==='stopped' && !/^Stopped by you/.test(scan.message));
  } catch(e) {tell(e.message,true);}
  if(['running','stopping'].includes(scan.status) && !pollTimer) pollTimer=setTimeout(pollScan,750);
}
function collect(type) {
  if(busy || ['running','stopping'].includes(scan.status)) return;
  // Chrome requires requesting host access directly inside the click gesture.
  const access=requestUpworkControl();
  action(async()=>{
    if(!await access) throw new Error('Upwork tab control was not granted. Click Enable Upwork tab control, allow Chrome access, then retry.');
    await refreshAccess();
    const {id:windowId}=await chrome.windows.getCurrent();
    tell(type==='START_SCAN'?'Starting paginated collection…':'Reading talent cards in this Chrome window…');
    const result=await send(type,{windowId});render();tell(result.notice||scan.message||'Starting scan…',scan.status==='stopped');
  });
}
function renderKeywords() {
  const filter=$('filter').value.trim().toLowerCase(),field=$('field').value;
  visibleRows=research.rows.filter(r=>{
    if(filter && !r.term.includes(filter)) return false;
    if($('phrases').checked && !r.term.includes(' ')) return false;
    if(field==='gap') return !r.inTitle && !r.inOverview;
    return field==='all' || r[field]>0;
  });
  if(['title','skills','overview'].includes(field)) visibleRows.sort((a,b)=>b[field]-a[field]||b.profiles-a.profiles||b.score-a.score);
  $('empty').hidden=!!research.total;$('results').hidden=!research.total;
  $('result-summary').textContent=`${visibleRows.length} terms · ${research.total} unique profiles${research.total>=5?' · Used by at least 2 profiles':''}. T = title, S = skill tag, O = overview snippet.`;
  const tbody=$('keywords');tbody.replaceChildren();
  for(const r of visibleRows.slice(0,limit)) {
    const tr=node('tr'),term=node('td',r.term);
    if(r.supported && !r.inTitle && !r.inOverview) term.append(node('span','Your skill · missing in copy','gap-label'));
    const count=node('td',`${r.profiles} / ${research.total}`);count.append(node('span',`${r.share}% of sample`,'share'));
    const sources=node('td');
    for(const [key,label] of [['title','T'],['skills','S'],['overview','O']]) if(r[key]) {const badge=node('span',`${label} ${r[key]}`,'source-tag');badge.title=`${r[key]} profiles in ${key}`;sources.append(badge);}
    const actions=node('td'),hide=node('button','×','row-remove');hide.setAttribute('aria-label',`Hide keyword ${r.term}`);hide.title='Hide irrelevant term';
    hide.addEventListener('click',()=>action(async()=>{await send('EXCLUDE',{term:r.term});render();tell(`Hidden “${r.term}”. You can restore hidden terms.`);}));
    actions.append(hide);tr.append(term,count,sources,actions);tbody.append(tr);
  }
  if(!visibleRows.length && research.total) {const tr=node('tr'),td=node('td','No terms match these filters. Try another field or clear the search.');td.colSpan=4;tr.append(td);tbody.append(tr);}
  $('more').hidden=visibleRows.length<=limit;
}
function renderProfiles() {
  $('profiles').replaceChildren();$('sample-details').hidden=!state.profiles.length;
  state.profiles.forEach((p,i)=>{
    const row=node('div',undefined,'profile-record');
    if(p.kind==='demo') row.append(node('strong',`${i+1}. ${p.title}`));
    else {const a=node('a',`${i+1}. ${p.title||'Profile with no captured title'}`);a.href=p.url;a.target='_blank';a.rel='noreferrer';row.append(a);}
    row.append(node('p',p.overview||'No overview snippet captured.'),node('p',`Skills: ${p.skills.join(', ')||'None captured'}`),node('p',`${p.kind==='demo'?'Fictional demo':p.kind==='import'?'Imported record':'Rendered search card'} · ${p.capturedAt}`));
    $('profiles').append(row);
  });
}
function renderComparison() {
  $('coverage').replaceChildren();$('gaps').replaceChildren();
  if(research.coverage===null) {$('coverage').append(node('span','Enter your real skills and collect a sample. We compare only sampled keywords that match your confirmed skills.'));return;}
  $('coverage').append(node('strong',`${research.coverage}%`),node('span','of your top matched sample terms appear in your saved title or overview. This is a wording check, not a ranking score.'));
  for(const r of research.priority.slice(0,12)) {
    const line=node('div',undefined,'gap-item');line.append(node('span',r.term),node('span',r.inTitle?'In your title':r.inOverview?'In your overview':`Missing · ${r.profiles} profiles`));$('gaps').append(line);
  }
}
async function copy(text) {
  try {await navigator.clipboard.writeText(text);tell('Copied to clipboard.');} catch {tell('Clipboard was unavailable. Select the draft text and copy it manually.',true);}
}
function renderDraft() {
  const draft=state.draft;$('draft').hidden=!draft;if(!draft) return;
  $('draft-engine').textContent=draft.engine==='gemini'?'GEMINI DRAFT · REVIEW BEFORE USE':'LOCAL STARTER · REVIEW BEFORE USE';
  $('draft-titles').replaceChildren();
  draft.titles.forEach((title,i)=>{const row=node('div',undefined,'draft-title');const button=node('button',`Copy title ${i+1} · ${title.length}/70`,'text-button');button.addEventListener('click',()=>copy(title));row.append(node('p',title),button);$('draft-titles').append(row);});
  $('draft-overview').textContent=draft.overview;$('draft-notes').replaceChildren(...draft.notes.map(t=>node('li',t)));
}
function download(filename,text,type) {
  const url=URL.createObjectURL(new Blob([text],{type})),a=node('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function confirm(title,message) {
  $('confirm-title').textContent=title;$('confirm-message').textContent=message;$('confirm-dialog').returnValue='cancel';$('confirm-dialog').showModal();
  return new Promise(resolve=>$('confirm-dialog').addEventListener('close',()=>resolve($('confirm-dialog').returnValue==='confirm'),{once:true}));
}
async function saveProfile() {const profile=Object.fromEntries(profileFields.map(f=>[f,$(f).value.trim()]));await send('PROFILE',{profile});dirty=false;$('unsaved').hidden=true;render();}
function keyStatus(hasKey) {$('key-status').textContent=hasKey?'Key saved for this Chrome session. It will not appear in exports.':'No key saved. Local research and starter drafts still work.';}

document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
$('capture').addEventListener('click',()=>collect('CAPTURE'));
$('scan-start').addEventListener('click',()=>collect('START_SCAN'));
$('scan-stop').addEventListener('click',async()=>{
  try {await send('STOP_SCAN');renderScan();tell('Stopping the scan. Your collected profiles stay saved.');} catch(e) {tell(e.message,true);}
});
$('scan-details').addEventListener('click',()=>copy(JSON.stringify({version:chrome.runtime.getManifest().version,status:scan.status,message:scan.message,pages:scan.pages||0,collected:state.profiles.length,fields:scan.diagnostics||null},null,2)));
$('upwork-access').addEventListener('click',()=>{
  if(busy) return;
  // Start request synchronously in the user gesture, before any awaited work.
  const request=requestUpworkControl();
  action(async()=>{
    const allowed=await request;await refreshAccess();
    if(!allowed) throw new Error('Chrome permission was not granted. No tab control or collection was started.');
    const {id:windowId}=await chrome.windows.getCurrent();
    const {control}=await send('CHECK_TAB_CONTROL',{windowId});
    $('access-status').textContent=control.talentSearch?'Connected to the Upwork talent search tab. Page reading and pagination controls are available.':'Connected to the Upwork tab. Open Talent search to collect profiles.';
    tell('Chrome tab control is enabled and the connection check passed. Collection starts only when you click a collect or scan button.');
  });
});
$('demo').addEventListener('click',()=>action(async()=>{await send('DEMO');render();tell('Loaded 8 fictional profiles to demonstrate the analysis. Start a new sample before collecting real data.');}));
$('reset').addEventListener('click',()=>action(async()=>{
  if(state.profiles.length && !await confirm('Start a new sample?','This clears the collected sample, hidden terms and draft. Your saved profile inputs stay.')) return;
  await send('RESET');limit=30;render();tell('Ready for a new research sample.');
}));
$('delete-all').addEventListener('click',()=>action(async()=>{
  if(!await confirm('Delete all saved data?','This deletes your research, saved profile, settings, draft, and session API key from this extension. Export first if you need a copy.')) return;
  await send('DELETE_ALL');fillProfile();$('model').value='gemini-3.8-flash';$('api-key').value='';keyStatus(false);render();tell('All extension data and the session key were deleted.');
}));
$('import-file').addEventListener('change',event=>action(async()=>{
  const file=event.target.files[0];event.target.value='';if(!file) return;
  if(file.size>2*1024*1024) throw new Error('Import files must be smaller than 2 MB.');
  const result=await send('IMPORT',{text:await file.text()});render();tell(result.notice);
}));
$('export-json').addEventListener('click',()=>{
  if(!state.profiles.length) return tell('Collect or import a research sample first.',true);
  download('profile-signal-sample.json',JSON.stringify({version:1,exportedAt:new Date().toISOString(),context:state.context,profiles:state.profiles},null,2),'application/json');tell('Exported the research sample. Profile inputs and API key are not included.');
});
$('export-csv').addEventListener('click',()=>{
  if(!research.total) return tell('Collect or import a research sample first.',true);
  download('profile-signal-keywords.csv','\uFEFF'+csv(visibleRows),'text/csv;charset=utf-8');tell('Exported all keyword rows matching the current filters.');
});
for(const id of ['filter','field','phrases']) $(id).addEventListener(id==='filter'?'input':'change',()=>{limit=30;renderKeywords();});
$('more').addEventListener('click',()=>{limit+=50;renderKeywords();});
$('restore').addEventListener('click',()=>action(async()=>{await send('RESTORE_TERMS');render();tell('Restored hidden terms.');}));
$('profile-form').addEventListener('input',()=>{dirty=true;$('unsaved').hidden=false;titleCount();});
$('profile-form').addEventListener('submit',event=>{event.preventDefault();action(async()=>{await saveProfile();tell('Profile saved. Keyword comparison updated.');});});
$('local-draft').addEventListener('click',()=>action(async()=>{if(dirty) await saveProfile();await send('LOCAL_DRAFT');render();tell('Local starter created using your confirmed skills.');}));
$('ai-draft').addEventListener('click',()=>action(async()=>{
  if(dirty) await saveProfile();
  const {hasKey}=await send('GET');
  if(!hasKey) {showView('gemini');$('api-key').focus();throw new Error('Save a Gemini API key before generating a draft.');}
  tell('Generating a profile draft with Gemini…');await send('GEMINI');render();tell('Gemini draft ready. Review all claims before publishing.');
}));
$('copy-overview').addEventListener('click',()=>copy(state.draft?.overview||''));
$('gemini-form').addEventListener('submit',event=>{
  event.preventDefault();const request=chrome.permissions.request({origins:['https://generativelanguage.googleapis.com/*']});
  action(async()=>{
    if(!await request) throw new Error('Gemini access was not enabled. Local analysis remains available.');
    const key=$('api-key').value.trim();
    await send('SETTINGS',{model:$('model').value});
    if(key) {await send('KEY',{key});$('api-key').value='';keyStatus(true);} else {const result=await send('GET');keyStatus(result.hasKey);}
    tell('Gemini settings saved. Generate from the My profile tab.');
  });
});
$('forget-key').addEventListener('click',()=>action(async()=>{await send('KEY',{key:''});$('api-key').value='';keyStatus(false);tell('Session API key removed.');}));

chrome.permissions.onAdded.addListener(()=>refreshAccess().catch(()=>{}));
chrome.permissions.onRemoved.addListener(()=>refreshAccess().catch(()=>{}));
await action(async()=>{const data=await send('GET');$('model').value=data.settings.model;keyStatus(data.hasKey);fillProfile();await refreshAccess();render();});
