"""Run against the local server after Setup_Voice. Synthetic smoke test, not a real-user benchmark."""
from urllib.request import Request,urlopen
import json,sys
port=sys.argv[1] if len(sys.argv)>1 else input('Port shown in the CampusCue terminal: ').strip()
if not port.isdecimal() or not 1 <= int(port) <= 65535: raise SystemExit('Enter the numeric port only.')
BASE=f'http://127.0.0.1:{port}/api/'
def post(path,data):
    with urlopen(Request(BASE+path,data,headers={'X-CampusCue':'1'}),timeout=180) as r: return r.read()
for lang,phrase in [('en','Take me to room M one zero four.'),('hi','मुझे एम तीन सौ दो का रास्ता बताओ।')]:
    audio=post('speak?lang='+lang,json.dumps({'text':phrase}).encode())
    assert audio.startswith(b'RIFF') and len(audio)>10000
    text=json.loads(post('transcribe?lang='+lang,audio))['text']
    assert text
    print(lang,len(audio),'bytes. Check room in transcript:',text)
