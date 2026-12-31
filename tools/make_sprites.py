"""Draws every camel sprite. Run: python3 tools/make_sprites.py (needs Pillow)."""
from pathlib import Path
from PIL import Image
hx=lambda s:tuple(int(s[i:i+2],16) for i in(0,2,4))+(255,)
P={'red':'e04038 ff8060 98202c ffd8a0 98202c 682030','blue':'3878d0 70b0f8 204888 d8f0f8 204888 183060',
'yellow':'f0b028 ffe070 b06818 804018 ffe070 804018','green':'40a058 80d870 206040 f0f8c0 206040 184830',
'pink':'e870a8 ffb0d0 a83878 fff0f8 a83878 fff0f8','sleep':'b0a8d0 d8d0f0 786898 504080 fff0b0 504080'}
PAT={'red':lambda x,y:x%2==1,'blue':lambda x,y:x%3==1 and y%2==1,'yellow':lambda x,y:y==1+abs((x%4)-2)or y==2+abs((x%4)-2),
'green':lambda x,y:(x+y)%2==0,'pink':lambda x,y:abs((x%5)-2)+abs(y-2)<=1 and x!=4,
'sleep':lambda x,y:(x,y) in{(3,0),(4,0),(3,1),(2,1),(2,2),(3,2),(3,3),(4,3),(5,3),(6,2),(4,4),(5,4)}}
SL=('white','black')
P.pop('sleep',0)
P['white']='f8f4e8 ffffff b0a8c8 3858b8 f8e070 3858b8'
P['black']='3c3854 7870a0 201c30 f0b830 3c3854 f0b830'
PAT['white']=PAT['black']=PAT['sleep']
PITCH=11
T=[8,7,7,7,7,7,7,4,4,2,2,0,0,0,2,2,4,4,7,7,7,7,7,6,3,0,-2,-2,-1,0,1]
WANT=[11,11,16,16,16,16]+[13]+[17]*11+[13]+[16]*4+[11,10,7,4,3,3,3,2]
n=len(T);g=lambda i:T[i] if 0<=i<n else 99
Bt=[min(WANT[i],T[i]+PITCH-2,g(i-1)+PITCH-1,g(i+1)+PITCH-1) for i in range(n)]
fill={(x,y)for x in range(n)for y in range(T[x],Bt[x]+1)}
HATS={'red':[(26,-3),(27,-3),(28,-3),(27,-4)],'blue':[(26,-3),(27,-3),(28,-3),(29,-2),(30,-2),(27,-4),(28,-4)],
'yellow':[(26,-3),(27,-3),(28,-3),(26,-4),(28,-4)],'green':[(26,-3),(27,-3),(28,-3),(27,-4),(27,-5)],
'pink':[(26,-3),(28,-3),(27,-4)],'sleep':[(26,-3),(27,-3),(28,-3),(27,-4),(28,-4),(29,-4)]}
HATS['white']=HATS['black']=HATS.pop('sleep')
def sprite(k,flip=False):
    b,l,d,s,t,h=map(hx,P[k].split());K=hx('201028');px={}
    for x,y in fill:
        c=b
        if y==T[x] or (y==T[x]+1 and x in(8,9,10)):c=l
        if y>=Bt[x]-1 and x<24:c=d
        if 8<=x<=16 and 3<=y<=9:
            c=t if (y in(3,9) and k not in SL) or PAT[k](x-8,y-4) else s
            if y<=T[x]:c=l
        if y>=15:c=d
        if x==0:c=d
        px[x,y]=c
    if k in SL:px[27,0]=px[28,0]=K if k=='white' else hx('ffffff')
    else:px[27,0]=hx('ffffff');px[28,0]=K
    for p in HATS[k]:px[p]=h
    if k=='pink':px[27,-3]=hx('f0b028')
    if k in SL:px[29,-4]=hx('ffffff')
    out={(x+a,y+c)for x,y in px for a,c in((1,0),(-1,0),(0,1),(0,-1))}-set(px)
    for p in out:px[p]=K
    f=set(px)-out
    # mirror about the hump (column 12) so both directions interlock
    if flip:px={(24-x,y):c for (x,y),c in px.items()};f={(24-x,y)for x,y in f}
    return px,f

OUT = Path(__file__).resolve().parent.parent / 'public' / 'sprites'
OFF = 8  # sprite origin inside the 42x28 sheet, mirrored in components/pixels.ts
def save(px, name, box=(-8, -8, 34, 20)):
    im = Image.new('RGBA', (box[2] - box[0], box[3] - box[1]))
    for (x, y), c in px.items():
        if box[0] <= x < box[2] and box[1] <= y < box[3]: im.putpixel((x - box[0], y - box[1]), c)
    im.save(OUT / f'{name}.png')

fills = {}
for k in P:
    px, f = sprite(k, k in SL)
    fills[k] = f
    save(px, k)
    save(px, k + '-mini', (-9, -8, 33, 19))
    if k in SL:
        glow = {(x + a, y + b): hx('a8f0ff') for x, y in px for a in (-1, 0, 1) for b in (-1, 0, 1)}
        save(glow, k + '-glow')
        save(px, k + '-head', (-9, -6, 3, 6))
    else:
        save(px, k + '-card', (-1, -6, 33, 19))
        save(px, k + '-head', (22, -6, 33, 6))
for a in P:
    for b in P:
        assert a == b or not fills[a] & {(x, y - PITCH) for x, y in fills[b]}, (a, b)

sky = ['281848', '401c54', '602858', '883858', 'b04c50', 'c86048']
bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
im = Image.new('RGB', (4, 422))
for y in range(422):
    for x in range(4):
        q = y / 422 * 5; i = int(q) + ((q - int(q)) * 16 > bayer[x + y % 4 * 4])
        im.putpixel((x, y), hx(sky[min(i, 5)])[:3])
im.save(OUT / 'sky.png')
icon = Image.new('RGBA', (32, 32), hx('602858'))
icon.alpha_composite(Image.open(OUT / 'yellow-card.png').crop((0, 0, 32, 25)), (0, 4))
icon.resize((512, 512), 0).save(OUT.parent.parent / 'app' / 'icon.png')
icon.resize((180, 180), 0).save(OUT.parent.parent / 'app' / 'apple-icon.png')
