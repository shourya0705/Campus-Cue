// Voice priority and cancellation checks, no account or network needed.
const assert=require('node:assert/strict');
global.window=global;
global.location={protocol:'https:'};
global.Nav={all:[]};
const google={name:'Google US English',lang:'en-US',voiceURI:'google-1'};
const india={name:'Other English',lang:'en-IN',voiceURI:'india-1'};
let calls=[],events=[],voices=[india,google],failure='',cloud=true,local=true,pending,completed=0;
global.speechSynthesis={
 getVoices:()=>voices,cancel(){},
 speak(item){
   calls.push(item.voice?.voiceURI||'default');
   if(item.voice===google&&failure==='google')item.onerror();
   else item.onend();
 }
};
global.SpeechSynthesisUtterance=class{constructor(text){this.text=text}};
global.Audio=class{
 pause(){}
 async play(){
   if(failure==='reject')throw Error('Blocked');
   if(failure==='decode'){this.onerror();throw Error('Invalid WAV')}
   this.onended?.();
 }
};
global.fetch=async(url,options)=>{
 if(url==='/api/status')return Response.json({whisper:false,cloud,allowSessionKey:!cloud,en:local,hi:local});
 const p=JSON.parse(options.body);
 calls.push(p.engine==='online'?p.speaker:'piper');
 if(failure==='pause')await new Promise(r=>pending=r);
 if(failure==='server')return new Response(null,{status:503});
 if(failure==='empty')return new Response('',{headers:{'Content-Type':'audio/wav'}});
 return new Response('stub',{headers:{'Content-Type':'audio/wav'}});
};
require('../web/voice.js');
const speak=async (label,matches,fail='',lang='en')=>{
 calls=[];events=[];failure=fail;completed=0;
 Voice.configure({voice:Voice.defaultVoice(lang),speaker:'shubh'});
 await Voice.say(label,lang,s=>events.push(s),()=>completed++);
 await new Promise(r=>setImmediate(r));
 assert.deepEqual(calls,matches,label);
 assert.equal(completed,1,label);
};
(async()=>{
 assert.equal(Voice.configure().speaker,'shubh');
 await Voice.init();
 for(const lang of ['en','hi','mix']){
   await speak('test '+lang,['shubh'],'',lang);
   await speak('miss '+lang,['shubh','google-1'],'server',lang);
 }
 for(const fail of ['empty','decode','reject'])await speak(fail,['shubh','google-1'],fail);
 calls=[];failure='pause';Voice.configure({voice:'online'});
 const task=Voice.say('cancel test','en',()=>{},()=>assert.fail('Unexpected continuation'));
 Voice.stop();pending();await task;
 assert.deepEqual(calls,['shubh']);
 cloud=false;await Voice.init();
 await speak('no key',['google-1']);
 await speak('Google fails',['google-1','piper'],'google');
 voices=[india];
 await speak('no Google',['piper']);
 local=false;await Voice.init();
 await speak('browser only',['india-1']);
 Voice.connect('test-only');
 await speak('session enabled',['shubh']);
 Voice.connect('');
 await speak('session cleared',['india-1']);
 console.log('Voice priority, fallback, playback failure, stop and key removal checks passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
