/* Pure functions shared by browser and Node tests. */
globalThis.Nav=(()=>{
'use strict';
const {nodes,places,model,paths}=CAMPUS, all=Object.values(places);
const floor=(f,l='en')=>(l==='hi'?['भूतल','पहली मंज़िल','दूसरी मंज़िल','तीसरी मंज़िल']:['Ground floor','First floor','Second floor','Third floor'])[f];
const label=(p,l)=>l==='hi'?p.hindi:p.name;
function clean(t){
 return String(t).toLowerCase().replace(/[०-९]/g,z=>String('०१२३४५६७८९'.indexOf(z)))
 .replace(/['’]s(?=\s+(?:cabin|office|chamber|desk|lab)\b)/g,'').replace(/['’]/g,'').replace(/[।॥]/g,' ').replace(/[^a-z0-9\u0900-\u097f]+/g,' ').trim().replace(/\s+/g,' ');
}
function classify(text){
 const words=clean(text).split(' ').filter(w=>!['please','can','you','me'].includes(w)&&Object.hasOwn(model.route,w));
 if(!words.length)return {intent:'unknown',score:0};
 const scores=Object.entries(model).map(([intent,w])=>[intent,words.reduce((s,x)=>s+w[x],0)]).sort((a,b)=>b[1]-a[1]);
 const score=1/scores.reduce((s,x)=>s+Math.exp(x[1]-scores[0][1]),0);
 return {intent:scores[0][0],score};
}
const digit={};
['zero oh o ओ shunya sunya शून्य जीरो ज़ीरो जीरो','one ek एक वन','two do दो टू','three teen tin तीन थ्री','four char chaar चार फोर','five panch paanch पांच पाँच फाइव','six chhe छह सिक्स','seven saat सात सेवन','eight aath आठ एट','nine nau नौ नाइन'].forEach((col,i)=>col.split(' ').forEach(x=>digit[x]=String(i)));
function numbers(text){
 let q=clean(text).replace(/(एम|ऐम|एं|एम्|ऍम|ऐन|एन|कमरा|रूम)(?=[0-9])/g,'$1 ').replace(/([a-z])(\d)/g,'$1 $2').replace(/(\d)([a-z])/g,'$1 $2');
 q=q.replace(/(ground|first|second|third|1 st|2 nd|3 rd|[0-3]) floor|floor (?:[0-3]|one|two|three|zero)|f [0-3]/g,' ');
 const arr=q.split(/\s+/),nums=[];
 for(let i=0;i<arr.length;i++){
   let t=arr[i], prev=arr[i-1]||'', raw=/^\d+$/.test(t)?t:digit[t];
   if(raw==null|| (t==='do' && !['m','em','room','एम'].includes(prev) && !['sau','so','zero','hundred','oh'].includes(arr[i+1])))continue;
   if(['hundred','sau','सौ','सो'].includes(arr[i+1])){
     i++; if(arr[i+1]==='and')i++;
     const last=digit[arr[i+1]]??(/^\d{1,2}$/.test(arr[i+1])?arr[i+1]:'');
     if(last)i++;
     raw+=last.padStart(2,'0');
   } else {
     while(i+1<arr.length&&(Object.hasOwn(digit,arr[i+1])||/^\d+$/.test(arr[i+1]))){
       const x=arr[++i];raw+=(digit[x]??x);
     }
   }
   if(raw.length===1&&q.split(/\s+/).length>1&&!['m','em','एम','room','number','कमरा','रूम','कक्ष','lab','to','से','se'].includes(prev)&& !/^\d+$/.test(t))continue;
   nums.push({raw,uncertain:/^[a-z]$/.test(prev)&&prev!=='m'||['एन','ऐन'].includes(prev)});
 }
 return nums;
}
const has=(q,k)=>(' '+q+' ').includes(' '+clean(k)+' ');
function match(text,current=0){
 let q=clean(text).replace(/\b(men|women|lady|gent|boy|girl) s\b/g,'$1s')
 .replace(/\b(mens?|womens?|boys?|girls?|gents?|ladies|male|female) (?:public )?(?:loos?|rest rooms?|restrooms?|toilets?|bathrooms?|wash rooms?|washrooms?|wc|lu|loo room)\b/g,'$1 washroom')
 .replace(/\b(dr|doctor|professor|prof)\b/g,' ').replace(/\s+/g,' ').trim(),requested=null;
 const ord=[['ground floor','ground','f0','floor zero','भूतल','ग्राउंड फ्लोर'],['first floor','1st floor','f1','floor one','पहली मंजिल','पहली मंज़िल','फर्स्ट फ्लोर'],['second floor','2nd floor','f2','floor two','दूसरी मंजिल','दूसरी मंज़िल','सेकंड फ्लोर'],['third floor','3rd floor','f3','floor three','तीसरी मंजिल','तीसरी मंज़िल','थर्ड फ्लोर']];
 ord.forEach((a,i)=>{if(a.some(x=>has(q,x)||has(q,'floor '+i)))requested=i});
 // Some Hindi audio loses the room prefix or changes consonants. Suggest only,
 // and keep the original transcript visible for explicit confirmation.
 const noisy=/तीम (सौ|सो)|(सौ|सो) डो/.test(q);
 const nums=numbers(noisy?q.replace(/तीम (सौ|सो)/g,'तीन $1').replace(/(सौ|सो) डो/g,'$1 दो'):q);
 if(nums.length>0){
    const found=nums.flatMap(({raw})=> all.filter(p=> /^m\d{3}$/.test(p.id)&&(raw.length===3?p.id==='m'+raw:raw.length<3&&p.id.endsWith(raw))));
    const choices=Array.from(new Set(found)).filter(p=>requested===null||p.floor===requested);
    return {choices,uncertain:noisy||nums.length!==1||nums.some(n=>n.uncertain||n.raw.length!==3)||choices.length!==1};
 }
 if(!q)return {choices:[],uncertain:true};
 let hits=all.map(p=>[p,Math.max(0,...[p.name,p.hindi,...p.aliases].filter(x=>has(q,x)).map(x=>clean(x).length))]);
 const best=Math.max(0,...hits.map(x=>x[1]));
 let choices=best?hits.filter(x=>x[1]===best).map(x=>x[0]):[];
 if(!best){
    if(/(?:^| )(?:faculty|cabins?|teachers?|शिक्षक|केबिन)(?= |$)/.test(q))choices=all.filter(p=>p.category==='Cabin');
    else if(/wash ?rooms?|rest ?rooms?|bath ?rooms?|toilet|\bloos?\b|\bwc\b|शौचालय|वॉशरूम|वाशरूम|टॉयलेट|लू कहाँ/.test(q))choices=all.filter(p=>p.category==='Facility');
    else if(/laborator|labs?\b|लैब/.test(q)) choices=all.filter(p=>p.category.startsWith('Lab'));
    else if(/stairs?|सीढ़ी|सीढी/.test(q)&&!avoid(q))choices=all.filter(p=>p.category==='Stairs');
    else if(/classroom|lecture hall|कक्षा/.test(q))choices=all.filter(p=>p.category==='Classroom');
 }
 if(requested!==null)choices=choices.filter(p=>p.floor===requested);
 else if(choices.length>1&&choices.every(p=>['Facility','Stairs','Lift'].includes(p.category)))choices=choices.filter(p=>p.floor===current);
 return {choices,uncertain:choices.length!==1};
}
function avoid(q){return /no stairs|stair free|avoid (the )?stairs|without (using )?(the )?(stairs|staircase)|step free|lift only|stairs (avoid|nahi)|bina (stairs|seedhi|seedhiyon|sidhi|sidhiyon)|बिना सी|सीढ़ि?य?ों? के बिना|सीढ़ी नहीं|सीढ़ियों से बच|सीढियों से बच|सीढ़ियों का उपयोग न|सीढ़ियों के बिना|सीढियों के बिना|लिफ्ट से|lift se|via (the )?lift|use (the )?lift|via elevator|use (the )?elevator|without stairs|avoid staircase/.test(clean(q))}
function avoidLifts(text){
 return /(?:^| )(?:avoid|no|without(?: using)?|skip|bina) (?:the )?(?:lifts?|elevators?|लिफ्ट)|(?:lifts?|elevators?) (?:avoid|nahi|mat|free|band|out of service)|stairs? only|via (?:the )?stairs|use (?:the )?stairs|stairs se|सीढ़ियों से जाना|लिफ्ट (?:बंद|नहीं|मत|के बिना|से बच)|बिना लिफ्ट/.test(clean(text));
}
function parse(text,from,view=0){
 const q=clean(text).replace(/infront/g,'in front')
   .replace(/\b(?:wash ?room|rest ?room|loo|toilet|bathroom)s? (?:for|used by) (?:the )?(men|boys|women|girls|ladies|gents|guys)\b/g,'$1 washroom')
   .replace(/\b(?:need to pee|need to take a leak|nature calls|washroom please)\b/g,'washroom')
   .replace(/\b(loo|toilet|wash ?room|bathroom|rest ?room) (?:near|closest to|close to|next to) ((?:room )?m ?\d{3})\b/g,'$1 from $2')
   .replace(/\b(men|women|ladies|gents|boys|girls) (?:ka|ki|ke) (?:loo|toilet|washroom|restroom)\b/g,'$1 washroom').replace(/लिफ़्ट/g,'लिफ्ट')
   .replace(/(?:^| )(?:avoid|without|no) (?:the )?(?:stairs? (?:and|or) lifts?|lifts? (?:and|or) stairs?)(?= |$)/g,' avoid stairs avoid lifts')
   .replace(/(?:^| )(?:dont|do not|don t) (?:use|take) (?:the )?/g,' avoid ')
   .replace(/ (?:from here|from my current location|from my location)$/,'')
   .replace(/\b(?:i m|im)\b/g,'i am').trim();
 const result={...classify(q),choices:[],source:null,cmd:null,avoid:avoid(q),noLifts:avoidLifts(q)};
 const current=places[from]?.floor??view;
 if(/^(?:all steps|all directions|read the steps|read all steps|replay route|repeat the route|सभी चरण सुनाओ|सारे स्टेप बताओ|पूरा रास्ता बताओ)$/.test(q))return {...result,cmd:'all'};
 const repeat=/(?:^| )(?:repeat|replay|reread|read again|phir se|fir se|dobara|दोबारा|फिर से|दोहराओ|दोहराएं|दोहराएँ|पुनः)(?= |$)/.test(q);
 const stepNum=q.match(/(?:step|instruction|kadam|स्टेप|चरण|कदम) (?:number )?([^ ]+)/);
 const ordinal=['first|pehla|पहला','second|dusra|doosra|दूसरा','third|teesra|तीसरा','fourth|chautha|चौथा','fifth|panchwa|पाँचवाँ','sixth|छठा'].findIndex(w=>new RegExp('(?:^| )('+w+') (step|instruction|कदम|चरण|स्टेप)').test(q));
 if((repeat||/^(?:read |play |speak |step |स्टेप )/.test(q))&&(stepNum||ordinal>=0)){
   const n=ordinal>=0?ordinal+1:Number(digit[stepNum[1]]??stepNum[1]);
   if(Number.isInteger(n))return {...result,cmd:'step',step:n};
 }
 if((repeat||/^(?:read|play|speak|सभी|सारे|sare)/.test(q))&&/(?:^| )(?:all|whole|everything|full|सभी|सारे|पूरे|sare|saare|poora|pura)(?= |$)/.test(q))return {...result,cmd:'all'};
 if(/^(?:stop|pause|stop speaking|stop voice|quiet|रुको|बस|चुप|band karo|बस करो|रुक जाओ)$/.test(q))return {...result,cmd:'stop'};
 if(repeat&&!/\d/.test(q))return {...result,cmd:'repeat'};
 // Drop travel constraints before extracting the two places. Otherwise "lift se"
 // can be misread as "from the lift" and a preference can become a destination.
 let request=q.replace(/(?:^| )(?:(?:without(?: using)?|no|avoid|skip|via|use|bina) (?:the )?(?:stairs?|staircase|lifts?|elevators?|seedhi(?:yon)?)|(?:lift|stairs?) (?:se|only|avoid|nahi|mat|band|free)|step free|(?:लिफ्ट|सीढ़ियों|सीढियों|सीढ़ी) (?:के बिना|से बचकर|से बच|नहीं|मत|बंद)|बिना (?:सीढ़ियों|सीढियों|सीढ़ी|लिफ्ट)(?: के)?)(?= |$)/g,' ').replace(/\s+/g,' ').trim();
 if(/^(?:(?:ground|first|second|third) floor |f[0-3] )?(?:lift|लिफ्ट) (?:se|से) (?:hpc|code|m ?\d|एम|vc|main entrance|कोड|एच)/.test(q)){
   request=q;result.avoid=false;
 }
 const matchAt=(t,f)=>match(t.trim(),f);
 const meaningful=t=>numbers(t).length>0||matchAt(t,current).choices.length>0;
 let a='',b=request;
 // Sentences with the destination first, e.g. "Take me to M101 from the CODE lab".
 const reverse=request.match(/^(.+?) (?:le chalo|jana hai|jaana hai|ले चलो|जाना है) (?:abhi |अभी )?(?:main|mai|mein|मैं|मै) (.+)$/)||
   request.match(/^(.+?) (?:from|starting from|i am (?:currently )?(?:at|near|in front of)|im (?:at|near|in front of)) (.+)$/);
 if(reverse&&meaningful(reverse[1])&&meaningful(reverse[2])){
    a=reverse[2];b=reverse[1];
 }else{
   const src=request.replace(/^(?:.*? )?(?:from|starting at|standing at|in front of|outside of|outside|beside|im at|i am at|im near|i am near|standing near|currently at|start at|start is|start position is|my location is|मेरी जगह|शुरुआत) /,'');
   const sep=/(?:^| )(?:and i (?:want|need|would like) to (?:go to|reach|get to)|i (?:want|need|would like) to (?:go to|reach|get to)|(?:please )?(?:take|guide|direct|navigate) me to|go to|heading to|(?:my )?destination(?: is)?|where is|how (?:can|do) i get to|how to get to|how to reach|directions to|i need|navigate to|show me|towards?|to|se|से|ke (?:saamne|samne|paas|pas|bahar|aage)|के (?:सामने|पास|आगे|बाहर)|mujhe|mujko|mujhko|मुझे|अब|and|और|aur|तक जाना है)(?= |$)/g;
   for(const m of src.matchAll(sep)){
     const left=src.slice(0,m.index).trim(),right=src.slice(m.index+m[0].length).trim();
     if(left&&meaningful(left)&&meaningful(right)){
       a=left;b=right;break;
     }
   }
   const markedStart=/^(?:from|start at|starting|start is|start position|my location|i am at|i am in |i am by |im at|im near|i am near|at |standing|i am standing|im standing|currently|i am currently|im currently|मैं अभी)|(?:in front of|outside|standing near|ke (?:saamne|samne|paas|pas|bahar)|के (?:सामने|पास|बाहर)|पर हूँ|में हूँ|pe hu|par hu)(?: |$)/.test(request);
   if(!a&&markedStart&&/(?: take me to | go to | get to | want to | need to | destination is )/.test(request)){
     return {...result,error:'place'};
   }
   if(!a&&markedStart&&!/(?:take me|go to|want to|get to|need to|from here|from my|जाना है|jana hai|jaana hai|yahan se)/.test(request)){
     a=src;b='';
   }
   // Reject incomplete or invalid two-slot requests instead of using a stale origin.
   if(!a&&/^(?:from |starting at )/.test(request)&&!/^from (?:here|there|my location|current location) /.test(request)&&/ (?:to|towards) /.test(request)){
     return {...result,error:'start'};
   }
 }
 if(a){
   const origin=matchAt(a,current);
   if(origin.uncertain||origin.choices.length!==1)return {...result,error:'start',starts:origin.choices,pending:b};
   result.source=origin.choices[0].id;
   if(!b)return {...result,onlyStart:true};
 }
 const dest=matchAt(b,places[result.source]?.floor??current);
 if(!a&&numbers(b).length>1&&dest.choices.length>1)
   return {...result,error:'pair'};
 const found=dest.choices.length||numbers(b).length;
 const cmd=!found&&!a&&!result.avoid&&!result.noLifts&&['next','back','repeat','stop','help'].includes(result.intent)&&result.score>.23?result.intent:null;
 return {...result,...dest,cmd,intent:a?'route':result.intent};
}
// Nonnegative costs. Removing closed edges happens before shortest-path search.
function route(from,to,noStairs=false,noLifts=false,edges=paths){
 if(Array.isArray(noLifts)){edges=noLifts;noLifts=false}
 if(!Object.hasOwn(places,from)||!Object.hasOwn(places,to))return null;
 const graph=new Map(Object.keys(nodes).map(id=>[id,[]]));
 for(const e of edges)if(e.open&&!(noStairs&&e.kind==='stairs')&&!(noLifts&&e.kind==='lift')){
   graph.get(e.a).push([e.b,e]);graph.get(e.b).push([e.a,e]);
 }
 const todo=new Set(graph.keys()),dist={[from]:0},parent={};
 while(todo.size){
   let u=null;
   for(const v of todo)if(dist[v]!=null&&(u===null||dist[v]<dist[u]))u=v;
   if(u===null)break;
   if(u===to){
     const ids=[u],used=[];
     while(u!==from){const [prev,e]=parent[u];ids.unshift(prev);used.unshift(e);u=prev}
     return {ids,edges:used,cost:dist[to],from,to};
   }
   todo.delete(u);
   for(const [v,e] of graph.get(u)){
     const alt=dist[u]+e.cost;
     if(todo.has(v)&&alt<(dist[v]??Infinity)){dist[v]=alt;parent[v]=[u,e]}
   }
 }
 return null;
}
function guide(r,l){
 const spoken=p=>l==='en'&&p.category==='Lift'?'the lift':l==='en'&&p.id==='entry'?'the main entrance':label(p,l);
 const list=[],a=places[r.from],b=places[r.to],ids=r.ids,steps=r.edges;
 const say=(f,en,hi,mix,focus)=>list.push({floor:f,text:l==='hi'?hi:l==='mix'?mix:en,focus});
 const dest=spoken(b);
 if(a.id===b.id){say(b.floor,'You are already at '+dest+'.','आप पहले से '+dest+' पर हैं।','Aap '+dest+' par hain.',b.id);return list}
 let i=0;
 while(i<steps.length){
   const kind=steps[i].kind,first=nodes[ids[i]],f=first.floor;
   let j=i+1;
   while(j<steps.length&&steps[j].kind===kind)j++;
   const last=nodes[ids[j]],target=places[last.id],goal=spoken(target);
   if(kind!=='walk'){
     const fl=floor(last.floor,l),up=last.floor>f;
     say(f,'Take '+spoken(places[first.id])+(up?' up to the ':' down to the ')+fl.toLowerCase()+'.',label(places[first.id],l)+' से '+fl+' तक '+(up?'ऊपर':'नीचे')+' जाएँ।',(kind==='lift'?'Lift se ':label(places[first.id],l)+' se ')+fl.toLowerCase()+' par jao.',first.id);
   }else{
     if(first.id==='entry')say(f,'Walk into the lobby to the main corridor.','लॉबी में सीधे मुख्य गलियारे तक जाएँ।','Lobby mein seedha main corridor tak jao.',first.id);
     const dx=last.x-first.x,wing=dx<0?['the washrooms','शौचालय','washroom']:['the faculty wing','शिक्षक कक्षों','faculty wing'];
     if(places[first.id].side==='C'&&dx){
       say(f,'Leave the cabin wing and walk toward the washrooms. Continue to '+(target.id==='entry'?'the central lobby':goal)+'.','केबिन से शौचालय की तरफ़ चलें और '+(target.id==='entry'?'लॉबी':goal)+' तक जाएँ।','Cabin wing se washrooms ki taraf walk karo. '+(target.id==='entry'?'Lobby':goal)+' tak jao.',last.id);
     } else if(dx){       const left=(dx<0)===(first.y>150),turn=left?'left':'right',tr=left?'बाएँ':'दाएँ';
       const prep=first.id==='entry'?'Turn ':('Face the corridor from '+spoken(places[first.id])+'. Turn ');
       const direction=first.id==='entry'?'':label(places[first.id],l)+(l==='hi'?' से गलियारे की ओर देखकर ':' se corridor ki taraf face karo. Phir ');
       const mixStart=first.id==='entry'?'':(places[first.id].category==='Lift'?'Lift':label(places[first.id],l))+' se corridor ki taraf dekho. ';
       const endpoint=target.side==='C'?(l==='hi'?'शिक्षक कक्षों के प्रवेश':l==='mix'?'cabin wing':'the cabin wing beside M001'):goal;
       say(f,prep+turn+' toward '+wing[0]+'. Continue to '+(target.id==='entry'?'the central lobby':endpoint)+'.',direction+tr+' मुड़ें और '+wing[1]+' की दिशा में '+(target.id==='entry'?'लॉबी':endpoint)+' तक जाएँ।',mixStart+(turn==='left'?'Left':'Right')+' turn lo aur '+(target.id==='entry'?'lobby':target.category==='Lift'?'lift':endpoint)+' tak seedha chalo.',last.id);
     } else if(first.y===last.y){
       say(f,'Stay at the same cabin group. Look for '+goal+'.','इसी समूह में '+goal+' की नामपट्टी देखें।','Isi group mein '+goal+' ki nameplate dekho.',last.id);
     } else if([first.id,last.id].includes('code')&&steps.slice(i,j).some(edge=>edge.evidence.includes('passage'))){
       say(f,'Use the connecting passage to '+goal+'.','जुड़े हुए रास्ते से '+goal+' तक जाएँ।','Connecting passage se '+goal+' tak jao.',last.id);
     } else if(target.id!=='entry'){
       say(f,'Cross the corridor to '+goal+'.','सामने गलियारा पार करके '+goal+' तक जाएँ।','Corridor cross karke '+goal+' tak jao.',last.id);
     }
     if(target.id==='entry')say(f,'Follow the lobby to the inside of the entrance doors.','लॉबी से मुख्य प्रवेश के दरवाज़े तक जाएँ।','Lobby se main entrance ke doors tak jao.',last.id);
     if(j===steps.length&&target.id!=='entry'&&target.side!=='C'&&dx){
       const isLeft=(dx>0)===(target.side==='N');
       say(f,'Look for '+dest+' on your '+(isLeft?'left':'right')+'.',dest+' आपके '+(isLeft?'बाईं':'दाईं')+' ओर है।',dest+' aapki '+(isLeft?'left':'right')+' side par hai.',b.id);
     }
   }
   i=j;
 }
 if(steps.at(-1).kind!=='walk')say(b.floor,'Stop at '+dest+'.',dest+' पर रुकें।',dest+' par ruko.',b.id);
 if(b.category==='Cabin'&&!(a.side===b.side&&a.x===b.x&&a.floor===b.floor))
   say(b.floor,'At the cabin group, check the nameplate for '+dest+'.','शिक्षक कक्षों में '+dest+' की नामपट्टी देखें।','Cabin group mein '+dest+' ki nameplate dekho.',b.id);
 return list;
}
return {floor,label,clean,classify,match,parse,route,guide,all,avoid,numbers};
})();
