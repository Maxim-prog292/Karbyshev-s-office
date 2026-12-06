"""Rebuild the two floor projection frames and optical beam mask (Pillow, NumPy)."""
from functools import lru_cache
from pathlib import Path
import math
import random

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / 'assets'
SOURCES = ASSETS / 'sources'
W, H = 1024, 1500
INK = '#242f31'
PAPER = '#efe3c5'
PALE = '#d1d1b8'
COPPER = '#d8a87a'


@lru_cache(maxsize=None)
def font(size, serif=False, bold=False):
    candidates = (
        ['/System/Library/Fonts/Supplemental/Georgia.ttf', 'DejaVuSerif.ttf'] if serif
        else ['/System/Library/Fonts/Supplemental/Arial Bold.ttf', 'DejaVuSans-Bold.ttf'] if bold
        else ['/System/Library/Fonts/Supplemental/Arial.ttf', 'DejaVuSans.ttf']
    )
    for candidate in candidates:
        try:
            return ImageFont.truetype(candidate, size)
        except OSError:
            continue
    raise RuntimeError('A Cyrillic serif and sans-serif font are required')


def base():
    y, x = np.indices((H, W))
    light = np.exp(-((x - .36*W)/(.74*W))**2 - ((y-.43*H)/(.86*H))**2)
    colors = np.array([43, 52, 50])[None,None,:] + light[:,:,None]*np.array([31, 30, 25])
    return Image.fromarray(colors.astype('uint8'), 'RGB')


def footer(d, number):
    d.line((65, 1383, 959, 1383), fill='#acaa91', width=2)
    d.text((65, 1400), 'Д. М. КАРБЫШЕВ', fill=PALE, font=font(23,bold=True))
    d.text((957, 1402), number, fill=PALE, font=font(22), anchor='ra')


def output(im, filename):
    # The border vanishes into grey vinyl. The white/black levels emulate
    # finite contrast of a reflected projection even at the centre.
    y,x = np.indices((H,W), dtype=np.float32)
    dx=np.minimum(x,W-1-x)
    dy=np.minimum(y,H-1-y)
    t=np.clip(np.minimum(dx,dy)/50.0,0,1)
    fade=t*t*(3-2*t)
    light=np.clip(1-0.09*((x-W/2)/(W/2))**2-0.06*((y-H/2)/(H/2))**2,0,1)
    im.putalpha(Image.fromarray((247*light*fade).astype('uint8'),'L'))
    im.save(ASSETS/filename, optimize=True)


def masonry_plate():
    """Editorial ink drawing of a masonry arcade; not a measured elevation."""
    w,h=900,477
    rng=random.Random(413)
    y,x=np.indices((h,w))
    grain=np.random.default_rng(413).normal(0,1.5,(h,w))[:,:,None]
    ground=np.array([217.,201.,164.])[None,None,:]+grain
    im=Image.fromarray(np.uint8(ground.clip(0,255)), 'RGB')
    d=ImageDraw.Draw(im)
    # A low viewpoint and the angled brick courses make the arches legible
    # from the real viewing angle of the floor.
    def pt(u,v):
        # y rises upwards in local coordinates; horizon lies off the right.
        scaling=1-.27*u
        return (round(45+822*u), round(397-77*u-v*scaling))
    for i in range(120):
        u=rng.uniform(-.045,1.04)
        base_y=242+28*math.sin(5.5*u)+9*math.sin(17*u)
        d.line((pt(u,base_y),pt(u+rng.uniform(.015,.05),base_y+rng.uniform(3,10))),
               fill=rng.choice(['#aeaa8e','#979580','#b5a990']),width=1)
    ridge=[pt(t/100,241+27*math.sin(5.5*t/100)+8*math.sin(17*t/100)) for t in range(101)]
    d.polygon([pt(0,205),*ridge,pt(1,205)],fill='#b2ab89')
    d.polygon([pt(0,0),pt(1,0),pt(1,202),pt(0,202)], fill='#b49b77')
    for row,v in enumerate(range(0,201,8)):
        for k in range(-1,34):
            u=(k+.5*(row%2))/33
            left=max(0,u); right=min(1,u+.03)
            if right>left:
                pigment=rng.choice(['#ac936f','#b29875','#ac9376','#a9906c','#b09b7b','#ad9170','#b9a17c'])
                d.polygon([pt(left,v),pt(right,v),pt(right,v+7),pt(left,v+7)], fill=pigment)
    for i in range(430):
        u=rng.random(); v=rng.uniform(207,239)
        if v<241+27*math.sin(5.5*u)+8*math.sin(17*u):
            d.line((pt(u,v),pt(min(1,u+.013),v+5)), fill='#898770', width=1)
    for v in range(7,209,8):
        d.line([pt(0,v),pt(1,v)], fill=rng.choice(['#7b7864','#918b70','#827963']),width=1)
        for k in range(17):
            u=(k+.5*(v%16==7))/16
            if u<1:d.line((pt(u,v),pt(u,v+8)),fill='#978c71',width=1)
    d.line((pt(0,201),pt(1,201)),fill='#665f51',width=6)
    d.line((pt(0,196),pt(1,196)),fill='#bcae85',width=3)
    # Receding masonry shoulders with ringed arched openings.
    for center,radius in [(.133,.088),(.365,.081),(.59,.077),(.799,.071)]:
        def curve(rx,ry,base_y=72):
            return [pt(center+rx*math.cos(j*math.pi/48),base_y+ry*math.sin(j*math.pi/48))
                    for j in range(49)]
        outline=[pt(center+radius,0),*curve(radius,88),pt(center-radius,0)]
        d.polygon(outline,fill='#483c32')
        for k in range(40):
            angle=math.pi*(k+.5)/40
            x0=center+.98*radius*math.cos(angle)
            y0=72+86*math.sin(angle)
            d.line((pt(x0,y0),pt(x0+.018,y0-14)),fill='#6e5c46')
        d.line(curve(radius,88),fill='#34382f',width=3)
        inner=radius*.81
        d.polygon([pt(center+inner,1),*curve(inner,77),pt(center-inner,1)],fill='#464739')
        d.polygon([pt(center+inner,0),pt(center+.24*inner,30),pt(center+.24*inner,111),pt(center+.74*inner,100),pt(center+inner,82)],fill='#706752')
        for row in range(3,14):
            d.line((pt(center+.25*inner,row*7+17),pt(center+.87*inner,row*7+5)), fill='#605a49')
        d.polygon([pt(center-inner,1),pt(center-.36*inner,16),pt(center+.24*inner,30),pt(center+inner,0)],fill='#a18f6d')
        for k in range(12):
            u=center-inner+k*inner*.16
            d.line((pt(u,10),pt(u,59)),fill='#534f41',width=1)
        for ratio in [1.01,1.10,1.2]:
            d.line(curve(radius*ratio,88*ratio),fill='#867753',width=2)
        for j in range(14):
            angle=math.pi*j/13
            d.line((pt(center+radius*math.cos(angle),72+88*math.sin(angle)),
                    pt(center+1.20*radius*math.cos(angle),72+1.20*88*math.sin(angle))),
                   fill='#7f7156',width=2)
        for side in (-1,1):
            d.line((pt(center+side*radius,0),pt(center+side*radius,72)),fill='#5c594b',width=2)
    d.line((pt(0,0),pt(1,0)), fill='#716952',width=3)
    for i in range(250):
        cx=rng.uniform(7,895);cy=rng.uniform(394-80*cx/900,463)
        d.line((cx,cy,cx+rng.uniform(2,20),cy+rng.uniform(-3,-.4)),fill=rng.choice(['#aca88d','#b9ac8b','#928c78']))
    # Fine irregular grain ties the linework and the ground into one plate.
    plate=np.array(im,dtype=np.float32)
    noise=np.random.default_rng(128).normal(0,2.1,(h,w))[:,:,None]
    return Image.fromarray((plate+noise).clip(0,255).astype('uint8'),'RGB')


