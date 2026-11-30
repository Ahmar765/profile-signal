import {spawnSync} from 'node:child_process';
for(const [cmd,args] of [[process.execPath,['scripts/check.mjs']],['python',['scripts/package.py']]]) {
  const result=spawnSync(cmd,args,{stdio:'inherit',windowsHide:true});if(result.status!==0) process.exit(result.status||1);
}
