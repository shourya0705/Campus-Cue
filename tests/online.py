"""Test the optional API client with fake responses. No external calls or keys."""
import base64
import json
import sys
import unittest
from unittest.mock import patch
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from tools import online

class OnlineTests(unittest.TestCase):
    @patch.object(online,'post')
    def test_speech(self,post):
        wave=b'RIFF0000WAVEdata'
        post.return_value={'audios':[base64.b64encode(wave).decode()]}
        self.assertEqual(online.speech('Left turn लो','mix','priya'),wave)
        path,body=post.call_args.args
        self.assertEqual(path,'text-to-speech')
        self.assertEqual(body['language_code'],'hi-IN')
        self.assertIn('Left turn',body['text'])
        self.assertEqual(body['model'],'bulbul:v3')
        with self.assertRaises(ValueError):
            online.speech('Hi','en','invalid')

    @patch.object(online,'post')
    def test_chat(self,post):
        def reply(data):
            post.return_value={'choices':[{'message':{'content':json.dumps(data)}}]}
            return online.chat({'text':'then what?','history':[{'role':'user','content':'Hello'}],
                                'from':'m104','focus':'hpc'},'mix')
        self.assertEqual(reply({'answer':'Kaunsi lab?'}),{'answer':'Kaunsi lab?'})
        path,body=post.call_args.args
        self.assertEqual(path,'v2/chat/completions')
        self.assertIn('Hinglish',body['messages'][0]['content'])
        self.assertEqual(body['messages'][-2]['content'],'Hello')
        self.assertEqual(reply({'destination':'hpc'})['destination'],'hpc')
        with self.assertRaises(ValueError):
            reply({'destination':'m999'})

if __name__=='__main__':
    unittest.main()
