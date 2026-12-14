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
 tap('Set location','Publika','Save details','Necklace','Snake','STG','Round','Blue','+ Letter charm','A','89','Add to sale RM 89')
 assert 'Letter A' in p.locator('body').inner_text()
 tap('Copy','Edit','95','Update item RM 95')
 p.reload();p.wait_for_timeout(300);p.screenshot(path='/tmp/basket.png')
 tap('Checkout · 2 items RM 184 →','Grab / QR','F','Malay','30s','Save sale · RM 184','Insights')
 print(p.locator('body').inner_text()[:340])
 assert 'RM 184' in p.locator('body').inner_text()
 tap('Sales')
 with p.expect_download() as dl:tap('Export all sales · CSV')
 print(dl.value.path().read_text()[-330:])
 p.on('dialog',lambda d:d.accept())
 tap('Void sale');p.wait_for_timeout(150);tap('Insights')
 assert '0 sales' in p.locator('body').inner_text()
