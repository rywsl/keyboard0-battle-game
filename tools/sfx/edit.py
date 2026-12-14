"""Offline audition edits. Read only the four verified SFX archives, never voices."""
import hashlib
import io
import sys
from pathlib import Path
from zipfile import ZipFile

import numpy as np
import soundfile as sf
from scipy import signal

ARCHIVES = {
    'swishes.zip': '7980215241b739a787dcf26f660ce510bb237900968789395a86911619795693',
    'tinysized.zip': '7f00e2b1dae15e68db0e1d6096767f03755e9e7c247128afc3e935e63774d7db',
    'sword_-_starninjas_1.zip': '87a1fe1cfeee5f282fe06a7a9c25ab9ebf24b7674fe19171b7f2762dffb628c1',
    'sword_clash_-_starninjas_0.zip': 'f363c80ea1627548d336370750651b0d2d092978148ecfb3642717c2efb54b6b',
}
RATE = 44100


def ms(value):
    return round(value * RATE / 1000)


def library(root):
    for filename, digest in ARCHIVES.items():
        path = root / filename
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(f'Unexpected archive: {filename}')
        with ZipFile(path) as z:
            for key in sorted(z.namelist()):
                name = Path(key).stem
                if not key.endswith(('.wav', '.ogg')) or key.startswith('__') or not name.startswith((
                        'sword', 'metal-', 'knife-', 'swish-', 'paralyzer-',
                        'tin-whistle-', 'tube-plastic-', 'seax-', 'compressed-air-')):
                    continue
                data, rate = sf.read(io.BytesIO(z.read(key)), always_2d=True)
                x = data.mean(axis=1)
                if rate != RATE:
                    x = signal.resample_poly(x, RATE, rate)
                # Align to the first 4 ms window within 24 dB of the loudest.
                level = np.convolve(x*x, np.ones(ms(4)), mode='valid')
                i = np.argmax(level > level.max() * .004)
                yield name, x[i:]


def scan(samples):
    print('                             ms  peak  t90   Hz  <500  >6k  tail  ring')
    for name, x in samples.items():
        # Energy percentages. Ring = strongest fixed ~95 Hz band above
        # 500 Hz in the late signal, expressed relative to the *whole* hit.
        n = ms(32)
        freq, t, spec = signal.stft(x, RATE, nperseg=n, noverlap=n-ms(4))
        energy = abs(spec)**2
        total = energy.sum()
        power = energy.sum(axis=0)
        ring = energy[freq > 500][:, t >= .048].sum(axis=1)
        metrics = [1000*len(x)/RATE, t[power.argmax()]*1000,
                   t[np.searchsorted(power.cumsum(), .90*total)]*1000,
                   freq @ energy.sum(axis=1) / total,
                   *(a*100/total for a in (energy[freq < 500].sum(), energy[freq > 6000].sum(),
                                           power[t >= .12].sum(), np.convolve(ring, np.ones(3)).max()))]
        print(f'{name:26s}', '%4d %4d %4d %5d %5.1f %4.1f %5.1f %5.2f' %
              tuple([round(x) for x in metrics[:4]] + metrics[4:]))


def band(x, low, high):
    return signal.sosfilt(signal.butter(3, [low, high], 'bandpass', fs=RATE, output='sos'), x)


def layer(x, level, start=0):
    # Balance layer energy independently of isolated peaks.
    return np.pad(x * level / np.linalg.norm(x), (ms(start), 0))


def mix(*layers):
    n = max(map(len, layers))
    return sum(np.pad(x, (0, n-len(x))) for x in layers)


def edit(samples, name, speed, length, high, level, start=0, offset=0, low=100):
    src = samples[name][ms(offset):]
    x = signal.resample_poly(src, 100, round(speed*100))[:ms(length)]
    x = band(x, low, high)
    # A quick fade into the recording and a long, progressively damped release.
    t = np.arange(len(x)) / len(x)
    x *= np.clip(t*length, 0, 1) * np.cos(t*np.pi/2)**2
    if name.startswith('paralyzer'):
        # Tame single-sample electrical spikes before they hit the mix bus.
        x = np.tanh(x / (4*np.sqrt(np.mean(x*x))))
    return layer(x, level, start)


def air(rng, length, low, high, peak, level, start=0):
    x = band(rng.standard_normal(ms(length)), low, high)
    t = np.arange(len(x)) * 1000 / RATE
    shape = np.interp(t, [0, peak, length], [0, 1, 0])
    return layer(x * shape**2, level, start)


