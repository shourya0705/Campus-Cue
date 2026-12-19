"""Download the multilingual small checkpoint and four Piper voices, checking each SHA-256."""
import hashlib, time, sys, shutil
from pathlib import Path
from urllib.request import Request, urlopen
MODELS=Path(__file__).resolve().parents[1]/'models'
HOST='https://huggingface.co/'
REPOS={'small/':'Systran/faster-whisper-small/resolve/main/',
       'hi_IN-rohan':'rhasspy/piper-voices/resolve/main/hi/hi_IN/rohan/medium/',
       'en_US-ryan':'rhasspy/piper-voices/resolve/main/en/en_US/ryan/high/',
       'hi_IN':'rhasspy/piper-voices/resolve/main/hi/hi_IN/priyamvada/medium/',
       'en_US':'rhasspy/piper-voices/resolve/main/en/en_US/lessac/medium/'}
HASHES={
'hi_IN-rohan-medium.onnx.json':'1432f8a0649ffdd1ef43a78f2289028a5e2a9eecb9e4d3cb0071da26badc90ec',
'en_US-ryan-high.onnx.json':'c6d3b98f08315cb4bebf0d49d50fc4ff491b503c64b940cd3d5ca28543b48011',
'hi_IN-rohan-medium.onnx':'e82106e40596a508ee0fabea75cdcd0386cb2a7df87a26e81aef9b08d79eb592',
'en_US-ryan-high.onnx':'b3990d7606e183ec8dbfba70a4607074f162de1a0c412e0180d1ff60bb154eca',
'small/config.json':'b55496ac7940a7ae47d2c01eab40edfd8701feec1229d9cce3b40014383fb828',
'small/model.bin':'3e305921506d8872816023e4c273e75d2419fb89b24da97b4fe7bce14170d671',
'small/tokenizer.json':'fb7b63191e9bb045082c79fd742a3106a12c99513ab30df4a0d47fa6cb6fd0ab',
'small/vocabulary.txt':'34ce3fe1c5041027b3f8d42912270993f986dbc4bb34cf27f951e34a1e453913',
'en_US-lessac-medium.onnx':'5efe09e69902187827af646e1a6e9d269dee769f9877d17b16b1b46eeaaf019f',
'en_US-lessac-medium.onnx.json':'efe19c417bed055f2d69908248c6ba650fa135bc868b0e6abb3da181dab690a0',
'hi_IN-priyamvada-medium.onnx':'aa63bcf2cd493b55a450f280e23cf77f03afc9af7015e6e5acd43b652f166c88',
'hi_IN-priyamvada-medium.onnx.json':'5efc0ccf7529f3528996d46e0fac1f969f681d44a8e55bfa6236ff8841b5d52d'}
def sha(p):
    with p.open('rb') as fp: return hashlib.file_digest(fp,'sha256').hexdigest()
def obtain(name,digest):
    target=MODELS/name
    if target.is_file() and sha(target)==digest:
        print('OK',name);return
    target.parent.mkdir(parents=True,exist_ok=True)
    tmp=target.with_suffix(target.suffix+'.part')
    url=HOST+next(path for prefix,path in REPOS.items() if name.startswith(prefix))+target.name
    for retry in range(3):
        try:
            print('Getting',name,flush=True)
            with urlopen(Request(url,headers={'User-Agent':'CampusCue/2.0'}),timeout=100) as src,tmp.open('wb') as out:
                while block:=src.read(1024*1024):
                    out.write(block)
                    print('   %d MiB'%(out.tell()//1048576),end='\r',flush=True)
            if sha(tmp)!=digest: raise ValueError('Model checksum mismatch for '+name)
            tmp.replace(target);print('Verified', name);return
        except (OSError, ValueError) as e:
            tmp.unlink(missing_ok=True)
            if retry==2: raise
            print('Retrying',str(e)[:90]);time.sleep(2+retry)
if __name__=='__main__':
    for key,digest in HASHES.items(): obtain(key,digest)
