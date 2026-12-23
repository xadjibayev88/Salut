#!/usr/bin/env python3
"""Ilova tugmalari ovozi: media/sfx dagi (Pixabay) fayllardan qisqa, bir xil balandlikdagi WAV yasaydi.
Ishlatish: python3 tools/sfx/ui_pack.py  → public/sfx/ui/ (Voilà, Safar AI, Go Topic, ApexTrader bir xil to'plam)."""
import os, subprocess, wave
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SR = 24000
# nom: (manba, eng uzun davomiyligi soniyada)
PACK = {
    'tap': ('pop/ui-pop-sound-316482.mp3', 0.06),
    'select': ('pop/bubble_pop_1-476367.mp3', 0.05),
    'tab': ('pop/ui-pop-up-2-197887.mp3', 0.11),
    'on': ('pop/multi-pop-2-188167.mp3', 0.13),
    'off': ('notify/notification-pluck-off-269290.mp3', 0.20),
    'open': ('whoosh/simple-whoosh-382724.mp3', 0.24),
    'close': ('whoosh/woosh-230554.mp3', 0.12),
    'correct': ('success/game-start-317318.mp3', 0.50),
    'complete': ('success/success-340660.mp3', 2.10),
}


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 's16le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<i2') / 32768


def main():
    out = os.path.join(ROOT, 'public', 'sfx', 'ui')
    os.makedirs(out, exist_ok=True)
    for name, (src, cap) in PACK.items():
        x = load(os.path.join(ROOT, 'media', 'sfx', src))
        loud = np.abs(x) > np.abs(x).max() * 0.03
        a, b = int(np.argmax(loud)), len(x) - int(np.argmax(loud[::-1]))
        x = x[max(0, a - int(SR * 0.002)):min(b, a + int(SR * cap))].copy()
        fi, fo = int(SR * 0.002), min(len(x) // 3, int(SR * 0.05))
        x[:fi] *= np.linspace(0, 1, fi)
        x[-fo:] *= np.linspace(1, 0, fo) ** 2
        n = int(SR * 0.02)
        rms = max(np.sqrt((x[i:i + n] ** 2).mean()) for i in range(0, max(1, len(x) - n), n // 2))
        x *= min(0.25 / rms, 0.95 / np.abs(x).max())
        if name == 'complete':  # uzun ovoz — MP3 (WAV 99 KB bo'lardi)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '56k', os.path.join(out, f'{name}.mp3')], input=(x * 32767).astype('<i2').tobytes(), check=True)
            print(f'{name:9s}{len(x) / SR * 1000:6.0f} ms  MP3')
            continue
        with wave.open(os.path.join(out, f'{name}.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes((x * 32767).astype('<i2').tobytes())
        print(f'{name:9s}{len(x) / SR * 1000:6.0f} ms  cho\'qqi {np.abs(x).max():.2f}  {len(x) * 2 / 1024:.0f} KB')


main()
