"""Render original effects from seeded noise. No recordings or runtime synthesis."""
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

from edit import RATE, band, layer, ms, scan

rng = np.random.default_rng(374)


def noise(t, low, high, envelope, level):
    x = band(rng.standard_normal(len(t)), low, high)
    return layer(x * envelope, level)


def bursts(t, times, low, high, decay, level):
    env = np.zeros_like(t)
    for start in times:
        age = np.maximum(0, t - start)
        env += rng.uniform(.32, 1) * np.minimum(age * 6, 1) * np.exp(-age / rng.uniform(1, decay))
    return noise(t, low, high, env, level)


def blast(t):
    # Pressure front, turbulent expansion and scattered delayed debris.
    front = noise(t, 430, 5400, np.exp(-t / 20), .43)
    roll = noise(t, 42, 134, np.exp(-t / 164), 1)
    body = noise(t, 115, 700, np.exp(-t / 114), .75)
    debris = bursts(t, rng.uniform(35, 255, 19), 1200, 7300, 9, .23)
    return front + roll + body + debris + .22 * np.roll(body, ms(61))


def fire(t):
    # Low billowing air, irregular high-frequency crackle, isolated pops.
    gust = np.interp(t, np.arange(0, 1000, 42), rng.uniform(.3, 1, 24))
    bed = noise(t, 105, 460, gust, 1) + noise(t, 480, 2050, gust, .46)
    crackle = bursts(t, rng.uniform(0, 800, 87), 1800, 8300, 5, .49)
    pops = bursts(t, rng.uniform(0, 720, 18), 310, 1340, 9, .46)
    return (bed + crackle + pops) * np.interp(t, [0, 40, 390, 840], [0, 1, .88, 0])


def discharge(t):
    sparks = [0, 4, 11, 28, 35, 49, 58, 80, 101, 105, 147, 168]
    crack = bursts(t, sparks, 2300, 8600, 9, .82)
    hiss = noise(t, 800, 3150, np.exp(-t / 96), .76)
    charge = signal.chirp(t / 1000, 1720, .2, 110, method='logarithmic')
    return (crack + hiss + layer(charge * np.exp(-t / 55), .32)) * np.exp(-t / 177)


if __name__ == '__main__':
    clips = {}
    for make, duration in [(blast, 545), (fire, 840), (discharge, 210)]:
        t = np.arange(ms(duration)) * 1000 / RATE
        x = make(t)
        x = np.tanh(x / (3.8 * np.sqrt(np.mean(x*x))))
        x = band(x, 36, 9800) * np.interp(t, [0, .5, duration - 31, duration], [0, 1, 1, 0])
        clips[make.__name__] = x
        sf.write(Path(__file__).parent / 'clips' / (make.__name__ + '.wav'),
                 .91 * x / np.max(abs(x)), RATE, subtype='PCM_16')
    scan(clips)
