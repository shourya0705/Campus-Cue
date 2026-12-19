"""Local CampusCue app. No microphone content is written to disk."""
import argparse, errno, importlib.util, io, json, os, threading, wave, webbrowser
from urllib.parse import urlsplit, parse_qs
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from tools.download import HASHES
from tools import online
os.environ['HF_HUB_DISABLE_TELEMETRY']='1'
os.environ['HF_HUB_OFFLINE']='1'

def local_runtime():
    import onnxruntime
    onnxruntime.disable_telemetry_events()

ROOT=Path(__file__).resolve().parent
MODELS=Path(os.getenv('CAMPUSCUE_MODELS',ROOT/'models'))
FILES={'index.html':'text/html; charset=utf-8','style.css':'text/css; charset=utf-8',
       **{name+'.js':'text/javascript; charset=utf-8' for name in ('app','engine','campus','assistant','voice')}}
NAMES={'en':{'ryan':'en_US-ryan-high','lessac':'en_US-lessac-medium'},
       'hi':{'rohan':'hi_IN-rohan-medium','priyamvada':'hi_IN-priyamvada-medium'}}
whisper=None
voices={}
lock=threading.Lock()
def available():
    def installed(package,prefix):
        return bool(importlib.util.find_spec(package)) and all((MODELS/f).is_file() for f in HASHES if f.startswith(prefix))
    present={lang:[name for name,base in options.items() if installed('piper',base)] for lang,options in NAMES.items()}
    return dict(cloud=online.enabled(),whisper=installed('faster_whisper','small/'),
                en=bool(present['en']),hi=bool(present['hi']),voices=present)
def transcribe(data,lang):
    global whisper
    local_runtime()
    from faster_whisper import WhisperModel
    from faster_whisper.audio import decode_audio
    audio=decode_audio(io.BytesIO(data), sampling_rate=16000)
    if not 3000<len(audio)<=16*16000: raise ValueError('Duration out of range')
    if whisper is None:
        whisper=WhisperModel(str(MODELS/'small'),device='cpu',compute_type='int8',
                             cpu_threads=min(4,os.cpu_count() or 2),local_files_only=True)
    # Code-switching input can use either script. Avoid biasing toward any known room.
    prompt={
        'en': "Campus directions. From room M to room M. Main entrance, HPC Lab, CODE Lab, CIoT Lab, stairs, lift, VC office, men's loo, ladies' restroom.",
        'hi': 'कमरा एम, एक दो तीन चार पाँच सात शून्य, सौ। के सामने से, लिफ्ट, सीढ़ियाँ, एच पी सी लैब, कोड लैब।',
        'mix': 'Main entrance, room M ke saamne, HPC Lab, CODE Lab, lift, stairs. मुझे रास्ता बताओ।'
    }.get(lang)
    segments,info=whisper.transcribe(audio,language=lang if lang in NAMES else None,
        beam_size=5,condition_on_previous_text=False,vad_filter=True,initial_prompt=prompt,
        vad_parameters=dict(min_silence_duration_ms=550,speech_pad_ms=350,min_speech_duration_ms=180))
    text=' '.join(s.text.strip() for s in segments if s.no_speech_prob<0.7 and s.avg_logprob>-1.3)
    return {'text':text.strip()[:300],'language':info.language}
