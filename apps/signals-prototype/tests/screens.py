import os
from pathlib import Path
origin='http://127.0.0.1:'+os.environ.get('PORT','5253')
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch()
 for w in [1280,375]:
  p=b.new_page(viewport={'width':w,'height':900})
  p.on('pageerror',lambda e:print(e))
  p.on('console',lambda m:print(m.text) if m.type=='error' else None)
  p.goto(origin+'/tickets.html')
  p.wait_for_timeout(180)
  if os.environ.get("SIGNALS_SCREENSHOTS"):
   out = Path(__file__).resolve().parents[3] / "review" / "signals" / "captures"
   out.mkdir(parents=True, exist_ok=True)
   p.screenshot(path=out / ('list%d.png'%w))
  p.click('#run',timeout=2000)
  p.wait_for_timeout(2900)
  print(p.inner_text('#result'), p.inner_text('#receipt'))
  if os.environ.get("SIGNALS_SCREENSHOTS"):
   out = Path(__file__).resolve().parents[3] / "review" / "signals" / "captures"
   out.mkdir(parents=True, exist_ok=True)
   p.screenshot(path=out / ('move%d.png'%w))
