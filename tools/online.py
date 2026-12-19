"""Optional remote speech and conversational fallback. Keys stay on the loopback server."""
import base64
import csv
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen
from functools import lru_cache


def enabled():
    return bool(os.getenv('SARVAM_API_KEY', '').strip())


def post(path, payload):
    key = os.environ['SARVAM_API_KEY'].strip()
    req = Request('https://api.sarvam.ai/' + path,
                  json.dumps(payload, ensure_ascii=False).encode('utf-8'),
                  headers={'Content-Type':'application/json', 'api-subscription-key':key})
    with urlopen(req, timeout=11 if path == 'text-to-speech' else 16) as response:
        return json.loads(response.read(12_000_000))


def speech(text, lang, speaker):
    if speaker not in ('priya', 'shubh'):
        raise ValueError('Unknown speaker')
    data = post('text-to-speech', {
        'model':'bulbul:v3', 'speaker':speaker, 'text':text,
        'language_code':'en-IN' if lang == 'en' else 'hi-IN',
        'pace':0.94, 'speech_sample_rate':24000, 'output_audio_codec':'wav'
    })
    sound = base64.b64decode(data['audios'][0], validate=True)
    if sound[:4] != b'RIFF' or sound[8:12] != b'WAVE':
        raise ValueError('Expected WAV')
    return sound


@lru_cache(maxsize=1)
def places():
    with (Path(__file__).resolve().parents[1]/'data'/'places.csv').open(encoding='utf-8-sig') as data:
        return {r['id']:[r['name'], int(r['floor'])] for r in csv.DictReader(data)}


def chat(body, lang):
    directory = places()
    language = {'en':'English', 'hi':'Hindi in Devanagari',
                'mix':'natural Roman Hinglish, mixing Hindi and English, like “Kaunsi lab find karni hai?”'}[lang]
    context = {k:body.get(k) if body.get(k) in directory else None for k in ('from','to','focus')}
    system = (
        'You are CampusCue, an approachable voice assistant for students at MITS Gwalior. '
        'Converse naturally, handle small talk and questions, and use previous turns. '
        'Answer in '+language+', in at most two short plain sentences. '
        'For campus questions only use this map. Never invent names, rooms, schedules, '
        'live availability, distances, or walking instructions. Floor 0 is ground. '
        'For navigation return a single JSON object with destination and optional start as exact directory IDs. '
        'The client confirms the choice and computes all routes. If the destination is unclear, '
        'ask one question. For all other replies use a JSON object with one field named answer. '
        'Room directory by id, name and floor '+json.dumps(directory,ensure_ascii=False)+
        '. Selected map context '+json.dumps(context)
    )
    turns = [{'role':'system','content':system}]
    for item in body.get('history', [])[-6:]:
        if isinstance(item,dict) and item.get('role') in ('user','assistant') and isinstance(item.get('content'),str):
            turns.append({'role':item['role'],'content':item['content'][:400]})
    turns.append({'role':'user','content':body['text'][:300]})
    response = post('v2/chat/completions', {
        'model':'sarvam-105b-conversations', 'messages':turns, 'max_tokens':240,
        'temperature':0.35, 'stream':False
    })
    raw = response['choices'][0]['message']['content'].strip()
    if raw.startswith('```'):
        raw = raw.strip('`').removeprefix('json').strip()
    try:
        answer = json.loads(raw)
    except json.JSONDecodeError:
        if raw.startswith(('{','[')):
            raise ValueError('Incomplete response')
        answer = {'answer':raw}
    if 'destination' in answer:
        if answer['destination'] not in directory or (answer.get('start') and answer.get('start') not in directory):
            raise ValueError('Unknown map location')
        return {'destination':answer['destination'],'start':answer.get('start')}
    text = answer['answer']
    if not isinstance(text,str) or not text.strip():
        raise ValueError('Empty response')
    return {'answer':text.strip()[:480]}
