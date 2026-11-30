import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runPaginatedScan} from '../extension/lib/scanner.js';
import {mergeProfiles} from '../extension/lib/research.js';
const page=(start,count=10)=>({profiles:Array.from({length:count},(_,i)=>({url:`https://www.upwork.com/freelancers/~${start+i}`,title:'Python Developer',overview:'API integration',skills:['Python']})),context:{query:'python'}});
function setup(pages) {
  let time=0,index=0,stored=[],advances=0,cancelled=false;
  const options={readPage:async()=>pages[index],advancePage:async()=>{advances++;if(index+1>=pages.length) return {clicked:false,reason:'Last page.'};index++;return {clicked:true};},commitPage:async p=>{stored=mergeProfiles(stored,p.profiles).profiles;return stored.length;},assertActive:async()=>{},onProgress:async()=>{},isStopped:()=>cancelled,delay:async ms=>{time+=ms;},now:()=>time,pageDelay:250,pageTimeout:1000};
  return {options,get profiles(){return stored;},get advances(){return advances;},stop:()=>cancelled=true};
}
test('collects fifty from paginated ten-card results and never opens a seventh page',async()=>{
  const job=setup([page(0),page(9),page(19),page(29),page(39),page(49),page(59)]);
  const result=await runPaginatedScan(job.options);assert.equal(result.count,50);assert.equal(result.pages,6);assert.equal(job.advances,5);assert.equal(new Set(job.profiles.map(p=>p.url)).size,50);
});
test('accepts fewer than fifty at the actual last page',async()=>{
  const job=setup([page(0,9),page(9,9)]);const result=await runPaginatedScan(job.options);assert.equal(result.count,18);assert.equal(result.status,'complete');assert.match(result.message,/Last page/);
});
test('waits for changed cards rather than merely trusting a Next click',async()=>{
  const job=setup([page(0)]);job.options.advancePage=async()=>({clicked:true});await assert.rejects(runPaginatedScan(job.options),/did not load different/);assert.equal(job.profiles.length,10);
});
test('cancellation during delay preserves saved data and prevents another Next click',async()=>{
  const job=setup([page(0),page(10)]);job.options.onProgress=async()=>job.stop();await assert.rejects(runPaginatedScan(job.options),/Stopped by you/);assert.equal(job.profiles.length,10);assert.equal(job.advances,0);
});
test('verification stops immediately without attempting Next',async()=>{
  const job=setup([{profiles:[],blocker:'Verification required.'}]);await assert.rejects(runPaginatedScan(job.options),/Verification/);assert.equal(job.advances,0);
});
test('unrecognized layout reports detected links rather than claiming no profiles loaded',async()=>{
  const job=setup([{profiles:[],diagnostics:{uniqueProfileLinks:10}}]);await assert.rejects(runPaginatedScan(job.options),/Found 10 profile links.*not recognized/);assert.equal(job.advances,0);
});
test('tab changes and cyclic pagination stop instead of collecting unrelated data',async()=>{
  const focus=setup([page(0)]);focus.options.assertActive=async()=>{throw new Error('Tab switched.');};await assert.rejects(runPaginatedScan(focus.options),/Tab switched/);assert.equal(focus.profiles.length,0);
  const cycle=setup([page(0),page(10),page(0)]);await assert.rejects(runPaginatedScan(cycle.options),/already collected/);assert.equal(cycle.profiles.length,20);
});
test('page limit bounds duplicate-heavy searches',async()=>{
  const job=setup([page(0,1),page(1,1),page(2,1)]);job.options.pageLimit=2;const result=await runPaginatedScan(job.options);assert.equal(result.status,'stopped');assert.equal(job.profiles.length,2);assert.equal(job.advances,1);
});
