"""Browser regression checks with simulated recognition and playback."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as engine:
 b=engine.chromium.launch(executable_path=os.environ.get('CHROMIUM_BINARY'))
 p=b.new_page(viewport={'width':1366,'height':900})
 p.set_default_timeout(3000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.add_init_script("""
 window.captured=[];window.delay=20;
 window.SpeechSynthesisUtterance=class {constructor(text){this.text=text}};
 Object.defineProperty(window,'speechSynthesis',{value:{getVoices(){return []},cancel(){},speak(o){captured.push(o.text);setTimeout(()=>o.onend?.(),delay)}}});
 window.SpeechRecognition=class {start(){setTimeout(()=>{this.onresult({results:[window.words.map(transcript=>({transcript}))]});this.onend()},20)}stop(){}};
 """)
 url=(Path(__file__).resolve().parents[1]/'CampusCue_MITS.html').as_uri()
 def query(t):
  p.fill('#query',t);p.press('#query','Enter')
 def check(a,b):
  assert (p.input_value('#from'),p.input_value('#to'))==(a,b),(p.input_value('#from'),p.input_value('#to'),p.inner_text('#voiceStatus'),p.inner_text('#results'))
 p.goto(url)
 assert p.is_checked('#auto')
 assert p.inner_text('#openHelp')=='About'
 p.click('#openHelp')
 assert p.inner_text('#dialogTitle')=='About CampusCue'
 p.click('#close')
 assert p.locator('#openQR').count()==0
 check('','')
 query('I am standing in front of M104 and I need to get to the HPC Lab')
 p.wait_for_timeout(500)
 check('m104','hpc')
 n=p.locator('.step').count()
 spoken=p.evaluate('captured')
 print('Playback',spoken,flush=True)
 assert len(spoken)==n and n>1
 p.set_viewport_size({'width':390,'height':840})
 p.evaluate('delay=800;captured=[]')
 p.click('#replay')
 p.locator('.step').nth(1).click()
 p.wait_for_timeout(950)
 assert len(p.evaluate('captured'))==2
 p.click('#replay')
 p.click('#quickStop')
 p.wait_for_timeout(950)
 assert len(p.evaluate('captured'))==3
 query('repeat step two')
 p.wait_for_timeout(950)
 assert len(p.evaluate('captured'))==4
 p.click('#auto')
 p.click('#noStairs')
 assert 'Via lift' in p.inner_text('#routeInfo')
 p.click('#noLifts')
 assert p.locator('.step').count()==0
 p.click('#noStairs')
 assert 'Via stairs' in p.inner_text('#routeInfo')
 p.click('[data-floor="3"]')
 p.click('#clear')
 p.evaluate("words=['I am outside M101. Take me to M202 without stairs.']")
 p.click('#talk');p.wait_for_timeout(180)
 check('m101','m202')
 assert p.is_checked('#noStairs') and len(p.evaluate('captured'))==4
 p.goto(url+'?from=UNKNOWN')
 check('','')
 assert 'Unknown location' in p.inner_text('#origin')
 p.goto(url+'?from=M204')
 check('m204','')
 p.evaluate("words=['CODE Lab']")
 p.click('#talk');p.wait_for_timeout(400)
 check('m204','code')
 p.click('#clear')
 check('m204','')
 query('N104 to HPC Lab')
 assert p.locator('#results .answer').count()==1
 p.click('#results .answer');check('m104','hpc')
 p.select_option('#language','hi')
 query('मैं एक सो एक के सामनी हूँ, मुझे कोड लैब जाना है')
 check('m101','code')
 p.goto(url)
 query('HPC Lab');check('','hpc')
 query('M301');check('m301','hpc')
 p.click('#clear');query("I'm outside M104");check('m104','')
 query('CODE lab');check('m104','code')
 p.wait_for_timeout(500)
 p.click('#openDirectory');p.fill('#dirSearch','Mausam')
 p.click('[data-end="mausam"]');check('m104','mausam')
 p.goto(url)
 assert p.locator('footer,#venue,#engine,#foot').count()==0
 assert p.locator('#map [data-id]').count()>=18
 assert p.locator('.squash').count()==3
 assert 'Aditya Dubey' not in p.locator('#map').text_content()
 assert 'Dr. Nookla Venu' in p.locator('#map').text_content()
 p.select_option('#language','mix')
 p.evaluate("captured=[]")
 query("M104 se HPC lab jana hai")
 p.wait_for_timeout(500)
 check('m104','hpc')
 mixed=' '.join(p.evaluate('captured'))
 assert 'Left turn lo' in mixed and 'third floor par jao' in mixed,mixed
 p.click('#audioSetup')
 assert p.locator('#speed').is_visible()
 p.click('#testVoice')
 p.wait_for_timeout(100)
 p.click('#close')
 p.select_option('#language','en')
 p.click('#auto')
 p.click('#clear')
 query('hello')
 assert 'CampusCue' in p.inner_text('#thread')
 query("Where's the men's loo?")
 check('','wcm0')
 query('M104')
 check('m104','wcm1')
 query('what about the women’s one?')
 check('m104','wcw1')
 query('what floor is that on?')
 assert 'first floor' in p.locator('#thread .assistant').last.text_content()
 query('what is near it')
 assert 'Stair' in p.locator('#thread .assistant').last.text_content() or 'stairs' in p.locator('#thread .assistant').last.text_content()
 query('Tell me about HPC Lab')
 query('take me there')
 check('m104','hpc')
 query('Can we take the stairs instead?')
 assert p.is_checked('#noLifts') and 'Via stairs' in p.inner_text('#routeInfo')
 query('thanks')
 assert 'welcome' in p.locator('#thread .assistant').last.text_content()
 query('What is the distance in meters?')
 check('m104','hpc')
 p.click('#clear')
 assert p.locator('#thread').is_hidden()
 query('loo')
 assert p.locator('#results .answer').count()==2
 query('the gents one')
 check('','wcm0')
 query('M203')
 check('m203','wcm2')
 query("Where is Dr. Aftab Ahmed Ansari’s cabin?")
 check('m203','aftab')
 p.click('#clear')
 p.goto(url+'?from=m201')
 p.evaluate("""words=["Where's the men's loo?"]""")
 p.click('#talk');p.wait_for_timeout(300)
 check('m201','wcm2')
 for w in [320,360,390,412,680,844,1024,1366]:
  p.set_viewport_size({'width':w,'height':790})
  for l in ['en','mix','hi']:
   p.select_option('#language',l)
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(l,w)
 # Simulate Chromium providing its English voices after page load.
 p.goto(url)
 p.evaluate("""() => {
  const synth=window.speechSynthesis,events=new EventTarget();
  synth.addEventListener=events.addEventListener.bind(events);
  synth.removeEventListener=events.removeEventListener.bind(events);
  window.setList=list=>{synth.getVoices=()=>list;events.dispatchEvent(new Event('voiceschanged'))};
  window.india={name:'English India',voiceURI:'voice-1',lang:'en-IN'};
  window.googleVoice={name:'Google US English',voiceURI:'browser-google-9',lang:'en-US'};
  window.chosen=[];
  synth.speak=o=>{chosen.push(o.voice?.voiceURI);setTimeout(()=>o.onend?.(),10)};
  setList([india]);
 }""")
 p.click('#audioSetup')
 assert p.input_value('#voiceChoice')=='shubh'
 assert p.is_visible('#voiceFallback')
 p.click('#testVoice')
 p.evaluate('setList([india, googleVoice])')
 p.wait_for_timeout(150)
 assert p.evaluate('chosen.at(-1)')=='browser-google-9'
 assert 'Google US English' in p.inner_text('#voiceFallback')
 assert p.locator('#voiceChoice option:checked').inner_text()=='Shubh · Sarvam (default)'
 p.select_option('#voiceChoice','voice-1')
 p.click('#testVoice')
 assert p.evaluate('chosen.at(-1)')=='voice-1'
 p.click('#close')
 p.select_option('#language','hi')
 assert p.evaluate('Voice.configure().speaker')=='shubh'
 p.select_option('#language','en')
 p.evaluate('setList([india])')
 query('M104 to M102')
 p.wait_for_timeout(200)
 assert p.evaluate('chosen.at(-1)')=='voice-1'
 p.evaluate('setList([india,googleVoice])')
 p.click('#replay')
 p.wait_for_timeout(200)
 assert p.evaluate('chosen.at(-1)')=='browser-google-9'
 assert not errors,errors
 print('Browser checks passed.')
 b.close()