def current(length, top, bottom, level, start=0, rise=False):
    # Nonstationary, slightly detuned FM sweeps reserved for powered materials.
    t = np.arange(ms(length)) / RATE
    u = t / (length / 1000)
    hz = bottom + (top-bottom) * np.exp(-5*u)
    phase = np.cumsum(hz) * (2*np.pi/RATE)
    x = np.sin(phase + 1.4 * np.sin(.68*phase)) + .54 * np.sin(1.047*phase)
    x *= np.minimum(t/.003, 1) * (1-u)**2
    return layer(x[::-1] if rise else x, level, start)


def design(samples, bank):
    rng = np.random.default_rng(200 + bank)
    def pick(*args, **kw):
        return edit(samples, *args, **kw)
    def wind(*args):
        return air(rng, *args)

    # A: close, dry steel; B: a slow shear under load; C: powered edge.
    speed, high = [(.59, 7300), (.34, 4700), (.48, 6800)][bank]
    body = [.44, 1.18, .68][bank]
    clips = {}
    # Wind is independent of contact. Peak just before the standard 168 ms hit.
    clips['swing'] = mix(
        wind(219, 140, [1600, 760, 1100][bank], 130, .85),
        wind(145, 1050, high, 75, [.57, .31, .42][bank], 68),
        pick(['swish-10', 'swish-4', 'swish-7'][bank], [.91, .78, 1.23][bank],
             108, 2600, .69, [116, 86, 108][bank]),
        current(157, 1350, 131, .83 if bank == 2 else 0, 9, True))
    # High-transient contacts, followed by moving friction, not a ringing plate.
    for i, key in enumerate(['cut', 'lift', 'finish']):
        final = i == 2
        rate = speed * [1, 1.13, .84][i]
        touch = ['sword_clash.5', 'sword_clash.8', 'sword_clash.6'][i]
        length = [137, 169, 150][bank] + (65 if final else 0)
        layers = [
            pick(touch, rate, length, high, .84, offset=9),
            pick('sword.6' if i != 1 else 'sword.8', rate*.83, length, high, .69, 5, 5),
            wind(length, 72, 530, 9, body),
            wind(length, 600, 3000, 25, .5),
        ]
        if bank == 0:
            layers.append(pick('sword-clash-01', .66, 96, high, .53))
        if bank == 1:
            layers.append(pick('knife-sheathe-01', .47, length, 2500, .96, 6, 48, 60))
        if bank == 2:
            layers.extend([current(length, 1620*rate, 98, .92, 2),
                           pick('paralyzer-discharge-02', .28, length, high, .59, 6, 882)])
        if final:
            layers += [pick('sword-clash-04', rate*.86, 162, high, .65, 18, 4),
                       wind(232, 45, 220, 27, .92, 6)]
        clips[key] = mix(*layers)

    # The guard has two opposing edges but must leave space at +110 ms.
    clips['guard'] = mix(
        pick('sword-clash-04', speed*1.04, 118, min(high+400, 6100), 1, offset=5),
        pick('sword_clash.2', speed, 106, high, .83, 7, 6),
        wind(110, 180, 1250, 6, body+.27),
        current(86, 2150, 246, .85 if bank == 2 else 0, 0, True))
    clips['armor'] = mix(
        pick('seax-sheathe-01', [.91, .65, .81][bank], 169, 2100, body+.36, low=60),
        pick('sword_clash.8', speed*.85, 155, high, .91, 1, 8),
        wind(174, 230, 1800, 11, .76),
        current(110, 1060, 110, .77 if bank == 2 else 0))
    # Pulse: induction, travelling discharge and impact stay separate.
    freq = [1650, 810, 2800][bank]
    clips['charge'] = mix(current(450, freq*.87, 128, .59, rise=True),
                          wind(450, 620, 3500, 397, .6))
    clips['pulse'] = mix(current(289, freq, [148, 68, 260][bank], 1),
                         pick('paralyzer-discharge-01', speed*.72, 236, high, .74, 0, 710),
                         wind(258, 150, 2400, 17, .82))
    clips['arc'] = mix(pick('paralyzer-discharge-02', speed*.73, 148, high, .96, 0, 898),
                       wind(193, 72, 640, 8, body+.22),
                       current(142, freq*.81, 83, .78))
    return clips


def main():
    samples = dict(library(Path(sys.argv[1])))
    scan(samples)
    out = Path(__file__).parent / 'clips'
    out.mkdir(exist_ok=True)
    for bank, letter in enumerate('ABC'):
        clips = design(samples, bank)
        print(letter)
        scan(clips)
        for key, x in clips.items():
            sf.write(out/f'{letter}-{key}.wav', .79*x/abs(x).max(), RATE, subtype='PCM_16')


if __name__ == '__main__':
    main()
