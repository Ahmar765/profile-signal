import {blankState,mergeProfiles,parseImport,localDraft,analyze} from './lib/research.js';
import {collectVisibleTalent} from './lib/collector.js';
import {demoProfiles} from './lib/demo.js';
import {generateDraft} from './lib/gemini.js';
import {advanceTalentPage} from './lib/pagination.js';
import {runPaginatedScan} from './lib/scanner.js';
import {hasUpworkControl,inspectUpworkTab} from './lib/tab-access.js';

const defaults={model:'gemini-3.8-flash'};
let queue=Promise.resolve();
const serialize=work=>{const task=queue.then(work);queue=task.catch(()=>{});return task;};
const read=async()=>{const {research}=await chrome.storage.local.get('research');return research?.version===1?research:blankState();};
const save=async state=>{await chrome.storage.local.set({research:state});return state;};
const privateStorage=()=>Promise.all([chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'}),chrome.storage.session.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'})]);
let activeScan=null,scanInfo={status:'idle',pages:0,count:0,message:''};
const ready=privateStorage().then(async()=>{
  const {scan}=await chrome.storage.session.get('scan');
  if(scan) scanInfo=scan;
  if(['running','stopping'].includes(scanInfo.status)) {
    scanInfo={...scanInfo,status:'stopped',message:'The previous scan was interrupted. Collected profiles are saved. Start again to continue from the current page.'};
    await chrome.storage.session.set({scan:scanInfo});
  }
});
const updateScan=async patch=>{scanInfo={...scanInfo,...patch};await chrome.storage.session.set({scan:scanInfo});};
async function targetTab(windowId) {
  if(windowId!==undefined && (!Number.isInteger(windowId)||windowId<0)) throw new Error('Invalid Chrome window. Reopen the extension in your Upwork window.');
  const [tab]=await chrome.tabs.query(windowId===undefined?{active:true,lastFocusedWindow:true}:{active:true,windowId});
  if(!tab?.id) throw new Error('Select the Upwork search results tab in this Chrome window first.');
  return tab;
}
function mergeCapture(state,result) {
  if(result.blocker) throw new Error(result.blocker);
  if(!result.profiles.length) throw new Error('No recognizable loaded talent cards found. Open talent search and let the results load.');
  if(state.context && state.context.query!==result.context.query) throw new Error('This search query differs from your current sample. Start a new sample before collecting another niche.');
  const merged=mergeProfiles(state.profiles,result.profiles);
  state.profiles=merged.profiles;state.context=result.context;state.draft=null;
  return merged;
}
async function executeScan(job) {
  try {
    const result=await runPaginatedScan({
      isStopped:()=>job.cancelled,
      assertActive:async()=>{
        const tab=await chrome.tabs.get(job.tabId),window=await chrome.windows.get(job.windowId);
        if(!tab.active || !window.focused) throw new Error('Paused because you switched tabs or Chrome windows. Collected data is saved. Return to the target tab and start again.');
        if(tab.url && !/^https:\/\/www\.upwork\.com\/(?:nx\/search\/talent|search\/profiles)(?:\/|\?|$)/.test(tab.url)) throw new Error('The target tab left Upwork talent search. The scan stopped.');
      },
      readPage:async()=>{
        try {
          const [result]=await chrome.scripting.executeScript({target:{tabId:job.tabId},func:collectVisibleTalent});
          job.diagnostics=result.result?.diagnostics;
          return result.result||{profiles:[]};
        } catch(error) {
          if(/Frame with ID|No frame|frame was removed|No document|document unloaded/i.test(error.message)) return {profiles:[]};
          throw error;
        }
      },
      advancePage:async()=>{
        const [result]=await chrome.scripting.executeScript({target:{tabId:job.tabId},func:advanceTalentPage});
        return result.result;
      },
      commitPage:result=>serialize(async()=>{
        if(job.cancelled) throw new Error('Stopped by you. Collected profiles are saved.');
        const state=await read();mergeCapture(state,result);await save(state);return state.profiles.length;
      }),
      onProgress:progress=>updateScan({...progress,diagnostics:job.diagnostics})
    });
    await updateScan(result);
  } catch(error) {await updateScan({status:'stopped',message:error.message||'The scan stopped. Your collected data is saved.',diagnostics:job.diagnostics||null});}
  finally {activeScan=null;}
}
chrome.action.onClicked.addListener(tab=>{
  chrome.sidePanel.open({windowId:tab.windowId}).catch(()=>{});
});

