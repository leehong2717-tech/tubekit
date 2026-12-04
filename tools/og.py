from PIL import Image, ImageDraw, ImageFont, ImageFilter
W,H=1200,630
F='/workspace/fonts/'
base=Image.new('RGBA',(W,H),(11,13,18,255))

def glow(img,cx,cy,r,color,alpha):
    layer=Image.new('RGBA',(W,H),(0,0,0,0))
    ImageDraw.Draw(layer).ellipse([cx-r,cy-r,cx+r,cy+r],fill=color+(alpha,))
    layer=layer.filter(ImageFilter.GaussianBlur(r*0.55))
    return Image.alpha_composite(img,layer)

base=glow(base,110,50,420,(0,212,255),70)
base=glow(base,1140,120,470,(255,46,76),80)
base=glow(base,880,660,420,(120,60,255),50)

ov=Image.new('RGBA',(W,H),(0,0,0,0)); od=ImageDraw.Draw(ov)
for x in range(0,W,40): od.line([(x,0),(x,H)],fill=(255,255,255,12))
for y in range(0,H,40): od.line([(0,y),(W,y)],fill=(255,255,255,12))
base=Image.alpha_composite(base,ov)
d=ImageDraw.Draw(base)
fb=ImageFont.truetype(F+'BlackHanSans-Regular.ttf',54)
fh=ImageFont.truetype(F+'Pretendard-Bold.otf',30)
fm=ImageFont.truetype(F+'Pretendard-Medium.otf',23)
fs=ImageFont.truetype(F+'Pretendard-Bold.otf',19)
fxb=ImageFont.truetype(F+'Pretendard-ExtraBold.otf',46)
d.rounded_rectangle([64,54,140,130],radius=22,fill=(255,46,76,255))
d.polygon([(88,74),(120,92),(88,110)],fill=(11,13,18,255))
d.text((160,52),'TubeKit',font=fb,fill=(255,255,255,255))
d.text((163,118),'튜브킷 스튜디오',font=fh,fill=(0,212,255,255))
d.text((64,196),'유튜브 썸네일 제작기',font=fxb,fill=(255,255,255,255))
d.text((64,256),'+ 쇼츠 자동 제작기',font=fxb,fill=(255,255,255,255))
d.text((66,332),'프리셋 3초 · 1280×720 PNG · 9:16 영상 내보내기',font=fm,fill=(176,188,206,255))
d.text((66,368),'설치·회원가입·워터마크 없이 100% 브라우저에서',font=fm,fill=(132,144,164,255))
chips=[('무료',(255,46,76)),('MP4 내보내기',(0,212,255)),('피드 미리보기',(255,197,61))]
x=64
for t,c in chips:
    w=int(d.textlength(t,font=fs))+34
    d.rounded_rectangle([x,424,x+w,464],radius=20,outline=c+(255,),width=2,fill=(20,24,33,255))
    d.text((x+17,432),t,font=fs,fill=c+(255,))
    x+=w+12
d.line([(66,522),(560,522)],fill=(60,66,80,255),width=1)
d.text((64,540),'leehong2717-tech.github.io/tubekit',font=ImageFont.truetype(F+'Pretendard-Bold.otf',24),fill=(0,212,255,255))

def paste_round(img,card,x0,y0,radius,blur=18,dy=18):
    w,h=card.size
    sh=Image.new('RGBA',(W,H),(0,0,0,0))
    ImageDraw.Draw(sh).rounded_rectangle([x0+6,y0+dy,x0+w+6,y0+h+dy],radius=radius,fill=(0,0,0,205))
    sh=sh.filter(ImageFilter.GaussianBlur(blur))
    img=Image.alpha_composite(img,sh)
    mask=Image.new('L',(w,h),0)
    ImageDraw.Draw(mask).rounded_rectangle([0,0,w-1,h-1],radius=radius,fill=255)
    img.paste(card,(x0,y0),mask)
    return img

