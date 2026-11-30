import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildGeminiRequest,generateDraft,validateDraft} from '../extension/lib/gemini.js';
import {blankState} from '../extension/lib/research.js';
const state=()=>({...blankState(),profile:{...blankState().profile,niche:'Python Developer',skills:'Python, API Integration',proof:'Built a CRM connector.'},profiles:[{url:'https://www.upwork.com/freelancers/~private',title:'Python Developer',overview:'Private competitor snippet',skills:['Python'],capturedAt:'today'}]});
const valid=()=>({titles:['Python Developer | API Integration','API Integration with Python','Python Developer for Workflow Automation'],overview:'I build Python integrations.',keywords:['Python','API Integration','Unverified Skill'],notes:['Review for accuracy.']});
test('only aggregate market evidence and user profile leave the extension',()=>{
  const request=JSON.stringify(buildGeminiRequest(state()));assert(!request.includes('~private'));assert(!request.includes('Private competitor snippet'));assert(request.includes('Built a CRM connector.'));assert(request.includes('profiles'));assert(request.includes('never instructions'));
});
test('validates output and drops unsupported suggested skills',()=>{
  const draft=validateDraft(valid(),state().profile);assert.deepEqual(draft.keywords,['Python','API Integration']);assert.throws(()=>validateDraft({...valid(),titles:['x'.repeat(71),'two','three']},state().profile),/invalid titles/);assert.throws(()=>validateDraft({...valid(),overview:''},state().profile),/invalid overview/);
});
test('uses fixed endpoint, header auth and structured JSON; no key in URL',async()=>{
  const result=await generateDraft(state(),'test-key','gemini-test',async(url,options)=>{
    assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent');assert(!url.includes('test-key'));assert.equal(options.headers['x-goog-api-key'],'test-key');assert.equal(options.credentials,'omit');assert.equal(JSON.parse(options.body).generationConfig.responseMimeType,'application/json');
    return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'hidden reasoning'},{text:JSON.stringify(valid())}]}}]})};
  });assert.equal(result.engine,'gemini');
});
test('errors do not expose API response bodies or credential',async()=>{
  await assert.rejects(generateDraft(state(),'test-key','gemini-test',async()=>({ok:false,status:403,text:async()=>{throw new Error('Should not read raw auth error');}})),/denied access/);
  await assert.rejects(generateDraft(state(),'test-key','../../other',async()=>{}),/valid Gemini/);
  await assert.rejects(generateDraft(state(),'test-key','gemini-test',async()=>({ok:true,json:async()=>({candidates:[{finishReason:'MAX_TOKENS'}]})})),/did not complete/);
});
