const assert=require('node:assert/strict');
require('../web/campus');require('../web/engine');
const {places,paths,nodes}=CAMPUS;
const ids=Object.keys(nodes);
let runs=0,blocked=0;
for(const lifts of [false,true])for (const avoid of [false,true]){
  // Independent all-pairs Floyd-Warshall oracle, including unreachable destinations.
  const costs=Object.fromEntries(ids.map(a=>[a,Object.fromEntries(ids.map(b=>[b,a===b?0:Infinity]))]));
  for(const e of paths)if(e.open&&!(lifts&&e.kind==='lift')&&!(avoid&&e.kind==='stairs'))costs[e.a][e.b]=costs[e.b][e.a]=e.cost;
  for(const k of ids)for(const i of ids)for(const j of ids)costs[i][j]=Math.min(costs[i][j],costs[i][k]+costs[k][j]);
  for(const a in places)for(const b in places){
    const r=Nav.route(a,b,avoid,lifts);runs++;
    assert.equal(r?.cost??Infinity,costs[a][b],a+' to '+b);
    if(!r){blocked++;continue}
    assert.ok(r.edges.every(e=>e.open&&(!lifts||e.kind!=='lift')&&(!avoid||e.kind!=='stairs')));
    assert.equal(r.ids[0],a);assert.equal(r.ids.at(-1),b);
    for(const lang of ['en','hi','mix']){
      const steps=Nav.guide(r,lang);assert.ok(steps.length);
      assert.equal(steps.at(-1).floor,places[b].floor);
      for(const s of steps)assert.ok(s.text&&!s.text.includes('undefined')&&nodes[s.focus]);
    }
  }
}
console.log(runs,'route checks passed.',blocked,'unreachable under filters or closures.');
const closure=paths.map(e=>({...e,open:e.kind==='walk'&&e.open}));
assert.equal(Nav.route('entry','m104',false,closure),null);
assert.equal(Nav.route('entry','unknown'),null);
const examples={
 'Take me to M104':'m104','CIoT lab':'m007','एम एक सौ चार कहाँ है':'m104',
 'M zero zero seven':'m007','M-1-0-4':'m104','M one oh two':'m102',
 'एम ३०१':'m301','M104 se M302 tak':'m302','M101 से M204 तक':'m204',
 'Where is the CST office?':'cst','एम वन ओ फोर':'m104','मैं एम दो सौ तीन जाना चाहता हूँ':'m203',
 'How to reach M201 without stairs':'m201','मुझे एम तीन सौ दो का रास्ता बताओ।':'m302'
};
for(const [text,want] of Object.entries(examples)){
  const r=Nav.parse(text,'entry');
  assert.deepEqual(r.choices.map(c=>c.id),[want],text);assert.ok(!r.uncertain,text);
}
assert.equal(Nav.parse('from M201 to M302','entry').source,'m201');
assert.equal(Nav.parse('M104 se M302 tak','entry').source,'m104');
assert.equal(Nav.parse('room 4','entry').uncertain,true);
assert.equal(Nav.parse('lab','entry').uncertain,true);
assert.equal(Nav.parse('N302','entry').uncertain,true);
assert.equal(Nav.parse('M999','entry').choices.length,0);
assert.equal(Nav.parse('एम १०१ बिना सीढ़ी के','entry').avoid,true);
for(const [text,cmd] of Object.entries({'आगे':'next','next':'next','stop':'stop','पीछे':'back','phir se bolo':'repeat','repeat':'repeat','रुको':'stop','band karo':'stop'}))
 assert.equal(Nav.parse(text,'entry').cmd,cmd,text);
console.log('Closures, missing rooms, multilingual room names, controls and ambiguity checks passed.');
for (const q of ['सीढ़ियों से बचकर M201','M201 lift se','M201 बिना सीढ़ियों के','M201 via lift','M201 सीढ़ियों के बिना']){
 const r=Nav.parse(q,'entry');
 assert.equal(r.choices[0]?.id,'m201',q);assert.ok(r.avoid,q);
}
const noisy=Nav.parse('मुझे एन तीन सो डो का रास्ता बताओ।','entry');
assert.equal(noisy.choices[0].id,'m302');assert.ok(noisy.uncertain);