def fort():
    im=base()
    d=ImageDraw.Draw(im)
    d.text((64,60),'БРЕСТ-ЛИТОВСКАЯ КРЕПОСТЬ',fill=COPPER,font=font(30,bold=True))
    d.text((57,100),'VII форт',fill=PAPER,font=font(132,serif=True))
    d.text((67,274),'Реконструкция    /    1912–1914',fill=PALE,font=font(39))
    im.paste(masonry_plate(),(62,350))
    d.text((65,844),'Условный вид кирпичной галереи. Современная зарисовка.',fill=PALE,font=font(25))
    portrait=Image.open(SOURCES/'05_portrait_1914.jpg').convert('RGB')
    portrait.thumbnail((314,388),Image.Resampling.LANCZOS)
    im.paste(portrait,(65,933))
    d.text((390,937),'На VII форте',fill=PAPER,font=font(53,serif=True))
    for i,line in enumerate(['Капитан Карбышев руководил','реконструкцией форта. На своём','фотопортрете он поставил дату','и подписал место — «VII форт».']):
        d.text((392,1033+52*i),line,fill=PAPER,font=font(33))
    d.text((392,1277),'Фотография Д. М. Карбышева, 1914 г.',fill=PALE,font=font(24))
    footer(d,'01  /  02')
    output(im,'floor_fort.png')


def book():
    im=base()
    d=ImageDraw.Draw(im)
    d.text((65,60),'МОСКВА   /   ВОЕНИЗДАТ',fill=COPPER,font=font(30,bold=True))
    d.text((59,108),'Справочник',fill=PAPER,font=font(128,serif=True))
    d.text((67,277),'Книга Д. М. Карбышева    /    1936',fill=PALE,font=font(38))
    scan=Image.open(SOURCES/'book_1936_title.webp').convert('RGB')
    scan.thumbnail((550,899),Image.Resampling.LANCZOS)
    # Whole scanned title incl. the historical imprint and library mark.
    im.paste(scan,(65,383))
    d.text((665,380),'1936',fill=COPPER,font=font(94,serif=True))
    d.line((665,533,958,533),fill=PALE,width=2)
    for i,line in enumerate(['«Краткий','справочник','по военно-','инженерному','делу»']):
        d.text((665,580+55*i),line,fill=PAPER,font=font(36))
    for i,line in enumerate(['Москва','Государственное','военное','издательство']):
        d.text((667,963+43*i),line,fill=PALE,font=font(27,bold=i==0))
    d.text((66,1281),'Титульный лист издания',fill=PALE,font=font(29))
    footer(d,'02  /  02')
    output(im,'floor_book.png')


def optics():
    # UV.u is across each face of the frustum; UV.v goes from the ground
    # to the lens. Brightness therefore dissipates away from the aperture.
    size=128
    y,x=np.indices((size,size),dtype=float)
    u=x/(size-1); v=y/(size-1)
    strength=(.25+.75*(1-v)**.8)*(.2+.8*np.sin(math.pi*u)**1.4)
    im=Image.new('RGBA',(size,size),(244,235,201,255))
    im.putalpha(Image.fromarray(np.uint8(230*strength),'L'))
    im.save(ASSETS/'floor_beam.png',optimize=True)


if __name__=='__main__':
    fort()
    book()
    optics()