def speak(text,lang,speaker='auto'):
    local_runtime()
    choices=available()['voices'][lang]
    if not choices:raise ValueError('Missing local voice')
    if speaker not in choices:speaker=choices[0]
    model=NAMES[lang][speaker]
    from piper import PiperVoice
    from piper.config import SynthesisConfig
    if speaker not in voices:
        # Keep one voice model in memory alongside Whisper on student laptops.
        voices.clear()
        voices[speaker]=PiperVoice.load(str(MODELS/(model+'.onnx')))
    output=io.BytesIO()
    config=SynthesisConfig(length_scale=1.08,noise_scale=0.48,noise_w_scale=0.45,volume=0.93)
    with wave.open(output,'wb') as f:
        voices[speaker].synthesize_wav(text,f,syn_config=config)
    return output.getvalue()
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send(self,status,data,mime='application/json'):
        if not isinstance(data,bytes): data=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Permissions-Policy','microphone=(self), camera=()')
        self.send_header('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(data)
    def valid(self):
        host=self.headers.get('Host','')
        origin=self.headers.get('Origin')
        return host in ('127.0.0.1:'+str(self.server.server_port),'localhost:'+str(self.server.server_port)) and (not origin or origin=='http://'+host)
    def do_GET(self):
        if not self.valid(): return self.send(403,{})
        name=urlsplit(self.path).path[1:] or 'index.html'
        if name=='api/status':return self.send(200,available())
        if name not in FILES:return self.send(404,{})
        self.send(200,(ROOT/'web'/name).read_bytes(),FILES[name])
    def do_POST(self):
        if not self.valid() or self.headers.get('X-CampusCue')!='1':return self.send(403,{})
        uri=urlsplit(self.path)
        if uri.path not in ('/api/transcribe','/api/speak','/api/chat'):return self.send(404,{})
        stt=uri.path=='/api/transcribe'
        try: size=int(self.headers.get('Content-Length','0'))
        except ValueError:size=0
        if not 0<size<=(4*1024*1024 if stt else 16000):return self.send(413,{})
        lang=parse_qs(uri.query).get('lang',['en'])[0]
        if lang not in ('en','hi','mix'):return self.send(400,{})
        data=self.rfile.read(size)
        try:
            if stt:
                if not available()['whisper']:return self.send(503,{'error':'Run voice setup'})
                with lock: result=transcribe(data,lang)
                return self.send(200,result)
            body=json.loads(data)
            msg=body['text']
            if not isinstance(msg,str) or not 0<len(msg)<=900:return self.send(400,{})
            if uri.path=='/api/chat':
                if not online.enabled():return self.send(503,{})
                return self.send(200,online.chat(body,lang))
            if body.get('engine')=='online':
                if not online.enabled():return self.send(503,{})
                sound=online.speech(msg,lang,body.get('speaker','shubh'))
            else:
                voice='hi' if lang=='mix' else lang
                if not available()[voice]:return self.send(503,{'error':'Run voice setup'})
                with lock: sound=speak(msg,voice,body.get('speaker','auto'))
            return self.send(200,sound,'audio/wav')
        except (BrokenPipeError,ConnectionResetError):
            return
        except Exception as exc:
            print('Assistant request failed',type(exc).__name__,flush=True)
            return self.send(422,{'error':'Service unavailable. Try again or use text.'})

class LocalServer(ThreadingHTTPServer):
    # Do not let Windows share an address already bound by a different program.
    allow_reuse_address = False
    allow_reuse_port = False

def bind_local(port=8765):
    """Keep the socket we successfully bind. Port zero lets the OS choose."""
    try:
        return LocalServer(('127.0.0.1', port), Handler)
    except OSError as exc:
        if not port or (exc.errno not in (errno.EADDRINUSE, errno.EACCES)
                        and getattr(exc, 'winerror', None) not in (10048, 10013)):
            raise
        print(f'Port {port} is unavailable. Selecting a free local port.', flush=True)
        return LocalServer(('127.0.0.1', 0), Handler)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',default=8765,type=int,help='Preferred port. Use 0 to select a free port immediately.')
    parser.add_argument('--open',action='store_true')
    parser.add_argument('--online',action='store_true',help='Prompt for a Sarvam key for this session')
    args=parser.parse_args()
    if not args.online:
        os.environ.pop('SARVAM_API_KEY',None)
    if args.online and not online.enabled():
        import getpass
        print('Optional Sarvam AI. Cloud speech and chat may incur charges.')
        print('Spoken text and chat context may be sent to Sarvam. Leave blank for local mode.')
        key=getpass.getpass('Sarvam API key (hidden): ').strip()
        if key: os.environ['SARVAM_API_KEY']=key
    print('Online voice and conversation enabled.' if online.enabled() else 'Using local or browser voice.')
    if not 0 <= args.port <= 65535:
        parser.error('Choose a port between 0 and 65535.')
    with bind_local(args.port) as http:
        url=f'http://127.0.0.1:{http.server_port}/'
        print('CampusCue running at',url,flush=True)
        print('Keep this window open. Press Ctrl+C to stop.',flush=True)
        if args.open: webbrowser.open(url)
        try: http.serve_forever()
        except KeyboardInterrupt: pass
