"""Render both readings in advance. The preview itself has no speech dependencies."""
import json
import wave
import hashlib, sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
from scipy import signal

ROOT = Path(__file__).resolve().parents[1]
# onnx-community/Kokoro-82M-v1.0-ONNX: onnx/model_quantized.onnx,
# tokenizer.json and voices/af_{heart,bella}.bin
MODEL = Path(sys.argv[1])
DEST = ROOT / 'assets/voice'
DEST.mkdir(exist_ok=True)
SR = 24000
approved = json.loads((ROOT / "src/lexicon.json").read_text())
phones = dict(line.split() for line in (ROOT / "tools/words.txt").read_text(encoding="utf8").splitlines() if line.split()[0] in approved)
vocab = json.loads((MODEL / 'tokenizer.json').read_text())['model']['vocab']
def speaker(name):
    return np.fromfile(MODEL / ('af_' + name + '.bin'), dtype='<f4').reshape(-1,256)
heart, bella = speaker('heart'), speaker('bella')
assert hashlib.sha256((MODEL / 'kokoro.onnx').read_bytes()).hexdigest() == 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478'
opt = ort.SessionOptions()
opt.inter_op_num_threads = 1
opt.intra_op_num_threads = 4
session = ort.InferenceSession(str(MODEL / 'kokoro.onnx'), opt, providers=['CPUExecutionProvider'])
print([(i.name, i.shape) for i in session.get_inputs()])

def take(ipa, accented):
    phrase = ipa + ('!' if accented else '.')
    n = len(phrase)
    ids = np.array([[0, *[vocab[x] for x in phrase], 0]], dtype=np.int64)
    mix = .76 if accented else .58
    tone = mix*heart + (1-mix)*bella
    inputs = {'input_ids':ids, 'style':tone[n:n+1].copy(),
              'speed':np.array([1.025 if accented else .985],dtype=np.float32)}
    samples = session.run(None, inputs)[0].flatten()
    nz = np.where(np.abs(samples)>.0017)[0]
    y = samples[max(0,nz[0]-720):nz[-1]+1440].astype(float)
    if accented:
        y = signal.resample_poly(y, 100, 104)
    y = signal.sosfilt(signal.butter(2, 100, 'highpass', fs=SR, output='sos'), y)
    y += (.25 if accented else .15)*signal.sosfilt(signal.butter(2,[1700,4000], 'bandpass',fs=SR,output='sos'), y)
    fast = np.sqrt(np.convolve(y*y, np.ones(720)/720, mode='same'))
    y /= np.maximum(.06, fast)**.36
    y = np.tanh(y * (.25 if accented else .20) / np.sqrt(np.mean(y*y)))
    # A very short, quiet reflection; leave the consonants and main voice dry.
    dry = y.copy()
    for delay, amount in ((.019,.06),(.035,.036),(.065,.022 if accented else .01)):
        offset = int(SR*delay)
        y[offset:] += amount*dry[:-offset]
    y *= (.95 if accented else .81)/np.max(np.abs(y))
    y[:120] *= np.linspace(0,1,120)
    y[-600:] *= np.linspace(1,0,600)
    return y

for word, ipa in phones.items():
    for crit in [False,True]:
        if (DEST / (word + ('Crit' if crit else '') + '.wav')).exists(): continue
        y = take(ipa, crit)
        name = word + ('Crit' if crit else '')
        print(name)
        with wave.open(str(DEST / (name+'.wav')), 'wb') as f:
            f.setnchannels(1)
            f.setframerate(SR)
            f.setsampwidth(2)
            f.writeframes((y*32767).astype('<i2').tobytes())


