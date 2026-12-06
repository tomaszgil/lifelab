"""Render the geometric LifeLab mark for web and Android. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
BACKGROUND = '#000000'
INK = '#ffffff'
GRID = 96
ICON_SCALE = 0.78
SVG_MARK = (
    '<path fill="currentColor" d="'
    'M15 14H30A15 15 0 0 1 45 29V44H30A15 15 0 0 1 15 29Z '
    'M81 14V29A15 15 0 0 1 66 44H51V29A15 15 0 0 1 66 14Z '
    'M15 50H30A15 15 0 0 1 45 65V80H30A15 15 0 0 1 15 65Z '
    'M81 50V65A15 15 0 0 1 66 80H51V65A15 15 0 0 1 66 50Z"/>'
)

def svg(background=False):
    bg = f'<rect width="{GRID}" height="{GRID}" fill="{BACKGROUND}"/>' if background else ''
    color = INK if background else BACKGROUND
    scale = ICON_SCALE if background else 1
    inset = GRID * (1 - scale) / 2
    mark = f'<g transform="translate({inset:g} {inset:g}) scale({scale:g}) translate(0 1)">{SVG_MARK}</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {GRID} {GRID}" color="{color}">{bg}{mark}</svg>\n'

def render(size, background=True, adaptive=False):
    scale = 4
    image = Image.new('RGBA', (size*scale, size*scale), BACKGROUND if background else (0,0,0,0))
    draw = ImageDraw.Draw(image)
    # Adaptive foreground fits entirely inside Android's central safe zone.
    factor = size*scale/GRID * ICON_SCALE * (0.72 if adaptive else 1)
    offset = (size*scale-GRID*factor)/2
    for y in (15, 51):
        for x, corners in ((15, (False, True, False, True)), (51, (True, False, True, False))):
            bounds = tuple(round(v*factor+offset) for v in (x, y, x + 30, y + 30))
            draw.rounded_rectangle(bounds, radius=round(15*factor), fill=INK, corners=corners)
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
(res/'values/ic_launcher_background.xml').write_text(
    f'<?xml version="1.0" encoding="utf-8"?>\n'
    f'<resources><color name="ic_launcher_background">{BACKGROUND}</color></resources>\n'
)