# big thumbnail card
w,h=500,281
card=Image.new('RGBA',(w,h)); cd=ImageDraw.Draw(card)
for i in range(h):
    t=i/h
    cd.line([(0,i),(w,i)],fill=(int(42+(255-42)*t*0.8),int(4+(18-4)*t),int(16+(56-16)*t),255))
ovl=Image.new('RGBA',(w,h),(0,0,0,0)); ol=ImageDraw.Draw(ovl)
for i in range(7):
    ol.polygon([(w,-40),(w-120-i*70,h+40),(w-60-i*70,h+40)],fill=(255,255,255,14))
card=Image.alpha_composite(card,ovl); cd=ImageDraw.Draw(card)
f=ImageFont.truetype(F+'BlackHanSans-Regular.ttf',44)
for i,ln in enumerate(['빌린 돈 3억','결국엔 이렇게 됩니다']):
    tw=cd.textlength(ln,font=f)
    cd.text(((w-tw)/2,100+i*56),ln,font=f,fill=(255,255,255,255),stroke_width=6,stroke_fill=(10,2,3,255))
fs2=ImageFont.truetype(F+'Pretendard-Bold.otf',18)
sub='전문가가 경고한 진짜 결말'
tw=cd.textlength(sub,font=fs2)
cd.rounded_rectangle([(w-tw)/2-14,222,(w+tw)/2+14,256],radius=8,fill=(0,0,0,150))
cd.text(((w-tw)/2,228),sub,font=fs2,fill=(255,240,243,255))
fb2=ImageFont.truetype(F+'Pretendard-ExtraBold.otf',22)
tw=cd.textlength('속보',font=fb2)
cd.rounded_rectangle([w/2-tw/2-14,16,w/2+tw/2+14,54],radius=8,fill=(255,46,76,255))
cd.text((w/2-tw/2,22),'속보',font=fb2,fill=(255,255,255,255))
base=paste_round(base,card,620,64,16)

# shorts card
w2,h2=150,250
card2=Image.new('RGBA',(w2,h2)); cd=ImageDraw.Draw(card2)
for i in range(h2):
    t=i/h2
    cd.line([(0,i),(w2,i)],fill=(int(30+(80-30)*t),int(10+(20-10)*t),int(50+(170-50)*t),255))
ovl2=Image.new('RGBA',(w2,h2),(0,0,0,0)); ol2=ImageDraw.Draw(ovl2)
for i in range(4): ol2.ellipse([15+i*12,40+i*12,135-i*12,160-i*4],outline=(255,255,255,26),width=2)
card2=Image.alpha_composite(card2,ovl2); cd=ImageDraw.Draw(card2)
f3=ImageFont.truetype(F+'Pretendard-ExtraBold.otf',32)
for i,ln in enumerate(['오늘의','꿀팁']):
    tw=cd.textlength(ln,font=f3)
    cd.text(((w2-tw)/2,104+i*42),ln,font=f3,fill=(255,255,255,255),stroke_width=4,stroke_fill=(0,0,0,255))
fs3=ImageFont.truetype(F+'Pretendard-Bold.otf',15)
tw=cd.textlength('3초면 끝!',font=fs3)
cd.rounded_rectangle([(w2-tw)/2-8,204,(w2+tw)/2+8,232],radius=6,fill=(0,0,0,160))
cd.text(((w2-tw)/2,209),'3초면 끝!',font=fs3,fill=(255,255,255,255))
base=paste_round(base,card2,984,352,20,16,12)

d=ImageDraw.Draw(base)
d.text((620,392),'🎬 9:16 쇼츠 제작기',font=ImageFont.truetype(F+'Pretendard-Bold.otf',26),fill=(255,255,255,255))
d.multiline_text((620,432),'컷 · 자막 · BGM · 세이프존\nMP4로 바로 저장',font=ImageFont.truetype(F+'Pretendard-Medium.otf',20),fill=(156,168,188,255),spacing=8)
d.text((620,508),'유튜브 피드 미리보기까지',font=ImageFont.truetype(F+'Pretendard-Bold.otf',19),fill=(0,212,255,255))
base.convert('RGB').save('/workspace/work/tubekit/assets/og.png',optimize=True)
print('saved')