const journeys=[
  ['I am standing in front of M104 and I need to get to the HPC Lab','m104','hpc'],
  ['I am infront of room M101 and I want to go to M204','m101','m204'],
  ['Take me to CODE Lab from M204','m204','code'],
  ['I am outside M101. Take me to M202 without stairs.','m101','m202'],
  ['I am in front of M001. Where is M002?','m001','m002'],
  ['M101 ke saamne hoon mujhe HPC lab jaana hai','m101','hpc'],
  ['M104 se code lab jana hai lift se','m104','code'],
  ['mujhe hpc lab le chalo main room m104 ke paas hu','m104','hpc'],
  ['मुझे एच पी सी लैब जाना है मैं एम एक सौ एक के पास हूँ','m101','hpc'],
  ['मैं एम एक सौ एक के सामने हूँ मुझे एच पी सी लैब जाना है','m101','hpc'],
  ['मैं एक सो एक के सामनी हूँ, मुझे कोड लैब जाना है','m101','code'],
  ['M one zero one to M two zero four','m101','m204'],
  ['I am standing at the main entrance and I want to go to the VC office','entry','vc'],
  ['from first floor lift to the third floor female washroom','lift1','wcw3'],
  ['HPC lab to the office wing','hpc','wing'],
  ['CODE Lab to Dr. Namita Arya','code','namita'],
  ['from Mausam Chouksey to M104','mausam','m104'],
  ['from M104 to the lift','m104','lift1'],
  ['M301 to female washroom','m301','wcw3'],
  ['from VC office to Pro VC office','vc','pvc']
];
for(const [query,source,target] of journeys){
 const r=Nav.parse(query,'m102');
 assert.equal(r.source,source,query);
 assert.deepEqual(r.choices.map(c=>c.id),[target],query);
 assert.ok(!r.uncertain,query);
}
for(const [query,cmd,n] of [['repeat step two','step',2],['तीसरा चरण दोहराओ','step',3],['repeat step 1','step',1],['repeat all steps','all'],['sare steps phir se bolo','all'],['stop speaking','stop']]){
 const r=Nav.parse(query,'entry');assert.equal(r.cmd,cmd,query);assert.equal(r.step,n);
}
assert.ok(Nav.parse('I am standing outside M201','m301').onlyStart);
assert.equal(Nav.parse('Take me to CODE Lab from here','m201').source,null);
assert.equal(Nav.parse('I am near M999 and want to go to M204','entry').error,'start');
assert.equal(Nav.parse('from N104 to M105','entry').error,'start');
assert.equal(Nav.parse('M101 से M104 तक बिना लिफ्ट के','m102').noLifts,true);
assert.equal(Nav.parse('M104 to M204 without using the elevator','m102').noLifts,true);
assert.ok(Nav.parse('M101 to M104 avoid stairs and lifts','entry').noLifts);
assert.equal(Nav.route('m104','hpc',true,true),null);
assert.ok(Nav.route('code','hpc',true,true));
assert.equal(Nav.route('m104','hpc',true).edges.filter(e=>e.kind==='lift').length,2);
assert.ok(Nav.route('m104','hpc',false,true).edges.some(e=>e.kind==='stairs'));
assert.ok(Nav.guide(Nav.route('code','namita'),'en')[0].text.includes('passage'));
assert.ok(Nav.guide(Nav.route('wing','code'),'en')[0].text.includes('passage'));
assert.equal(places.hpc.x,places.sb3.x);
assert.equal(places.hpc.side,'S');
assert.ok(places.code.left>=places.hpc.right);
console.log(journeys.length,'two-place queries, cabin links, playback commands and lift checks passed.');
