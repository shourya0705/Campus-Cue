/* Small offline dialogue model. Character n-grams tolerate spelling variations.
   Explicit places always come from the directory, never a similarity score. */
globalThis.GuideBot=(()=>{
'use strict';
const {all,clean}=Nav,P=CAMPUS.places;
function grams(s){
 const g=new Set();
 for(const word of clean(s).split(' ')){
   const v='^'+word+'$';
   g.add(v);
   for(let i=0;i<v.length-2;i++)g.add(v.slice(i,i+3));
 }
 return g;
}
const examples=CAMPUS.dialogue.map(row=>({...row,tokens:grams(row.phrase)}));
const df=new Map();
for(const e of examples)for(const t of e.tokens)df.set(t,(df.get(t)||0)+1);
const weight=t=>Math.log(1+examples.length/(1+(df.get(t)||0)))**2;
const mass=set=>Array.from(set).reduce((s,t)=>s+weight(t),0);
for(const e of examples)e.norm=Math.sqrt(mass(e.tokens));
function predict(raw){
 const q=clean(raw).replace(/^hey+ /,'').replace(/^hows it going$/,'how is it going').replace(/^(?:please |can you |could you )/,'').replace(/ please$/,'');
 if(!q)return '';
 const tokens=grams(q),norm=Math.sqrt(mass(tokens));
 let best='',score=0,second=0;
 for(const e of examples){
   if(q===e.phrase)return e.intent;
   let dot=0;
   for(const t of e.tokens)if(tokens.has(t))dot+=weight(t);
   const sim=dot/(norm*e.norm);
   if(sim>score){if(best!==e.intent)second=score;best=e.intent;score=sim}
   else if(e.intent!==best)second=Math.max(second,sim);
 }
 return score>.74&&score-second>.055?best:'';
}
function floorIn(q){
 const patterns=[/\bground\b|\bf0\b|भूतल|ग्राउंड/,/\b(first|1st|f1|floor 1|floor one)\b|पहली|फर्स्ट/,/\b(second|2nd|f2|floor 2|floor two)\b|दूसरी|सेकंड/,/\b(third|3rd|f3|floor 3|floor three)\b|तीसरी|थर्ड/];
 return patterns.findIndex(re=>re.test(clean(q)));
}
function label(p,l){return Nav.label(p,l)}
function details(p,l){
 const place=label(p,l),fl=Nav.floor(p.floor,l);
 let en=place+(p.category==='Cabin'?'’s cabin':'')+' is on the '+fl.toLowerCase()+'.',hi=place+' '+fl+' पर है।',mix=place+' '+fl.toLowerCase()+' par hai.';
 function extra(a,b,c){en+=' '+a;hi+=' '+b;mix+=' '+c}
 if(p.category==='Facility')extra('Look beside Stair A.','सीढ़ी ए के पास देखें।','Stair A ke paas dekho.');
 if(p.category==='Lift')extra('It’s next to Stair B.','यह सीढ़ी बी के पास है।','Stair B ke paas dekho.');
 if(p.id==='hpc')extra('It’s opposite Stair B.','यह सीढ़ी बी के सामने है।','Stair B ke opposite hai.');
 if(p.id==='code')extra('It connects to the faculty wing, beside HPC Lab.','यह एच पी सी लैब के पास है और शिक्षक कक्षों से जुड़ी है।','HPC Lab ke paas hai aur faculty wing se connected hai.');
 if(p.category==='Cabin'){
   if(p.side==='C')extra('Look for the cabin wing by M001 and M007.','एम 001 और एम 007 के पास केबिन देखें।','M001 aur M007 ke paas cabin wing mein dekho.');
   else if(p.floor===3)extra('Use the wing connected to CODE Lab.','कोड लैब के पास शिक्षक कक्षों में देखें।','CODE Lab se connected wing mein dekho.');
   else extra('Check the cabin nameplate in the marked group.','केबिन की नामपट्टी देखें।','Marked group mein nameplate dekho.');
 }
 return l==='hi'?hi:l==='mix'?mix:en;
}
function interpret(text,r,state){
 const {from,to,focus,view,lang:l,steps,path}=state;
 const q=clean(text),named=r.choices.length===1&&!r.uncertain?r.choices[0]:null;
 const prev=P[focus]||P[to]||P[from];
 const f=floorIn(q),floor=f<0?(P[from]?.floor??view):f;
 const L=(en,hi,mix)=>l==='hi'?hi:l==='mix'?mix:en;
 const F=n=>Nav.floor(n,l),name=p=>label(p,l);
 const answer=(msg,point,extra={})=>({msg,point:point?.id,...extra});
 const ask=()=>answer(L('Which place do you mean? You can give me the room number or a name.','कौन सी जगह? कमरे का नंबर या नाम बताइए।','Kaunsi jagah? Room number ya naam batao.'));
 const intent=predict(q);
 if(f>=0&&prev&&!named&&/^(is it|is that|was that|was it|kya wo|क्या वो)/.test(q)){
   const yes=prev.floor===f;
   return answer((yes?L('Yes. ','हाँ। ','Haan. '):L('No. ','नहीं। ','Nahi. '))+details(prev,l),prev);
 }
 if(prev&&/^(?:how .*|take me |directions |navigate |guide me |go )?(?:there|to it|to that room) from /.test(q)&&named)return {action:'route',start:named.id,end:prev.id};
 if(prev&&named&&/^(?:from |starting at ).*(?:to there|to it|to that room)$/.test(q))return {action:'route',start:named.id,end:prev.id};
 const missing=()=>answer(L('Tell me the room you’re near and where you want to go.','आप कहाँ हैं और कहाँ जाना है?','Abhi kis room ke paas ho aur kahan jaana hai?'));
 if(r.source||r.onlyStart||r.error)return null;
 if(/(?:is|are|kya|abhi|क्या).*(?:open|closed|working|available|free now|in service|khula|chalu|खुला|चालू|मौजूद)|(?:office hours|opening hours|timings|when does)/.test(q))
  return answer(L('I don’t have live opening hours, occupancy or lift status. I can still help you find the location.','मेरे पास अभी खुलने या लिफ्ट की स्थिति की जानकारी नहीं है। मैं रास्ता बता सकता हूँ।','Mere paas live timings ya lift status nahi hai. Location find karne mein help kar sakta hoon.'));
 if(/^(?:from there|from that room|wahan se|वहाँ से) /.test(q)&&prev&&named)return {action:'route',start:prev.id,end:named.id};
 const facility=/\b(loos?|toilets?|rest ?rooms?|wash ?rooms?|bathrooms?|wc|urinal)\b|शौचालय|टॉयलेट|वॉशरूम/.test(q);
 const aboutPlace=/\b(which floor|what floor|where is|which level|on which floor|tell me about|where can i find|kis floor|kahan hai|kidhar hai)\b|किस (मंजिल|फ्लोर)|कहाँ है/.test(q);
 if(!facility&&(!named||prev?.category==='Facility')&&/^(?:(?:no |actually |i meant |i mean |what about |the |no the |and |sorry )+)?(?:men|man|mens|gents|boys|male|ladies|women|womens|girls|female|लड़कों|पुरुष|महिला)(?: one| please| का)?$/.test(q)){
    const id=/\b(women|womens|girls|ladies|female)\b|महिला/.test(q)?'wcw':'wcm';
    return {action:'route',end:id+(prev?.category==='Facility'?prev.floor:floor),correct:true,relative:true};
 }
 if(prev&&f>=0&&!named&&/^(?:what about |on |and |no |i meant |the |actually |show |how about |i am on |im on |the one on )*(?:the )?(?:first|second|third|ground|f[0-3]|[123](?:st|nd|rd)|पहली|दूसरी|तीसरी|भूतल)(?: floor| मंजिल| मंज़िल)?$/.test(q)){
   if(['Facility','Lift','Stairs'].includes(prev.category))return {action:'route',end:prev.id.slice(0,-1)+f,correct:true};
 }
 if(/(?:nearest|closest|nearby|सबसे पास|nazdeek)/.test(q)&&/(?:labs?\b|laborator|classroom|lecture hall|लैब|कक्षा)/.test(q)&&!named){
   if(!from)return missing();
   const labs=/labs?\b|laborator|लैब/.test(q);
   const reachable=all.filter(p=>p.id!==from&&(f<0||p.floor===f)&&(labs?p.category.startsWith('Lab'):p.category==='Classroom'))
    .map(p=>({p,r:Nav.route(from,p.id,state.avoidStairs,state.avoidLifts)})).filter(x=>x.r).sort((a,b)=>a.r.cost-b.r.cost);
   const place=reachable[0]?.p;
   if(!place)return answer(L('No matching room is reachable with both filters.','चुने विकल्पों से कमरा नहीं मिला।','Current filters mein koi room nahi mila.'));
   return answer(L('The nearest mapped option is ','सबसे पास है ','Nearest option hai ')+name(place)+' · '+F(place.floor)+'. '+L('Want directions?','रास्ता चाहिए?','Route dikhaun?'),place);
 }
 if(/^(?:what|which|list|show|tell|how many|all|kaun|kitne|कितने|कौन|सभी)|\b(?:labs|classrooms|teachers|cabins|facilities)\b/.test(q)&&!named&&!facility){
   let rows=all.filter(p=>f<0||p.floor===f);
   if(/\blabs?\b|laborator|लैब/.test(q))rows=rows.filter(p=>p.category.startsWith('Lab'));
   else if(/classroom|lecture hall|rooms|कक्षा/.test(q))rows=rows.filter(p=>p.category==='Classroom');
   else if(/teacher|faculty|cabin|professor|शिक्षक|केबिन/.test(q))rows=rows.filter(p=>p.category==='Cabin');
   else if(/how many floors|kitne floor|कितनी मंजिल/.test(q))return answer(L('The map covers four floors, from ground to third. Which one do you need?','नक्शे में भूतल से तीसरी मंज़िल तक चार तल हैं। कौन सा देखना है?','Ground se third floor tak four floors hain. Kaunsa dekhna hai?'));
   else if(f<0||!/(?:what|show|list|which|कौन)/.test(q))rows=null;
   if(rows?.length){
     const excerpt=rows.slice(0,8).map(name).join(', '),where=f<0?'AI Building':F(f);
     return answer(where+' · '+excerpt+(rows.length>8?L(' and '+(rows.length-8)+' more.',' और '+(rows.length-8)+' जगहें।',' aur '+(rows.length-8)+' more.') :'.')+' '+L('Which one should I show you?','कौन सा दिखाऊँ?','Kaunsa dikhaun?'),null,{options:rows,floor:f});
   }
 }
 if(named&&aboutPlace&&(!from||/which floor|what floor|kis floor|किस फ्लोर|किस मंजिल|tell me about/.test(q))){
    if(!from&&!/which floor|what floor|kis floor|किस फ्लोर|किस मंजिल|tell me about/.test(q))return null;
    return answer(details(named,l),named);
 }
 if(/\b(nearby|next to|near me|close to|near it|near there|near that|around me|close by|near the|near m\d+|near hpc|near code)\b|के आसपास/.test(q)&&!facility&&!/^(?:i am|im|standing|take me|go to)/.test(q)||intent==='nearby'){
    const p=named||(/near me|around me/.test(q)?P[from]:prev);
    if(!p)return ask();
    const near=all.filter(z=>z.floor===p.floor&&z.id!==p.id&&z.x!==p.x&&z.category!=='Cabin')
      .sort((a,b)=>Nav.route(p.id,a.id)?.cost-Nav.route(p.id,b.id)?.cost).slice(0,3);
    const list=near.map(name).join(', ');
    return answer(L('Near '+name(p)+' you’ll find '+list+'.',''+name(p)+' के पास हैं '+list+'।',name(p)+' ke paas '+list+' hain.'),p,{options:near});
 }
 if(/(?:use|take|via|prefer) (?:the )?(?:stairs?|lift|elevator)(?: instead)?$/.test(q)&&!Nav.numbers(q).length&&/^(?:can (?:we|i) |please |lets |)(use|take|via|prefer)/.test(q))return {action:'prefer',lift:!/stair/.test(q)};
 if(/^(?:allow both|remove filters|clear filters|any route|both are fine)$/.test(q))return {action:'prefer',lift:null};
 if(r.avoid||r.noLifts||named||r.choices.length||Nav.numbers(q).length)return null;
 if(intent==='floor'||intent==='destination'||/^(?:what about it|tell me more|and where is that|what floor is that on)$/.test(q))return prev?answer(details(prev,l),prev):ask();
 if(intent==='there')return prev&&prev.id!==from?{action:'route',end:prev.id,correct:true}:ask();
 if(intent==='start')return from?answer(L('Your selected start is '+name(P[from])+' on the '+F(P[from].floor).toLowerCase()+'. I can’t track your movement.', 'आपने शुरुआत '+name(P[from])+' से चुनी है। मैं आपकी चाल ट्रैक नहीं करता।','Start '+name(P[from])+' hai. Live tracking nahi hai.'),P[from]):missing();
 if(intent==='other'){
   if(!path)return missing();
   if(!path.edges.some(e=>e.kind!=='walk'))return answer(L('This route uses the same corridor. I don’t have a second mapped path here.','इस तल पर एक ही गलियारा दर्ज है।','Is floor par ek hi corridor mapped hai.'));
   const useLift=path.edges.some(e=>e.kind==='stairs');
   return answer(useLift?L('We can take the lift. Say “use the lift” to switch.','लिफ्ट का विकल्प है। लिफ्ट चुनें।','Lift bhi hai. Switch karne ke liye bolo, use the lift.'):L('We can use stairs. Say “use stairs” to switch.','सीढ़ियों का विकल्प है। सीढ़ियाँ चुनें।','Stairs bhi hain. Switch karne ke liye bolo, use stairs.'));
 }
 if(intent==='same'){
   if(!from||!prev||prev.id===from)return missing();
   const same=prev.floor===P[from].floor;
   return answer((same?L('Yes. ','हाँ। ','Haan. '):L('No. ','नहीं। ','Nahi. '))+details(prev,l),prev);
 }
 if(intent==='reverse')return from&&to?{action:'route',start:to,end:from}:missing();
 if(intent==='steps')return steps.length?answer(L('There are '+steps.length+' steps. Say “repeat step two” to hear one again.','कुल '+steps.length+' चरण हैं।','Total '+steps.length+' steps hain.')):missing();
 if(intent==='why')return path?answer(L('I used the shortest mapped path with your current filters. I can switch between the lift and stairs.','मैंने आपके चुने विकल्पों से नक्शे का सबसे छोटा रास्ता चुना है।','Tumhare filters ke hisaab se shortest mapped route choose kiya hai.')):missing();
 if(intent==='time')return answer(L('I don’t have measured distances or walking times.'+(steps.length?' Your current route has '+steps.length+' steps.':''),'मेरे पास दूरी या समय का पक्का माप नहीं है।','Exact distance ya walking time ka data nahi hai.'));
 const social={
 good:['Glad to hear it. Are you headed to class or exploring the building?','अच्छा लगा! कक्षा जा रहे हैं या भवन देख रहे हैं?','Good to hear! Class ja rahe ho ya building explore kar rahe ho?'],
 bad:['That sounds frustrating. Let’s take it one step at a time. Is there a room number or sign near you?','आइए एक बार में एक कदम चलें। पास में कौन सा संकेत है?','Chalo step by step chalte hain. Paas mein koi room number ya sign hai?'],
 campus:['I cover the AI / New Building at MITS Gwalior. There are four mapped floors, two staircases and lifts. Would you like to explore the labs or find a teacher?','मैं एम आई टी एस ग्वालियर के एआई भवन के चार तल दिखा सकता हूँ। लैब या शिक्षक खोजें?','Main MITS Gwalior ki AI Building ke four floors cover karta hoon. Lab ya teacher find karna hai?'],
 boo:['Want a campus joke or a quick tour of the labs?','चुटकुला सुनें या लैब की सूची देखें?','Joke sunoge ya labs ka quick tour chahiye?'],
 hello:['Hi! I’m CampusCue. What are you looking for today?','नमस्ते! मैं कैंपस क्यू हूँ। आप क्या ढूँढ रहे हैं?','Hey! Main CampusCue hoon. Aaj kya dhundh rahe ho?'],
 well:['Doing well, thanks! How’s your day on campus going?','मैं ठीक हूँ! आपका दिन कैसा जा रहा है?','Main badhiya hoon! Campus mein aaj ka din kaisa ja raha hai?'],
 about:['I’m CampusCue, your guide to the AI Building at MITS. Ask me about a lab, teacher, room or facility.','मैं कैंपस क्यू हूँ। एआई भवन में लैब, शिक्षक या कमरा खोजने में मदद करता हूँ।','Main CampusCue hoon. AI Building mein room, teacher ya lab find karne mein help karunga.'],
 help:['Tell me a room you can see, and I’ll help you get oriented. You can also ask “Which labs are on the third floor?”','अपने पास का कमरा बताएं। आप किसी भी तल की लैब भी पूछ सकते हैं।','Koi nearby room batao. Ya poochho, third floor par kaun si labs hain?'],
 thanks:['You’re welcome! Need help finding anything else?','खुशी हुई! और कुछ ढूँढना है?','Welcome! Aur kuch find karna hai?'],
 bye:['See you around campus!','फिर मिलेंगे!','Bye! Campus mein phir milenge.'],
 decline:['Okay. I’ll keep your current map here.','ठीक है। नक्शा यहीं रहेगा।','Okay, map yahin rahega.'],
 joke:['Why did the student bring a ladder to college? To get into higher education.','कंप्यूटर को ठंड क्यों लगी? उसकी विंडोज़ खुली थीं।','Computer ko thand kyun lagi? Uski Windows open thi.']
 };
 if(social[intent])return answer(L(...social[intent]));
 return null;
}
return {predict,interpret,details,floorIn};
})();
