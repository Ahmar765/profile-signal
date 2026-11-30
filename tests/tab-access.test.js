import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {requestUpworkControl,hasUpworkControl,UPWORK_CONTROL_SCOPE} from '../extension/lib/tab-access.js';

test('tab control requests only Upwork synchronously within the user gesture',async()=>{
  let called=false;
  const pending=requestUpworkControl({request(scope){called=true;assert.deepEqual(scope,{origins:['https://www.upwork.com/*']});return Promise.resolve(true);}});
  assert.equal(called,true);assert.equal(await pending,true);
});
test('denied permission remains denied rather than silently enabling control',async()=>{
  assert.equal(await requestUpworkControl({request:async()=>false}),false);
  assert.equal(await hasUpworkControl({contains:async scope=>{assert.deepEqual(scope,UPWORK_CONTROL_SCOPE);return false;}}),false);
});
test('manifest supports optional tab control without broad website or debugger access',async()=>{
  const manifest=JSON.parse(await readFile('extension/manifest.json','utf8'));
  assert(manifest.permissions.includes('activeTab'));assert(manifest.permissions.includes('scripting'));
  assert(manifest.optional_host_permissions.includes(UPWORK_CONTROL_SCOPE.origins[0]));
  assert(!manifest.host_permissions);assert(!manifest.permissions.includes('debugger'));assert(!manifest.optional_host_permissions.includes('<all_urls>'));
});
