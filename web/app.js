(()=>{
'use strict';
const $=id=>document.getElementById(id), {places:P,nodes:N,context}=CAMPUS, {all,guide,route,parse,clean}=Nav;
const tags=['G','F1','F2','F3'],lang=()=>$('language').value,L=(en,hi,mix=en)=>[en,hi,mix][['en','hi','mix'].indexOf(lang())],
 name=p=>Nav.label(p,lang()),floor=f=>Nav.floor(f,lang()),code=p=>name(p)+' · '+tags[p.floor],
 esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
 button=(id,fn)=>$(id).addEventListener('click',fn);
let from='',to='',view=0,current=0,path=null,steps=[],zoom=1,mode={},linked='',invalid=false,awaitingStart=false;
const params=new URLSearchParams(location.search),exists=k=>!!k&&Object.hasOwn(P,k);
function linkedPlace(key){
 const id=(params.get(key)||'').toLowerCase().trim();
 if(exists(id))return id;
 if(params.has(key))invalid=true;
 return '';
}
from=linked=linkedPlace('from');to=linkedPlace('to');
if(invalid){from=to=linked=''}
$('noStairs').checked=params.get('avoid')==='1';
$('noLifts').checked=params.get('avoidLifts')==='1';
if(['en','hi','mix'].includes(params.get('lang')))$('language').value=params.get('lang');
Voice.configure({voice:Voice.defaultVoice(lang())});
function options(id){
 const groups=tags.map((tag,i)=>`<optgroup label="${floor(i)}">${all.filter(p=>p.floor===i).sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${p.id}">${esc(code(p))}</option>`).join('')}</optgroup>`).join('');
 $(id).innerHTML=`<option value="">${L('Select','चुनें','Chuno')}</option>`+groups;
}
function localize(){
 document.documentElement.lang=lang()==='hi'?'hi':'en';
 for(const [id,words] of Object.entries({
  headline:['Find your way','रास्ता खोजें','Rasta dhundho'],
  talkLabel:['Tap to speak','बोलने के लिए दबाएँ','Bolne ke liye tap karo'],
  planTitle:['Plan a route','रास्ता चुनें','Route chuno'],clear:['Reset','रीसेट'],fromTitle:['Start','शुरुआत','Kahan se'],toTitle:['Destination','मंज़िल','Kahan tak'],
  avoidLabel:['Avoid stairs','सीढ़ियाँ न लें','Stairs avoid karo'],liftLabel:['Avoid lifts','लिफ्ट न लें','Lift avoid karo'],autoLabel:['Voice','आवाज़','Voice'],dirTitle:['Directory','सूची'],
  readLabel:['Replay all','सभी सुनें','Sab suno'],stopLabel:['Stop','रोकें','Roko'],
 }))$(id).textContent=L(...words);
 $('legend').innerHTML=[['',L('Start','शुरुआत')],['dest',L('Destination','मंज़िल')],['lab',L('Lab','लैब')],['path',L('Route','रास्ता')]].map(([k,t])=>`<span><i class="${k}"></i>${t}</span>`).join('');
 options('from');options('to');status();
}
let focusPlace='',relative='',awaitingChoice=null,cloudJob=null,history=[];
function getMode(){
 const p=Voice.configure(),list=Voice.deviceVoices(lang()),hasGoogle=Voice.deviceVoices('en').some(Voice.isGoogleUS);
 const result=p.voice==='online'&&mode.cloud&&Voice.onlineReady()?(p.speaker==='priya'?'Priya':'Shubh')+' · Sarvam':
    ['online','google-us'].includes(p.voice)&&hasGoogle?'Google US English (en-US)':
    p.voice==='local'||(p.voice==='online'||p.voice==='google-us')&&mode[lang()==='en'?'en':'hi']?'Piper':
    list.find(v=>v.voiceURI===p.voice)?.name||'Browser voice';
 return (mode.whisper?'Whisper small':'Browser mic')+' · '+result;
}
function status(){
 $('talk').title=getMode();
 $('audioSetup').title=L('Voice settings','आवाज़ के विकल्प');
}
function remember(role,text){
 if(!text)return;
 const chat=$('thread'),item=document.createElement('div');
 item.className=role;item.textContent=text;
 item.setAttribute('aria-label',role==='user'?'You':'CampusCue');
 chat.append(item);chat.hidden=false;$('sample').hidden=true;
 history.push({role,content:text});
 while(history.length>12){history.shift();chat.firstChild.remove()}
 chat.scrollTop=chat.scrollHeight;
}
function interruptCloud(){
 if(cloudJob){cloudJob.abort();cloudJob=null}
}
function reply(text,speak=true){
 remember('assistant',text);
 if(!speak||!$('auto').checked)return;
 $('quickStop').hidden=false;
 Voice.say(text,lang(),message=>{
   notice(message);
   if(/failed|No voice|No matching/.test(message))$('quickStop').hidden=true;
 },()=>{$('quickStop').hidden=true});
}
const notice=(t='')=>$('voiceStatus').textContent=t;
function hideResults(){awaitingChoice=null;$('results').hidden=true;$('results').replaceChildren()}
function stop(){interruptCloud();Voice.stop();notice();$('quickStop').hidden=true;$('silence').disabled=true}
function instructions(){
 if(!from&&to)return L('Where are you standing? Say or type your starting room.','आप कहाँ हैं? अपना कमरा बोलें या लिखें।','Abhi kis room ke paas ho?');
 if(!to)return L('Choose a destination on the map or by name.','नक्शे पर या नाम से मंज़िल चुनें।','Map par ya naam se destination chuno.');
 if($('noStairs').checked&&$('noLifts').checked&&P[from].floor!==P[to].floor)
  return L('Changing floors requires stairs or a lift. Turn off one of the two filters.','मंज़िल बदलने के लिए सीढ़ी या लिफ्ट चाहिए। एक विकल्प हटाएँ।','Floor badalne ke liye ek filter hatao.');
 return L('No open route with these settings. Check with building staff.','कोई खुला रास्ता नहीं मिला। स्टाफ से पूछें।','Open route nahi mila. Staff se poochho.');
}
function plan(read=true){
 stop();hideResults();current=0;
 $('from').value=from;$('to').value=to;$('swapRoute').disabled=!(to&&from);
 path=(from&&to)?route(from,to,$('noStairs').checked,$('noLifts').checked):null;
 steps=path?guide(path,lang()):[];
 view=P[from]?.floor??P[to]?.floor??view;zoom=1;
 awaitingStart=!!to&&!from;
 const hint=$('origin');
 hint.textContent=invalid?L('Unknown location link. Choose a start.','शुरुआत चुनें।'):awaitingStart?instructions():from===linked&&linked&&!to?L('Start selected. Just say your destination.','अब सिर्फ़ मंज़िल बताएं।','Bas destination bolo.'):from&&to&&!path?instructions():'';
 hint.hidden=!hint.textContent;
 $('sample').textContent=awaitingStart?L('Which room are you near?','आप किस कमरे के पास हैं?','Kis room ke paas ho?'):from?
 L('From '+name(P[from])+' · Try “CODE Lab”',name(P[from])+' से · “कोड लैब” बोलें',name(P[from])+' se · “CODE Lab” bolo'):
 L('Hi, I’m CampusCue. Try “M104 to HPC Lab” or ask me about a room.','नमस्ते! कमरा या रास्ता पूछें, जैसे “एम 104 से कोड लैब”।','Hi! Mujhse poochho, “M104 se HPC Lab kaise jaun?”');
 $('query').placeholder=awaitingStart?L('Your starting room','आपका कमरा','Start room'):L('Ask CampusCue…','सवाल पूछें…','CampusCue se poochho…');
 focusPlace=to||from||'';
 renderGuide();draw(true);
 if(read&&(to||from)){
   reply(routeReply(),!steps.length);
   if(steps.length&&$('auto').checked)play(0,true);
 }
}
function setTo(id){invalid=false;to=id;if(!id||!id.startsWith(relative))relative='';plan()}
function setStart(id){
 invalid=false;from=id;
 if(id&&relative&&to&&exists(relative+P[id].floor))to=relative+P[id].floor;
 relative='';plan();
}
function renderGuide(){
 const hasSteps=steps.length>0;
 $('routeTitle').textContent=to&&from?name(P[from])+' → '+name(P[to]):L('Directions','निर्देश','Directions');
 $('routeInfo').textContent='';
 $('steps').replaceChildren();
 document.querySelector('.controls').hidden=!hasSteps;
 $('audioTools').hidden=!hasSteps||!$('auto').checked;
 document.querySelector('.guide').hidden=!to;
 if(!hasSteps){
   $('steps').innerHTML=`<p class="message">${esc(instructions())}</p>`;return
 }
 const via=path.edges.find(e=>e.kind!=='walk')?.kind;
 const seq=Array.from(new Set(path.ids.map(x=>tags[N[x].floor]))).join(' → ');
 const info=[seq,via==='lift'?L('Via lift','लिफ्ट से','Lift se'):via==='stairs'?L('Via stairs','सीढ़ियों से','Stairs se'):'',L('Shortest mapped route','नक्शे का सबसे छोटा रास्ता','Shortest mapped route')];
 if(P[to].category==='Cabin')info.push(L('Shared cabin entrance','साझा प्रवेश','Shared cabin entrance'));
 if($('auto').checked)info.push(L('Tap a step to hear it','एक चरण सुनने के लिए उसे दबाएँ','Step sunne ke liye tap karo'));
 $('routeInfo').textContent=info.filter(Boolean).join(' · ');
 $('steps').innerHTML=steps.map((s,i)=>`<button data-step="${i}" class="step"><span class="num">${i+1}</span><span>${esc(s.text)}</span><small>${tags[s.floor]}</small></button>`).join('');
 highlight();
}
function highlight(){
 for(const el of $('steps').querySelectorAll('[data-step]')){
  const active=+el.dataset.step===current;
  el.classList.toggle('current',active);el.setAttribute('aria-current',active?'step':'false');
 }
 $('prev').disabled=current===0;$('prev').textContent=L('Back','पीछे','Peeche');
 $('progress').textContent=(current+1)+' / '+steps.length;
 $('next').textContent=current===steps.length-1?L('First step','पहला चरण','Pehla step'):L('Next step','आगे','Aage');
}
function play(i,whole=false){
 stop();
 if(!steps.length){notice(instructions());return}
 if(i<0||i>=steps.length){notice(L('Choose a step from 1 to ','चरण चुनें, 1 से ')+steps.length);return}
 current=i;view=steps[i].floor;highlight();draw(true);
 if(!$('auto').checked)return;
 $('quickStop').hidden=false;$('silence').disabled=false;
 const out=lang(),items=steps;
 let msg=items[i].text;
 if(whole&&!i)msg=Nav.label(P[to],out)+'. '+Nav.floor(P[to].floor,out)+'. '+msg;
 Voice.say(msg,out,t=>{notice(t);if(/failed|No matching|No voice/.test(t)){$('quickStop').hidden=true;$('silence').disabled=true}},()=>{
  if(whole&&i+1<steps.length)play(i+1,true);
  else {$('quickStop').hidden=true;$('silence').disabled=true}
 });
}
function nextStep(){play(current===steps.length-1?0:current+1)}
function mapText(x,y,label,size=16,color='#2f4b3a'){
 return `<text x="${x}" y="${y}" font-size="${size}" fill="${color}">${esc(label)}</text>`;
}
function draw(recenter=false){
 $('floorTitle').textContent=floor(view);
 const active=new Set(path?path.ids.map(id=>N[id].floor):from?[P[from].floor]:[]);
 if(to)active.add(P[to].floor);
 $('floors').innerHTML=tags.map((t,i)=>`<button data-floor="${i}" aria-pressed="${i===view}" class="${i===view?'activeFloor ':''}${active.has(i)?'onRoute':''}">${t}</button>`).join('');
 $('mapNote').className='mapNote'+(view===3?' warn':'');
 $('mapNote').textContent=view===3?L('F3 is approximate. Cabin names share the faculty wing entrance.','तीसरा तल अनुमानित है। शिक्षक कक्षों का प्रवेश साझा है।','F3 approximate hai. Cabins ka entry common hai.'):L('Tap a place to select it. Swipe to see more of the floor.','जगह चुनें। पूरा तल देखने के लिए नक्शा खिसकाएँ।','Jagah select karo. Map side mein swipe karo.');
 let svg=`<defs><pattern id="stripe" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(32)"><rect width="8" height="8" fill="#f6f6ed"/><path d="M0 0v8" stroke="#e3e7d9" stroke-width="2"/></pattern></defs>
 <rect x="0" y="14" width="1200" height="272" rx="12" fill="white" stroke="#819579" stroke-width="3"/>
 <path d="M10 150H1190" stroke="#bcc8af" stroke-width="2" stroke-dasharray="7 10"/>`;
 for(const e of context.filter(p=>+p.floor===view)){
   const x=+e.left,y=e.side==='N'?18:186,w=e.right-x;
   svg+=`<rect x="${x+3}" y="${y}" width="${w-6}" height="96" rx="6" fill="url(#stripe)" stroke="#d9decf"/>`+mapText(x+w/2,y+53,e.label,w<100?13:16,'#586854');
 }
 if(view===0)svg+='<rect x="825" y="186" width="66" height="96" rx="5" fill="#f2f4e7"/>';
 if(view===3)svg+='<path d="M960 114V186" stroke="#95b8b4" stroke-width="16" opacity=".4"/><path d="M960 114V186" stroke="#489692" stroke-width="2" stroke-dasharray="4 5"/>';
 const rooms=all.filter(p=>p.floor===view);
 for(const p of rooms){
   const stack=rooms.filter(r=>p.left===r.left&&p.right===r.right&&p.side===r.side);
   const h=(p.side==='C'?264:96)/stack.length,offset=stack.indexOf(p)*h;
   const w=p.right-p.left,c=p.left+w/2,y=(p.side==='S'?186:18)+offset;
   const start=p.id===from,end=p.id===to||p.id===focusPlace&&focusPlace!==from,isStair=p.category==='Stairs',lab=p.category.startsWith('Lab'),wc=p.category==='Facility',lift=p.category==='Lift';
   const fill=start?'#b7debc':end?'#ffe0c5':lift?'#d3e8db':lab?'#e7e0f2':isStair?'#faedcd':wc?'#e5eadd':p.category==='Classroom'?'#e5e8ce':'#eff3e7';
   const stroke=start?'#38664a':end?'#bd552e':lift?'#78a287':lab?'#af9dbe':isStair?'#d1b580':'#b2bea4';
   const text=start?'#244c35':end?'#873417':lab?'#583f76':'#284635';
   svg+=`<g data-id="${p.id}" role="button" tabindex="0" aria-label="${esc(code(p))}"><title>${esc(code(p)+' · '+p.category+(p.note?' · '+p.note:''))}</title>`;
   if(p.side==='E'){
     svg+=`<rect class="room" x="430" y="183" width="137" height="101" rx="8" fill="${start||end?fill:'#f9faef'}" stroke="${stroke}" stroke-width="2" stroke-dasharray="6 4"/>`+mapText(500,309,'Main entrance',18,text);
   }else{
     svg+=`<rect class="room" x="${p.left+3}" y="${y}" width="${w-6}" height="${h-(stack.length>1?1:0)}" rx="${stack.length>1?3:7}" fill="${fill}" stroke="${stroke}" stroke-width="${start||end?3:1.5}"/>`;
     if(lift){
       svg+=`<path d="M${c-6} 70V40m-8 9 8-9 8 9m4-9v30m-8-9 8 9 8-9" fill="none" stroke="#3b6044" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`+mapText(c,96,L('Lifts','लिफ्ट'),18,'#324f37');
     }else if(isStair){
       svg+=`<path d="M${c-19} 70h10v-9h10v-9h10v-9h10" fill="none" stroke="#987027" stroke-width="4" stroke-linejoin="round"/>`+mapText(c,96,p.label,15,'#76571a');
     }else if(wc)svg+=mapText(c,62,'WC',15)+mapText(c,82,p.id.startsWith('wcw')?'W':'M',14);
     else if(p.category==='Cabin'||stack.length>1){
       const font=Math.min(p.side==='C'?19:stack.length>1?17:20,(w-18)/(.57*p.label.length));
       svg+=mapText(c,y+h/2+font*.34,p.label,font,text);
     }else{
       const parts=p.label.split(' / '),sub=p.id==='m007'?'CIoT':p.category==='Lab sign'?'Lab':parts[1];
       svg+=mapText(c,y+(sub?46:56),parts[0],Math.min(w<80?18:23,(w-10)/(.59*parts[0].length)),text);
       if(sub)svg+=mapText(c,y+70,sub,w<80?14:17,text);
     }
     if(p.side!=="C")svg+=`<path d="M${p.x-9} ${N[p.id].y}h18" stroke="#fff" stroke-width="5"/>`;
   }
   svg+='</g>';
 }
 if(path){
   let d='',pen=false;
   for(const id of path.ids){const n=N[id];if(n.floor!==view){pen=false;continue}d+=(pen?' L':' M')+n.x+' '+n.y;pen=true}
   svg+=`<g fill="none" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"><path d="${d}" stroke="white" stroke-width="14"/><path d="${d}" stroke="#3d684c" stroke-width="8"/><path d="${d}" stroke="#d5edc5" stroke-width="2.2" stroke-dasharray="3 12"/></g>`;
   for(const id of path.ids.filter(id=>['Stairs','Lift'].includes(P[id]?.category)&&N[id].floor===view)){
     svg+=`<circle cx="${N[id].x}" cy="114" r="8" fill="${P[id].category==='Lift'?'#3d684c':'#c48b13'}" stroke="white" stroke-width="3" pointer-events="none"/>`;
   }
 }
 for(const id of [from,to])if(P[id]?.floor===view){
    const n=N[id],col=id===from?'#38674c':'#c25932';
    svg+=`<g pointer-events="none"><circle cx="${n.x}" cy="${n.y}" r="12" fill="${col}" stroke="white" stroke-width="4"/><circle cx="${n.x}" cy="${n.y}" r="4" fill="white"/></g>`;
 }
 $('map').innerHTML=svg;
 setZoom(zoom,recenter);
}
function setZoom(z,recenter){
 zoom=Math.min(2.5,Math.max(1,z));
 const box=$('mapViewport'),map=$('map');
 const old=(box.scrollLeft+box.clientWidth/2)/map.clientWidth;
 map.style.width=zoom*100+'%';
 map.style.minWidth=(window.innerWidth<=620?840:780)*zoom+'px';
 box.style.maxHeight=Math.max(255,box.clientWidth*0.47)+'px';
 const point=(focusPlace&&focusPlace!==to&&focusPlace!==from?N[focusPlace]:null)||N[steps[current]?.focus]||N[from]||N[to]||{floor:view,x:560,y:150};
 const focus=point.floor===view?point:P[to]?.floor===view?N[to]:path?.ids.map(id=>N[id]).find(n=>n.floor===view)||{x:500,y:150};
 box.scrollLeft=(recenter?(focus.x+20)/1240:old)*map.clientWidth-box.clientWidth/2;
 box.scrollTop=((focus.y??150)+15)/340*map.clientHeight-box.clientHeight/2;
 $('minus').disabled=zoom===1;$('plus').disabled=zoom>=2.5;
}
function modal(title,markup){
 stop();$('dialogTitle').textContent=title;$('dialogBody').innerHTML=markup;$('modal').showModal();
}
function directory(){
 modal(L('Room directory','कमरों की सूची','Room directory'),`<input id="dirSearch" placeholder="${L('Find a room, lab or teacher','कमरा, लैब या स्थान खोजें')}" aria-label="Filter directory"><div id="filters" class="choices"></div><div id="listing"></div>`);
 let filter='all';
 const filters=[['all',L('All','सभी')],['class',L('Classrooms','कक्षाएँ')],['lab',L('Labs / signs','लैब / संकेत')],['faculty',L('Cabins','शिक्षक कक्ष')],['other',L('Other','अन्य')]];
 function update(){
  $('filters').innerHTML=filters.map(([id,t])=>`<button class="${filter===id?'fill':''}" data-group="${id}">${t}</button>`).join('');
  const q=clean($('dirSearch').value).replace(/^(dr|doctor) /,'');
  const rows=all.filter(p=>{
    const group=p.category.startsWith('Lab')?'lab':p.category==='Classroom'?'class':['Cabin','Office'].includes(p.category)?'faculty':'other';
    return (filter==='all'||group===filter)&&clean([p.name,p.hindi,p.category,p.id,tags[p.floor],floor(p.floor),...p.aliases].join(' ')).includes(q);
  }).sort((a,b)=>a.floor-b.floor||a.name.localeCompare(b.name));
  $('listing').innerHTML=rows.map(p=>`<div class="row"><div><strong>${esc(name(p))}</strong><small>${floor(p.floor)} · ${esc(p.category)}${p.floor===3?' · Sketch':''}</small>${p.note?'<small>'+esc(p.note)+'</small>':''}</div><div class="actions"><button data-start="${p.id}">${L('Start','यहाँ से')}</button><button class="fill" data-end="${p.id}">${L('Go','जाएँ')}</button></div></div>`).join('')||L('No results','कोई परिणाम नहीं');
 }
 $('dirSearch').oninput=update;
 $('filters').onclick=e=>{if(e.target.dataset.group){filter=e.target.dataset.group;update()}};
 $('listing').onclick=e=>{
   const {start,end}=e.target.dataset;if(!start&&!end)return;
   $('modal').close();if(start){setStart(start)}else setTo(end);
 };
 update();$('dirSearch').focus();
}
function routeReply(){
 if(!to&&from)return L('You’re starting at '+code(P[from])+'. Where would you like to go?',code(P[from])+' से कहाँ जाना है?',code(P[from])+' se start karte hain. Kahan jaana hai?');
 if(to&&!from){
   if(relative&&P[to].category==='Facility')return L('There’s a '+name(P[to]).toLowerCase()+' beside Stair A on each floor. Which room are you near?','हर मंज़िल पर सीढ़ी ए के पास '+name(P[to])+' है। आप किस कमरे के पास हैं?',name(P[to])+' har floor par Stair A ke paas hai. Kis room ke paas ho?');
   return GuideBot.details(P[to],lang())+' '+instructions();
 }
 if(!path)return instructions();
 if(from===to)return steps[0].text;
 const via=path.edges.find(e=>e.kind!=='walk')?.kind;
 const how=via==='lift'?L('via the lift','लिफ्ट से','lift se'):via==='stairs'?L('via the stairs','सीढ़ियों से','stairs se'):L('on the same floor','इसी मंज़िल पर','same floor par');
 return L('From '+name(P[from])+', head to '+name(P[to])+' '+how+'.',name(P[from])+' से '+name(P[to])+' तक '+how+' जाएँ।',name(P[from])+' se '+name(P[to])+' chalte hain, '+how+'.');
}
function applyAction(action){
 if(action.action==='prefer'){
  $('noStairs').checked=action.lift===true;
  $('noLifts').checked=action.lift===false;
  plan();
  if(!path&&!to)reply(L('Route preference updated. Where to?','विकल्प बदल गया। कहाँ जाना है?','Route preference updated. Kahan jaana hai?'));
 }else if(action.action==='route'){
  if(action.start)from=action.start;
  relative=!from&&action.relative?action.end.slice(0,-1):'';setTo(action.end);
 }else{
  if(action.point&&exists(action.point)){focusPlace=action.point;view=P[focusPlace].floor;draw(true)}
  if(action.floor>=0){view=action.floor;draw(true)}
  if(action.options?.length)showOptions(action.options,false,p=>{relative='';setTo(p.id)},false);
  reply(action.msg);
 }
}
async function openQuestion(text){
 const fallback=L('I didn’t catch that. Try asking about a room, a teacher, a lab or a washroom.','मुझे समझ नहीं आया। कमरा, शिक्षक, लैब या शौचालय पूछें।','Samajh nahi aaya. Room, teacher, lab ya washroom ke baare mein poochho.');
 if(!mode.cloud){reply(fallback);return}
 const job=cloudJob=new AbortController();
 const timer=setTimeout(()=>job.abort(),18000);
 notice(L('Thinking…','सोच रहा हूँ…','Soch raha hoon…'));
 try{
  const res=await Voice.post('chat',lang(),{text,history:history.slice(-7,-1),from,to,focus:focusPlace,floor:view},job.signal);
  if(!res.ok)throw Error();
  const data=await res.json();
  if(job!==cloudJob)return;
  cloudJob=null;notice();
  if(data.destination&&exists(data.destination)){
   const p=P[data.destination];
   showOptions([p],false,place=>{if(exists(data.start))from=data.start;relative='';setTo(place.id)},false);
   reply(L('Do you mean '+code(p)+'? Select it to confirm.',code(p)+' जाना है? कृपया चुनें।',code(p)+' jaana hai? Confirm karo.'));
  }else if(data.answer)reply(data.answer);
  else throw Error();
 }catch{
   if(cloudJob===job){cloudJob=null;notice(L('Online chat unavailable.','ऑनलाइन चैट उपलब्ध नहीं है।'));reply(fallback)}
 }finally{clearTimeout(timer)}
}
function lookup(query){
 stop();
 const choices=(Array.isArray(query)?query:[query]).filter(t=>t.trim()).map(t=>({t,r:parse(t,from,view)}));
 if(!choices.length){notice(L('Say or type a place first.','पहले स्थान बताएं।'));return}
 const usable=({t,r})=>GuideBot.predict(t)||r.cmd||r.onlyStart||r.error||r.choices.length||r.avoid||r.noLifts;
 const {t,r}=choices.find(usable)||choices[0],q=clean(t);
 const pending=awaitingChoice;
 hideResults();$('query').value='';$('query').blur();remember('user',t);
 if(pending){
   const n=['first','second','third','fourth','fifth'].findIndex(z=>q===z||q==='the '+z+' one'||q===z+' one');
   const pick=pending.rows.length===1&&/^(yes|haan|हाँ|correct|yes please)$/.test(q)?pending.rows[0]:pending.rows[n]||
     (r.choices.length===1&&pending.rows.find(p=>p.id===r.choices[0].id));
   if(pick&&!r.source&&!r.onlyStart){pending.accept(pick);return}
   if(pending.rows.every(p=>p.category==='Facility')&&!r.source){
    const gender=/\b(men|mens|male|gents|boys)\b|पुरुष/.test(q)?'wcm':/\b(women|womens|female|ladies|girls)\b|महिला/.test(q)?'wcw':'';
    const target=gender&&pending.rows.find(p=>p.id.startsWith(gender));
    if(target){pending.accept(target);return}
   }
 }
 const action=GuideBot.interpret(t,r,{from,to,focus:focusPlace,view,lang:lang(),steps,path,avoidStairs:$('noStairs').checked,avoidLifts:$('noLifts').checked});
 if(action){applyAction(action);return}
 if(r.cmd){
   if(r.cmd==='help'&&q!=='help'&&!/help|मदद|madad/.test(q)){openQuestion(t);return}
   const commands={next:nextStep,back:()=>play(current-1),stop,repeat:()=>play(current),step:()=>play(r.step-1),all:()=>play(0,true),help};
   if(!steps.length&&!['help','stop'].includes(r.cmd)){reply(instructions());return}
   commands[r.cmd]();
   if(r.cmd==='stop')reply(L('Paused. Tap a step to hear it again.','रोक दिया। चरण दबाकर फिर सुनें।','Paused. Koi bhi step tap karo.'),false);
   else if(steps.length&&r.cmd!=='help')reply(steps[current].text,false);
   return;
 }
 if(r.avoid)$('noStairs').checked=true;
 if(r.noLifts)$('noLifts').checked=true;
 if(r.error){
    if(r.error==='pair'||r.error==='place'){
      reply(L('Please say both places, like “M101 to M204”.','दोनों जगह बोलें, जैसे “एम 101 से एम 204”।','Dono jagah bolo, jaise “M101 se M204”.'));return;
    }
    if(r.starts?.length){
      showOptions(r.starts,true,p=>{
        from=p.id;invalid=false;
        if(!r.pending){plan();return}
        const target=Nav.match(r.pending,p.floor);
        if(target.choices.length===1&&!target.uncertain)setTo(target.choices[0].id);
        else if(target.choices.length)showOptions(target.choices,false,d=>setTo(d.id));
        else setTo('');
      });return;
    }
    reply(L('Which room are you starting from?','किस कमरे से शुरू करें?','Kis room se start karna hai?'));return;
 }
 if(r.onlyStart){if(!awaitingStart){to='';relative=''}setStart(r.source);return}
 if(!r.choices.length){
    const requestedFloor=GuideBot.floorIn(t);
    if(requestedFloor>=0&&!Nav.numbers(t).length&&!/\bm ?[0-9]/.test(q)){
      view=requestedFloor;draw(true);
      reply(L('Here’s the '+floor(view).toLowerCase()+'. Which room can you see?',floor(view)+' का नक्शा है। पास में कौन सा कमरा है?',floor(view)+' ka map hai. Paas mein kaunsa room hai?'));return;
    }
    if((r.avoid||r.noLifts)&&!Nav.numbers(t).length){plan();if(!to)reply(L('Preference saved. Where to?','विकल्प चुना। कहाँ जाना है?','Preference set hai. Kahan jaana hai?'));return}
    if(Nav.numbers(t).length){reply(L('I can’t find that room number on the map. Could you check the digits?','यह कमरा नक्शे में नहीं है। नंबर जाँचें।','Ye room map mein nahi mila. Number check karoge?'));return}
    openQuestion(t);return;
 }
 const correction=/^(?:no |actually |i meant |instead |what about |change |rather |the other )/.test(q);
 const startOnly=awaitingStart&&!r.source&&!correction&&!/^(?:to |take me |go to |destination |मुझे |where |find )/.test(q)&&!(P[to]?.category==='Facility'&&r.choices[0]?.category==='Facility');
 function accept(p){
   if(startOnly){setStart(p.id);return}
   if(r.source)from=r.source;
   relative=!from&&GuideBot.floorIn(q)<0&&['Facility','Stairs','Lift'].includes(p.category)?p.id.slice(0,-1):'';
   setTo(p.id);
 }
 if(!r.uncertain){accept(r.choices[0]);return}
 showOptions(r.choices,startOnly,accept);
}
function showOptions(rows,start,accept,prompt=true){
 const box=$('results');box.replaceChildren();box.hidden=false;
 awaitingChoice={rows,accept};
 const question=rows.every(p=>p.category==='Facility')&&rows.length>1?
   L('Men’s or women’s washroom?','पुरुष या महिला शौचालय?','Men’s ya women’s washroom?'):
   rows.length===1?L('Did you mean '+code(rows[0])+'?',code(rows[0])+' सही है?',code(rows[0])+' sahi hai?'):
   start?L('Which starting place?','कहाँ से?','Kahan se?'):L('Which one do you mean?','कौन सा?','Kaunsa?');
 if(prompt)reply(question);
 for(const p of rows){
   const btn=document.createElement('button');btn.className='answer';btn.textContent=code(p);
   btn.onclick=()=>{hideResults();remember('user',code(p));accept(p)};box.append(btn);
 }
 const cancel=document.createElement('button');cancel.textContent=L('Close','बंद करें');
 cancel.onclick=()=>{hideResults();stop()};box.append(cancel);
}
function settings(){
 const pref=Voice.configure();
 modal(L('Voice settings','आवाज़ के विकल्प','Voice settings'),`<div class="tuning">
 <p id="modeLabel">${esc(getMode())}</p>
 <label>${L('Voice','आवाज़')}<select id="voiceChoice"></select></label>
 <p id="voiceFallback" hidden></p>
 ${mode.allowSessionKey?`<div id="sarvamPanel">
   <div id="connectPanel">
   <label for="sarvamKey">Sarvam API key</label>
   <input id="sarvamKey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="512" placeholder="Enter your key for this tab">
   <p>The key passes through this private site to Sarvam. Reloading clears it. Speech and chat may incur charges.</p>
   <button id="connectKey">Use Shubh</button>
   </div>
   <button id="disconnectKey" hidden>Remove key</button>
 </div>`:''}
 <label>${L('Speaking speed','बोलने की गति')}<output id="speedOut">${pref.rate.toFixed(2)}×</output>
 <input type="range" id="speed" min="0.75" max="1.25" step="0.05" value="${pref.rate}"></label>
 <button class="fill" id="testVoice">${L('Play a sample','आवाज़ सुनें','Sample suno')}</button>
 <p id="sampleStatus" role="status"></p>
 <p>${mode.cloud||mode.allowSessionKey?L('Sarvam receives speech text for its voices and recent chat context for open-ended questions.','सर्वम को बोलने के लिए टेक्स्ट और खुले सवालों के लिए बातचीत भेजी जाती है।'):L('To enable Shubh, run Start_Online.bat with a Sarvam API key on your computer.','शुभ के लिए कंप्यूटर पर सर्वम कुंजी के साथ Start_Online.bat चलाएँ।')} ${L('Browser voices may use the internet.','ब्राउज़र की आवाज़ इंटरनेट इस्तेमाल कर सकती है।')}</p>
 </div>`);
 const choice=$('voiceChoice');
 function refresh(){
   const pref=Voice.configure(),list=Voice.deviceVoices(lang());
   choice.replaceChildren();
   choice.add(new Option('Shubh · Sarvam (default)','shubh'));
   choice.add(new Option('Google US English · en-US','google-us'));
   if(mode.cloud)choice.add(new Option('Priya · Sarvam','priya'));
   for(const v of mode.voices?.[lang()==='en'?'en':'hi']||[]){
     choice.add(new Option(v[0].toUpperCase()+v.slice(1)+' · offline','local-'+v));
   }
   choice.add(new Option(L('Browser default','ब्राउज़र आवाज़'),'device'));
   for(const v of list)if(!Voice.isGoogleUS(v))choice.add(new Option(v.name+' · '+v.lang,v.voiceURI));
   choice.value=pref.voice==='online'?pref.speaker:pref.voice==='local'?'local-'+pref.speaker:pref.voice;
   if(choice.selectedIndex<0)choice.value='shubh';
   const google=Voice.deviceVoices('en').some(Voice.isGoogleUS),fallback=$('voiceFallback');
   const backup=google?'Google US English (en-US)':L('an available voice','उपलब्ध आवाज़');
   fallback.textContent=pref.voice==='online'?(mode.cloud?
      L('If Sarvam is unavailable, CampusCue will try '+backup+'.','सर्वम उपलब्ध न होने पर '+backup+' का उपयोग होगा।'):
      L('Shubh needs a key. Without one, CampusCue tries '+backup+'.','शुभ के लिए कुंजी चाहिए। अभी '+backup+' का उपयोग होगा।')):
      choice.value==='google-us'&&!google?L('Google US English is unavailable on this device. CampusCue will try another voice.','इस डिवाइस पर दूसरी आवाज़ इस्तेमाल होगी।'):'';
   fallback.hidden=!fallback.textContent;
   if(mode.allowSessionKey){
     $('connectPanel').hidden=mode.cloud;
     $('disconnectKey').hidden=!mode.cloud;
   }
   $('modeLabel').textContent=getMode();
   status();
 }
 refresh();
 window.speechSynthesis?.addEventListener?.('voiceschanged',refresh);
 $('modal').addEventListener('close',()=>{
   window.speechSynthesis?.removeEventListener?.('voiceschanged',refresh);
   if($('sarvamKey'))$('sarvamKey').value='';
   stop();
 },{once:true});
 choice.onchange=()=>{
   stop();$('sampleStatus').textContent='';
   if(['priya','shubh'].includes(choice.value))Voice.configure({voice:'online',speaker:choice.value});
   else if(choice.value.startsWith('local-'))Voice.configure({voice:'local',speaker:choice.value.slice(6)});
   else Voice.configure({voice:choice.value,speaker:'shubh'});
   refresh();
 };
 if(mode.allowSessionKey){
   const input=$('sarvamKey');
   $('connectKey').onclick=()=>{
     if(!/^[\x21-\x7e]{1,512}$/.test(input.value.trim())){input.focus();$('sampleStatus').textContent='Enter a valid Sarvam API key.';return}
     stop();Voice.connect(input.value);input.value='';refresh();$('testVoice').click();
   };
   input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('connectKey').click()}};
   $('disconnectKey').onclick=()=>{stop();Voice.connect('');$('sampleStatus').textContent='';refresh()};
 }
 $('speed').oninput=e=>{$('speedOut').textContent=Voice.configure({rate:+e.target.value}).rate.toFixed(2)+'×'};
 $('testVoice').onclick=()=>{
   const info=$('sampleStatus');info.textContent='';
   Voice.say(L('Walk to the lift. Take it to the third floor. HPC Lab is opposite Stair B.','लिफ्ट से तीसरी मंज़िल पर जाएँ। एच पी सी लैब सीढ़ी बी के सामने है।','Lift lo aur third floor tak jao. HPC Lab, Stair B ke opposite hai.'),lang(),
     m=>{if(m||info.textContent==='Preparing voice…')info.textContent=m; if($('modeLabel'))$('modeLabel').textContent=getMode()});
 };
}
function help(){
 modal(L('About CampusCue','CampusCue के बारे में'),`<div class="help">
 <h3>${L('Where are you going?','कहाँ जाना है?')}</h3>
 <p>${L('Say both places together, or select them on the map or in the directory. If the start is already filled in, just name the destination.','दोनों जगह एक साथ बोलें या नक्शे और सूची से चुनें। अगर शुरुआत चुनी है तो सिर्फ़ मंज़िल बताएं।')}</p>
 <p>“I’m outside M101. Take me to CODE Lab.”<br>“एम १०४ से एच पी सी लैब तक”<br>“M204 ke saamne hoon, mujhe VC office jana hai.”</p>
 <h3>${L('Listen to directions','निर्देश सुनें')}</h3>
 <p>${L('Voice reads the entire route. Tap any step to interrupt and repeat just that step. Try “repeat step two”, “stop” or “replay all”. Tap the mic again to end a recording. You can edit the transcript.','आवाज़ चालू होने पर सभी निर्देश सुनाए जाते हैं। एक चरण फिर सुनने के लिए उसे दबाएँ। “दूसरा चरण दोहराओ”, “रुको” या “सभी सुनाओ” कहें। रिकॉर्डिंग रोकने के लिए माइक फिर दबाएँ।')}</p>
 <h3>${L('Read the map','नक्शा समझें')}</h3>
 <p>${L('Face the corridor with the room behind you. At the entrance, face inside. Stair A is by the washrooms, B is by the lifts. Check that lifts are working. Cabin labels share approximate entrances. F3 is based on a walkthrough.','कमरे से गलियारे की ओर देखें। प्रवेश पर अंदर देखें। सीढ़ी A शौचालय के पास और B लिफ्ट के पास है। लिफ्ट की स्थिति और केबिन की नामपट्टी जाँचें। तीसरे तल का नक्शा अनुमानित है।')}</p>
 <p>${CAMPUS.examples} training phrases · ${esc(getMode())}. ${mode.allowSessionKey?'To enable Shubh here, open the sliders beside Voice and enter your Sarvam API key.':'On Windows, use Start_Online.bat for Shubh or Start.bat for local voices.'} Browser voice services may process audio or text online. Hinglish keeps the English and Hindi words in the displayed instructions. Use the sliders beside Voice to choose a voice or adjust speed.</p></div>`);
}
$('search').onsubmit=e=>{e.preventDefault();lookup($('query').value)};
$('query').oninput=stop;
$('query').onfocus=()=>$('query').select();
button('talk',()=>{stop();Voice.listen(lang(),lookup,(state,msg)=>{
 $('talk').classList.toggle('record',state==='record');$('talk').disabled=state==='busy';
 $('talkLabel').textContent=state==='record'?L('Finish','बोल लिया','Done'):state==='busy'?L('Working…','प्रतीक्षा करें…'):L('Tap to speak','बोलने के लिए दबाएँ','Bolne ke liye tap karo');notice(msg);
})});
$('from').onchange=()=>setStart($('from').value);
$('to').onchange=()=>setTo($('to').value);
$('noStairs').onchange=$('noLifts').onchange=()=>plan();
$('auto').onchange=()=>{stop();renderGuide();if($('auto').checked&&steps.length)play(0,true)};
$('language').onchange=()=>{Voice.configure({voice:Voice.defaultVoice(lang()),speaker:'shubh'});localize();plan(!!to&&!!from)};
button('swapRoute',()=>{[from,to]=[to,from];invalid=false;plan()});
button('clear',()=>{history=[];relative='';focusPlace='';$('thread').replaceChildren();$('thread').hidden=true;$('sample').hidden=false;to='';from=linked;view=0;invalid=false;$('query').value='';$('noStairs').checked=$('noLifts').checked=false;plan(false)});
button('prev',()=>play(current-1));button('next',nextStep);button('replay',()=>play(0,true));button('silence',stop);button('quickStop',stop);
button('audioSetup',async()=>{await ready;settings()});button('openDirectory',directory);button('openHelp',help);button('close',()=>$('modal').close());
button('steps',e=>{const step=e.target.closest('[data-step]');if(step)play(+step.dataset.step)});
button('floors',e=>{if(e.target.dataset.floor!==undefined){view=+e.target.dataset.floor;draw(true)}});
function tap(e){
 const target=e.target.closest('[data-id]');if(!target)return;
 const id=target.dataset.id;
 if(!from)setStart(id);else {relative='';setTo(id)}
}
button('map',tap);$('map').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();tap(e)}};
button('plus',()=>setZoom(zoom+.5,false));button('minus',()=>setZoom(zoom-.5,false));button('fit',()=>setZoom(1,true));
window.addEventListener('resize',()=>setZoom(zoom,true));
for(const el of document.querySelectorAll('.squash'))el.addEventListener('change',()=>el.classList.add('touched'));
localize();plan(false);const ready=Voice.init().then(t=>{mode=t;status()});
})();
