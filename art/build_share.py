"""The picture a shared link shows: the logo and headline over the globe. Run after build_logo.py: python3 art/build_share.py"""
import base64,re
from playwright.sync_api import sync_playwright
R=str(__import__('pathlib').Path(__file__).resolve().parent.parent)+'/'
pic=base64.b64encode(__import__('subprocess').check_output(['git','-C',R,'show','6f26d1d:public/share.jpg'])).decode()
t=open(R+'src/lib/logo.ts').read(); box=re.search(r"box: '(.*?)'",t)[1]; w,k=(re.search(n+r": '(.*?)'",t)[1] for n in ('way','known')); d=eval(re.search(r'dot: (\[.*?\])',t)[1])
fb=lambda n:base64.b64encode(open(R+'node_modules/@fontsource-variable/'+n,'rb').read()).decode()
h=f'''<style>@font-face{{font-family:S;font-weight:200 900;src:url(data:font/woff2;base64,{fb('source-serif-4/files/source-serif-4-latin-opsz-normal.woff2')})}}
@font-face{{font-family:F;font-weight:300 900;src:url(data:font/woff2;base64,{fb('figtree/files/figtree-latin-wght-normal.woff2')})}}
body{{margin:0;width:1200px;height:630px;position:relative;background:url(data:image/jpeg;base64,{pic});color:#102b40}}
i{{position:absolute;background:#fff;filter:blur(5px)}}svg,h1,p{{position:absolute;left:42px;margin:0}}
h1{{top:206px;font:700 66px/1.12 S;letter-spacing:-.01em;width:560px}}p{{top:444px;font:500 27px/1.35 F;width:480px}}</style>
<i style="left:30px;top:8px;width:215px;height:80px"></i><i style="left:28px;top:222px;width:455px;height:252px"></i>
<svg style="top:36px" viewBox="{box}" width="290"><path fill="#102b40" d="{w}"/><path fill="#cb2919" d="{k}"/><circle cx="{d[0]}" cy="{d[1]}" r="{d[2]}" fill="#cb2919"/></svg>
<h1>How well do<br>you know<br>the world?</h1><p>Know your way around the world.<br>A new country every day.</p>'''
with sync_playwright() as p:
    g=p.chromium.launch().new_page(viewport={'width':1200,'height':630}); g.set_content(h); g.evaluate('document.fonts.ready'); g.wait_for_timeout(400); g.screenshot(path=R+'public/share.jpg',type='jpeg',quality=88)
