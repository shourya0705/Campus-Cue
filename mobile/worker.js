// The build inserts the self-contained map and the list of supported place IDs.
const page = __CAMPUS_PAGE__;
const directory = __CAMPUS_DIRECTORY__;
const known = id => typeof id==='string' && Object.hasOwn(directory,id);
const headers = {'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json = (value,status=200)=>Response.json(value,{status,headers});
const failure = status=>json({error:'Unavailable'},status);
async function sarvam(path,key,body,timeout){
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),timeout);
  try{
    const res=await fetch('https://api.sarvam.ai/'+path,{
      method:'POST',redirect:'error',signal:stop.signal,
      headers:{'Content-Type':'application/json','api-subscription-key':key},
      body:JSON.stringify(body)
    });
    if(!res.ok)throw Error('Provider unavailable');
    return await res.json();
  }finally{clearTimeout(timer)}
}
async function speak(key,lang,body){
  const speaker=body.speaker??'shubh';
  if(!['shubh','priya'].includes(speaker)||body.engine!=='online')return failure(400);
  const audio=await sarvam('text-to-speech',key,{
    text:body.text,speaker,model:'bulbul:v3',language_code:lang==='en'?'en-IN':'hi-IN',
    pace:0.94,speech_sample_rate:24000,output_audio_codec:'wav'
  },7500);
  const raw=atob(audio.audios[0]);
  if(!raw.startsWith('RIFF')||raw.slice(8,12)!=='WAVE'||raw.length<=44)return failure(502);
  const wav=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)wav[i]=raw.charCodeAt(i);
  return new Response(wav,{headers:{...headers,'Content-Type':'audio/wav'}});
}
async function chat(key,lang,body){
  const language={en:'English',hi:'Hindi in Devanagari',mix:'natural Roman Hinglish using both Hindi and English'}[lang];
  const context={};
  for(const field of ['from','to','focus'])context[field]=known(body[field])?body[field]:null;
  const messages=[{role:'system',content:
    'You are CampusCue, a friendly MITS Gwalior student guide. Reply in '+language+
    '. Use up to two short sentences. Handle casual conversation and follow-ups. Use only the provided directory for campus facts. '+
    'Never invent directions, distances, names, opening times or availability. Floor 0 is ground. '+
    'For navigation return JSON with destination and optional start as exact IDs. The app confirms and plans routes. '+
    'Otherwise return a single JSON field named answer. Ask one question if needed. Directory '+
    JSON.stringify(directory)+' Selected locations '+JSON.stringify(context)}];
  if(Array.isArray(body.history))for(const msg of body.history.slice(-6)){
    if(['user','assistant'].includes(msg?.role)&&typeof msg.content==='string')messages.push({role:msg.role,content:msg.content.slice(0,400)});
  }
  messages.push({role:'user',content:body.text.slice(0,300)});
  const response=await sarvam('v2/chat/completions',key,{model:'sarvam-105b-conversations',messages,temperature:0.35,max_tokens:240,stream:false},15500);
  const line=response.choices[0].message.content.trim().replace(/^```(?:json)?\s*|\s*```$/gi,'');
  const data=line.startsWith('{')?JSON.parse(line):{answer:line};
  if('destination' in data){
    if(!known(data.destination)||(data.start&&!known(data.start)))return failure(502);
    return json({destination:data.destination,start:data.start||null});
  }
  if(typeof data.answer!=='string'||!data.answer.trim())return failure(502);
  return json({answer:data.answer.trim().slice(0,480)});
}
export default {
  async fetch(request,env={}){
    const url=new URL(request.url),path=url.pathname;
    const serverKey=env.SARVAM_API_KEY?.trim();
    if(request.method==='GET'||request.method==='HEAD'){
      if(path==='/'||path==='/index.html')return new Response(request.method==='HEAD'?null:page,{headers:{
        ...headers,'Content-Type':'text/html; charset=utf-8','Permissions-Policy':'microphone=(self), camera=()',
        'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; connect-src 'self'; media-src 'self' blob:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'"
      }});
      if(path==='/api/status')return json({allowSessionKey:!serverKey,cloud:!!serverKey,whisper:false,hi:false,en:false,voices:{}});
      return failure(404);
    }
    if(request.method!=='POST'||!['/api/speak','/api/chat'].includes(path))return failure(404);
    if(request.headers.get('Origin')!==url.origin||request.headers.get('X-CampusCue')!=='1')return failure(403);
    if(!request.headers.get('Content-Type')?.startsWith('application/json'))return failure(415);
    if(Number(request.headers.get('Content-Length'))>16000)return failure(413);
    const lang=url.searchParams.get('lang')||'en';
    if(!['en','hi','mix'].includes(lang))return failure(400);
    let data;
    try{
      const input=await request.text();
      if(input.length>16000)return failure(413);
      data=JSON.parse(input);
    }catch{return failure(400)}
    if(typeof data?.text!=='string'||!data.text.trim()||data.text.length>900)return failure(400);
    const key=serverKey||data.sessionKey;
    if(typeof key!=='string'||!/^[\x21-\x7e]{1,512}$/.test(key))return failure(401);
    try{
      return await (path==='/api/speak'?speak(key,lang,data):chat(key,lang,data));
    }catch{return failure(502)}
  }
};
