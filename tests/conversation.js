const assert=require('node:assert/strict');
require('../web/campus');
require('../web/engine');
require('../web/assistant');
global.window={};
require('../web/voice');
const base={from:'m104',to:'hpc',focus:'hpc',view:1,lang:'en',steps:[],path:Nav.route('m104','hpc')};
function ask(q,ctx={}){
 const state={...base,...ctx};
 return GuideBot.interpret(q,Nav.parse(q,state.from,state.view),state);
}
for(let f=0;f<4;f++){
 const start='m'+f+'01';
 for(const q of ["where's the men's loo?",'mens loo','gents restroom','gentlemen loo','toilet for boys','male washroom','men s loo','gents wash room','पुरुष शौचालय','mens bathroom','men ka toilet']){
  assert.deepEqual(Nav.parse(q,start).choices.map(p=>p.id),['wcm'+f],q);
 }
 for(const q of ["women's loo",'ladies restroom','female washroom','girls bathroom','toilet for women','महिला शौचालय']){
  assert.deepEqual(Nav.parse(q,start).choices.map(p=>p.id),['wcw'+f],q);
 }
 assert.equal(Nav.parse('loo',start).choices.length,2);
}
const teachers=Nav.all.filter(p=>p.category==='Cabin'&&p.floor===0);
assert.equal(teachers.length,8);
for(const teacher of teachers){
 const match=Nav.parse("Where's "+teacher.name+"’s cabin?",'entry');
 assert.deepEqual(match.choices.map(p=>p.id),[teacher.id],teacher.name);
 const details=Nav.guide(Nav.route('m104',teacher.id),'en');
 assert.match(details.at(-1).text,/nameplate/);
 assert.match(details.at(-2).text,/cabin wing/);
}
assert(!CAMPUS.places.aditya&&!CAMPUS.places.cabins0);
assert.match(ask('hello').msg,/CampusCue/);
assert.match(ask('how are you?').msg,/Doing well/);
assert.match(ask('Which floor is it on?').msg,/third floor/);
assert.match(ask('Where am I?').msg,/M104/);
assert.match(ask('What is near it?').msg,/HPC/);
assert.match(ask('Is it on the first floor?').msg,/No.*third floor/);
assert.equal(ask('take me there').end,'hpc');
assert.equal(ask('how do I get there from M002').start,'m002');
assert.match(ask('Which labs are on third floor?').msg,/CODE/);
assert.match(ask('Thanks!').msg,/welcome/);
assert.equal(ask('what about the women’s one?',{to:'wcm1',focus:'wcm1'}).end,'wcw1');
assert.equal(ask('take me back').end,'m104');
assert.equal(ask('Use the stairs instead').lift,false);
assert.equal(ask('Which floor is it on?',{lang:'mix'}).msg.includes('par hai'),true);
const steps=Nav.guide(Nav.route('m104','hpc'),'mix').map(s=>s.text).join(' ');
assert.match(steps,/Left turn lo/);
const roman=Voice.pronounce(steps,'mix');
assert.match(roman,/M one zero four/);
assert.match(Voice.mixedScript(roman,true),/लेफ्ट टर्न लो/);
assert.match(Voice.mixedScript(roman,true),/थर्ड फ्लोर/);
assert.match(Voice.mixedScript(roman,false),/Left turn लो/);
assert(!Voice.mixedScript(roman,true).includes('बाएँ'));
console.log('Conversation, follow-ups, restroom vocabulary, ground-floor cabins and mixed-language pronunciation passed.');
