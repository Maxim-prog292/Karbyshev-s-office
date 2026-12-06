"""Generate the true-alpha powder-coated perforated grille for the room speakers."""
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parent
scale=2
w,h=400,648
size=(w*scale,h*scale)
im=Image.new('RGBA', size, (0,0,0,0))
d=ImageDraw.Draw(im)
def rect(box):
    return tuple(round(v*scale) for v in box)
d.rounded_rectangle(rect((1,1,w-1,h-1)),radius=round(30*scale),fill=(65,72,76,255),outline=(93,99,102,255),width=2*scale)
for row,y in enumerate(range(12,h-9,8)):
    offset=4.5 if row%2 else 0
    for x0 in range(10,w-8,9):
        x=x0+offset
        if x>w-8: continue
        cx=max(29,min(w-29,x));cy=max(29,min(h-29,y))
        if (cx-x)**2+(cy-y)**2 > (21**2):continue
        d.ellipse(rect((x-2.85,y-2.6,x+2.85,y+3.1)),fill=(81,88,91,255))
        d.ellipse(rect((x-2.60,y-2.75,x+2.60,y+2.45)),fill=(0,0,0,0))
im.resize((w,h),Image.Resampling.LANCZOS).save(root/'assets/speaker_grille.png',optimize=True)
