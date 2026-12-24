"""Prepare the extra OFL glyphs and four-bar musical insert, not the original artwork."""
import argparse
import base64
import io
import math
import re
import subprocess
import sys
from array import array
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
out = root / 'art'
out.mkdir(exist_ok=True)


def lettering(master):
    original = (root / 'index.html').read_text(encoding='utf8')
    encoded = re.search(r'data:font/woff;base64,([^"]+)', original).group(1)
    existing = TTFont(io.BytesIO(base64.b64decode(encoded))).getBestCmap()
    files = [root / 'src' / 'template.html', *(root / 'src').glob('*.js')]
    text = ''.join(p.read_text(encoding='utf8') for p in files)
    extra = {ord(c) for c in text if '\u4e00' <= c <= '\u9fff' and ord(c) not in existing}
    font = TTFont(master)
    if not extra.issubset(font.getBestCmap()):
        raise ValueError('Display font is missing characters needed by the morning scenes')
    cutter = subset.Subsetter()
    cutter.populate(unicodes=extra)
    cutter.subset(font)
    font.flavor = 'woff'
    font.save(out / 'morning.woff')
    print('Additional glyphs:', len(extra))


def music():
    rate = 48000
    frames = array('f', [0]) * (8 * rate * 2)

    def note(beat, key, duration, gain, pan=0, bass=False):
        start = round(beat * rate / 2)
        pitch = math.tau * 440 * 2 ** ((key-69)/12)
        for j in range(min(round(duration*rate), 8*rate-start)):
            t = j/rate
            p = pitch*t
            if bass:
                wave = math.sin(p+1.9*math.sin(p*2)*math.exp(-t*11))
                envelope = (1-math.exp(-27*t))*math.exp(-1.45*t)
            else:
                wave = math.sin(p)+.32*math.sin(2.005*p)+.14*math.sin(3.024*p)*math.exp(-7*t)
                envelope = (1-math.exp(-540*t))*math.exp(-3.45*t)
            i = (start+j)*2
            value = gain*envelope*wave*min(1, (duration-t)*19)
            frames[i] += value*(1-pan)
            frames[i+1] += value*(1+pan)

    # Clock, two answering arpeggios and a pulse back into the original B minor bar.
    for bar, (root_note, chord) in enumerate([(35,[59,62,66,69]), (31,[55,59,62,66]),
                                              (40,[55,59,62,66]), (33,[57,61,64,71])]):
        beat = 4*bar
        note(beat, root_note, 1.95, .19, bass=True)
        for k, key in enumerate(chord):
            note(beat+k*.033, key, 1.8, .059, .14*k-.21, True)
        for j in range(4):
            note(beat+j, 97 if j % 2 else 93, .042, .026, -.38 if j % 2 else .38)
        for i in range(2 if not bar else 5):
            note(beat+[0,.75,1.5,2.5,3][i], chord[[2,3,1,0,1][i]]+12, 1.52, .137, (-1)**i*.24)
        if bar > 0:
            for j in range(4):
                note(beat+j, 38, .26, .16, bass=True)
    note(5, 86, 1.1, .092, .39)
    note(5.5, 81, .88, .089, -.39)
    note(6, 78, 1.1, .098)
    for i in range(4):
        note(15+i*.25, [71,73,76,78][i], .19, .082)
    for j in range(rate//10):
        for side in [1,2]:
            frames[-j*2-side] *= j/(rate//10)
    if sys.byteorder == 'big':
        frames.byteswap()
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(rate),
                    '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '144k', str(out/'morning.mp3')],
                   input=frames.tobytes(), check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--font', type=Path, help='Original Noto Sans SC Black master')
    parser.add_argument('--music', action='store_true')
    args = parser.parse_args()
    if args.font:
        lettering(args.font)
    if args.music:
        music()
