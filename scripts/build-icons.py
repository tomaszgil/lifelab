"""Render the geometric LifeLab mark for web and Android. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
GREEN = '#233b32'
INK = '#f2f5ee'
# A solid flask, one rising bubble, and a diagonal liquid cut share a 512-unit grid.
FLASK = [(216,128),(296,128),(296,218),(368,362),(352,390),(160,390),(144,362),(216,218)]
LIQUID = [(190,310),(319,294),(333,322),(177,338)]
SVG_MARK = '<path fill="currentColor" fill-rule="evenodd" d="M216 128H296V218L368 362L352 390H160L144 362L216 218Z M190 310L319 294L333 322L177 338Z M268 260A12 12 0 1 1 244 260A12 12 0 1 1 268 260Z"/>'

def svg(background=False):
    bg = f'<rect width="512" height="512" fill="{GREEN}"/>' if background else ''
    color = INK if background else GREEN
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" color="{color}">{bg}{SVG_MARK}</svg>\n'

def render(size, background=True, adaptive=False):
    scale = 4
    image = Image.new('RGBA', (size*scale, size*scale), GREEN if background else (0,0,0,0))
    draw = ImageDraw.Draw(image)
    # Adaptive foreground fits entirely inside Android's central safe zone.
    factor = size*scale/512 * (0.72 if adaptive else 1)
    offset = (size*scale-512*factor)/2
    def box(points): return tuple(round(v*factor+offset) for v in points)
    draw.polygon([box(p) for p in FLASK],fill=INK)
    cutout = GREEN if background else (0,0,0,0)
    draw.polygon([box(p) for p in LIQUID],fill=cutout)
    draw.ellipse(box((244,248,268,272)),fill=cutout)
    return image.resize((size,size),Image.Resampling.LANCZOS)

(ROOT/'www/logo.svg').write_text(svg())
(ROOT/'assets/brand/lifelab-mark.svg').write_text(svg())
(ROOT/'assets/brand/lifelab-icon.svg').write_text(svg(True))
render(1024).save(ROOT/'assets/brand/lifelab-icon-1024.png')
for size in [192,512]: render(size).save(ROOT/f'www/icon-{size}.png')
res=ROOT/'android/app/src/main/res'
for density,size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    folder=res/f'mipmap-{density}'
    for name in ['ic_launcher','ic_launcher_round']: render(size).save(folder/f'{name}.png')
    render(round(size*108/48),False,True).save(folder/'ic_launcher_foreground.png')
(res/'values/ic_launcher_background.xml').write_text('<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_background">#233b32</color></resources>\n')
