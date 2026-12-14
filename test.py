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
 tap('Set place','The Campus','Save details','Necklace')
 shot('details')
 tap('Snake','Round','Alphabet','STG','P','H','Next','Continue')
 tap('F','Malay','30s','Payment','Card','95')
 shot('check')
 tap('Add item','Pendant','Add-on','Round','Alphabet','STU','P','N','Next','Continue','75')
 p.reload();tap('Resume sale · 2 items')
 tap('Save sale · RM 170','Insights')
 shot('charts')
 assert 'RM 170' in p.locator('body').inner_text()
 with p.expect_download() as dl:tap('Export CSV')
 print(dl.value.path().read_text()[-350:])
 p.get_by_text('Necklace + Pendant',exact=False).first.tap()
 p.on('dialog',lambda d:d.accept())
 tap('Void sale');p.wait_for_timeout(300)
 assert 'No completed sales' in p.locator('body').inner_text()
 tap('Explore sample insights');shot('sample');p.get_by_label('Product breakdown').select_option('Combination');tap('Revenue');p.get_by_label('Customer breakdown').select_option('Gender');p.screenshot(path='/tmp/report.png',full_page=True);tap('Exit sample')
 tap('Sale')
 p.set_viewport_size({'width':1280,'height':850})
 shot('desk')