async function route(message) {
  await ready;
  const {type}=message;
  if(type==='GET') {
    await queue;
    const state=await read(), {settings}=await chrome.storage.local.get('settings'), {geminiKey}=await chrome.storage.session.get('geminiKey');
    return {state,settings:{...defaults,...settings},hasKey:!!geminiKey,scan:scanInfo};
  }
  if(type==='CHECK_TAB_CONTROL') {
    if(!await hasUpworkControl()) throw new Error('Choose Enable Upwork tab control and allow Chrome access first.');
    const tab=await targetTab(message.windowId);
    let url;try {url=new URL(tab.url||'');} catch {throw new Error('Permission is enabled. Select an Upwork tab in this Chrome window, then check the connection again.');}
    if(url.protocol!=='https:' || url.hostname!=='www.upwork.com') throw new Error('Permission is enabled. Select an Upwork tab in this Chrome window, then check the connection again.');
    const [probe]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:inspectUpworkTab});
    if(!probe?.result?.connected) throw new Error('Upwork tab access is enabled, but the page is still loading. Check the connection again after it loads.');
    return {control:probe.result};
  }
  if(type==='STOP_SCAN') {
    if(activeScan) {activeScan.cancelled=true;await updateScan({status:'stopping',message:'Stopping… Collected profiles will stay saved.'});}
    return {scan:scanInfo};
  }
  if(type==='KEY') {
    const key=String(message.key||'').trim();
    if(key.length>300 || /\s/.test(key)) throw new Error('Enter a valid API key without spaces.');
    if(key) await chrome.storage.session.set({geminiKey:key}); else await chrome.storage.session.remove('geminiKey');
    return {hasKey:!!key};
  }
  if(type==='SETTINGS') {
    const model=String(message.model||'').trim();
    if(!/^gemini-[a-z0-9.-]{1,100}$/.test(model)) throw new Error('Use a Gemini model ID, such as gemini-3.8-flash.');
    await chrome.storage.local.set({settings:{model}});return {model};
  }
  if(type==='GEMINI') {
    await queue;const snapshot=await read();
    if(!await chrome.permissions.contains({origins:['https://generativelanguage.googleapis.com/*']})) throw new Error('Enable Gemini access from the Gemini tab first.');
    const {geminiKey}=await chrome.storage.session.get('geminiKey'),{settings}=await chrome.storage.local.get('settings');
    const draft=await generateDraft(snapshot,geminiKey,settings?.model||defaults.model);
    return serialize(async()=>{
      const current=await read();
      if(JSON.stringify({...current,draft:null})!==JSON.stringify({...snapshot,draft:null})) throw new Error('Your research or profile changed during generation. Generate again with the current details.');
      current.draft=draft;return {state:await save(current)};
    });
  }
  return serialize(async()=>{
    const state=await read();
    if(activeScan && ['START_SCAN','CAPTURE','RESET','IMPORT','DEMO','DELETE_ALL'].includes(type)) throw new Error('Stop the current scan before changing the research sample.');
    if(type==='START_SCAN') {
      if(state.profiles.some(p=>p.kind==='demo')) throw new Error('Start a new sample to clear the fictional demo first.');
      if(state.profiles.length>=50) throw new Error('This sample already has 50 profiles. Start a new sample for another search.');
      if(!await hasUpworkControl()) throw new Error('Enable Upwork tab control to scan across results pages.');
      const tab=await targetTab(message.windowId);
      if(!/^https:\/\/www\.upwork\.com\/(?:nx\/search\/talent|search\/profiles)(?:\/|\?|$)/.test(tab.url||'')) throw new Error('Open an Upwork talent search results page in this window first.');
      activeScan={tabId:tab.id,windowId:tab.windowId,cancelled:false};
      await updateScan({status:'running',pages:0,count:state.profiles.length,message:'Starting scan in this Upwork tab…',tabId:tab.id,windowId:tab.windowId,diagnostics:null});
      void executeScan(activeScan);
      return {state,scan:scanInfo};
    }
    if(type==='PROFILE') {
      for(const field of Object.keys(state.profile)) if(typeof message.profile?.[field]==='string') state.profile[field]=message.profile[field].slice(0,field==='overview'||field==='proof'?10000:1000);
      state.draft=null;
    } else if(type==='CAPTURE') {
      if(state.profiles.some(p=>p.kind==='demo')) throw new Error('Start a new sample to clear the fictional demo first.');
      const tab=await targetTab(message.windowId);
      let result;
      try {const injection=await chrome.scripting.executeScript({target:{tabId:tab.id},func:collectVisibleTalent});result=injection[0]?.result;} catch(e) {
        if(/Cannot access|permission|host|Missing host/i.test(e.message)) throw new Error('Allow Upwork tab access in this panel, select talent search in this Chrome window, and try again.');
        throw e;
      }
      if(result?.blocker) throw new Error(result.blocker);
      if(!result?.profiles?.length) {
        if(result?.diagnostics?.uniqueProfileLinks) throw new Error(`Found ${result.diagnostics.uniqueProfileLinks} profile links, but their fields were not recognized. Try the latest extension version or copy the scan details.`);
        throw new Error('No recognizable loaded talent cards found. Open talent search, let results load, and scroll normally before retrying. Upwork may have changed its markup.');
      }
      const merged=mergeCapture(state,result);
      await save(state);
      const notice=`${merged.added} added · ${merged.updated} updated · ${state.profiles.length}/50 profiles${merged.skipped?` · ${merged.skipped} over limit`:''}${result.unrecognized?` · ${result.unrecognized} unrecognized links`:''}. Loaded cards only.`;
      await updateScan({status:'complete',pages:1,count:state.profiles.length,message:notice,diagnostics:result.diagnostics||null});
      return {state,notice,scan:scanInfo};
    } else if(type==='IMPORT') {
      if(state.profiles.some(p=>p.kind==='demo')) throw new Error('Start a new sample before importing real data.');
      const records=parseImport(String(message.text||''));
      const merged=mergeProfiles(state.profiles,records);state.profiles=merged.profiles;state.draft=null;
      await save(state);return {state,notice:`${merged.added} imported · ${merged.updated} updated · ${merged.skipped} over limit. Imports use the current sample.`};
    } else if(type==='DEMO') {
      if(state.profiles.length) throw new Error('Start a new sample before loading the demo.');
      state.profiles=demoProfiles();state.context={query:'AI automation (fictional demo)',url:'',sort:'Fictional demo'};state.draft=null;
    } else if(type==='RESET') {
      state.profiles=[];state.context=null;state.excluded=[];state.draft=null;
      await updateScan({status:'idle',pages:0,count:0,message:''});
    } else if(type==='DELETE_ALL') {
      await chrome.storage.local.clear();await chrome.storage.session.clear();
      scanInfo={status:'idle',pages:0,count:0,message:''};
      return {state:blankState(),hasKey:false};
    } else if(type==='EXCLUDE') {
      const term=String(message.term||'').slice(0,100);
      if(!state.excluded.includes(term) && state.excluded.length<500) state.excluded.push(term);
      state.draft=null;
    } else if(type==='RESTORE_TERMS') {state.excluded=[];state.draft=null;
    } else if(type==='LOCAL_DRAFT') {
      state.draft=localDraft(state.profile,analyze(state.profiles,state.profile,state.excluded));
    } else throw new Error('Unknown extension action.');
    return {state:await save(state)};
  });
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(sender.id!==chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL(''))) return false;
  route(message).then(data=>reply({ok:true,...data})).catch(error=>reply({ok:false,error:error.message||'The action could not be completed.'}));
  return true;
});
