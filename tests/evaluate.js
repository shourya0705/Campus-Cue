// A small classroom exercise. These invented text phrases do not measure microphone quality.
const fs=require('node:fs');
const path=require('node:path');
require('../web/campus.js');
require('../web/engine.js');
const lines=fs.readFileSync(path.join(__dirname,'intent_examples.csv'),'utf8').trim().split(/\r?\n/).slice(1);
const counts={};
let hits=0;
for(const line of lines) {
  const comma=line.indexOf(',');
  const intent=line.slice(0,comma),text=line.slice(comma+1);
  const pred=Nav.classify(text).intent;
  counts[intent]??={};
  counts[intent][pred]=(counts[intent][pred]||0)+1;
  if(intent===pred)hits++;
  else console.log('Mismatch:',text,'expected',intent,'predicted',pred);
}
console.table(counts);
console.log(hits+' / '+lines.length+' correct on invented text examples only. Test independently with students.');
