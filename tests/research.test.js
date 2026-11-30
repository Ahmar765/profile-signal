import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,normalize,hasTerm,mergeProfiles,parseImport,localDraft,csv,blankState,canonicalUrl} from '../extension/lib/research.js';

const p=(id,fields={})=>({url:`https://www.upwork.com/freelancers/~${id}`,title:'Python developer',overview:'Python API integration. Python Python Python.',skills:['Python','API Integration'],...fields});
test('counts unique profiles per field rather than repetitions',()=>{
  const result=analyze([p(1),p(2,{title:'API integration developer',overview:'Python scripts',skills:['Python']})]);
  const python=result.rows.find(r=>r.term==='python');assert.equal(python.profiles,2);assert.equal(python.title,1);assert.equal(python.overview,2);assert.equal(python.skills,2);assert(python.mentions>python.profiles);
});
test('aliases and token boundaries avoid false matches',()=>{
  assert.equal(normalize('React.js / NodeJS / Search Engine Optimization'),'react node.js seo');
  assert(hasTerm('I use React.js','react'));assert(!hasTerm('React Native','native apps'));assert(!hasTerm('Business strategy','r'));assert(!hasTerm('JavaScript','Java'));assert(hasTerm('C++ .NET developer','c++'));
});
test('deduplicates canonical profile links and caps at fifty',()=>{
  const input=Array.from({length:60},(_,i)=>p(i));const merged=mergeProfiles([],input);assert.equal(merged.profiles.length,50);assert.equal(merged.skipped,10);
  const update=mergeProfiles(merged.profiles,[p(1,{url:p(1).url+'/?foo=1',overview:'A much longer overview with accurate details and Python integration.'})]);
  assert.equal(update.added,0);assert.equal(update.updated,1);assert.equal(update.profiles.length,50);
  assert.equal(canonicalUrl('https://evil.test/freelancers/~1'),'');assert.equal(canonicalUrl('https://www.upwork.com.evil.test/freelancers/~1'),'');
});
test('rejects bad imports atomically and strips unrelated imported properties',()=>{
  assert.throws(()=>parseImport('{oops'),/valid JSON/);assert.throws(()=>parseImport('[{"url":"javascript:alert(1)","title":"bad"}]'),/valid https/);
  assert.throws(()=>parseImport(JSON.stringify([p(1),p(2,{url:'https://example.com'})])));
  const [record]=parseImport(JSON.stringify({profiles:[{...p(1),name:'private name',apiKey:'secret'}]}));assert(!('name' in record));assert(!('apiKey' in record));assert.equal(record.kind,'import');
});
test('phrases do not span stopwords and ignore boilerplate',()=>{
  const result=analyze([p(1,{title:'Top Rated Python and React expert'})]);assert(!result.rows.find(r=>r.term==='top'));assert(!result.rows.find(r=>r.term==='python react'));assert(!result.rows.find(r=>r.term==='expert'));
});
test('supported skill coverage is not a generic rank score',()=>{
  const result=analyze([p(1)],{skills:'Python, API Integration',title:'Python Developer',overview:''});
  assert(result.priority.every(r=>r.supported));assert(result.coverage>0);assert(result.coverage<100);
  assert.equal(analyze([p(1)],{skills:'Figma'}).coverage,null);
});
test('hide terms and enforce multi-profile minimum with larger samples',()=>{
  const result=analyze(Array.from({length:5},(_,i)=>p(i,{overview:i===0?'Oneoffword':''})),{},['python']);assert(!result.rows.some(r=>r.term==='python'));assert(!result.rows.some(r=>r.term==='oneoffword'));
});
test('starter drafts use user skills and proof and stay within title budget',()=>{
  const profile={...blankState().profile,niche:'Automation Developer',skills:'Python, API Integration',proof:'Built an internal CRM connector.'};
  const draft=localDraft(profile,analyze([p(1)],profile));assert(draft.titles.every(t=>t.length<=70));assert(draft.overview.includes(profile.proof));assert(!draft.overview.includes('OpenAI'));assert.throws(()=>localDraft(blankState().profile,analyze([])),/niche/);
});
test('CSV escapes quotes and spreadsheet formula prefixes',()=>{
  const value=csv([{term:'=DANGEROUS("value")',profiles:1,share:100,title:1,overview:0,skills:0,mentions:1}]);assert(value.includes('"\'=DANGEROUS(""value"")"'));assert(value.includes('\r\n'));
});
