# Draws Nood (the noodle bowl mascot) as the app icons. Run: python3 scripts/make-icons.py (needs Pillow).
import math
from PIL import Image, ImageDraw

BG=(217,56,30,255)   # same chilli red as the old icon
INK=(74,44,26,255)

def qbez(p0,p1,p2,n=40):
    return [((1-t)**2*p0[0]+2*(1-t)*t*p1[0]+t*t*p2[0],(1-t)**2*p0[1]+2*(1-t)*t*p1[1]+t*t*p2[1]) for t in [i/n for i in range(n+1)]]

def arc(p0,p1,r,sweep):
    # SVG arc (large=0) from p0 to p1, circle radius r
    (x1,y1),(x2,y2)=p0,p1
    mx,my=(x1+x2)/2,(y1+y2)/2; dx,dy=x2-x1,y2-y1; d=math.hypot(dx,dy); h=math.sqrt(max(r*r-(d/2)**2,0))
    ux,uy=-dy/d,dx/d
    cands=[(mx+ux*h,my+uy*h),(mx-ux*h,my-uy*h)]
    for cx,cy in cands:
        a0=math.atan2(y1-cy,x1-cx); a1=math.atan2(y2-cy,x2-cx)
        da=a1-a0
        if sweep: 
            while da<=0: da+=2*math.pi
        else:
            while da>=0: da-=2*math.pi
        if abs(da)<=math.pi+1e-9:
            return [(cx+r*math.cos(a0+da*i/60),cy+r*math.sin(a0+da*i/60)) for i in range(61)]

def wave(start,amp,step,n):
    pts=[];x,y=start;up=True
    for i in range(n):
        c=(x+step/2,y-amp if up else y+amp); e=(x+step,y)
        pts+=qbez((x,y),c,e)[ (1 if pts else 0):]; x+=step; up=not up
    return pts

def render(size, scale, bg='tile', radius=0.0):
    SS=4; S=size*SS; k=scale*SS
    ox=S/2-60*k; oy=S/2-60*k+ (2*k)   # nudge down a touch: steam is light, bowl is heavy
    T=lambda p:(ox+p[0]*k,oy+p[1]*k)
    img=Image.new('RGBA',(S,S),(0,0,0,0))
    d=ImageDraw.Draw(img)
    if radius: d.rounded_rectangle([0,0,S-1,S-1],radius=radius*S,fill=BG)
    else: d.rectangle([0,0,S,S],fill=BG)
    def line(pts,w,col):
        nonlocal d
        P=[T(p) for p in pts]; W=w*k
        tgt=d if col[3]==255 else None
        lay=None
        if tgt is None:
            lay=Image.new('RGBA',(S,S),(0,0,0,0)); tgt=ImageDraw.Draw(lay); c2=col[:3]+(255,)
        else: c2=col
        r=W/2
        for (x0,y0),(x1,y1) in zip(P,P[1:]):
            L=math.hypot(x1-x0,y1-y0) or 1; nx,ny=-(y1-y0)/L*r,(x1-x0)/L*r
            tgt.polygon([(x0+nx,y0+ny),(x1+nx,y1+ny),(x1-nx,y1-ny),(x0-nx,y0-ny)],fill=c2)
        for x,y in P: tgt.ellipse([x-r,y-r,x+r,y+r],fill=c2)
        if lay is not None:
            a=lay.getchannel('A').point(lambda v: v*col[3]//255); lay.putalpha(a); img.alpha_composite(lay)
    def poly(pts,fill,stroke=None,w=0):
        P=[T(p) for p in pts]; d.polygon(P,fill=fill)
        if stroke: line(pts+[pts[0]],w,stroke)
    def ell(c,rx,ry,fill):
        x,y=T(c); d.ellipse([x-rx*k,y-ry*k,x+rx*k,y+ry*k],fill=fill)
    # steam: soft cream wisps
    for x0,y0 in [(42,26),(60,22),(78,26)]:
        line(qbez((x0,y0),(x0-5,y0-6),(x0,y0-12)),3.2,(255,240,226,225))
    # chopsticks (rotated rounded rects)
    for (x,y,w,h,ang,cx,cy) in [(70,6,7,50,28,73,31),(80,10,7,48,34,83,34)]:
        lay=Image.new('RGBA',(S,S),(0,0,0,0)); ld=ImageDraw.Draw(lay)
        a,b=T((x,y)); c,e=T((x+w,y+h))
        ld.rounded_rectangle([a,b,c,e],radius=3.5*k,fill=INK)
        ld.rounded_rectangle([a+2.5*k,b+2.5*k,c-2.5*k,e-2.5*k],radius=1.5*k,fill=(184,121,74,255))
        px,py=T((cx,cy)); lay=lay.rotate(-ang,center=(px,py),resample=Image.BICUBIC)
        img.alpha_composite(lay); d=ImageDraw.Draw(img)
    # noodles
    line(wave((28,44),10,12,5),6,(255,201,60,255))
    line(wave((34,44),7,10,5),4,(245,176,0,255))
    # foot shadow
    lay=Image.new('RGBA',(S,S),(0,0,0,0)); ld=ImageDraw.Draw(lay); x,y=T((60,104)); ld.ellipse([x-20*k,y-6*k,x+20*k,y+6*k],fill=(74,44,26,90)); img.alpha_composite(lay); d=ImageDraw.Draw(img)
    # bowl
    bowl=[(14,46),(106,46)]+arc((106,46),(60,100),46,1)[1:]+arc((60,100),(14,46),46,1)[1:]
    poly(bowl,(255,248,236,255),INK,4)
    # rim
    a,b=T((10,40)); c,e=T((110,50)); d.rounded_rectangle([a,b,c,e],radius=5*k,fill=INK)
    d.rounded_rectangle([a+2*k,b+2*k,c-2*k,e-2*k],radius=3*k,fill=(255,255,255,255))
    # band
    line(qbez((24,84),(60,96),(96,84)),5,(255,107,94,255))
    # face
    for cx in (46,74):
        ell((cx,61),6,7,INK); ell((cx+2,58),2.2,2.2,(255,255,255,255)); ell((cx-2,64),1,1,(255,255,255,255))
    line(qbez((54,72),(60,78),(66,72)),3.5,INK)
    lay=Image.new('RGBA',(S,S),(0,0,0,0)); ld=ImageDraw.Draw(lay)
    for cx in (37,83):
        x,y=T((cx,71)); ld.ellipse([x-6*k,y-3.5*k,x+6*k,y+3.5*k],fill=(255,154,174,191))
    img.alpha_composite(lay)
    return img.resize((size,size),Image.LANCZOS)

if __name__=='__main__':
    import os; out=os.path.join(os.path.dirname(__file__),'..','public')+'/'
    render(512,3.55,radius=0.125).save(out+'icons/icon-512.png',optimize=True)
    render(192,3.55*192/512,radius=0.125).save(out+'icons/icon-192.png',optimize=True)
    render(512,3.2).save(out+'icons/icon-maskable-512.png',optimize=True)
    render(180,3.55*180/512).convert('RGB').save(out+'icons/apple-touch-icon.png',optimize=True)
    render(64,0.5,radius=0.2).save(out+'favicon.png',optimize=True)
