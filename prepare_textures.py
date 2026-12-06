from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import math, random
ROOT=Path(__file__).resolve().parent
A=ROOT/'assets'
F=Path('/System/Library/Fonts/Supplemental')
def font(n,bold=False): return ImageFont.truetype(str(F/('Arial Bold.ttf' if bold else 'Arial.ttf')),n)
def serif(n):return ImageFont.truetype(str(F/'Georgia.ttf'),n)
cream='#e6dfce';gold='#bd9a65';muted='#a3aaa8';bg='#171d20';line='#39464b'
def star(d,x,y,r,color):
 p=[(x+math.sin(i*math.pi/5)* (r if i%2==0 else r*.43),y-math.cos(i*math.pi/5)*(r if i%2==0 else r*.43))for i in range(10)];d.polygon(p,fill=color)
def grid(d,w,h,step=80):
 for x in range(0,w,step):d.line((x,0,x,h),fill='#243036',width=1)
 for y in range(0,h,step):d.line((0,y,w,y),fill='#243036',width=1)
portrait=Image.open(A/'portrait-source.jpg').convert('RGB')
def hero(engineering=False):
 im=Image.new('RGB',(1920,1080),bg);d=ImageDraw.Draw(im);grid(d,1920,1080)
 if not engineering:
  pic=portrait.resize((540,849));im.paste(pic,(105,90));d=ImageDraw.Draw(im)
  d.text((735,105),'ДМИТРИЙ МИХАЙЛОВИЧ',font=font(31),fill=gold)
  d.text((725,178),'КАРБЫШЕВ',font=serif(118),fill=cream)
  d.text((735,352),'1880 — 1945',font=font(52),fill=cream)
  d.line((735,456,1780,456),fill=gold,width=3)
  for i,t in enumerate(['ВОЕННЫЙ ИНЖЕНЕР','ГЕНЕРАЛ-ЛЕЙТЕНАНТ ИНЖЕНЕРНЫХ ВОЙСК','ГЕРОЙ СОВЕТСКОГО СОЮЗА']):d.text((735,520+i*69),t,font=font(27,i==2),fill=cream if i==2 else muted)
  star(d,777,833,25,gold);d.text((835,808),'Знание. Долг. Стойкость.',font=serif(39),fill=cream)
  d.text((105,1004),'К А Б И Н Е Т   К А Р Б Ы Ш Е В А',font=font(22),fill=muted)
 else:
  d.text((110,90),'ВОЕННО-ИНЖЕНЕРНОЕ ДЕЛО',font=font(25),fill=gold)
  d.text((105,160),'Мосты и укрепления',font=serif(100),fill=cream)
  d.text((110,308),'От измерения местности — к инженерному решению',font=font(31),fill=muted)
  for i in range(24):
   y=510+i*15;d.line([(100,y),(530,y-90),(850,y+75),(1260,y-40),(1800,y+20)],fill='#4e5e62',width=2)
  for k in range(7):
   x=650+k*95;d.line((x,440,x,900),fill=gold,width=3)
   if k<6:d.line((x,520,x+95,800),fill=gold,width=3);d.line((x,800,x+95,520),fill=gold,width=3)
  d.line((610,515,1275,515),fill=cream,width=5);d.line((610,805,1275,805),fill=cream,width=5)
  d.text((110,976),'МОСТЫ  /  ПЕРЕПРАВЫ  /  ФОРТИФИКАЦИЯ',font=font(26),fill=cream)
 im.save(A/('engineering.png' if engineering else 'hero.png'),optimize=True)
hero();hero(True)
for i in [1,2]:
 im=Image.new('RGB',(720,1280),bg);d=ImageDraw.Draw(im)
 d.rectangle((0,0,720,8),fill=gold);d.text((54,46),f'0{i} / ИНТЕРАКТИВНЫЙ АРХИВ',font=font(18),fill=gold)
 d.text((52,107),'КАРБЫШЕВ' if i==1 else 'ИНЖЕНЕРНОЕ',font=serif(57 if i==1 else 48),fill=cream)
 if i==1:
  d.text((54,183),'Жизненный путь',font=font(30),fill=muted)
  pic=portrait.resize((335,527));im.paste(pic,(193,257));d=ImageDraw.Draw(im)
  for j,(year,title) in enumerate([('1900','Инженерное училище'),('1911','Инженерная академия'),('1940','Генерал-лейтенант')]):
   yy=830+j*85;d.text((55,yy),year,font=font(24,True),fill=gold);d.text((175,yy),title,font=font(22),fill=cream)
 else:
  d.text((54,175),'ИСКУССТВО',font=serif(48),fill=cream);d.text((54,251),'Измерения и чертежи',font=font(30),fill=muted)
  for j in range(8):
   yy=393+j*38;d.line([(55,yy),(200,yy-40),(430,yy+40),(666,yy)],fill=line,width=2)
  for k in range(5):
   x=170+k*95;d.line((x,404,x,705),fill=gold,width=4)
   if k<4:d.line((x,430,x+95,680),fill=cream,width=3)
  d.line((135,428,590,428),fill=cream,width=7);d.line((135,683,590,683),fill=cream,width=7)
  for j,t in enumerate(['01   Рельеф местности','02   Опоры моста','03   Пролётное строение']):d.text((54,820+j*86),t,font=font(25),fill=cream)
 d.rounded_rectangle((50,1135,670,1224),radius=12,fill=gold);d.text((360,1178),'КОСНИТЕСЬ ЭКРАНА',font=font(22,True),fill=bg,anchor='mm')
 im.save(A/('kiosk_history.png' if i==1 else 'kiosk_engineering.png'),optimize=True)
for key,text,sub in [('case_label','ИНЖЕНЕР И ЕГО ЭПОХА','Награды  /  Обмундирование  /  Инструменты'),('stand_label','КАБИНЕТ КАРБЫШЕВА','МУЛЬТИМЕДИЙНЫЙ АРХИВ')]:
 im=Image.new('RGB',(1200,180),'#1c2226');d=ImageDraw.Draw(im);d.text((600,63),text,font=font(45),fill=cream,anchor='mm');d.text((600,127),sub,font=font(22),fill=gold,anchor='mm');im.save(A/(key+'.png'),optimize=True)
print('Prepared screen and label PNG textures')
