globalThis.Voice=(()=>{
'use strict';
let request=null,rate=1,preference='online',speaker='shubh';
const cache=new Map();
let state={whisper:false,en:false,hi:false,cloud:false},playing=null,url='',serial=0,recorder=null,browser=null,writing=false,stream,timeout;
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
async function init(){
 window.speechSynthesis?.getVoices();
 if(location.protocol!=='file:'){
   try{const r=await fetch('/api/status',{signal:AbortSignal.timeout(2500)});if(r.ok){const t=await r.json(); if(typeof t.whisper==='boolean')state=t}}catch{}
 }
 return state;
}
function stop(){
 serial++;request?.abort();request=null;
 window.speechSynthesis?.cancel();
 releaseAudio();
}
function releaseAudio(){
 if(playing){playing.onended=playing.onerror=null;playing.pause();playing=null}
 if(url){URL.revokeObjectURL(url);url=''}
}
function configure(prefs){
 if(prefs?.rate)rate=Math.min(1.25,Math.max(.75,Number(prefs.rate)));
 if(prefs?.voice){preference=prefs.voice;retryAfter=0}
 if(prefs?.speaker)speaker=prefs.speaker;
 return {rate,voice:preference,speaker};
}
function pronounce(text,l){
 const hi=l==='hi';
 const words=hi?'शून्य एक दो तीन चार पाँच छह सात आठ नौ'.split(' '):'zero one two three four five six seven eight nine'.split(' ');
 return text.replace(/M\s?(\d{3})/gi,(_,n)=>(hi?'एम ':'M ')+Array.from(n,d=>words[+d]).join(' '))
  .replace(/एम\s*(\d{3})/g,(_,n)=>'एम '+Array.from(n,d=>words[+d]).join(' '))
  .replace(/Dr\.\s/g,'Doctor ').replace(/डॉ\.\s/g,'डॉक्टर ').replace(/\bCIoT\b/gi,'C I O T').replace(/\bHPC\b/g,'H P C').replace(/\bCST\b/g,'C S T')
  .replace(/\bVC\b/g,'V C').replace(/CODE Lab/g,'Code Lab').replace(/\bMITS\b/g,'M I T S')
  .replace(/\bF([123])\b/g,(_,d)=>['','first floor','second floor','third floor'][+d])
  .replace(/\bG\b/g,'ground floor').replace(/·/g,', ').replace(/’/g,"'").replace(/\s+/g,' ').trim();
}
// Only change spelling for pronunciation. "Left turn lo" must never become a Hindi translation.
const particles={main:'मैं',mein:'में',ki:'की',ke:'के',ka:'का',ko:'को',kehte:'कहते',kis:'किस',koi:'कोई',keval:'केवल',toh:'तो',tumhare:'तुम्हारे',dekho:'देखो',dekh:'देख',dekhen:'देखें',phir:'फिर',ab:'अब',abhi:'अभी',aaj:'आज',aap:'आप',aapki:'आपकी',aapka:'आपका',aapko:'आपको',aao:'आओ',kya:'क्या',kyun:'क्यों',kahan:'कहाँ',kaunsa:'कौनसा',kaunsi:'कौनसी',se:'से',seedha:'सीधा',tak:'तक',par:'पर',pe:'पे',dhundh:'ढूँढ',rahe:'रहे',raha:'रहा',rahega:'रहेगा',hain:'हैं',hai:'है',hoon:'हूँ',ho:'हो',tum:'तुम',paas:'पास',neeche:'नीचे',upar:'ऊपर',taraf:'तरफ़',jao:'जाओ',lo:'लो',karo:'करो',chalo:'चलो',kar:'कर',karna:'करना',karoge:'करोगे',karunga:'करूँगा',sakta:'सकता',sahi:'सही',wala:'वाला',wali:'वाली',aur:'और',ya:'या',kaise:'कैसे',kaisa:'कैसा',jana:'जाना',jaana:'जाना',yahin:'यहीं',nahi:'नहीं',nahiin:'नहीं',nahiye:'नहीं',hatao:'हटाओ',liye:'लिए',badalne:'बदलने',ek:'एक',isi:'इसी',is:'इस',ruko:'रुको',milenge:'मिलेंगे',mila:'मिला',batao:'बताओ',bolo:'बोलो',kuch:'कुछ',samajh:'समझ',aaya:'आया',ye:'ये',hisaab:'हिसाब',badhiya:'बढ़िया',din:'दिन',chalte:'चलते',mere:'मेरे',dhundo:'ढूँढो'};
const phonemes={left:'लेफ्ट',right:'राइट',turn:'टर्न',corridor:'कॉरिडोर',walk:'वॉक',cross:'क्रॉस',entrance:'एंट्रेंस',main:'मेन',lift:'लिफ्ट',lifts:'लिफ्ट्स',floor:'फ्लोर',ground:'ग्राउंड',first:'फ़र्स्ट',second:'सेकंड',third:'थर्ड',wing:'विंग',faculty:'फैकल्टी',cabin:'केबिन',group:'ग्रुप',nameplate:'नेमप्लेट',connecting:'कनेक्टिंग',connected:'कनेक्टेड',passage:'पैसेज',stairs:'स्टेयर्स',stair:'स्टेयर',side:'साइड',lobby:'लॉबी',door:'डोर',doors:'डोर्स',room:'रूम',lab:'लैब',labs:'लैब्स',code:'कोड',use:'यूज़',face:'फेस',office:'ऑफ़िस',washroom:'वॉशरूम',washrooms:'वॉशरूम्स',"men's":'मेन्स',"women's":'विमेन्स',start:'स्टार्ट',route:'रूट',doctor:'डॉक्टर',opposite:'ऑपोज़िट',zero:'ज़ीरो',one:'वन',two:'टू',three:'थ्री',four:'फोर',five:'फ़ाइव',six:'सिक्स',seven:'सेवन',eight:'एट',nine:'नाइन',campuscue:'कैंपस क्यू',campus:'कैंपस',a:'ए',b:'बी',c:'सी',h:'एच',p:'पी',m:'एम',v:'वी',i:'आई',o:'ओ',t:'टी',s:'एस'};
function mixedScript(input,local=false){
 let text=input.replace(/\bmain (entrance|corridor)\b/gi,(_,noun)=>(local?'मेन ':'Main ')+noun);
 if(local)for(const p of Nav.all.filter(p=>p.category==='Cabin'))text=text.replace(p.name.replace('Dr. ','Doctor '),p.hindi.replace('डॉ.','डॉक्टर'));
 return text.replace(/[A-Za-z]+(?:'[A-Za-z]+)?/g,w=>{
   const k=w.toLowerCase();
   if(w==='Main'&&/\bMain (entrance|corridor)\b/i.test(text))return local?'मेन':'Main';
   return Object.hasOwn(particles,k)?particles[k]:local&&Object.hasOwn(phonemes,k)?phonemes[k]:w;
 });
}
// Match by name and locale because voiceURI varies across browsers.
function isGoogleUS(v){
 return /^google us english(?:[ ·-]+en[-_]us)?$/i.test(v.name.trim())&&v.lang.toLowerCase().replace('_','-')==='en-us';
}
const defaultVoice=()=> 'online';
const onlineReady=()=>state.cloud&&Date.now()>=retryAfter;
let ready;
function waitForVoices(){
 const synth=window.speechSynthesis;
 if(!synth?.addEventListener||synth.getVoices().some(isGoogleUS))return null;
 if(!ready)ready=new Promise(resolve=>{
   const finish=()=>{synth.removeEventListener('voiceschanged',changed);clearTimeout(timer);resolve()};
   const changed=()=>{if(synth.getVoices().some(isGoogleUS))finish()};
   const timer=setTimeout(finish,700);
   synth.addEventListener('voiceschanged',changed);
 });
 return ready;
}
function deviceVoices(l){
 const voices=window.speechSynthesis?.getVoices()||[];
 function rank(v){
  const lang=v.lang.toLowerCase().replace('_','-');
  return (lang===(l==='hi'?'hi-in':'en-in')?100:lang==='hi-in'?82:40)+(/neural|natural|premium|enhanced|online|google/i.test(v.name)?25:0);
 }
 return voices.filter(v=>new RegExp(l==='hi'?'^hi':l==='en'?'^en':'^(hi|en)','i').test(v.lang)).sort((a,b)=>rank(b)-rank(a));
}
// A key entered on the private mobile site lives only in this tab. No URL or storage.
let sessionKey='',retryAfter=0;
function connect(key){
 if(!state.allowSessionKey)return;
 stop();cache.clear();retryAfter=0;
 sessionKey=key.trim();
 state.cloud=!!sessionKey;
 configure({voice:'online',speaker:'shubh'});
}
function post(endpoint,l,body,signal){
 if(!['speak','chat'].includes(endpoint)||!['en','hi','mix'].includes(l))throw Error();
 return fetch('/api/'+endpoint+'?lang='+l,{
  method:'POST',mode:'same-origin',redirect:'error',cache:'no-store',signal,
  headers:{'X-CampusCue':'1','Content-Type':'application/json'},
  body:JSON.stringify(sessionKey?{...body,sessionKey}:body)
 });
}
// Some English voices silently skip Devanagari. Sound out the same words on fallback.
function roman(text){
 const consonants='क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह'.split(' ');
 const sounds='k kh g gh ng ch chh j jh ny t th d dh n t th d dh n p ph b bh m y r l v sh sh s h'.split(' ');
 const letters={'अ':'a','आ':'aa','इ':'i','ई':'ee','उ':'u','ऊ':'oo','ए':'ay','ऐ':'ai','ओ':'o','औ':'au','ऋ':'ri','ं':'n','ँ':'n','ा':'aa','ि':'i','ी':'ee','ु':'u','ू':'oo','े':'ay','ै':'ai','ो':'o','ौ':'au','ृ':'ri','्':'','़':'','।':'.'};
 return text.normalize('NFD').replace(/[\u0900-\u097f]/g,(c,i,s)=>{
   if(c>='०'&&c<='९')return String(c.charCodeAt(0)-0x966);
   const k=consonants.indexOf(c);
   if(k<0)return letters[c]??c;
   const next=s[i+(s[i+1]==='़'?2:1)];
   return sounds[k]+(consonants.includes(next)||next==='ं'||next==='ँ'?'a':'');
 });
}
async function say(text,l,notify,done=()=>{}){
 stop();
 const run=serial,lang=l==='mix'?'hi':l,msg=pronounce(text,l);
 const voice=preference,selected=speaker;
 const choices=voice==='online'||voice==='auto'?['online','google','local','device']:
    voice==='google-us'?['google','local','device']:voice==='local'?['local','google','device']:['device'];
 let attempt=0,cloudFailed=false;
 const advance=async()=>{
   if(run!==serial)return;
   const turn=++attempt,engine=choices.shift();
   const active=()=>run===serial&&attempt===turn;
   const complete=()=>{if(active()){stop();notify('');done()}};
   if(!engine){notify(cloudFailed?'Sarvam unavailable. Check your key or connection. No voice available.':'No voice available. Use the written directions.');return}
   if(engine==='online'&&!onlineReady()){cloudFailed=state.cloud;return advance()}
   if(engine==='local'&&!state[lang])return advance();
   if(engine==='device'||engine==='google'){
     if(!window.speechSynthesis)return advance();
     if(engine==='google'){
       const pending=waitForVoices();
       if(pending)await pending;
       if(!active())return;
     }
     const list=deviceVoices(l);
     const chosen=engine==='google'?deviceVoices('en').find(isGoogleUS):
       list.find(v=>v.voiceURI===voice)||list.find(v=>!isGoogleUS(v))||(voice==='device'&&list[0]);
     if(!chosen&&(engine==='google'||list.length>0))return advance();
     const line=l==='mix'&&/^hi/i.test(chosen?.lang||'')?mixedScript(msg,true):
       /^en/i.test(chosen?.lang||'')?roman(msg):msg;
     try{
       const read=new SpeechSynthesisUtterance(line);
       read.lang=chosen?.lang||(l==='hi'?'hi-IN':'en-IN');read.rate=.91*rate;read.pitch=1;
       if(chosen)read.voice=chosen;
       read.onend=complete;
       read.onerror=()=>{if(active())advance()};
       notify(cloudFailed?'Sarvam unavailable. Using '+(chosen?.name||'browser voice')+'.':'');
       window.speechSynthesis.speak(read);
     }catch{if(active())return advance()}
     return;
   }
   const online=engine==='online';
   const line=l==='mix'?mixedScript(msg,!online):msg;
   const who=online?selected:voice==='local'?selected:'auto';
   const key=JSON.stringify([engine,line,l,who]);
   const fail=()=>{
     if(!active())return;
     cache.delete(key);
     if(online){cloudFailed=true;retryAfter=Date.now()+30000}
     releaseAudio();
     return advance();
   };
   try{
     let data=cache.get(key);
     if(!data){
       notify(online?'Preparing voice…':'');
       const controller=request=new AbortController();
       const timer=setTimeout(()=>controller.abort(),online?8500:30000);
       try{
         const response=await post('speak',l,{text:line,engine,speaker:who},controller.signal);
         if(!response.ok)throw Error();
         data=await response.blob();
         if(!active())return;
         if(!data.size||!data.type.startsWith('audio/'))throw Error();
         if(cache.size>=28)cache.delete(cache.keys().next().value);
         cache.set(key,data);
       }finally{clearTimeout(timer);if(request===controller)request=null}
     }
     if(!active())return;
     url=URL.createObjectURL(data);
     const player=playing=new Audio(url);
     player.playbackRate=rate;player.preservesPitch=true;
     player.onended=complete;player.onerror=fail;
     await player.play();
     if(active())notify(cloudFailed?'Sarvam unavailable. Using local voice.':'');
   }catch{return fail()}
 };
 return advance();
}
async function listen(lang,done,update){
 if(writing)return;
 if(recorder){if(recorder.state==='recording')recorder.stop();return}
 if(browser){browser.stop();return}
 stop();
 const error=()=>update('idle','Microphone unavailable. Check permission or type the room.');
 if(!state.whisper){
   if(!Recognition){update('idle','No speech recognizer here. Type a room or run Setup_Voice.bat.');return}
   try{
    const b=browser=new Recognition();
    b.lang=lang==='hi'?'hi-IN':'en-IN';b.continuous=false;b.interimResults=false;b.maxAlternatives=4;
    let sent=false;
    b.onresult=e=>{sent=true;update('idle','');done(Array.from(e.results[0],a=>a.transcript))};
    b.onerror=()=>{sent=true;update('idle','Browser speech unavailable. Try typing or use local Whisper.')};
    b.onend=()=>{browser=null;if(!sent)update('idle','No speech detected. Type or try again.')};
    b.start();update('record','Listening in browser…');
   }catch{browser=null;error()}
   return;
 }
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){error();return}
 const release=()=>{clearTimeout(timeout);stream?.getTracks().forEach(t=>t.stop());stream=null;recorder=null};
 writing=true;update('busy','Allow microphone access…');
 try{
   stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
   const chunks=[],r=recorder=new MediaRecorder(stream);
   r.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   r.onstop=async()=>{
     release();writing=true;update('busy','Whisper is transcribing…');
     try{
       const result=await fetch('/api/transcribe?lang='+lang,{method:'POST',headers:{'Content-Type':'application/octet-stream','X-CampusCue':'1'},body:new Blob(chunks),signal:AbortSignal.timeout(120000)});
       if(!result.ok)throw Error();
       const {text}=await result.json();
       update('idle',text?'':'No clear speech. Say the room slowly or type it.');
       if(text)done(text);
     }catch{update('idle','Whisper could not decode this. Type a room or try again.')}
     finally{writing=false}
   };
   r.start();writing=false;update('record','Tap again to finish · 12 seconds maximum');
   timeout=setTimeout(()=>{if(r.state==='recording')r.stop()},12000);
 }catch{release();writing=false;error()}
}
return {init,listen,connect,post,onlineReady,say,stop,configure,defaultVoice,isGoogleUS,deviceVoices,pronounce,mixedScript};
})();
