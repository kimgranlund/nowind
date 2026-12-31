import os
from pathlib import Path
origin='http://127.0.0.1:'+os.environ.get('PORT','5253')
from playwright.sync_api import sync_playwright
from concurrent.futures import ThreadPoolExecutor
base=origin+"/"
def run(test):
 engine,fallback=test
 with sync_playwright() as pw:
  browser=getattr(pw,engine).launch()
  p=browser.new_page(viewport={'width':1280,'height':950})
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(6500)
  for path in ['','tickets.html']:
   p.goto(base+path)
   for width in [320,375,768,900,1380]:
    p.set_viewport_size({'width':width,'height':890})
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(path,width)
  p.goto(base+'tickets.html'+('?fallback=1' if fallback else ''))
  p.click('#mode')
  p.click('#mode')
  def first():return p.locator('li').first.get_attribute('data-nw-key')
  def done():p.wait_for_function('document.querySelector("#stop").hidden')
  inp=p.locator('[data-nw-key="NW-104"] input')
  p.click('#run')
  assert p.evaluate('document.activeElement.value.substring(document.activeElement.selectionStart)')=='monitors'
  p.keyboard.type('levels')
  done()
  assert first()=='NW-104',p.inner_text('#result')
  assert inp.input_value()=='Check the levels'
  assert p.evaluate('document.activeElement===document.querySelector("li input")')
  assert 'Caret kept' in p.inner_text('#receipt') and 'Open' in p.inner_text('#receipt')
  p.keyboard.press('Escape')
  assert not p.locator(':popover-open').count()
  p.keyboard.press('Enter')
  assert 'Revision 2' in p.inner_text('#count')
  p.click('#undo')
  assert inp.input_value()=='Check the monitors'
  p.click('#undo')
  assert first()=='NW-101'
  p.click('#run')
  p.keyboard.type('mix')
  p.keyboard.press('Enter')
  done()
  assert first()=='NW-101' and 'changed' in p.inner_text('#result')
  p.click('#run')
  p.click('#stop')
  done()
  assert first()=='NW-101' and 'Stopped' in p.inner_text('#result')
  p.click('#custom summary')
  p.select_option('[name=action]','close')
  p.select_option('[name=id]','NW-104')
  p.check('input[name=fault]')
  p.click('#request button')
  done()
  assert 'ended' in p.inner_text('#result') and p.is_hidden('#apply'),p.inner_text('#result')
  p.uncheck('input[name=fault]')
  p.click('#request button')
  done()
  assert p.is_visible('#apply') and not p.locator('[data-nw-key="NW-104"].closed').count()
  p.click('#apply')
  assert p.locator('[data-nw-key="NW-104"].closed').count()
  p.click('#filters button:last-child')
  assert p.locator('li').count()==2
  p.select_option('#sort','title')
  p.fill('#add input','A new show')
  p.click('#add button')
  assert p.locator('li').count()==7
  p.select_option('#sort','title')
  assert first()=='NW-107'
  p.click('#undo')
  assert p.locator('li').count()==6
  assert not errors,errors
  print('PASS',test,'layout, edit during move, caret, details, save, undo x2, stale rejection, stop, truncated stream, preview/apply, filter, add, sort, undo',flush=True)
  browser.close()
with ThreadPoolExecutor(3) as pool:
 list(pool.map(run,[(e,f) for e in ['chromium','webkit','firefox'] for f in [False,True]]))
