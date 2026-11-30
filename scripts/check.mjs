import {readFile,readdir,access} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const manifest=JSON.parse(await readFile('extension/manifest.json','utf8'));
assert.equal(manifest.manifest_version,3);
assert(!manifest.host_permissions,'All persistent host access should be optional.');
assert(!manifest.content_scripts,'No always-on page scripts.');
for(const file of [manifest.background.service_worker,manifest.side_panel.default_path,...Object.values(manifest.icons)]) await access('extension/'+file);
async function walk(dir) {
  const files=[];
  for(const entry of await readdir(dir,{withFileTypes:true})) entry.isDirectory()?files.push(...await walk(dir+'/'+entry.name)):files.push(dir+'/'+entry.name);
  return files;
}
for(const file of await walk('extension')) {
  if(file.endsWith('.js')) {const result=spawnSync(process.execPath,['--check',file],{encoding:'utf8'});assert.equal(result.status,0,result.stderr);}
  if(/\.(js|json|html|css)$/.test(file)) {
    const text=await readFile(file,'utf8');
    assert(!/AIza[\w-]{25,}|AQ\.[\w-]{25,}/.test(text),`Credential pattern in ${file}`);
    assert(!/\beval\s*\(|new Function\s*\(/.test(text),`Dynamic code in ${file}`);
  }
}
console.log('Manifest, assets, JavaScript syntax, and credential checks passed.');
