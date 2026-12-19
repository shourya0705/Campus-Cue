import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const location=process.argv[2]?pathToFileURL(process.argv[2]):new URL('../mobile/index.mjs',import.meta.url);
const {default:app}=await import(location);
const base='https://example.test';
const key='fixture-only';
const post=(url,data,origin=base,env={})=>app.fetch(new Request(base+'/api/'+url,{
  method:'POST',headers:{'Content-Type':'application/json','X-CampusCue':'1',Origin:origin},body:JSON.stringify(data)
}),env);
const page=await (await app.fetch(new Request(base+'/?from=m104'))).text();
assert.match(page,/>About<\/button>/);
assert.match(page,/Shubh · Sarvam \(default\)/);
assert.ok(!page.includes(key));
const status=async env=>(await app.fetch(new Request(base+'/api/status'),env)).json();
assert.equal((await status({})).allowSessionKey,true);
assert.equal((await status({SARVAM_API_KEY:key})).allowSessionKey,false);
const data={engine:'online',text:'M104 to HPC Lab'};
assert.equal((await post('speak',data)).status,401);
assert.equal((await post('speak',data,'https://untrusted.test')).status,403);
const requests=[];
let raw='{"destination":"hpc","start":"m104"}';
globalThis.fetch=async(url,opt)=>{
  requests.push([url,opt]);
  const wave='RIFF0000WAVE'+'.'.repeat(108);
  if(url.endsWith('text-to-speech'))return Response.json({audios:[btoa(wave)]});
  return Response.json({choices:[{message:{content:raw}}]});
};
const clip=await post('speak?lang=en',{...data,sessionKey:key});
assert.equal(clip.headers.get('content-type'),'audio/wav');
assert.equal((await clip.text()).slice(0,4),'RIFF');
const sent=JSON.parse(requests[0][1].body);
assert.equal(sent.language_code,'en-IN');
assert.equal(sent.model,'bulbul:v3');
assert.equal(sent.speaker,'shubh');
assert.equal((await post('speak?lang=mix',data,base,{SARVAM_API_KEY:key})).status,200);
assert.equal(JSON.parse(requests[1][1].body).language_code,'hi-IN');
assert.deepEqual(await (await post('chat',{...data,sessionKey:key})).json(),JSON.parse(raw));
raw='{"destination":"unknown"}';
assert.equal((await post('chat',{...data,sessionKey:key})).status,502);
for(const [url,req] of requests){
 assert.ok(url.startsWith('https://api.sarvam.ai/'));
 assert.equal(req.headers['api-subscription-key'],key);
 assert.ok(!req.body.includes(key));
}
globalThis.fetch=async()=>new Response(null,{status:401});
const bad=await post('speak',{...data,sessionKey:key});
assert.equal(bad.status,502);
assert.ok(!(await bad.text()).includes(key));
console.log('Mobile page, key isolation, Shubh, error handling and validated chat tests passed.');
