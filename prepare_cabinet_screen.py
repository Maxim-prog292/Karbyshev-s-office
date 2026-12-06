"""Rebuild the museum cabinet touch-screen PNGs from cabinet-screen.js."""
import json
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
JS = (ROOT / 'src' / 'cabinet-screen.js').read_text(encoding='utf-8')
OUT = ROOT / 'assets'
ENTRIES = json.loads(re.search(r'const entries = (\[.*?\]);', JS, re.S)[1])
L = json.loads(re.search(r'const layout = (\{[^;]*\});', JS)[1])
WIDTH, HEIGHT, COLUMN = L['width'], L['height'], L['column']
BRASS = (239, 201, 140, 255)
IVORY = (250, 245, 231, 255)
PALE = (210, 220, 212, 255)
EDGE = (190, 185, 157, 170)
BASE = (16, 29, 32, 215)


def typeface(style, size):
    options = {
        'roman': ['/System/Library/Fonts/Supplemental/Georgia.ttf','DejaVuSerif.ttf'],
        'bold': ['/System/Library/Fonts/Supplemental/Arial Bold.ttf','DejaVuSans-Bold.ttf'],
        'sans': ['/System/Library/Fonts/Supplemental/Arial.ttf','DejaVuSans.ttf'],
    }
    for path in options[style]:
        try:
            return ImageFont.truetype(path, size)
        except OSError:
            pass
    raise RuntimeError(f'Missing {style} font with Cyrillic coverage')


def text_lines(draw, text, font, max_width):
    lines = []
    line = ''
    for word in text.split():
        trial = f'{line} {word}'.strip()
        if line and draw.textlength(trial, font=font) > max_width:
            lines.append(line)
            line = word
        else:
            line = trial
    return lines + [line]


def draw_label(draw, index, active):
    item = ENTRIES[index]
    row, col = divmod(index, 2)
    x = col * COLUMN
    center = round(HEIGHT / 3 * (row + .5))
    left = x + 461
    label_font = typeface('bold', 36)
    lines = text_lines(draw, item['label'], label_font, 273)
    h = 63 + 40 * len(lines)
    top = center - h // 2
    # The slender leader terminates just outside the photographed object.
    draw.line((left - 40, center, left, center), fill=BRASS, width=2)
    draw.ellipse((left-46,center-4,left-38,center+4), fill=BRASS)
    draw.rounded_rectangle((left,top,x+772,top+h), radius=7,
                           fill=(36, 44, 39, 234) if active else BASE,
                           outline=BRASS if active else EDGE, width=3 if active else 2)
    draw.text((left+16,top+14), f'{index + 1:02d}', font=typeface('bold', 23), fill=BRASS, anchor='lt')
    r = 13
    cx, cy = x+744, top+24
    draw.ellipse((cx-r,cy-r,cx+r,cy+r),outline=BRASS,width=2)
    draw.line((cx-6,cy,cx+6,cy), fill=BRASS,width=2)
    if not active:
        draw.line((cx,cy-6,cx,cy+6), fill=BRASS,width=2)
    for k,line in enumerate(lines):
        draw.text((left+16,top+48+40*k), line, font=label_font, fill=IVORY, anchor='lt')


def button(draw, box, title, direction=None):
    x, y, right, bottom = box
    cy = (y + bottom) // 2
    draw.rounded_rectangle(box,radius=8,outline=EDGE,width=2,fill=(16,25,26,145))
    if direction == 'next':
        draw.line((right-41,cy-9,right-31,cy,right-41,cy+9),fill=BRASS,width=3)
    if direction == 'previous':
        draw.line((x+40,cy-9,x+30,cy,x+40,cy+9),fill=BRASS,width=3)
    if direction == 'close':
        draw.line((right-34,cy-7,right-20,cy+7),fill=BRASS,width=3)
        draw.line((right-34,cy+7,right-20,cy-7),fill=BRASS,width=3)
    shift = 8 if direction == 'previous' else -10
    draw.text(((x+right)/2+shift,cy), title, font=typeface('sans',31 if direction != 'close' else 26), fill=IVORY,anchor='mm')


def draw_card(draw,index):
    item = ENTRIES[index]
    x = COLUMN if index%2 == 0 else 0
    left, top = x+L['cardX'], L['cardY']
    right, bottom = left+L['cardWidth'], L['cardBottom']
    inset = left+32
    # An alpha channel is kept throughout, even under the extended text card.
    draw.rounded_rectangle((left,top,right,bottom),radius=12,fill=(17,30,33,226),outline=EDGE,width=3)
    draw.rectangle((left+1,top+33,left+5,top+102),fill=BRASS)
    draw.text((inset,top+49),f'ПРЕДМЕТ   {index+1:02d} / 06', font=typeface('bold',28), fill=BRASS,anchor='lt')
    button(draw,(x+L['closeRight']-L['closeWidth'],L['closeTop'],x+L['closeRight'],L['closeBottom']),'Закрыть','close')
    draw.line((inset,top+125,right-32,top+125),fill=EDGE,width=2)
    draw.text((inset,top+164),item['category'].upper(),font=typeface('bold',26),fill=BRASS,anchor='lt')
    font = typeface('roman',64)
    title_lines = text_lines(draw,item['title'],font,L['cardWidth']-66)
    y = top+220
    for line in title_lines:
        draw.text((inset,y),line,font=font,fill=IVORY,anchor='lt')
        y += 78
    y += 27
    font = typeface('sans',43)
    for line in text_lines(draw,item['description'],font,L['cardWidth']-78):
        draw.text((inset,y),line,font=font,fill=IVORY,anchor='lt')
        y += 51
    assert y <= L['navY']-83, (item['title'],y)
    draw.text((inset,L['navY']-65),'Иллюстрация предметов эпохи',font=typeface('sans',27),fill=PALE,anchor='lt')
    draw.line((inset,L['navY']-24,right-32,L['navY']-24),fill=EDGE,width=2)
    button(draw,(x+L['prevLeft'],L['navY'],x+L['prevRight'],L['navBottom']),'Назад','previous')
    button(draw,(x+L['nextLeft'],L['navY'],x+L['nextRight'],L['navBottom']),'Далее','next')


for selected in range(-1,len(ENTRIES)):
    image = Image.new('RGBA',(WIDTH,HEIGHT))
    brush = ImageDraw.Draw(image)
    for i in range(len(ENTRIES)):
        if selected == -1 or i%2 == selected%2:
            draw_label(brush,i,i==selected)
    if selected != -1:
        draw_card(brush,selected)
    filename = 'cabinet_index' if selected == -1 else f'cabinet_item_{selected+1}'
    image.save(OUT / (filename+'.png'),optimize=True)
