import {spawnSync} from 'node:child_process';
// Supply a key through stdin. Never prints the key, request headers, or API error body.
let input='';for await(const chunk of process.stdin) input+=chunk;
const key=input.trim();input='';
if(!key || /[\r\n"\\]/.test(key)) {console.log('No valid key supplied.');process.exit(1);}
try {
  // Windows curl uses the host's certificate/proxy setup. The credential is stdin, never argv.
  const response=spawnSync('curl.exe',['--config','-'],{input:`url = "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000"\nheader = "x-goog-api-key: ${key}"\nsilent\nmax-time = 20\nwrite-out = "\\n%{http_code}"\n`,encoding:'utf8',windowsHide:true});
  if(response.status!==0) throw new Error('connection');
  const split=response.stdout.lastIndexOf('\n'),status=Number(response.stdout.slice(split+1));
  console.log(`Gemini model-list HTTP status: ${status}`);
  if(status===200) {
    const body=JSON.parse(response.stdout.slice(0,split));
    console.log(JSON.stringify({availableTextModels:body.models?.filter(m=>m.supportedGenerationMethods?.includes('generateContent')).map(m=>m.name.replace('models/','')).filter(m=>/^gemini-/.test(m)).slice(0,30)},null,2));
  } else console.log('The supplied credential was not accepted for this request. No credential was saved.');
} catch {console.log('Could not reach Gemini from this environment. No credential was saved.');process.exitCode=1;}
