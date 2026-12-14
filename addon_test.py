import os,http.server,threading,functools
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory="dist"))
threading.Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 ctx=b.new_context(viewport={'width':360,'height':760},has_touch=True,is_mobile=True)
 p=ctx.new_page();p.set_default_timeout(2400)
 p.on('pageerror',lambda e: print(e))
 p.goto('http://127.0.0.1:'+str(server.server_port)+'/')
 p.evaluate('navigator.serviceWorker.ready.then(()=>true)')
 p.wait_for_timeout(300);p.screenshot(path='/tmp/home.png')
 ctx.set_offline(True);p.reload()
 def tap(*names):
  for n in names:
   p.get_by_role('button',name=n,exact=True).first.tap()
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),n
 def shot(s):
  p.wait_for_timeout(400);p.screenshot(path='/tmp/'+s+'.png')
 tap('Set place','The Campus','Save details','Bangle','Curb','Octagon','Locket','STG','P','Yellow','Next','Letter charm','B','Continue','F','Malay','30s','Payment','Cash')
 p.get_by_label('Price 1',exact=True).fill('159')
 assert p.get_by_role('button',name='Save sale · RM 159').is_disabled()
 tap('RM 30')
 shot('priced')
 tap('Add item','Earring','Dangle','Oval','Plain','STG','P','Pink','Next','Floral charm','Continue','89','RM 40','Save sale · RM 248')
 p.get_by_text('Saved on this phone · RM 248').wait_for()
 tap('Manage sales')
 p.locator('.receipt summary').first.tap()
 p.locator('.receipt').first.evaluate("e=>e.scrollIntoView({block:'start'})")
 shot('bill')
 assert 'RM 70' in p.locator('.receipt').inner_text()
 with p.expect_download() as dl:tap('Export CSV')
 import csv
 data=list(csv.DictReader(dl.value.path().read_text(encoding='utf-8-sig').splitlines()))
 assert len(data)==4 and sum(float(r['Final price RM']) for r in data)==248
 tap('Insights')
 p.locator('.upsell').evaluate("e=>e.scrollIntoView({block:'start'})")
 shot('up')
 print(p.locator('.upsell').inner_text())
 assert 'RM 70' in p.locator('.upsell').inner_text()
 for w in (320,354,390,430,1024):
  p.set_viewport_size({'width':w,'height':800})
  p.get_by_label('Product breakdown').select_option('Add-ons')
  p.get_by_label('Customer breakdown').select_option('Gender')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 print('Passed')
