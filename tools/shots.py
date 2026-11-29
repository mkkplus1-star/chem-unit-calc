import os, threading, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
OUT="/workspace/verification/chem-unit-calc"
os.makedirs(OUT, exist_ok=True)
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv=ThreadingHTTPServer(("127.0.0.1",8767), functools.partial(SimpleHTTPRequestHandler, directory=ROOT))
threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
    b=p.chromium.launch()
    for label,vp,dsf in (("desktop",{"width":1440,"height":900},1),("mobile",{"width":390,"height":844},2)):
        ctx=b.new_context(viewport=vp, device_scale_factor=dsf, is_mobile=(label=="mobile"), has_touch=(label=="mobile"))
        pg=ctx.new_page()
        pg.goto("http://127.0.0.1:8767/", wait_until="networkidle")
        pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/{label}-hero.png")
        pg.locator("#prepCard").screenshot(path=f"{OUT}/{label}-prep.png")
        pg.locator("#dilCard").screenshot(path=f"{OUT}/{label}-dil.png")
        pg.locator("#unitGrid").screenshot(path=f"{OUT}/{label}-units.png")
        pg.evaluate("window.scrollTo(0,0)")
        pg.screenshot(path=f"{OUT}/{label}-full.png", full_page=True)
        # 2열 카드 전체(단위 섹션 헤더 포함)
        pg.locator("section.units").screenshot(path=f"{OUT}/{label}-units-section.png")
        ctx.close()
    b.close()
srv.shutdown()
print("ok")
