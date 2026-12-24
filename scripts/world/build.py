import json, math
names=dict(__import__('re').findall(r"\('([A-Z]{2})','((?:[^']|'')+)'",open('/home/claude/wk-push/supabase/migrations/20261212185428_seed_countries.sql').read()))
cont=dict(__import__('re').findall(r"\('([A-Z]{2})','(?:[^']|'')+','[^']*','([^']+)'\)",open('/home/claude/wk-push/supabase/migrations/20261212185428_seed_countries.sql').read()))
polys=lambda g: [] if not g else [g['coordinates']] if g['type']=='Polygon' else g['coordinates']
area=lambda r: abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1])))/2
def cen(r): return (sum(p[0] for p in r)/len(r),sum(p[1] for p in r)/len(r))
S=json.load(open('w_s.json'))['features']; xs=[p[0] for f in S for q in polys(f['geometry']) for p in q[0]]; ys=[p[1] for f in S for q in polys(f['geometry']) for p in q[0]]
x0,x1,y0,y1=min(xs),max(xs),min(ys),max(ys); W=1000; k=W/(x1-x0); H=round((y1-y0)*k)
def path(rings,fx,dec=1):
    s=''
    for r in rings:
        pts=[]; 
        for p in r:
            q=tuple(round(v,dec) for v in fx(p)); q=tuple(int(v) if v==int(v) else v for v in q)
            if not pts or pts[-1]!=q: pts.append(q)
        if len(pts)>1 and pts[0]==pts[-1]: pts.pop()
        if len(pts)<3: continue
        s+=f'M{pts[0][0]} {pts[0][1]}'; px,py=pts[0]
        for a,b in pts[1:]: s+=f'l{round(a-px,dec):g} {round(b-py,dec):g}'; px,py=a,b
        s+='z'
    return s
land=[]; world={}
for f in S:
    P=polys(f['geometry']); d=path([r for q in P for r in q],lambda p:((p[0]-x0)*k,(y1-p[1])*k))
    if not P: continue
    big=max(P,key=lambda q:area(q[0]))[0]; c=cen(big); a=sum(area(q[0]) for q in P)*k*k
    iso=f['properties']['iso']
    if iso: world[iso]={'d':d,'x':round((c[0]-x0)*k,1),'y':round((y1-c[1])*k,1),'small':a<14}
    elif d: land.append(d)
for f in json.load(open('w_s.json'))['features']:
    if f['properties']['iso'] and f['properties']['iso'] not in world: print('lost in simplify',f['properties'])
w_iso={f['properties']['iso'] for f in json.load(open('w.json'))['features']}-{''}
for iso in w_iso-set(world): world[iso]={'d':'','x':None,'y':None,'small':True}; print('dot only',iso)
# silhouettes: each country alone, equal-area around its own centre, main landmass and near islands
full=json.load(open('w.json'))['features']; sil={}
def rdp(p,e):
    st=[(0,len(p)-1)]; keep={0,len(p)-1}
    while st:
        a,b=st.pop(); (ax,ay),(bx,by)=p[a],p[b]; L=math.hypot(bx-ax,by-ay) or 1e-9; m=0;mi=0
        for i in range(a+1,b):
            t=max(0,min(1,((p[i][0]-ax)*(bx-ax)+(p[i][1]-ay)*(by-ay))/(L*L))); dd=math.hypot(p[i][0]-ax-t*(bx-ax),p[i][1]-ay-t*(by-ay))
            if dd>m: m,mi=dd,i
        if m>e: keep|={mi}; st+=[(a,mi),(mi,b)]
    return [p[i] for i in sorted(keep)]
