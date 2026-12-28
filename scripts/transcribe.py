"""Optional one-time baseline. Install faster-whisper, then pass a local model path."""
import wave, numpy as np
from scipy.signal import resample_poly
from pathlib import Path
from faster_whisper import WhisperModel
import sys, json
model=WhisperModel(sys.argv[1],device='cpu',compute_type='int8',cpu_threads=2)
result={}
for f in sorted(Path('.cache/fixtures').glob('*.wav'),key=lambda f:('quiet' not in f.name, f.name)):
    sample,scene,level,key=f.stem.split('_')
    language=None if sample.startswith('lang-') else ('en' if sample=='city' else 'hi')
    with wave.open(str(f)) as w:
        samples=np.frombuffer(w.readframes(w.getnframes()),dtype="<i2").astype(np.float32)/32768
        x=resample_poly(samples,16000,w.getframerate())
    segments,info=model.transcribe(x,language=language,beam_size=3,condition_on_previous_text=False)
    line=' '.join(s.text.strip() for s in segments).strip()
    result[key]=dict(id=sample,scene=scene,level=int(level),model=sys.argv[2],text=line,language=info.language)
    print(f.stem[:18],info.language,line,flush=True)
    with open('.cache/transcripts.json','w') as fp:
        json.dump(result,fp,ensure_ascii=False,indent=1)
