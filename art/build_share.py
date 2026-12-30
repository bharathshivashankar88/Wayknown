"""The picture a shared link shows: the logo and headline beside the globe from Home. Run after build_logo.py and npm run build
(BASE_PATH=/ npm run build): python3 art/build_share.py"""
import base64
import functools
import http.server
import re
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT / 'dist'))
threading.Thread(target=server.serve_forever, daemon=True).start()

logo = (ROOT / 'src/lib/logo.ts').read_text()
box, way, known = (re.search(rf"{k}: '(.*?)'", logo)[1] for k in ('box', 'way', 'known'))
cx, cy, r = re.search(r'dot: \[(.*?)\]', logo)[1].split(', ')
data = lambda path: base64.b64encode(path.read_bytes()).decode()
fonts = ROOT / 'node_modules/@fontsource-variable'
home = ROOT / 'public/art/home'

with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
    page = b.new_page(viewport={'width': 1000, 'height': 960}, device_scale_factor=2)
    page.goto(f'http://127.0.0.1:{server.server_port}/?demo#/')
    page.wait_for_timeout(4000)
    # only the globe, its flags and its shadow
    page.add_style_tag(content='header, nav, .hero-words, .ticket, .strip, .chart { visibility: hidden !important } .hero, main, body { overflow: visible !important }')
    at = page.evaluate("(() => { const r = document.querySelector('.hero canvas').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width] })()")
    print(at)
    page.wait_for_timeout(300)
    globe = base64.b64encode(page.screenshot()).decode()

    page = b.new_page(viewport={'width': 1200, 'height': 630})
    page.set_content(f'''<style>
      @font-face {{ font-family: S; font-weight: 200 900; src: url(data:font/woff2;base64,{data(fonts / 'source-serif-4/files/source-serif-4-latin-opsz-normal.woff2')}) }}
      @font-face {{ font-family: F; font-weight: 300 900; src: url(data:font/woff2;base64,{data(fonts / 'figtree/files/figtree-latin-wght-normal.woff2')}) }}
      @font-face {{ font-family: F; font-style: italic; font-weight: 300 900; src: url(data:font/woff2;base64,{data(fonts / 'figtree/files/figtree-latin-wght-italic.woff2')}) }}
      body {{ margin: 0; width: 1200px; height: 630px; position: relative; overflow: hidden; background: #fff; color: #102b40 }}
      svg, h1, p, img {{ position: absolute; left: 42px; margin: 0 }}
      .chart {{ top: 0; height: 630px; filter: brightness(0); opacity: .07 }}
      h1 {{ top: 206px; font: 700 66px/1.12 S; letter-spacing: -.01em }}
      p {{ top: 444px; font: 500 27px/1.35 F }}</style>
      <img class="chart" style="left:0" src="data:image/webp;base64,{data(home / 'chart-left.webp')}">
      <img class="chart" style="left:auto;right:0" src="data:image/webp;base64,{data(home / 'chart-right.webp')}">
      <img style="width:1000px;left:{900 - at[0]}px;top:{318 - at[1]}px;mix-blend-mode:multiply" src="data:image/png;base64,{globe}">
      <svg style="top:36px" viewBox="{box}" width="290"><path fill="#cb2919" d="{way}"/><path fill="#102b40" d="{known}"/><circle cx="{cx}" cy="{cy}" r="{r}" fill="#cb2919"/></svg>
      <h1>How well do<br>you know<br>the world?</h1><p><i>Know your <span style="color:#cb2919">way</span> around the world.</i><br>A new country every day.</p>''')
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(500)
    page.screenshot(path=ROOT / 'public/share.jpg', type='jpeg', quality=90)