for f in full:
    iso=f['properties']['iso']
    if not iso: continue
    P=[q[0] for q in polys(f['geometry'])]
    if iso in('RU','FJ','NZ','US','KI'): P=[[((x+360 if x<(0 if iso!='US' else -999) else x),y) for x,y in r] for r in P]
    m=max(P,key=lambda r:area([(x*math.cos(math.radians(y)),y) for x,y in r])); lo,la=cen(m); la0,sn,cs=math.radians(la),math.sin(math.radians(la)),math.cos(math.radians(la))
    def pr(p):
        l=math.radians(p[0]-lo); t=math.radians(p[1]); q=1+sn*math.sin(t)+cs*math.cos(t)*math.cos(l); q=math.sqrt(2/max(q,1e-6))
        return (q*math.cos(t)*math.sin(l),-q*(cs*math.sin(t)-sn*math.cos(t)*math.cos(l)))
    R=[[pr(p) for p in r] for r in P]; M=pr and [pr(p) for p in m]; mw=max(max(p[0] for p in M)-min(p[0] for p in M),max(p[1] for p in M)-min(p[1] for p in M)); mc=((max(p[0] for p in M)+min(p[0] for p in M))/2,(max(p[1] for p in M)+min(p[1] for p in M))/2)
    far=1.1 if iso not in('ID','PH','JP','NZ','CL','MV','KI','MH','FM','SC','BS','VU','SB','TO','TV','PW','CV','KM','FJ','ST','AG','KN','VC','TT','MU') else 3.5
    tot=sum(area(r) for r in R); R=[r for r in R if area(r)>tot*(.0012 if far==1.1 else .004) and math.hypot(cen(r)[0]-mc[0],cen(r)[1]-mc[1])<mw*far] or [M]
    X=[p[0] for r in R for p in r]; Y=[p[1] for r in R for p in r]; w,h=max(X)-min(X),max(Y)-min(Y); z=100/max(w,h); ox,oy=(100-w*z)/2-min(X)*z,(100-h*z)/2-min(Y)*z
    R=[[(p[0]*z+ox,p[1]*z+oy) for p in r] for r in R]; R=[rdp(r+[r[0]],.45) for r in R]
    sil[iso]=path(R,lambda p:p)
def nat(lon,lat):
    l,p=math.radians(lon),math.radians(lat); p2=p*p; p4=p2*p2
    return 6378137*l*(0.8707-0.131979*p2+p4*(-0.013791+p4*(0.003971*p2-0.001529*p4))),6378137*p*(1.007226+p2*(0.015085+p4*(-0.044475+0.028874*p2-0.005916*p4)))
for f in full:
    i=f['properties']['iso']
    if i and world[i]['x'] is None:
        a,b=nat(*cen(max((q[0] for q in polys(f['geometry'])),key=area))); world[i]['x']=round((a-x0)*k,1); world[i]['y']=round((y1-b)*k,1); print(i,world[i])
o={'w':W,'h':H,'land':''.join(land),'countries':[{'iso':i,'name':names[i].replace("''","'"),'continent':cont[i],**world[i],'shape':sil[i]} for i in sorted(world,key=lambda i:names[i])]}
j=json.dumps(o,separators=(',',':'),ensure_ascii=False); open('/home/claude/wk-push/public/art/world.json','w').write(j)
import gzip; print(W,H,len(o['countries']),len(j)//1024,'KB, zipped',len(gzip.compress(j.encode()))//1024,'KB; no shape:',[c['iso'] for c in o['countries'] if not c['shape']],'small',sum(c['small'] for c in o['countries']))
svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="1500" viewBox="0 0 {W} {H+430}"><rect width="1000" height="2000" fill="#bcd"/><path d="{o["land"]}" fill="#aaa"/>'+''.join(f'<path d="{c["d"]}" fill="#fae9cb" stroke="#543" stroke-width=".5"/>' for c in o['countries'])
for n,i in enumerate('IN,JP,FR,US,IT,GB,NO,RU,ID,CL,NZ,EG,TH,MV,SG,CA,GR,AU,PT,ES,FJ,VN,DK,AE'.split(',')): svg+=f'<g transform="translate({10+(n%12)*82} {H+20+(n//12)*200}) scale(.72)"><path d="{sil[i]}" fill="#0c5a56"/></g><text x="{12+(n%12)*82}" y="{H+110+(n//12)*200}" font-size="12">{i}</text>'
open('t.svg','w').write(svg+'</svg>')
